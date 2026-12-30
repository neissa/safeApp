/* Panneau « Voiture » : pilote une voiture télécommandée en Bluetooth (Web Bluetooth).
   Joystick gauche = accélérateur (y), joystick droit = direction (x).
   La voiture s'arrête seule si elle ne reçoit rien pendant 500 ms : on renvoie la valeur toutes les 100 ms. */
(function () {
  "use strict";

  const KA = window.KA;
  const SERVICE = "7b1e0001-5c2a-4f6e-9d3b-2a8c4e6f1a90";
  const ORDRE = "7b1e0002-5c2a-4f6e-9d3b-2a8c4e6f1a90";
  const PERIODE = 100; // ms entre deux envois
  const ZONE_MORTE = 0.15;
  const COURSE = 0.3; // course du pommeau, en part du diamètre du joystick

  let appareil = null;
  let ordre = null; // caractéristique d'écriture
  let minuteur = null;
  let connexion = false; // le sélecteur ou la connexion est en cours
  let ecriture = false; // une écriture est en cours
  let enAttente = false; // une valeur a changé pendant l'écriture : on la renverra aussitôt
  let y = 0; // accélérateur, de -1 (reculer) à 1 (avancer)
  let x = 0; // direction, de -1 (gauche) à 1 (droite)
  let btnEl = null;
  let msgEl = null;
  let blocEl = null;
  let pommeauGaz = null;
  let pommeauDir = null;
  let journalEl = null;
  const lignesJournal = []; // les plus récentes en premier
  let dernierOrdre = null; // "gauche,droite" du dernier ordre journalisé
  let derniereErreur = null; // dernier message d'écriture ratée journalisé

  // Journal lisible par le parent : 8 dernières lignes, texte brut (jamais innerHTML)
  function journal(texte) {
    console.log("[voiture]", texte);
    const h = new Date();
    const heure = [h.getHours(), h.getMinutes(), h.getSeconds()].map((n) => String(n).padStart(2, "0")).join(":");
    lignesJournal.unshift(heure + " " + texte);
    lignesJournal.splice(8);
    if (journalEl) journalEl.textContent = lignesJournal.join("\n");
  }

  // Mélange accélérateur et direction en deux roues : gauche et droite, de -100 à 100
  function valeurs() {
    const borne = (v) => Math.max(-1, Math.min(1, v));
    const reel = (v) => Math.round((Math.abs(v) < ZONE_MORTE ? 0 : v) * 100);
    return [reel(borne(y + x)), reel(borne(y - x))];
  }

  function envoyer() {
    if (!ordre) return;
    if (ecriture) {
      enAttente = true;
      return;
    }
    ecriture = true;
    enAttente = false;
    const [gauche, droite] = valeurs();
    const cle = gauche + "," + droite;
    if (cle !== dernierOrdre) {
      dernierOrdre = cle;
      journal(`Envoi : gauche ${gauche}, droite ${droite}`);
    }
    ordre
      .writeValueWithoutResponse(new Int8Array([gauche, droite]))
      .then(
        () => {
          derniereErreur = null;
        },
        (e) => {
          // Une écriture ratée est renvoyée au prochain tour ; le même message n'est noté qu'une fois
          if (e.message !== derniereErreur) {
            derniereErreur = e.message;
            journal(`Écriture ratée : ${e.message}`);
          }
        }
      )
      .then(() => {
        ecriture = false;
        if (enAttente) envoyer();
      });
  }

  function arreterMinuteur() {
    if (minuteur) clearInterval(minuteur);
    minuteur = null;
  }

  function setEtat(on) {
    btnEl.textContent = on ? "🟢" : "🔌";
    btnEl.setAttribute("aria-label", on ? "Déconnecter la voiture" : "Connecter la voiture");
    btnEl.classList.toggle("on", on);
  }

  // Remet tout à zéro : appelé à la déconnexion, quelle qu'en soit la cause
  function perdu() {
    if (ordre) journal("Déconnecté");
    arreterMinuteur();
    ordre = null;
    dernierOrdre = null;
    derniereErreur = null;
    ecriture = false;
    enAttente = false;
    y = 0;
    x = 0;
    placer();
    setEtat(false);
  }

  function deconnecter() {
    if (appareil && appareil.gatt && appareil.gatt.connected) {
      appareil.gatt.disconnect();
    }
    perdu();
  }

  async function connecter() {
    if (connexion) return;
    if (appareil && appareil.gatt && appareil.gatt.connected) {
      deconnecter();
      return;
    }
    connexion = true;
    msgEl.textContent = "";
    journal("Recherche de la voiture…");
    try {
      appareil = await navigator.bluetooth.requestDevice({ filters: [{ services: [SERVICE] }] });
    } catch (e) {
      // Refus ou annulation du sélecteur : rien à faire
      journal(`Recherche annulée (${e.name})`);
      connexion = false;
      return;
    }
    journal(`Appareil choisi : ${appareil.name}`);
    appareil.addEventListener("gattserverdisconnected", perdu);
    try {
      const serveur = await appareil.gatt.connect();
      const service = await serveur.getPrimaryService(SERVICE);
      ordre = await service.getCharacteristic(ORDRE);
    } catch (e) {
      msgEl.textContent = "Connexion impossible";
      KA.speak("Connexion impossible");
      journal(`Connexion impossible : ${e.message}`);
      deconnecter();
      connexion = false;
      return;
    }
    connexion = false;
    setEtat(true);
    journal("Connecté");
    arreterMinuteur();
    minuteur = setInterval(envoyer, PERIODE);
  }

  // Place les pommeaux selon y (haut = avancer) et x (droite = tourner à droite)
  function placer() {
    if (!pommeauGaz) return;
    pommeauGaz.style.top = (50 - y * COURSE * 100) + "%";
    pommeauDir.style.left = (50 + x * COURSE * 100) + "%";
  }

  // Un joystick : le pommeau suit le doigt et revient au centre au relâchement
  function brancher(zone, vertical, regler) {
    let actif = false;
    function mesurer(e) {
      const r = zone.getBoundingClientRect();
      let v = vertical
        ? (r.top + r.height / 2 - e.clientY) / (r.height * COURSE)
        : (e.clientX - (r.left + r.width / 2)) / (r.width * COURSE);
      v = Math.max(-1, Math.min(1, v));
      regler(v);
      placer();
      envoyer();
    }
    zone.addEventListener("pointerdown", (e) => {
      actif = true;
      zone.setPointerCapture(e.pointerId);
      mesurer(e);
    });
    zone.addEventListener("pointermove", (e) => {
      if (actif) mesurer(e);
    });
    const fin = () => {
      if (!actif) return;
      actif = false;
      regler(0);
      placer();
      envoyer(); // relâché : la nouvelle valeur part tout de suite
    };
    zone.addEventListener("pointerup", fin);
    zone.addEventListener("pointercancel", fin);
  }

  KA.panels.voiture = {
    init(root) {
      btnEl = root.querySelector("#voi-connect");
      msgEl = root.querySelector("#voi-msg");
      journalEl = root.querySelector("#voi-log");
      blocEl = root.querySelector("#voi-bt");
      pommeauGaz = root.querySelector("#voi-gaz .voi-pommeau");
      pommeauDir = root.querySelector("#voi-dir .voi-pommeau");
      if (!navigator.bluetooth) {
        // Pas de Bluetooth sur cet appareil : seul le lien Wi-Fi reste
        blocEl.hidden = true;
        return;
      }
      btnEl.addEventListener("click", connecter);
      brancher(root.querySelector("#voi-gaz"), true, (v) => (y = v));
      brancher(root.querySelector("#voi-dir"), false, (v) => (x = v));
      setEtat(false);
      placer();
    },
    enter() {
      setEtat(!!(appareil && appareil.gatt && appareil.gatt.connected));
    },
    leave() {
      // Arrêt avant de quitter : on envoie zéro, on coupe le minuteur, puis on se déconnecte
      y = 0;
      x = 0;
      placer();
      if (ordre) ordre.writeValueWithoutResponse(new Int8Array([0, 0])).catch(() => {});
      arreterMinuteur();
      deconnecter();
    },
  };
})();

/* Cadeau surprise de Noël : à la date choisie dans le menu parent, un grand cadeau apparaît
   au lancement de l'appli. Touché, il s'ouvre (confettis), dit « Joyeux Noël ! » avec le prénom,
   puis joue le message vocal enregistré. Réglages : menu parent, section « Surprise de Noël ». */
(function () {
  "use strict";

  const KA = window.KA;
  const DATE_KEY = "mcm.noelDate";
  const REC_KEY = "mcm.noelRec";
  const SEEN_KEY = "mcm.noelSeen";
  const CONFETTI = ["✨", "⭐", "❄️", "🎉", "🦄", "👑"];
  const CONFETTI_COUNT = 40;

  let overlay = null; // #noel, créé à la première ouverture
  let opened = false; // le cadeau a été touché
  let preview = false; // lancé depuis le menu parent : ne marque pas la surprise comme vue
  let session = 0; // numéro de l'ouverture en cours, pour ignorer les attentes périmées
  let audio = null;
  let audioUrl = null;
  let timer = null;

  // ---------- Dates ----------
  // Date locale au format AAAA-MM-JJ
  function todayStr() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  // Date choisie, ou 25 décembre de l'année en cours par défaut
  function storedDate() {
    return KA.ls.get(DATE_KEY, "") || new Date().getFullYear() + "-12-25";
  }

  // Le cadeau s'affiche à partir de la date choisie, pendant l'année de cette date, une fois par an
  function isDue() {
    const year = String(new Date().getFullYear());
    const date = storedDate();
    return todayStr() >= date && date.slice(0, 4) === year && String(KA.ls.get(SEEN_KEY, "")) !== year;
  }

  // ---------- Construction de la superposition ----------
  function build() {
    const el = document.createElement("div");
    el.id = "noel";
    el.className = "noel";
    el.hidden = true;
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", "Surprise de Noël");
    el.innerHTML =
      '<button class="noel-gift" id="noel-gift" aria-label="Ouvrir le cadeau">🎁</button>' +
      '<div class="noel-reveal" id="noel-reveal" hidden>' +
      '<div class="noel-avatar" id="noel-avatar"></div>' +
      '<p class="noel-text" id="noel-text"></p>' +
      "</div>" +
      '<button class="noel-close" id="noel-close" aria-label="Fermer" hidden>🏠</button>' +
      '<div class="noel-confetti" id="noel-confetti"></div>';
    document.body.appendChild(el);
    el.querySelector("#noel-gift").addEventListener("click", openGift);
    el.querySelector("#noel-close").addEventListener("click", () => {
      close();
      KA.speak("C'est parti !");
    });
    overlay = el;
  }

  // Remet la superposition dans son état de départ
  function resetUi() {
    const gift = overlay.querySelector("#noel-gift");
    gift.classList.remove("open");
    gift.hidden = false;
    gift.disabled = false;
    overlay.querySelector("#noel-reveal").hidden = true;
    overlay.querySelector("#noel-close").hidden = true;
    overlay.querySelector("#noel-confetti").innerHTML = "";
  }

  // Pluie de confettis, étoiles et flocons (éléments animés en CSS)
  function rain() {
    const box = overlay.querySelector("#noel-confetti");
    box.innerHTML = "";
    for (let i = 0; i < CONFETTI_COUNT; i++) {
      const s = document.createElement("span");
      s.textContent = CONFETTI[i % CONFETTI.length];
      s.style.left = (Math.random() * 100).toFixed(1) + "%";
      s.style.setProperty("--s", (18 + Math.random() * 26).toFixed(0) + "px");
      s.style.setProperty("--d", (2.6 + Math.random() * 2.4).toFixed(2) + "s");
      s.style.setProperty("--delay", (Math.random() * 0.8).toFixed(2) + "s");
      s.style.setProperty("--dx", ((Math.random() * 2 - 1) * 60).toFixed(0) + "px");
      box.appendChild(s);
    }
  }

  // ---------- Déroulé : cadeau, voix, message vocal, fermeture ----------
  function openGift() {
    if (opened || !overlay) return;
    opened = true;
    // Ouverte pour de vrai : la surprise est marquée comme vue pour cette année
    if (!preview) {
      try {
        localStorage.setItem(SEEN_KEY, JSON.stringify(String(new Date().getFullYear())));
      } catch (e) {
        /* stockage bloqué : on ignore */
      }
    }
    const gift = overlay.querySelector("#noel-gift");
    gift.classList.add("open");
    gift.disabled = true;
    rain();
    const mine = session;
    timer = setTimeout(() => {
      if (mine !== session) return;
      gift.hidden = true;
      showReveal(mine);
    }, 700);
  }

  function showReveal(mine) {
    const name = KA.child.name();
    const text = name ? "Joyeux Noël " + name + " !" : "Joyeux Noël !";
    overlay.querySelector("#noel-avatar").textContent = KA.child.avatar();
    overlay.querySelector("#noel-text").textContent = text;
    overlay.querySelector("#noel-reveal").hidden = false;
    KA.speak(text);
    waitForSpeech(() => {
      if (mine === session) playMessage(mine);
    });
  }

  // Attend la fin de la voix : on suit speechSynthesis.speaking. Si la voix ne parle pas
  // (voix coupée, appareil sans voix), on attend 2,5 s ; limite de sécurité à 15 s.
  function waitForSpeech(done) {
    const synth = window.speechSynthesis;
    if (!synth || !KA.settings.get("voice", true)) {
      timer = setTimeout(done, 2500);
      return;
    }
    const start = Date.now();
    let talked = false;
    timer = setInterval(() => {
      const elapsed = Date.now() - start;
      if (synth.speaking) talked = true;
      const finished = (talked && !synth.speaking) || (!talked && elapsed > 2500) || elapsed > 15000;
      if (finished) {
        clearInterval(timer);
        timer = null;
        done();
      }
    }, 150);
  }

  // Joue le message vocal choisi (le son part après le toucher du cadeau, donc permis)
  function playMessage(mine) {
    const id = KA.ls.get(REC_KEY, "");
    const finish = () => {
      if (mine === session) showClose();
    };
    if (!id) return finish();
    KA.db
      .get(id)
      .then((rec) => {
        if (mine !== session) return;
        if (!rec || !rec.blob) return finish();
        audioUrl = URL.createObjectURL(rec.blob);
        audio = new Audio(audioUrl);
        audio.onended = () => {
          releaseAudio();
          finish();
        };
        audio.onerror = () => {
          releaseAudio();
          finish();
        };
        const p = audio.play();
        if (p && p.catch) p.catch(() => {
          releaseAudio();
          finish();
        });
      })
      .catch(finish);
  }

  // Libère le lecteur et l'adresse temporaire du message
  function releaseAudio() {
    if (audio) {
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
      audio = null;
    }
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      audioUrl = null;
    }
  }

  function showClose() {
    if (overlay) overlay.querySelector("#noel-close").hidden = false;
  }

  function show(opts) {
    if (!overlay) build();
    if (!overlay.hidden) return;
    session++;
    preview = !!(opts && opts.preview);
    opened = false;
    resetUi();
    overlay.hidden = false;
    KA.speak("Il y a un cadeau pour toi ! Touche-le !");
  }

  function close() {
    if (!overlay || overlay.hidden) return;
    session++;
    clearTimeout(timer);
    clearInterval(timer);
    timer = null;
    releaseAudio();
    if (window.speechSynthesis) speechSynthesis.cancel();
    overlay.hidden = true;
    resetUi();
    opened = false;
    preview = false;
  }

  // Lancement automatique (au chargement et au retour sur l'appli)
  function checkDue() {
    if (overlay && !overlay.hidden) return;
    if (isDue()) show({ preview: false });
  }

  // ---------- Menu parent ----------
  function addOption(select, value, text) {
    const o = document.createElement("option");
    o.value = value;
    o.textContent = text;
    select.appendChild(o);
  }

  // Libellé d'un enregistrement : date et heure, durée en secondes
  function recLabel(r) {
    const when = new Date(r.createdAt).toLocaleString("fr-FR", {
      day: "numeric",
      month: "long",
      hour: "2-digit",
      minute: "2-digit",
    });
    const secs = Math.max(1, Math.round((r.duration || 0) / 1000));
    return "🎙️ " + when + " · " + secs + " s";
  }

  // Recharge la date et la liste des messages (appelé à chaque ouverture du menu parent)
  async function refreshList() {
    const dateIn = document.getElementById("parent-noel-date");
    const recSel = document.getElementById("parent-noel-rec");
    if (!recSel) return;
    if (dateIn) dateIn.value = storedDate();
    const current = KA.ls.get(REC_KEY, "");
    let recs = [];
    try {
      recs = await KA.db.list("recording");
    } catch (e) {
      recs = [];
    }
    recs = recs.slice().reverse(); // du plus récent au plus ancien
    recSel.innerHTML = "";
    addOption(recSel, "", "Aucun message");
    recs.forEach((r) => addOption(recSel, r.id, recLabel(r)));
    recSel.value = recs.some((r) => r.id === current) ? current : "";
  }

  function setMsg(text) {
    const el = document.getElementById("parent-noel-msg");
    if (el) el.textContent = text;
  }

  function bindParent() {
    const dateIn = document.getElementById("parent-noel-date");
    const recSel = document.getElementById("parent-noel-rec");
    if (!dateIn || !recSel) return;
    dateIn.addEventListener("change", () => {
      if (!dateIn.value) return;
      KA.ls.set(DATE_KEY, dateIn.value);
      setMsg("Date enregistrée");
    });
    recSel.addEventListener("change", () => {
      KA.ls.set(REC_KEY, recSel.value);
      setMsg(recSel.value ? "Message choisi" : "Pas de message vocal");
    });
    document.getElementById("parent-noel-preview").addEventListener("click", () => {
      KA.parent.close();
      show({ preview: true });
    });
    document.getElementById("parent-noel-reset").addEventListener("click", () => {
      try {
        localStorage.removeItem(SEEN_KEY);
      } catch (e) {
        /* stockage bloqué : on ignore */
      }
      setMsg("Surprise remise : elle s'affichera au prochain lancement de l'appli, à partir de la date choisie");
    });
  }

  // ---------- Retour Android : pendant la surprise, ne rien fermer avant l'ouverture du cadeau ----------
  // Retour de l'historique (popstate) : avant l'ouverture, on remet l'entrée pour rester dans la surprise
  // noel.js est chargé avant main.js : on arrête l'événement pour que l'écran sous la surprise ne change pas
  window.addEventListener("popstate", (e) => {
    if (!overlay || overlay.hidden) return;
    e.stopImmediatePropagation();
    history.pushState(e.state || { ka: true, screen: "home" }, "");
    if (opened) close();
  });

  KA.noel = { show, close, refreshList, isDue };

  function start() {
    // KA.handleBack est défini par main.js, chargé après ce fichier
    const baseBack = KA.handleBack;
    KA.handleBack = function () {
      if (overlay && !overlay.hidden) {
        if (opened) close();
        return true;
      }
      return baseBack ? baseBack() : false;
    };
    bindParent();
    refreshList();
    checkDue();
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) checkDue();
    });
  }

  // Après l'initialisation des autres modules
  document.addEventListener("DOMContentLoaded", () => setTimeout(start, 0));
})();

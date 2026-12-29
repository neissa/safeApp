/* Défis hors écran : la voix propose une chose à faire avec ses mains ou avec les autres.
   L'enfant pose l'appareil, fait le défi, revient et touche ✅ (après une attente) pour gagner une étoile.
   L'appli ne change pas de défi toute seule : la photo ou la ⭐ reste à l'écran jusqu'à ce que l'enfant touche ➡️. */
(function () {
  "use strict";

  const KA = window.KA;
  const KEY = "mcm.defis"; // { count: nombre de défis finis, done: index déjà faits }
  const WAIT_MS = 30000; // temps avant que ✅ apparaisse (réduit par le test)

  const DEFIS = [
    { ico: "🧱", say: "Construis une tour plus haute que ta main." },
    { ico: "✈️", say: "Plie une feuille pour faire un avion." },
    { ico: "🖍️", say: "Dessine ta famille sur une vraie feuille." },
    { ico: "🏠", say: "Fabrique une cabane avec des coussins." },
    { ico: "📿", say: "Enfile des perles ou des pâtes sur une ficelle." },
    { ico: "🐘", say: "Fais un animal en pâte à modeler." },
    { ico: "🎭", say: "Fabrique un masque avec une feuille." },
    { ico: "🧩", say: "Fais un vrai puzzle jusqu'au dernier morceau." },
    { ico: "🍃", say: "Ramasse trois cailloux et range-les du plus petit au plus grand." },
    { ico: "👟", say: "Mets tes chaussures sans aide." },
    { ico: "🍽️", say: "Aide à mettre la table." },
    { ico: "🤗", say: "Fais un câlin à quelqu'un que tu aimes." },
    { ico: "🎁", say: "Fais un dessin et offre-le à quelqu'un." },
    { ico: "🧸", say: "Prête un jouet à quelqu'un." },
    { ico: "🧹", say: "Range tes jouets avec quelqu'un." },
    { ico: "💬", say: "Demande à quelqu'un ce qu'il a fait aujourd'hui." },
    { ico: "🎲", say: "Joue à un jeu avec quelqu'un, chacun son tour." },
    { ico: "📚", say: "Choisis un livre et regarde-le jusqu'à la dernière page." },
    { ico: "🔢", say: "Compte les chaises de la maison." },
    { ico: "🔤", say: "Cherche la première lettre de ton prénom dans un livre." },
    { ico: "🐞", say: "Va dehors et cherche une petite bête." },
    { ico: "🌤️", say: "Regarde le ciel par la fenêtre et dis le temps qu'il fait." },
    { ico: "🌱", say: "Arrose une plante." },
    { ico: "👂", say: "Ferme les yeux et écoute les bruits autour de toi." },
    { ico: "👑", say: "Fabrique une couronne en papier pour ta tête." },
    { ico: "📚", say: "Fais un chemin de livres debout, puis fais-le tomber." },
    { ico: "💌", say: "Fais une carte pour quelqu'un que tu aimes." },
    { ico: "🌿", say: "Fais un animal avec des feuilles et des cailloux." },
    { ico: "🧦", say: "Fais une marionnette avec une chaussette." },
    { ico: "⛵", say: "Plie une feuille pour faire un bateau qui flotte." },
    { ico: "🥁", say: "Fais un tambour avec une boîte vide." },
    { ico: "🏡", say: "Fais une maison en carton pour ton doudou." },
    { ico: "🔠", say: "Écris ton prénom avec des objets de la maison." },
    { ico: "🌈", say: "Dessine un arc-en-ciel avec tes crayons." },
    { ico: "🌸", say: "Fais une fleur avec des bouts de papier déchiré." },
    { ico: "🚂", say: "Fais un train avec des boîtes qui se suivent." },
    { ico: "🏰", say: "Construis un château avec des boîtes et des rouleaux." },
    { ico: "🌉", say: "Fais un pont avec des livres pour une petite voiture." },
    { ico: "🎈", say: "Dessine un visage sur un ballon." },
    { ico: "🚗", say: "Fais une voiture avec des boîtes en carton." },
    { ico: "🌰", say: "Plante une graine dans un petit pot de terre avec un adulte." },
    { ico: "🍪", say: "Pétris une pâte à biscuits avec un adulte." },
    { ico: "✂️", say: "Découpe un rond, un carré et un triangle dans une feuille." },
    { ico: "👚", say: "Range tes vêtements propres dans ton armoire." },
    { ico: "📦", say: "Fais une boîte-cadeau avec du papier et du scotch." },
    { ico: "🪁", say: "Fabrique un cerf-volant avec du papier et une ficelle." },
    { ico: "🖊️", say: "Dessine avec quelqu'un : chacun fait un trait à son tour." },
    { ico: "🤝", say: "Aide quelqu'un à mettre ses chaussures." },
    { ico: "👏", say: "Tape un rythme avec quelqu'un, et il le répète." },
    { ico: "🧺", say: "Range le linge propre avec quelqu'un, chacun son tour." },
  ];

  let els = {};
  let index = -1; // défi affiché
  let waitTimer = null;
  let camera = false; // lu une fois à l'entrée : vrai = la photo valide le défi
  let ready = false; // sans caméra : ✅ J'ai fini est affiché
  let active = false; // écran ouvert
  let photoUrl = null; // URL de la photo affichée, à révoquer

  function load() {
    const s = KA.ls.get(KEY, {});
    return {
      count: Number(s.count) > 0 ? Math.floor(s.count) : 0,
      done: Array.isArray(s.done) ? s.done : [],
    };
  }

  // Un défi pas encore fait en priorité ; sinon n'importe lequel ; jamais celui qu'on vient de voir
  function pick() {
    const all = DEFIS.map((_, i) => i).filter((i) => i !== index);
    const done = load().done;
    let pool = all.filter((i) => done.indexOf(i) < 0);
    if (!pool.length) pool = all;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function showCount() {
    els.count.textContent = "✅ " + load().count;
  }

  // Affiche le gros emoji du défi, ou les nœuds donnés (photo, ⭐) à sa place
  function showIco(...nodes) {
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    photoUrl = null;
    els.ico.replaceChildren(...(nodes.length ? nodes : [DEFIS[index].ico]));
  }

  // Le bouton vert : 📷 (avec caméra), ⏳ pendant l'attente, ✅ quand c'est fini, ou désactivé après un défi
  function setButton(state) {
    ready = state === "ready";
    els.done.disabled = state === "off";
    els.done.classList.toggle("defis-ready", state === "photo" || ready);
    els.done.textContent = { photo: "📷 Photo", wait: "⏳", ready: "✅ J'ai fini", off: "✅" }[state];
    els.bar.hidden = state !== "wait";
  }

  // Dit le défi (une seule phrase, pour que la voix ne soit pas coupée)
  function speakChallenge() {
    KA.speak(DEFIS[index].say + (camera ? " Quand tu as fini, prends une photo !" : " Quand tu as fini, touche le bouton vert !"));
  }

  // Nouveau défi, à la demande de ➡️ (ou à l'entrée dans l'écran)
  function newChallenge() {
    clearTimeout(waitTimer);
    index = pick();
    els.next.classList.remove("defis-ready");
    showIco();
    els.text.textContent = DEFIS[index].say;
    speakChallenge();
    if (camera) {
      setButton("photo");
      return;
    }
    setButton("wait");
    els.fill.style.setProperty("--wait", api.WAIT_MS + "ms");
    waitTimer = setTimeout(() => {
      waitTimer = null;
      setButton("ready");
      KA.tone(880, 0.3, "sine", 0.3);
    }, api.WAIT_MS);
  }

  // Compte le défi fini ; la photo ou la ⭐ reste affichée jusqu'à ➡️ (qui clignote alors)
  function finish() {
    const s = load();
    if (s.done.indexOf(index) < 0) s.done.push(index);
    s.count += 1;
    KA.ls.set(KEY, s);
    showCount();
    KA.stars.add(1);
    KA.speak("Bravo, tu as fini ! Touche la flèche pour un autre défi.");
    setButton("off");
    els.next.classList.add("defis-ready");
  }

  // Photo (tablette seulement) : rangée dans la Galerie, comme dans js/gallery.js
  // defi = emoji du défi : la photo apparaît aussi dans « Mes trophées » (js/stars.js)
  async function photoDone(f) {
    const defi = DEFIS[index].ico;
    await KA.db.put({ id: KA.db.newId("photo"), kind: "photo", createdAt: Date.now(), name: f.name, blob: f, defi });
    if (!active) return;
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.className = "defis-photo photo-frame";
    img.src = url;
    const star = document.createElement("span");
    star.className = "defis-star";
    star.textContent = "⭐";
    showIco(img, star); // révoque l'ancienne URL : la nouvelle est gardée après
    photoUrl = url;
    finish();
  }

  // ✅ sans caméra, ou 📷 avec caméra
  function onDone() {
    if (camera) els.file.click();
    else if (ready) {
      showIco("⭐");
      finish();
    } else KA.speak("Fais d'abord le défi !");
  }

  const api = (KA.panels.defis = {
    WAIT_MS,
    LIST: DEFIS, // pour les tests
    init(root) {
      els.ico = root.querySelector("#defis-ico");
      els.text = root.querySelector("#defis-text");
      els.next = root.querySelector("#defis-next");
      els.done = root.querySelector("#defis-done");
      els.count = root.querySelector("#defis-count");
      els.bar = root.querySelector("#defis-bar");
      els.fill = root.querySelector("#defis-fill");
      els.file = root.querySelector("#defis-file");
      els.ico.addEventListener("click", speakChallenge);
      els.next.addEventListener("click", newChallenge);
      els.done.addEventListener("click", onDone);
      els.file.addEventListener("change", () => {
        const f = els.file.files && els.file.files[0];
        els.file.value = "";
        if (f) photoDone(f);
      });
    },
    async enter() {
      active = true;
      showCount();
      try {
        camera = await KA.hasCamera();
      } catch (e) {
        camera = false;
      }
      if (active) newChallenge();
    },
    leave() {
      active = false;
      clearTimeout(waitTimer);
      waitTimer = null;
      showIco();
    },
  });
})();

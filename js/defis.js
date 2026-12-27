/* Défis hors écran : la voix propose une chose à faire avec ses mains ou avec les autres.
   L'enfant pose l'appareil, fait le défi, revient et touche ✅ (après une attente) pour gagner une étoile. */
(function () {
  "use strict";

  const KA = window.KA;
  const KEY = "mcm.defis"; // { count: nombre de défis finis, done: index déjà faits }
  const WAIT_MS = 30000; // temps avant que ✅ apparaisse (réduit par le test)
  const NEXT_MS = 2000; // pause après un ✅, puis nouveau défi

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
  ];

  let els = {};
  let index = -1; // défi affiché
  let waitTimer = null;
  let nextTimer = null;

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

  // ✅ caché (sablier non cliquable) pendant l'attente
  function setReady(ready) {
    els.done.disabled = !ready;
    els.done.textContent = ready ? "✅ J'ai fini" : "⏳";
  }

  // Dit le défi (une seule phrase, pour que la voix ne soit pas coupée) et lance l'attente
  function speakChallenge() {
    KA.speak(DEFIS[index].say + " Pose l'appareil et vas-y !");
  }

  function newChallenge() {
    clearTimeout(nextTimer);
    clearTimeout(waitTimer);
    index = pick();
    els.ico.textContent = DEFIS[index].ico;
    els.text.textContent = DEFIS[index].say;
    setReady(false);
    speakChallenge();
    waitTimer = setTimeout(() => {
      waitTimer = null;
      setReady(true);
    }, api.WAIT_MS);
  }

  function finish() {
    if (els.done.disabled) return;
    const s = load();
    if (s.done.indexOf(index) < 0) s.done.push(index);
    s.count += 1;
    KA.ls.set(KEY, s);
    showCount();
    KA.stars.add(1);
    KA.speak("Bravo, tu as fini !");
    setReady(false);
    clearTimeout(nextTimer);
    nextTimer = setTimeout(newChallenge, NEXT_MS);
  }

  // Photo (tablette seulement) : rangée dans la Galerie, comme dans js/gallery.js
  async function savePhoto(f) {
    await KA.db.put({ id: KA.db.newId("photo"), kind: "photo", createdAt: Date.now(), name: f.name, blob: f });
    KA.speak("Photo gardée !");
  }

  async function showPhotoButton() {
    try {
      els.photo.hidden = !(KA.hasCamera ? await KA.hasCamera() : false);
    } catch (e) {
      els.photo.hidden = true;
    }
  }

  const api = (KA.panels.defis = {
    WAIT_MS,
    init(root) {
      els.ico = root.querySelector("#defis-ico");
      els.text = root.querySelector("#defis-text");
      els.next = root.querySelector("#defis-next");
      els.done = root.querySelector("#defis-done");
      els.count = root.querySelector("#defis-count");
      els.photo = root.querySelector("#defis-photo");
      els.file = root.querySelector("#defis-file");
      els.ico.addEventListener("click", speakChallenge);
      els.next.addEventListener("click", newChallenge);
      els.done.addEventListener("click", finish);
      els.photo.addEventListener("click", () => els.file.click());
      els.file.addEventListener("change", () => {
        const f = els.file.files && els.file.files[0];
        els.file.value = "";
        if (f) savePhoto(f);
      });
    },
    enter() {
      showCount();
      showPhotoButton();
      newChallenge();
    },
    leave() {
      clearTimeout(waitTimer);
      clearTimeout(nextTimer);
      waitTimer = null;
      nextTimer = null;
    },
  });
})();

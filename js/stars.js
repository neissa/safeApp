/* Étoiles partagées par tous les jeux. Une bonne réponse = une étoile.
   Tous les 10 étoiles, un autocollant spécial est débloqué (écran « Mes trophées »).
   Le compteur s'affiche dans l'en-tête de l'accueil ; un appui dit combien on en a et ouvre « Mes trophées »,
   qui montre les meilleurs résultats de chaque jeu (lecture seule de leur stockage). */
(function () {
  "use strict";

  const KA = window.KA;
  const KEY = "mcm.stars";
  const STEP = 10; // un autocollant tous les 10 étoiles
  const GOLD = ["🏆", "👑", "🌟", "🦄", "🧜‍♀️", "🐉", "🛸", "🎠", "🦋", "🧁", "🍭", "🌠", "🎆", "💖", "🪅", "🐬", "🌺", "🎻", "🪐", "🏰"];
  const PARTY_MS = 2500;

  function total() {
    const n = Number(KA.ls.get(KEY, 0));
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  }

  // Autocollants débloqués jusqu'ici, dans l'ordre
  function unlocked() {
    return GOLD.slice(0, Math.floor(total() / STEP));
  }

  // Petite fête : un autocollant en très grand, qui grossit, puis la voix le annonce
  function celebrate(sticker) {
    const party = document.createElement("div");
    party.className = "star-party";
    party.setAttribute("role", "status");
    party.setAttribute("aria-label", "Nouvel autocollant");
    const ico = document.createElement("span");
    ico.className = "star-party-ico";
    ico.textContent = sticker;
    party.appendChild(ico);
    document.body.appendChild(party);
    setTimeout(() => party.remove(), PARTY_MS);
    KA.speak("Bravo ! Tu as gagné un nouvel autocollant !");
  }

  // Met à jour le badge de l'accueil (caché tant qu'on n'a aucune étoile)
  function refreshBadge() {
    const badge = document.getElementById("home-stars");
    if (!badge) return;
    const n = total();
    badge.hidden = n === 0;
    badge.textContent = "⭐ " + n;
  }

  // Ajoute n étoiles. Si on passe un multiple de 10, on fête le dernier autocollant débloqué.
  function add(n) {
    const amount = Math.max(0, Math.floor(Number(n) || 0));
    if (!amount) return total();
    const before = total();
    const after = before + amount;
    KA.ls.set(KEY, after);
    refreshBadge();
    const newly = Math.floor(after / STEP) - Math.floor(before / STEP);
    const sticker = GOLD[Math.floor(after / STEP) - 1];
    if (newly > 0 && sticker) celebrate(sticker);
    return after;
  }

  // Appui sur le badge : la voix dit le compte, puis on ouvre « Mes trophées »
  function sayStars() {
    const n = total();
    const words = n === 1 ? "une étoile" : KA.frNumber(n) + " étoiles";
    KA.speak("Tu as " + words + " !");
    KA.showPanel("fame");
  }

  // ---------- Mes trophées ----------
  // Nombre rangé dans le stockage ; absent ou mal formé = 0
  function readNum(v) {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  }

  function listLen(key) {
    const list = KA.ls.get(key, []);
    return Array.isArray(list) ? list.length : 0;
  }

  // « un fini » ou « six finis » ; one et many sont les mots au singulier et au pluriel
  function plur(n, one, many) {
    return n === 1 ? one : KA.frNumber(n) + " " + many;
  }

  // Une carte par activité : emoji, valeur, et la phrase dite au clic
  const CARDS = [
    { ico: "🧩", value: () => listLen("mcm.puzzle.done"), say: (n) => "Puzzle : " + plur(n, "un fini", "finis") },
    { ico: "🖍️", value: () => listLen("mcm.colo.done"), say: (n) => "Coloriage : " + plur(n, "un fini", "finis") },
    { ico: "✍️", value: () => listLen("mcm.tracer.done"), say: (n) => "Lettres tracées : " + KA.frNumber(n) },
    { ico: "🙌", value: () => readNum((KA.ls.get("mcm.defis", {}) || {}).count), say: (n) => "Défis finis : " + KA.frNumber(n) },
    {
      ico: "📖",
      value: () => {
        const all = KA.ls.get("mcm.lecture", {});
        return Object.values(all && typeof all === "object" ? all : {}).reduce((sum, s) => sum + readNum(s), 0);
      },
      say: (n) => "Lecture : " + plur(n, "une étoile", "étoiles"),
    },
    { ico: "🐍", value: () => readNum(KA.settings.get("snakeBest", 0)), say: (n) => "Snake : record " + plur(n, "une pomme", "pommes") },
    {
      ico: "🎹",
      value: () => Math.max(...["simonBest", "simonBest2", "simonBest4"].map((k) => readNum(KA.settings.get(k, 0)))),
      say: (n) => "Piano Simon : record " + plur(n, "une note", "notes"),
    },
    { ico: "🐴", value: () => readNum((KA.ls.get("mcm.cheval", {}) || {}).done), say: (n) => "Cheval : " + plur(n, "un parcours fini", "parcours finis") },
    { ico: "🟡", value: () => readNum((KA.ls.get("mcm.pacman", {}) || {}).done), say: (n) => "Pac-Man : " + plur(n, "un niveau fini", "niveaux finis") },
    { ico: "🗺️", value: () => readNum((KA.ls.get("mcm.labyrinthe", {}) || {}).done), say: (n) => "Labyrinthe : " + plur(n, "un niveau fini", "niveaux finis") },
    { ico: "🃏", value: () => readNum((KA.ls.get("mcm.memory", {}) || {}).done), say: (n) => "Memory : " + plur(n, "un niveau fini", "niveaux finis") },
    { ico: "🔶", value: () => readNum((KA.ls.get("mcm.shapes", {}) || {}).done), say: (n) => "Formes : " + plur(n, "un niveau fini", "niveaux finis") },
    { ico: "🔍", value: () => readNum((KA.ls.get("mcm.intrus", {}) || {}).done), say: (n) => "L'intrus : " + plur(n, "un niveau fini", "niveaux finis") },
  ];

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    e.className = cls;
    e.textContent = text;
    return e;
  }

  // Vignettes et vue en grand de « Mes fabrications » : libérées à chaque redessin et à la sortie
  let makeUrls = [];
  let makeSeq = 0; // change à chaque redessin : une lecture trop lente ne s'affiche pas après coup
  let big = null;

  function freeMakes() {
    makeSeq += 1;
    makeUrls.forEach((u) => URL.revokeObjectURL(u));
    makeUrls = [];
    if (big) big.remove();
    big = null;
  }

  // Vue en grand d'une fabrication ; un clic la ferme
  function showBig(url) {
    if (big) big.remove();
    big = el("div", "fame-big");
    const img = new Image();
    img.src = url;
    img.alt = "Photo d'un défi";
    big.appendChild(img);
    big.addEventListener("click", () => {
      big.remove();
      big = null;
    });
    document.body.appendChild(big);
  }

  // « Mes fabrications » : les 6 dernières photos de défi, l'emoji du défi dans un coin ; rien s'il n'y en a pas
  async function makesRow(main, seq) {
    const picks = (await KA.db.list("photo")).filter((p) => p.defi).slice(-6).reverse();
    if (seq !== makeSeq || !picks.length) return;
    main.appendChild(el("p", "fame-makes-title", "🙌"));
    const row = el("div", "fame-makes");
    picks.forEach((p) => {
      const url = URL.createObjectURL(p.blob);
      makeUrls.push(url);
      const b = el("button", "fame-make");
      b.setAttribute("aria-label", "Photo d'un défi");
      const img = new Image();
      img.src = url;
      img.alt = "Photo d'un défi";
      b.appendChild(img);
      b.appendChild(el("span", "fame-make-ico", p.defi));
      b.addEventListener("click", () => showBig(url));
      row.appendChild(b);
    });
    main.appendChild(row);
  }

  // Reconstruit l'écran à chaque ouverture
  function build() {
    const main = document.getElementById("fame-main");
    if (!main) return;
    freeMakes();
    const seq = makeSeq;
    main.textContent = "";
    const n = total();
    main.appendChild(el("p", "fame-total", "⭐ " + n));

    const stickers = el("div", "fame-stickers");
    unlocked().forEach((s) => stickers.appendChild(el("span", "fame-sticker", s)));
    if (unlocked().length < GOLD.length) {
      stickers.appendChild(el("span", "fame-next", "❔ encore " + (STEP - (n % STEP)) + " ⭐"));
    }
    main.appendChild(stickers);

    const cards = CARDS.map((c) => ({ ico: c.ico, n: c.value(), say: c.say })).filter((c) => c.n > 0);
    if (!cards.length) {
      main.appendChild(el("p", "fame-empty", "🌱"));
      KA.speak("Joue pour gagner des trophées !");
    } else {
      const grid = el("div", "fame-grid");
      cards.forEach((c) => {
        const text = c.say(c.n);
        const b = el("button", "fame-card");
        b.setAttribute("aria-label", text);
        b.appendChild(el("span", "fame-ico", c.ico));
        b.appendChild(el("span", "fame-num", String(c.n)));
        b.addEventListener("click", () => KA.speak(text));
        grid.appendChild(b);
      });
      main.appendChild(grid);
    }
    makesRow(main, seq);
  }

  KA.panels.fame = {
    init() {},
    enter: build,
    leave: freeMakes,
  };

  KA.stars = { add, total, unlocked, GOLD, refresh: refreshBadge };

  document.addEventListener("DOMContentLoaded", () => {
    const badge = document.getElementById("home-stars");
    if (badge) badge.addEventListener("click", sayStars);
    refreshBadge();
  });
})();

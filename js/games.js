/* Deux jeux sans lecture, chacun à six niveaux à finir (une série de bonnes réponses par niveau, une étoile par niveau fini) :
   « Formes » et « L'intrus » (trouve l'image qui n'a rien à faire là ; niveaux 4 à 6 : familles proches).
   Les consignes sont dites à voix haute. */
(function () {
  "use strict";

  const KA = window.KA;

  const shuffle = KA.shuffle;

  // Évite de garder un timer après avoir quitté le panneau
  function makeTimer() {
    const t = { list: [] };
    t.later = (fn, ms) => t.list.push(setTimeout(fn, ms));
    t.clear = () => {
      t.list.forEach(clearTimeout);
      t.list = [];
    };
    return t;
  }

  // Jeux à niveaux (Formes, L'intrus) : avancement { done, sel } dans KA.ls, lecture défensive
  function readLevels(st, key, count) {
    const d = KA.ls.get(key, null);
    const ok = d && typeof d === "object";
    st.done = ok && Number.isInteger(d.done) ? Math.min(Math.max(d.done, 0), count) : 0;
    st.sel = ok && Number.isInteger(d.sel) ? d.sel : 0;
    const valid = st.sel >= 0 && st.sel <= st.done && st.sel < count;
    if (!valid) st.sel = 0;
  }

  function saveLevels(st, key) {
    KA.ls.set(key, { done: st.done, sel: st.sel });
  }

  // Niveau fini : une étoile, le niveau suivant s'ouvre (au dernier, on reste dessus)
  function levelDone(st, key, count) {
    KA.speak("Bravo, tu as fini le niveau !");
    KA.stars && KA.stars.add(1);
    st.done = Math.max(st.done, st.sel + 1);
    st.sel = Math.min(st.sel + 1, count - 1);
    saveLevels(st, key);
  }

  // Rangée de niveaux : ⭐ fini, 🔒 fermé (désactivé), sinon le numéro ; le niveau choisi est actif
  function renderLevelRow(box, st, count, pick) {
    box.textContent = "";
    for (let i = 0; i < count; i++) {
      const b = document.createElement("button");
      const locked = i > st.done;
      const fin = i < st.done;
      b.className = "seg-btn" + (i === st.sel ? " active" : "");
      b.textContent = i + 1 + (fin ? " ⭐" : locked ? " 🔒" : "");
      b.disabled = locked;
      b.setAttribute("aria-label", "Niveau " + (i + 1) + (locked ? ", fermé" : fin ? ", fini" : ""));
      b.addEventListener("click", () => pick(i));
      box.appendChild(b);
    }
  }

  // ---------- Formes ----------
  function starPoints() {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 44 : 20;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      pts.push((50 + r * Math.cos(a)).toFixed(1) + "," + (52 + r * Math.sin(a)).toFixed(1));
    }
    return pts.join(" ");
  }

  const SHAPES = [
    { id: "cercle", name: "le cercle", color: "#e53935", svg: '<circle cx="50" cy="50" r="40"/>' },
    { id: "carre", name: "le carré", color: "#1e88e5", svg: '<rect x="12" y="12" width="76" height="76" rx="6"/>' },
    { id: "triangle", name: "le triangle", color: "#43a047", svg: '<polygon points="50,10 92,88 8,88"/>' },
    { id: "etoile", name: "l'étoile", f: true, color: "#fbc02d", svg: '<polygon points="' + starPoints() + '"/>' },
    { id: "losange", name: "le losange", color: "#8e24aa", svg: '<polygon points="50,6 94,50 50,94 6,50"/>' },
    {
      id: "coeur",
      name: "le cœur",
      color: "#ec407a",
      svg: '<path d="M50 90 C 12 64, 4 38, 20 22 C 34 9, 46 20, 50 32 C 54 20, 66 9, 80 22 C 96 38, 88 64, 50 90 Z"/>',
    },
    { id: "rectangle", name: "le rectangle", color: "#00897b", svg: '<rect x="6" y="28" width="88" height="44" rx="4"/>' },
    { id: "ovale", name: "l'ovale", color: "#ff7043", svg: '<ellipse cx="50" cy="50" rx="46" ry="30"/>' },
    { id: "hexagone", name: "l'hexagone", color: "#3949ab", svg: '<polygon points="25,8 75,8 98,50 75,92 25,92 2,50"/>' },
    {
      id: "croix",
      name: "la croix",
      f: true,
      color: "#6d4c41",
      svg: '<polygon points="36,6 64,6 64,36 94,36 94,64 64,64 64,94 36,94 36,64 6,64 6,36 36,36"/>',
    },
  ];

  // Couleurs nommées du niveau 6 ; m et f donnent l'accord (« le carré bleu », « l'étoile bleue »)
  const COLORS = [
    { hex: "#e53935", m: "rouge", f: "rouge" },
    { hex: "#1e88e5", m: "bleu", f: "bleue" },
    { hex: "#43a047", m: "vert", f: "verte" },
    { hex: "#fbc02d", m: "jaune", f: "jaune" },
  ];

  // Six niveaux, une série de SERIES bonnes réponses chacun. color : « own » couleur propre à la forme,
  // « one » une couleur par question, « mix » forme et couleur ensemble. La disposition des choix est dans css/style.css.
  const SERIES = 5;
  const LEVELS = [
    { choices: 2, pool: SHAPES.slice(0, 3), color: "own" },
    { choices: 3, pool: SHAPES.slice(0, 6), color: "own" },
    { choices: 4, pool: SHAPES, color: "own" },
    { choices: 4, pool: SHAPES, color: "one" },
    { choices: 6, pool: SHAPES, color: "one" },
    { choices: 6, pool: SHAPES, color: "mix" },
  ];
  const LEVEL_WORDS = ["un", "deux", "trois", "quatre", "cinq", "six"];

  const shapes = { active: false, busy: false, target: null, done: 0, sel: 0, streak: 0, timer: makeTimer() };
  let shapesRoot = null;
  let shapesLevels = null;

  function pickOne(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  // Une question : la bonne réponse et les boutons, chacun { s: forme, c: couleur }
  function makeRound(L) {
    if (L.color === "mix") {
      // Bonne réponse, un piège de même forme (autre couleur), un piège de même couleur (autre forme), le reste au hasard
      const t = { s: pickOne(SHAPES), c: pickOne(COLORS) };
      const rest = [];
      SHAPES.forEach((s) => COLORS.forEach((c) => (s !== t.s || c !== t.c) && rest.push({ s, c })));
      const sameShape = pickOne(rest.filter((x) => x.s === t.s));
      const sameColor = pickOne(rest.filter((x) => x.s !== t.s && x.c === t.c));
      const others = shuffle(rest.filter((x) => x !== sameShape && x !== sameColor)).slice(0, L.choices - 3);
      return { target: t, choices: shuffle([t, sameShape, sameColor].concat(others)) };
    }
    const one = pickOne(COLORS).hex;
    const choices = shuffle(L.pool.slice())
      .slice(0, L.choices)
      .map((s) => ({ s, c: { hex: L.color === "own" ? s.color : one } }));
    return { target: pickOne(choices), choices };
  }

  // « le carré rouge », « l'étoile bleue » : l'accord suit le genre de la forme
  function shapeLabel(ch) {
    return ch.c.m ? ch.s.name + " " + (ch.s.f ? ch.c.f : ch.c.m) : ch.s.name;
  }

  function shapesSay() {
    if (shapes.target) KA.speak("Touche " + shapeLabel(shapes.target), { force: false });
  }

  // Cinq ronds : verts pour les bonnes réponses de la série
  function showProgress() {
    shapesRoot.querySelector("#shapes-stars").textContent = "🟢".repeat(shapes.streak) + "⚪".repeat(SERIES - shapes.streak);
  }

  function newShapeRound() {
    shapes.timer.clear();
    shapes.busy = false;
    const L = LEVELS[shapes.sel];
    const round = makeRound(L);
    shapes.target = round.target;
    // La consigne s'écrit aussi à l'écran
    shapesRoot.querySelector("#shapes-help").textContent = "Touche " + shapeLabel(round.target);
    const box = shapesRoot.querySelector("#shapes-choices");
    box.dataset.n = L.choices;
    box.innerHTML = "";
    round.choices.forEach((ch) => {
      const b = document.createElement("button");
      b.className = "shape-btn";
      b.dataset.silent = "";
      b.setAttribute("aria-label", shapeLabel(ch));
      b.innerHTML = '<svg viewBox="0 0 100 100" class="shape-svg" aria-hidden="true" fill="' + ch.c.hex + '">' + ch.s.svg + "</svg>";
      b.addEventListener("click", () => answerShape(ch, b));
      box.appendChild(b);
    });
    shapesSay();
  }

  // Une série recommence à zéro (entrée dans l'écran)
  function startSeries() {
    shapes.streak = 0;
    showProgress();
    newShapeRound();
  }

  function answerShape(ch, btn) {
    if (shapes.busy || !shapes.active) return;
    const t = shapes.target;
    if (ch.s === t.s && ch.c.hex === t.c.hex) {
      shapes.busy = true;
      shapes.streak += 1;
      btn.classList.add("right");
      KA.tone(880, 0.2, "triangle", 0.3);
      showProgress();
      if (shapes.streak < SERIES) {
        KA.speak("Bravo !");
        shapes.timer.later(() => {
          if (shapes.active) newShapeRound();
        }, 1400);
      } else {
        finishLevel();
      }
    } else {
      btn.classList.remove("shake");
      void btn.offsetWidth;
      btn.classList.add("shake");
      KA.tone(220, 0.15, "triangle", 0.2);
      KA.speak("Essaie encore");
    }
  }

  // Niveau fini : une étoile, le niveau suivant s'ouvre et se choisit (au dernier, on reste dessus)
  function finishLevel() {
    levelDone(shapes, "mcm.shapes", LEVELS.length);
    renderLevelRow(shapesLevels, shapes, LEVELS.length, chooseLevel);
    shapes.timer.later(() => {
      if (shapes.active) startSeries();
    }, 2000);
  }

  // Choisir un niveau recommence une série ; la consigne attend que « Niveau … » soit dit
  function chooseLevel(i) {
    shapes.sel = i;
    saveLevels(shapes, "mcm.shapes");
    renderLevelRow(shapesLevels, shapes, LEVELS.length, chooseLevel);
    shapes.timer.clear();
    shapes.busy = true;
    shapes.streak = 0;
    showProgress();
    KA.speak("Niveau " + LEVEL_WORDS[i]);
    shapes.timer.later(() => {
      if (shapes.active) newShapeRound();
    }, 1500);
  }

  KA.panels.shapes = {
    SERIES,
    LEVELS, // exposés pour les tests
    init(root) {
      shapesRoot = root;
      shapesLevels = root.querySelector("#shapes-levels");
      root.querySelector("#shapes-say").addEventListener("click", shapesSay);
      readLevels(shapes, "mcm.shapes", LEVELS.length);
      renderLevelRow(shapesLevels, shapes, LEVELS.length, chooseLevel);
    },
    enter() {
      shapes.active = true;
      startSeries();
    },
    leave() {
      shapes.active = false;
      shapes.timer.clear();
    },
  };

  // ---------- L'intrus ----------
  // Familles faciles (très différentes entre elles)
  const CATEGORIES = [
    ["🐶", "🐱", "🐸", "🦊", "🐼", "🐵", "🦁", "🐷"],
    ["🍎", "🍌", "🍇", "🍓", "🍉", "🍒", "🍑", "🍍"],
    ["🚗", "🚌", "🚲", "🚂", "🚜", "🛵"],
    ["🥕", "🥦", "🌽", "🍅", "🥔", "🍆", "🥒", "🧅"],
    ["👕", "👖", "👗", "🧦", "🧤", "🧢", "👟", "🧣"],
  ];
  // Paires de familles proches : la question prend sa famille principale et son intrus dans la même paire
  const PAIRS = [
    [
      ["🐄", "🐖", "🐑", "🐓", "🐎", "🐐", "🦆", "🐇"],
      ["🦁", "🐯", "🐘", "🦒", "🦓", "🐒", "🐻", "🦊"],
    ],
    [CATEGORIES[1], CATEGORIES[3]],
    [
      ["🚗", "🚌", "🚲", "🚂", "🚜", "🛵", "🚚", "🚓"],
      ["✈️", "🚁", "🚀", "⛵", "🚢", "🎈", "🛶", "🪂"],
    ],
    [
      ["🐟", "🐬", "🐳", "🦈", "🐙", "🦀", "🐠", "🦞"],
      ["🐦", "🦅", "🦉", "🦆", "🦜", "🦋", "🐝", "🕊️"],
    ],
    [
      ["🍰", "🍩", "🍪", "🍫", "🍭", "🧁", "🍦", "🍬"],
      ["🍕", "🍔", "🌭", "🍟", "🥪", "🧀", "🥨", "🌮"],
    ],
    [
      ["🎸", "🥁", "🎹", "🎺", "🎻", "🪗", "🎷", "🪘"],
      ["⚽", "🏀", "🎾", "🏐", "🏓", "🏸", "🥊", "⛸️"],
    ],
  ];

  // Six niveaux : n images, n - 1 de la famille principale et 1 intruse ; pair : familles proches (PAIRS)
  const INTRUS_LEVELS = [{ n: 3 }, { n: 4 }, { n: 6 }, { n: 4, pair: true }, { n: 6, pair: true }, { n: 9, pair: true }];
  const INTRUS_KEY = "mcm.intrus";

  // Une question : la famille principale et celle de l'intrus, qui ne se mélangent jamais avec un même emoji
  function makeIntrusRound(L) {
    let main, other;
    if (L.pair) {
      const p = pickOne(PAIRS);
      [main, other] = Math.random() < 0.5 ? p : [p[1], p[0]];
    } else {
      [main, other] = shuffle(CATEGORIES.slice());
    }
    const picked = shuffle(main.slice()).slice(0, L.n - 1);
    const oddOne = pickOne(other.filter((e) => !picked.includes(e)));
    return shuffle(picked.map((e) => ({ emoji: e, odd: false })).concat([{ emoji: oddOne, odd: true }]));
  }

  const intrus = { active: false, busy: false, items: [], done: 0, sel: 0, streak: 0, timer: makeTimer() };
  let intrusRoot = null;
  let intrusLevels = null;

  function intrusSay() {
    KA.speak("Trouve l'intrus");
  }

  // Cinq ronds : verts pour les bonnes réponses de la série
  function showIntrusProgress() {
    intrusRoot.querySelector("#intrus-stars").textContent = "🟢".repeat(intrus.streak) + "⚪".repeat(SERIES - intrus.streak);
  }

  function newIntrusRound() {
    intrus.timer.clear();
    intrus.busy = false;
    const L = INTRUS_LEVELS[intrus.sel];
    intrus.items = makeIntrusRound(L);
    const grid = intrusRoot.querySelector("#intrus-grid");
    grid.dataset.n = L.n;
    grid.innerHTML = "";
    intrus.items.forEach((it) => {
      const b = document.createElement("button");
      b.className = "intrus-item";
      b.dataset.silent = "";
      b.textContent = it.emoji;
      b.setAttribute("aria-label", "Image");
      b.addEventListener("click", () => answerIntrus(it, b));
      grid.appendChild(b);
    });
    intrusSay();
  }

  // Une série recommence à zéro (entrée dans l'écran)
  function startIntrusSeries() {
    intrus.streak = 0;
    showIntrusProgress();
    newIntrusRound();
  }

  function answerIntrus(it, btn) {
    if (intrus.busy || !intrus.active) return;
    if (it.odd) {
      intrus.busy = true;
      intrus.streak += 1;
      btn.classList.add("right");
      KA.tone(880, 0.2, "triangle", 0.3);
      showIntrusProgress();
      if (intrus.streak < SERIES) {
        KA.speak("Bravo !");
        intrus.timer.later(() => {
          if (intrus.active) newIntrusRound();
        }, 1400);
      } else {
        finishIntrusLevel();
      }
    } else {
      btn.classList.remove("shake");
      void btn.offsetWidth;
      btn.classList.add("shake");
      KA.tone(220, 0.15, "triangle", 0.2);
      KA.speak("Essaie encore");
    }
  }

  // Niveau fini : une étoile, le niveau suivant s'ouvre et se choisit (au dernier, on reste dessus)
  function finishIntrusLevel() {
    levelDone(intrus, INTRUS_KEY, INTRUS_LEVELS.length);
    renderLevelRow(intrusLevels, intrus, INTRUS_LEVELS.length, chooseIntrusLevel);
    intrus.timer.later(() => {
      if (intrus.active) startIntrusSeries();
    }, 2000);
  }

  // Choisir un niveau recommence une série ; la consigne attend que « Niveau … » soit dit
  function chooseIntrusLevel(i) {
    intrus.sel = i;
    saveLevels(intrus, INTRUS_KEY);
    renderLevelRow(intrusLevels, intrus, INTRUS_LEVELS.length, chooseIntrusLevel);
    intrus.timer.clear();
    intrus.busy = true;
    intrus.streak = 0;
    showIntrusProgress();
    KA.speak("Niveau " + LEVEL_WORDS[i]);
    intrus.timer.later(() => {
      if (intrus.active) newIntrusRound();
    }, 1500);
  }

  KA.panels.intrus = {
    LEVELS: INTRUS_LEVELS, // exposés pour les tests
    PAIRS,
    CATEGORIES,
    makeRound: makeIntrusRound,
    oddIndex: () => intrus.items.findIndex((it) => it.odd),
    init(root) {
      intrusRoot = root;
      intrusLevels = root.querySelector("#intrus-levels");
      root.querySelector("#intrus-say").addEventListener("click", intrusSay);
      readLevels(intrus, INTRUS_KEY, INTRUS_LEVELS.length);
      renderLevelRow(intrusLevels, intrus, INTRUS_LEVELS.length, chooseIntrusLevel);
    },
    enter() {
      intrus.active = true;
      startIntrusSeries();
    },
    leave() {
      intrus.active = false;
      intrus.timer.clear();
    },
  };
})();

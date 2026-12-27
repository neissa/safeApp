/* Deux jeux sans lecture : « Formes » (six niveaux à finir : une série de bonnes réponses par niveau, une étoile par niveau fini)
   et « L'intrus » (trouve l'image qui n'a rien à faire là, une étoile par bonne réponse).
   Les consignes sont dites à voix haute. */
(function () {
  "use strict";

  const KA = window.KA;

  const shuffle = KA.shuffle;

  function starText(n) {
    if (!n) return "Trouve la bonne réponse pour gagner une étoile";
    const shown = Math.min(n, 20);
    return "⭐".repeat(shown) + (n > 20 ? " +" + (n - 20) : "");
  }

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
    KA.speak("Bravo, tu as fini le niveau !");
    KA.stars && KA.stars.add(1);
    shapes.done = Math.max(shapes.done, shapes.sel + 1);
    shapes.sel = Math.min(shapes.sel + 1, LEVELS.length - 1);
    saveShapes();
    renderLevels();
    shapes.timer.later(() => {
      if (shapes.active) startSeries();
    }, 2000);
  }

  function readShapes() {
    const d = KA.ls.get("mcm.shapes", null);
    const ok = d && typeof d === "object";
    shapes.done = ok && Number.isInteger(d.done) ? Math.min(Math.max(d.done, 0), LEVELS.length) : 0;
    shapes.sel = ok && Number.isInteger(d.sel) ? d.sel : 0;
    const valid = shapes.sel >= 0 && shapes.sel <= shapes.done && shapes.sel < LEVELS.length;
    if (!valid) shapes.sel = 0;
  }

  function saveShapes() {
    KA.ls.set("mcm.shapes", { done: shapes.done, sel: shapes.sel });
  }

  // Niveaux : ⭐ fini, 🔒 fermé (désactivé), sinon le numéro ; le niveau choisi est actif
  function renderLevels() {
    shapesLevels.textContent = "";
    LEVELS.forEach((_, i) => {
      const b = document.createElement("button");
      const locked = i > shapes.done;
      const fin = i < shapes.done;
      b.className = "seg-btn" + (i === shapes.sel ? " active" : "");
      b.textContent = i + 1 + (fin ? " ⭐" : locked ? " 🔒" : "");
      b.disabled = locked;
      b.setAttribute("aria-label", "Niveau " + (i + 1) + (locked ? ", fermé" : fin ? ", fini" : ""));
      b.addEventListener("click", () => chooseLevel(i));
      shapesLevels.appendChild(b);
    });
  }

  // Choisir un niveau recommence une série ; la consigne attend que « Niveau … » soit dit
  function chooseLevel(i) {
    shapes.sel = i;
    saveShapes();
    renderLevels();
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
      readShapes();
      renderLevels();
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
  const CATEGORIES = [
    ["🐶", "🐱", "🐸", "🦊", "🐼", "🐵", "🦁", "🐷"],
    ["🍎", "🍌", "🍇", "🍓", "🍉", "🍒"],
    ["🚗", "🚌", "🚲", "🚂", "🚜", "🛵"],
    ["🥕", "🥦", "🌽", "🍅", "🥔", "🍆"],
  ];

  const intrus = { active: false, busy: false, items: [], stars: 0, timer: makeTimer() };
  let intrusRoot = null;

  function intrusSay() {
    KA.speak("Trouve l'intrus");
  }

  function newIntrusRound() {
    intrus.timer.clear();
    intrus.busy = false;
    const cats = shuffle(CATEGORIES.slice());
    const main = shuffle(cats[0].slice()).slice(0, 3);
    const odd = shuffle(cats[1].slice())[0];
    intrus.items = shuffle(main.map((e) => ({ emoji: e, odd: false })).concat([{ emoji: odd, odd: true }]));
    const grid = intrusRoot.querySelector("#intrus-grid");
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
    intrusRoot.querySelector("#intrus-stars").textContent = starText(intrus.stars);
    intrusSay();
  }

  function answerIntrus(it, btn) {
    if (intrus.busy || !intrus.active) return;
    if (it.odd) {
      intrus.busy = true;
      intrus.stars += 1;
      btn.classList.add("right");
      KA.tone(880, 0.2, "triangle", 0.3);
      KA.speak("Bravo !");
      KA.stars && KA.stars.add(1);
      intrusRoot.querySelector("#intrus-stars").textContent = starText(intrus.stars);
      intrus.timer.later(() => {
        if (intrus.active) newIntrusRound();
      }, 1400);
    } else {
      btn.classList.remove("shake");
      void btn.offsetWidth;
      btn.classList.add("shake");
      KA.tone(220, 0.15, "triangle", 0.2);
      KA.speak("Essaie encore");
    }
  }

  KA.panels.intrus = {
    init(root) {
      intrusRoot = root;
      root.querySelector("#intrus-say").addEventListener("click", intrusSay);
    },
    enter() {
      intrus.active = true;
      newIntrusRound();
    },
    leave() {
      intrus.active = false;
      intrus.timer.clear();
    },
  };
})();

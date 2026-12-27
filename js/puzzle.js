/* Panneau Puzzle : une grande image (un emoji sur fond coloré) coupée en morceaux, mélangés.
   On touche une case, puis une autre : les deux morceaux échangent leur place.
   Quatre niveaux (2 × 2 à 5 × 5). Le niveau suivant s'ouvre quand un puzzle du niveau est réussi ;
   l'ouverture se déduit de « mcm.puzzle.done », sans stockage propre. Le puzzle est fini quand l'image est reconstituée. */
(function () {
  "use strict";

  const KA = window.KA;
  const SCENES = [
    { ico: "🦁", bg: "#ffe082" },
    { ico: "🚀", bg: "#b3e5fc" },
    { ico: "🏰", bg: "#d1c4e9" },
    { ico: "🦋", bg: "#c8e6c9" },
    { ico: "🐠", bg: "#b2ebf2" },
    { ico: "🍉", bg: "#ffcdd2" },
    { ico: "🌈", bg: "#fff9c4" },
    { ico: "🐸", bg: "#dcedc8" },
  ];
  const LEVELS = [2, 3, 4, 5]; // côté du puzzle en morceaux, niveaux 1 à 4
  const WORDS = ["un", "deux", "trois", "quatre"];
  const DONE_KEY = "mcm.puzzle.done"; // liste de « taille:index de scène » réussis
  const SEL_KEY = "mcm.puzzle.sel"; // niveau choisi (index)

  let board = null;
  let msgEl = null;
  let levelBox = null;
  let scenesBox = null;
  let sizeIndex = 0;
  let n = 2;
  let sceneIndex = 0;
  let scene = null;
  let order = []; // order[slot] = numéro du morceau placé dans cette case
  let sel = null; // case choisie en premier
  let won = false; // partie réussie : plus d'échanges, une seule étoile

  const shuffle = KA.shuffle;

  function isSolved() {
    return order.every((p, i) => p === i);
  }

  function isDone(index) {
    return KA.ls.get(DONE_KEY, []).includes(n + ":" + index);
  }

  function markDone() {
    const list = KA.ls.get(DONE_KEY, []);
    if (!list.includes(n + ":" + sceneIndex)) {
      list.push(n + ":" + sceneIndex);
      KA.ls.set(DONE_KEY, list);
    }
  }

  // Un niveau est fini si un puzzle de sa taille est réussi ; le suivant s'ouvre alors
  function levelDone(i) {
    return KA.ls.get(DONE_KEY, []).some((s) => s.split(":")[0] === String(LEVELS[i]));
  }

  function isOpen(i) {
    return i === 0 || levelDone(i - 1);
  }

  // Lecture défensive : absent, mal formé ou niveau fermé = niveau 1
  function readSel() {
    const s = KA.ls.get(SEL_KEY, 0);
    return Number.isInteger(s) && s >= 0 && s < LEVELS.length && isOpen(s) ? s : 0;
  }

  // Image au hasard, de préférence parmi celles pas encore réussies pour cette taille
  function randomScene() {
    const all = SCENES.map((_, i) => i);
    const left = all.filter((i) => !isDone(i));
    const pool = left.length ? left : all;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  // La rangée des images : celle en cours est entourée, celles réussies ont une coche
  function renderScenes() {
    scenesBox.innerHTML = "";
    SCENES.forEach((s, i) => {
      const b = document.createElement("button");
      b.className = "pz-pick" + (i === sceneIndex ? " cur" : "");
      b.style.background = s.bg;
      b.setAttribute("aria-label", "Image " + (i + 1));
      b.textContent = s.ico;
      if (isDone(i)) {
        const ok = document.createElement("span");
        ok.className = "pz-ok";
        ok.textContent = "✅";
        b.appendChild(ok);
      }
      b.addEventListener("click", () => newGame(i));
      scenesBox.appendChild(b);
    });
  }

  function render() {
    board.innerHTML = "";
    board.style.setProperty("--n", n);
    board.style.background = scene.bg;
    order.forEach((p, slot) => {
      const b = document.createElement("button");
      b.className = "pz-slot" + (sel === slot ? " sel" : "");
      b.style.setProperty("--c", p % n);
      b.style.setProperty("--r", Math.floor(p / n));
      b.setAttribute("aria-label", "Morceau " + (slot + 1));
      const span = document.createElement("span");
      span.textContent = scene.ico;
      b.appendChild(span);
      b.addEventListener("click", () => tap(slot));
      board.appendChild(b);
    });
  }

  function tap(slot) {
    if (won) return;
    if (sel === null) {
      sel = slot;
    } else if (sel === slot) {
      sel = null;
    } else {
      const tmp = order[sel];
      order[sel] = order[slot];
      order[slot] = tmp;
      sel = null;
    }
    render();
    if (isSolved()) {
      won = true;
      const opens = sizeIndex + 1 < LEVELS.length && !isOpen(sizeIndex + 1); // ce puzzle ouvre le niveau suivant
      markDone();
      KA.stars.add(1);
      msgEl.textContent = "🎉 Bravo, l'image est complète !";
      KA.speak(opens ? "Bravo, tu as réussi le puzzle ! Le niveau suivant est ouvert !" : "Bravo, tu as réussi le puzzle !");
      renderLevels();
      renderScenes();
    } else {
      msgEl.textContent = sel === null ? "Touche deux morceaux pour les échanger" : "Touche un autre morceau";
    }
  }

  // index : image choisie dans la rangée ; sans index, une image au hasard
  function newGame(index) {
    n = LEVELS[sizeIndex];
    sceneIndex = typeof index === "number" ? index : randomScene();
    scene = SCENES[sceneIndex];
    won = false;
    order = [];
    for (let i = 0; i < n * n; i++) order.push(i);
    // Jamais déjà réussi au départ
    do {
      shuffle(order);
    } while (isSolved());
    sel = null;
    msgEl.textContent = "Touche deux morceaux pour les échanger";
    render();
    renderScenes();
  }

  // Rangée des niveaux : fermé = 🔒 (bouton désactivé), fini = ⭐
  function renderLevels() {
    levelBox.textContent = "";
    LEVELS.forEach((_, i) => {
      const locked = !isOpen(i);
      const fin = levelDone(i);
      const b = document.createElement("button");
      b.className = "seg-btn" + (i === sizeIndex ? " active" : "");
      b.textContent = i + 1 + (fin ? " ⭐" : locked ? " 🔒" : "");
      b.disabled = locked;
      b.setAttribute("aria-label", "Niveau " + (i + 1) + (locked ? ", fermé" : fin ? ", fini" : ""));
      b.addEventListener("click", () => choose(i));
      levelBox.appendChild(b);
    });
  }

  // Choisir un niveau arrête le puzzle en cours et en prépare un nouveau
  function choose(i) {
    sizeIndex = i;
    KA.ls.set(SEL_KEY, i);
    KA.speak("Niveau " + WORDS[i]);
    renderLevels();
    newGame();
  }

  KA.panels.puzzle = {
    LEVELS, // exposé pour les tests
    init(root) {
      board = root.querySelector("#puzzle-board");
      msgEl = root.querySelector("#puzzle-msg");
      levelBox = root.querySelector("#puzzle-levels");
      scenesBox = root.querySelector("#puzzle-scenes");
      root.querySelector("#puzzle-new").addEventListener("click", () => newGame());
      sizeIndex = readSel();
      renderLevels();
      newGame();
    },
  };
})();

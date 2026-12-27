/* Panneau Labyrinthe : guider le petit poussin 🐣 jusqu'au drapeau 🏁.
   Six NIVEAUX (labyrinthes de 4 × 4 à 11 × 11) : le niveau suivant se débloque en finissant le précédent.
   On se déplace avec les quatre flèches à l'écran (ou les flèches du clavier).
   Le labyrinthe est créé au hasard, et il y a toujours une sortie. */
(function () {
  "use strict";

  const KA = window.KA;
  const LEVELS = [4, 5, 6, 7, 9, 11]; // côté du labyrinthe en cases, niveaux 1 à 6
  const WORDS = ["un", "deux", "trois", "quatre", "cinq", "six"];
  const STORE = "mcm.labyrinthe";
  const DIRS = {
    N: { dx: 0, dy: -1, opp: "S" },
    S: { dx: 0, dy: 1, opp: "N" },
    E: { dx: 1, dy: 0, opp: "W" },
    W: { dx: -1, dy: 0, opp: "E" },
  };

  let board = null;
  let msgEl = null;
  let levelBox = null;
  let done = 0; // nombre de niveaux finis (0 à LEVELS.length)
  let sel = 0; // index du niveau choisi (0 à LEVELS.length - 1)
  let n = LEVELS[0];
  let cells = []; // cells[y * n + x] = { walls: { N, S, E, W } }
  let pos = { x: 0, y: 0 };
  let winTimer = null;
  let active = false;

  function generate() {
    cells = [];
    for (let i = 0; i < n * n; i++) {
      cells.push({ walls: { N: true, S: true, E: true, W: true }, seen: false });
    }
    // Parcours en profondeur avec retour arrière : un seul chemin par case, sans zone isolée
    const stack = [{ x: 0, y: 0 }];
    cells[0].seen = true;
    while (stack.length) {
      const cur = stack[stack.length - 1];
      const free = Object.keys(DIRS).filter((d) => {
        const nx = cur.x + DIRS[d].dx;
        const ny = cur.y + DIRS[d].dy;
        return nx >= 0 && ny >= 0 && nx < n && ny < n && !cells[ny * n + nx].seen;
      });
      if (!free.length) {
        stack.pop();
        continue;
      }
      const d = free[Math.floor(Math.random() * free.length)];
      const nx = cur.x + DIRS[d].dx;
      const ny = cur.y + DIRS[d].dy;
      cells[cur.y * n + cur.x].walls[d] = false;
      cells[ny * n + nx].walls[DIRS[d].opp] = false;
      cells[ny * n + nx].seen = true;
      stack.push({ x: nx, y: ny });
    }
    pos = { x: 0, y: 0 };
  }

  function render() {
    board.innerHTML = "";
    board.style.setProperty("--n", n);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const c = cells[y * n + x];
        const div = document.createElement("div");
        // Un seul trait par mur : le haut et la gauche de chaque case, plus les bords du bas et de droite
        let cls = "lab-cell";
        if (c.walls.N) cls += " lw-t";
        if (c.walls.W) cls += " lw-l";
        if (y === n - 1 && c.walls.S) cls += " lw-b";
        if (x === n - 1 && c.walls.E) cls += " lw-r";
        div.className = cls;
        if (x === pos.x && y === pos.y) div.textContent = "🐣";
        else if (x === n - 1 && y === n - 1) div.textContent = "🏁";
        board.appendChild(div);
      }
    }
  }

  function move(dir) {
    if (!active || winTimer) return;
    const c = cells[pos.y * n + pos.x];
    if (c.walls[dir]) {
      KA.tone(180, 0.1, "triangle", 0.15);
      return;
    }
    pos = { x: pos.x + DIRS[dir].dx, y: pos.y + DIRS[dir].dy };
    render();
    if (pos.x === n - 1 && pos.y === n - 1) {
      // Niveau suivant débloqué et choisi ; au dernier niveau on reste dessus
      done = Math.max(done, sel + 1);
      if (sel < LEVELS.length - 1) sel += 1;
      save();
      renderLevels();
      msgEl.textContent = "🎉 Bravo, tu as trouvé la sortie !";
      KA.speak("Bravo, tu as trouvé la sortie !");
      KA.stars && KA.stars.add(1);
      winTimer = setTimeout(() => {
        winTimer = null;
        if (active) newGame();
      }, 2200);
    }
  }

  function newGame() {
    clearTimeout(winTimer);
    winTimer = null;
    n = LEVELS[sel];
    generate();
    msgEl.textContent = "Aide le poussin à trouver le drapeau";
    render();
  }

  // Stockage lu sans risque : absent ou mal formé = niveau 1
  function readData() {
    const d = KA.ls.get(STORE, null);
    const ok = d && typeof d === "object";
    done = ok && Number.isInteger(d.done) ? Math.min(Math.max(d.done, 0), LEVELS.length) : 0;
    sel = ok ? d.sel : 0;
    const valid = Number.isInteger(sel) && sel >= 0 && sel <= done && sel < LEVELS.length;
    if (!valid) sel = 0;
  }

  function save() {
    KA.ls.set(STORE, { done, sel });
  }

  // Niveaux : ⭐ fini, 🔒 fermé (désactivé), sinon le numéro ; le niveau choisi est actif
  function renderLevels() {
    levelBox.textContent = "";
    LEVELS.forEach((_, i) => {
      const b = document.createElement("button");
      const locked = i > done;
      const fin = i < done;
      b.className = "seg-btn" + (i === sel ? " active" : "");
      b.textContent = i + 1 + (fin ? " ⭐" : locked ? " 🔒" : "");
      b.disabled = locked;
      b.setAttribute("aria-label", "Niveau " + (i + 1) + (locked ? ", fermé" : fin ? ", fini" : ""));
      b.addEventListener("click", () => choose(i));
      levelBox.appendChild(b);
    });
  }

  // Choisir un niveau arrête le labyrinthe en cours et en prépare un nouveau
  function choose(i) {
    sel = i;
    save();
    KA.speak("Niveau " + WORDS[i]);
    newGame();
    renderLevels();
  }

  const PAD_DIRS = { up: "N", down: "S", left: "W", right: "E" }; // directions de js/pad.js

  KA.panels.labyrinthe = {
    LEVELS, // exposé pour les tests
    init(root) {
      board = root.querySelector("#lab-board");
      msgEl = root.querySelector("#lab-msg");
      levelBox = root.querySelector("#lab-levels");
      // Croix de direction, flèches du clavier et glissement du doigt sur le plateau (js/pad.js)
      KA.pad(root, (d) => move(PAD_DIRS[d]), { swipe: board });
      root.querySelector("#lab-new").addEventListener("click", newGame);
      readData();
      renderLevels();
      newGame();
    },
    enter() {
      active = true;
    },
    leave() {
      active = false;
      clearTimeout(winTimer);
      winTimer = null;
    },
  };
})();

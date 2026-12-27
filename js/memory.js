/* Panneau Memory : retourner deux cartes à la fois et trouver les paires identiques.
   Quatre niveaux, en colonnes × lignes : 3×2, 4×4, 5×4, 6×6. Toutes les cartes vont par paire. */
(function () {
  "use strict";

  const KA = window.KA;
  const LEVELS = [
    { cols: 3, rows: 2 },
    { cols: 4, rows: 4 },
    { cols: 5, rows: 4 },
    { cols: 6, rows: 6 },
  ];
  const DEFAULT_LEVEL = 1; // 4 × 4
  const EMOJIS = [
    "🐶", "🐱", "🐸", "🦊", "🐼", "🐵", "🦁", "🐷", "🐮", "🐰",
    "🐻", "🐨", "🐯", "🐙", "🐠", "🦋", "🐝", "🐞", "🦄",
  ];

  let board = null;
  let movesEl = null;
  let msgEl = null;
  let levelBox = null;
  let levelIndex = DEFAULT_LEVEL;
  let cards = [];
  let first = null; // index de la première carte retournée
  let lock = false; // vrai pendant la vérification d'une paire
  let moves = 0;
  let matched = 0;
  let gen = 0; // numéro de partie : un retournement en attente d'une ancienne partie est ignoré
  let twoPlayers = false;
  let playersBtn = null;
  let turn = 0; // deux joueurs : 0 = rouge, 1 = bleu
  let scores = [0, 0];

  const shuffle = KA.shuffle;

  function render() {
    board.classList.toggle("turn-red", twoPlayers && turn === 0);
    board.classList.toggle("turn-blue", twoPlayers && turn === 1);
    board.innerHTML = "";
    cards.forEach((c, i) => {
      const b = document.createElement("button");
      const up = c.flipped || c.matched;
      b.className = "card" + (up ? " up" : "") + (c.matched ? " matched" : "");
      b.textContent = up ? c.emoji : "❔";
      b.dataset.silent = "";
      b.setAttribute("aria-label", up ? "Carte retournée" : "Carte cachée");
      b.addEventListener("click", () => flip(i));
      board.appendChild(b);
    });
    if (twoPlayers) {
      movesEl.innerHTML = ["🔴", "🔵"]
        .map((c, p) => '<span class="memory-score' + (p === turn ? " on" : "") + '">' + c + " " + scores[p] + "</span>")
        .join("");
    } else {
      movesEl.textContent = "Coups : " + moves;
    }
  }

  function checkWin() {
    if (matched === cards.length) {
      if (twoPlayers) {
        const win = scores[0] === scores[1] ? "Égalité, bravo à tous les deux !" : scores[0] > scores[1] ? "Le rouge a gagné !" : "Le bleu a gagné !";
        msgEl.textContent = "🎉 " + win;
        KA.speak(win);
      } else {
        msgEl.textContent = "🎉 Bravo, tu as tout trouvé en " + moves + " coups !";
        KA.speak("Bravo, tu as gagné !");
      }
      KA.stars && KA.stars.add(1);
    }
  }

  function newGame() {
    gen += 1;
    turn = 0;
    scores = [0, 0];
    const level = LEVELS[levelIndex];
    const pairs = (level.cols * level.rows) / 2;
    const deck = [];
    shuffle(EMOJIS.slice())
      .slice(0, pairs)
      .forEach((e) => {
        deck.push({ emoji: e });
        deck.push({ emoji: e });
      });
    cards = shuffle(deck).map((c) => Object.assign({ flipped: false, matched: false }, c));
    first = null;
    lock = false;
    moves = 0;
    matched = 0;
    msgEl.textContent = "";
    board.style.setProperty("--cols", level.cols);
    board.style.setProperty("--rows", level.rows);
    render();
  }

  function flip(i) {
    const c = cards[i];
    if (lock || c.flipped || c.matched) return;

    c.flipped = true;
    KA.tone(660, 0.12, "sine", 0.2);

    if (first === null) {
      first = i;
      render();
      return;
    }

    const a = cards[first];
    const second = i;
    moves += 1;
    render();
    lock = true;

    if (a.emoji === c.emoji) {
      a.matched = true;
      c.matched = true;
      matched += 2;
      first = null;
      lock = false;
      if (twoPlayers) scores[turn] += 1; // une paire : le joueur rejoue
      KA.tone(880, 0.25, "triangle", 0.3);
      KA.speak("Bravo !");
      render();
      checkWin();
    } else {
      KA.tone(220, 0.15, "triangle", 0.2);
      const g = gen;
      setTimeout(() => {
        if (g !== gen) return; // partie changée entre-temps
        a.flipped = false;
        cards[second].flipped = false;
        first = null;
        lock = false;
        if (twoPlayers) {
          turn = 1 - turn;
          KA.speak(turn === 0 ? "Au rouge !" : "Au bleu !");
        }
        render();
      }, 900);
    }
  }

  function showPlayers() {
    const label = twoPlayers ? "Deux joueurs" : "Un joueur";
    playersBtn.textContent = twoPlayers ? "👥" : "👤";
    playersBtn.setAttribute("aria-label", label);
    playersBtn.dataset.say = label;
  }

  function setLevel(index) {
    levelIndex = index;
    levelBox.querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", Number(b.dataset.level) === index));
    newGame();
  }

  KA.panels.memory = {
    init(root) {
      board = root.querySelector("#memory-grid");
      movesEl = root.querySelector("#memory-moves");
      msgEl = root.querySelector("#memory-msg");
      levelBox = root.querySelector("#memory-levels");

      LEVELS.forEach((level, index) => {
        const b = document.createElement("button");
        b.className = "seg-btn";
        b.dataset.level = index;
        b.textContent = level.cols + " × " + level.rows;
        b.setAttribute("aria-label", "Niveau " + level.cols + " colonnes par " + level.rows + " lignes");
        b.addEventListener("click", () => setLevel(index));
        levelBox.appendChild(b);
      });
      root.querySelector("#memory-new").addEventListener("click", newGame);

      playersBtn = root.querySelector("#memory-players");
      twoPlayers = KA.ls.get("mcm.memory.players", 1) === 2;
      showPlayers();
      playersBtn.addEventListener("click", () => {
        twoPlayers = !twoPlayers;
        KA.ls.set("mcm.memory.players", twoPlayers ? 2 : 1);
        showPlayers();
        KA.speak(playersBtn.dataset.say);
        newGame();
      });
      setLevel(levelIndex);
    },
  };
})();

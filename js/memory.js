/* Panneau Memory : retourner deux cartes à la fois et trouver les paires identiques.
   Six NIVEAUX, en colonnes × lignes, du plus facile au plus dur : le niveau suivant se débloque
   en finissant le précédent (même système que le Labyrinthe). Toutes les cartes vont par paire. */
(function () {
  "use strict";

  const KA = window.KA;
  const LEVELS = [
    { cols: 2, rows: 2 },
    { cols: 3, rows: 2 },
    { cols: 4, rows: 3 },
    { cols: 4, rows: 4 },
    { cols: 5, rows: 4 },
    { cols: 6, rows: 6 },
  ];
  const WORDS = ["un", "deux", "trois", "quatre", "cinq", "six"];
  const STORE = "mcm.memory";
  const NEXT_MS = 3000; // délai avant la partie suivante, au niveau choisi
  const EMOJIS = [
    "🐶", "🐱", "🐸", "🦊", "🐼", "🐵", "🦁", "🐷", "🐮", "🐰",
    "🐻", "🐨", "🐯", "🐙", "🐠", "🦋", "🐝", "🐞", "🦄",
  ];

  let board = null;
  let movesEl = null;
  let msgEl = null;
  let levelBox = null;
  let done = 0; // nombre de niveaux finis (0 à LEVELS.length)
  let sel = 0; // index du niveau choisi (0 à LEVELS.length - 1)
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
  let nextTimer = null; // partie suivante, après une victoire
  let active = false; // vrai quand l'écran Memory est ouvert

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
      // Niveau suivant débloqué et choisi ; au dernier niveau on reste dessus
      done = Math.max(done, sel + 1);
      if (sel < LEVELS.length - 1) sel += 1;
      save();
      renderLevels();
      clearTimeout(nextTimer);
      nextTimer = setTimeout(() => {
        nextTimer = null;
        if (active) newGame();
      }, NEXT_MS);
    }
  }

  function newGame() {
    gen += 1;
    clearTimeout(nextTimer);
    nextTimer = null;
    turn = 0;
    scores = [0, 0];
    const level = LEVELS[sel];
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

  // Choisir un niveau lance une nouvelle partie à ce niveau
  function choose(i) {
    sel = i;
    save();
    KA.speak("Niveau " + WORDS[i]);
    newGame();
    renderLevels();
  }

  KA.panels.memory = {
    init(root) {
      board = root.querySelector("#memory-grid");
      movesEl = root.querySelector("#memory-moves");
      msgEl = root.querySelector("#memory-msg");
      levelBox = root.querySelector("#memory-levels");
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
      readData();
      renderLevels();
      newGame();
    },
    enter() {
      active = true;
      if (matched === cards.length) newGame(); // victoire restée à l'écran : on repart
    },
    leave() {
      active = false;
      clearTimeout(nextTimer);
      nextTimer = null;
    },
    LEVELS, // exposé pour les tests
  };
})();

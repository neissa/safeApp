/* Panneau Piano, en deux claviers :
   - en haut, le piano libre : huit touches blanches et cinq touches noires (une octave), pour s'amuser ;
   - en dessous, le piano de couleur : une couleur par note. C'est là qu'on joue à Simon :
     l'appli joue une suite de notes en éclairant les touches, l'enfant la répète. Chaque suite réussie ajoute une note. */
(function () {
  "use strict";

  const KA = window.KA;
  // Touches : do, ré, mi, fa, sol, la, si, do
  const WHITE = [
    { name: "Do", freq: 261.63 },
    { name: "Ré", freq: 293.66 },
    { name: "Mi", freq: 329.63 },
    { name: "Fa", freq: 349.23 },
    { name: "Sol", freq: 392.0 },
    { name: "La", freq: 440.0 },
    { name: "Si", freq: 493.88 },
    { name: "Do", freq: 523.25 },
  ];
  // Une couleur par note du piano de couleur
  const COLORS = ["#e53935", "#fb8c00", "#fdd835", "#7cb342", "#26a69a", "#42a5f5", "#5c6bc0", "#ab47bc"];
  // Touches noires : placées après la touche blanche d'indice « after »
  const BLACK = [
    { after: 0, freq: 277.18 },
    { after: 1, freq: 311.13 },
    { after: 3, freq: 369.99 },
    { after: 4, freq: 415.3 },
    { after: 5, freq: 466.16 },
  ];
  const SHOW_GAP = 650; // délai entre deux notes de la suite
  const LIGHT_MS = 380; // durée d'éclairage d'une touche
  // Vitesses de Simon : la tortue est la vitesse de base, le lapin va 2 fois plus vite, le cheval 4 fois
  const SPEEDS = [
    { ico: "🐢", name: "Tortue", x: 1 },
    { ico: "🐇", name: "Lapin", x: 2 },
    { ico: "🐎", name: "Cheval", x: 4 },
  ];

  // À deux, on joue à tour de rôle : 0 = rouge, 1 = bleu
  const HANDS = [
    { ico: "🔴", name: "rouge" },
    { ico: "🔵", name: "bleu" },
  ];

  const sim = {
    on: false,
    seq: [], // indices des touches à retenir
    pos: 0, // position dans la suite pendant que l'enfant joue
    phase: "idle", // idle | show | input | wait
    timers: [],
    players: 1, // 1 ou 2 (mcm.piano.players)
    turn: 0, // à deux : qui répète la suite en cours
    first: 0, // à deux : qui commence la partie (le perdant de la précédente)
  };
  let simonEls = []; // touches du piano de couleur, utilisées par Simon
  let simonWrap = null;
  let statusEl = null;
  let bestEl = null;
  let simonBtn = null;
  let speedBtn = null;
  let playersBtn = null;

  function speed() {
    return SPEEDS[KA.settings.get("simonSpeed", 0)] || SPEEDS[0];
  }

  function showSpeed() {
    const s = speed();
    speedBtn.textContent = s.ico;
    speedBtn.dataset.say = s.name;
    speedBtn.setAttribute("aria-label", "Vitesse : " + s.name.toLowerCase());
  }

  // Les messages de Simon sont des bruitages du jeu : ils se taisent quand les bruitages sont coupés
  function say(text) {
    if (KA.settings.get("sounds", true)) KA.speak(text);
  }

  function play(btn, freq) {
    KA.tone(freq, 0.9, "triangle", 0.35);
    btn.classList.add("pressed");
    setTimeout(() => btn.classList.remove("pressed"), 180);
  }

  function later(fn, ms) {
    sim.timers.push(setTimeout(fn, ms));
  }

  function clearTimers() {
    sim.timers.forEach(clearTimeout);
    sim.timers = [];
  }

  // x : accélération (vitesse de Simon) quand l'appli montre la suite ; 1 quand c'est l'enfant qui joue
  function light(i, ms, x) {
    const el = simonEls[i];
    el.classList.add("lit");
    KA.tone(WHITE[i].freq, 0.45 / (x || 1), "triangle", 0.3);
    later(() => el.classList.remove("lit"), ms || LIGHT_MS);
  }

  // Un record par vitesse ; la tortue garde l'ancienne clé « simonBest » pour ne pas perdre le record existant
  function bestKey() {
    const x = speed().x;
    return "simonBest" + (x > 1 ? x : "");
  }

  function showBest() {
    // À deux, le record solo n'est ni lu ni modifié
    bestEl.textContent = sim.players === 2 ? "" : "Record : " + KA.settings.get(bestKey(), 0);
  }

  function recordBest(n) {
    if (n > KA.settings.get(bestKey(), 0)) KA.settings.set(bestKey(), n);
    showBest();
  }

  // Un joueur (👤) ou deux (👥), comme dans le panneau Nombre
  function showPlayers() {
    const label = sim.players === 2 ? "Deux joueurs" : "Un joueur";
    playersBtn.textContent = sim.players === 2 ? "👥" : "👤";
    playersBtn.setAttribute("aria-label", label);
    playersBtn.dataset.say = label;
  }

  function setPlayers(n) {
    sim.players = n;
    sim.first = 0;
    KA.ls.set("mcm.piano.players", n);
    showPlayers();
    showBest();
  }

  // Joue la suite entière, puis laisse l'enfant répondre
  function showSequence() {
    const x = speed().x;
    const gap = SHOW_GAP / x;
    sim.phase = "show";
    statusEl.textContent = "Écoute bien…";
    sim.seq.forEach((k, n) => later(() => light(k, LIGHT_MS / x, x), 400 + n * gap));
    later(() => {
      sim.phase = "input";
      sim.pos = 0;
      if (sim.players === 2) {
        // À deux : on dit et on montre à qui c'est de répéter
        const hand = HANDS[sim.turn];
        statusEl.textContent = hand.ico + " À toi de jouer !";
        KA.speak("Au " + hand.name + " !");
      } else {
        statusEl.textContent = "À toi de jouer !";
      }
    }, 400 + sim.seq.length * gap);
  }

  function newRound() {
    sim.seq.push(Math.floor(Math.random() * WHITE.length));
    // Cadre rouge ou bleu autour du piano de couleur (à deux seulement)
    simonWrap.classList.toggle("turn-red", sim.players === 2 && sim.turn === 0);
    simonWrap.classList.toggle("turn-blue", sim.players === 2 && sim.turn === 1);
    showSequence();
  }

  // Manche suivante : à deux, c'est l'autre joueur qui répète
  function nextRound() {
    if (sim.players === 2) sim.turn = 1 - sim.turn;
    newRound();
  }

  function startGame() {
    clearTimers();
    sim.on = true;
    sim.seq = [];
    sim.turn = sim.first; // à deux, le perdant de la partie précédente commence
    simonBtn.textContent = "⏹️ Simon";
    speedBtn.disabled = true; // la vitesse ne change pas en cours de partie : le record est compté par vitesse
    playersBtn.disabled = true;
    newRound();
  }

  function stopGame(msg) {
    clearTimers();
    sim.on = false;
    sim.phase = "idle";
    simonBtn.textContent = "🎲 Simon";
    speedBtn.disabled = false;
    playersBtn.disabled = false;
    simonWrap.classList.remove("turn-red", "turn-blue");
    statusEl.textContent = msg || "";
  }

  // Une touche de couleur pendant le jeu
  function answer(i) {
    light(i, 250);
    if (i === sim.seq[sim.pos]) {
      sim.pos += 1;
      if (sim.pos === sim.seq.length) {
        const done = sim.seq.length;
        if (sim.players === 1) recordBest(done);
        sim.phase = "wait";
        statusEl.textContent = "Bravo ! " + done + " note" + (done > 1 ? "s" : "") + " !";
        say("Bravo !");
        later(nextRound, 1100);
      }
    } else if (sim.players === 2) {
      // À deux : celui qui se trompe perd, l'autre gagne ; le perdant commence la partie suivante
      const loser = sim.turn;
      const winner = HANDS[1 - loser];
      sim.first = loser;
      say("Oups !");
      stopGame(winner.ico + " a gagné !");
      KA.speak("Le " + winner.name + " a gagné !");
    } else {
      const score = sim.seq.length - 1;
      say("Oups !");
      stopGame(
        "Tu as réussi " + score + " note" + (score > 1 ? "s" : "") + ". Rejoue pour battre ton record !"
      );
    }
  }

  KA.panels.piano = {
    init(root) {
      const freeWrap = root.querySelector("#piano-keys");
      simonWrap = root.querySelector("#piano-simon");
      statusEl = root.querySelector("#simon-status");
      bestEl = root.querySelector("#simon-best");
      simonBtn = root.querySelector("#simon-btn");
      speedBtn = root.querySelector("#simon-speed");
      playersBtn = root.querySelector("#simon-players");
      sim.players = KA.ls.get("mcm.piano.players", 1) === 2 ? 2 : 1;
      showSpeed();
      showPlayers();
      showBest();

      // Piano libre (en haut) : toujours joué, même pendant Simon
      const board = document.createElement("div");
      board.className = "keyboard";
      const area = document.createElement("div");
      area.className = "keys-area";

      WHITE.forEach((n) => {
        const b = document.createElement("button");
        b.className = "white-key";
        b.textContent = n.name;
        b.dataset.silent = "";
        b.setAttribute("aria-label", n.name);
        b.addEventListener("click", () => play(b, n.freq));
        area.appendChild(b);
      });

      // Chaque touche noire est centrée sur la jointure entre deux touches blanches
      const step = 100 / WHITE.length;
      BLACK.forEach((n) => {
        const b = document.createElement("button");
        b.className = "black-key";
        b.style.left = (n.after + 1) * step - step * 0.28 + "%";
        b.dataset.silent = "";
        b.setAttribute("aria-label", "Touche noire");
        b.addEventListener("click", () => play(b, n.freq));
        area.appendChild(b);
      });

      board.appendChild(area);
      freeWrap.appendChild(board);

      // Piano de couleur (en dessous) : une couleur par note, c'est lui qui sert à Simon
      const colorBoard = document.createElement("div");
      colorBoard.className = "keyboard";
      const colorArea = document.createElement("div");
      colorArea.className = "color-area";

      WHITE.forEach((n, i) => {
        const b = document.createElement("button");
        b.className = "color-key";
        b.style.background = COLORS[i];
        b.textContent = n.name;
        b.dataset.silent = "";
        b.setAttribute("aria-label", n.name + " (couleur)");
        b.addEventListener("click", () => {
          if (!sim.on) {
            play(b, n.freq);
            return;
          }
          // Pendant Simon, seule la réponse compte (pas de son libre)
          if (sim.phase === "input") answer(i);
        });
        simonEls.push(b);
        colorArea.appendChild(b);
      });

      colorBoard.appendChild(colorArea);
      simonWrap.appendChild(colorBoard);

      simonBtn.addEventListener("click", () => (sim.on ? stopGame("") : startGame()));
      // Un appui passe à la vitesse suivante (tortue, lapin, cheval) et montre le record de cette vitesse
      speedBtn.addEventListener("click", () => {
        KA.settings.set("simonSpeed", (KA.settings.get("simonSpeed", 0) + 1) % SPEEDS.length);
        showSpeed();
        showBest();
      });
      // Un joueur ou deux : bouton bloqué pendant une partie, comme la vitesse
      playersBtn.addEventListener("click", () => setPlayers(sim.players === 2 ? 1 : 2));
    },
    leave() {
      if (sim.on) stopGame("");
    },
  };
})();

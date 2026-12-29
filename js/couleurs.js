/* Panneau Couleurs : la voix demande une couleur (« Touche le rouge ! »), l'enfant touche la bonne
   parmi quatre cases. Une bonne réponse fait « Bravo » et une nouvelle question part.
   Une série = SERIES bonnes réponses (ronds 🟢⚪, comme Formes) ; une seule étoile à la fin de la série.
   Mode à deux (👥, comme Formes) : chacun son tour, le rouge commence ; bonne réponse = un point, mauvaise = la main
   passe ; le premier à SERIES points gagne, et le perdant commence la partie suivante. */
(function () {
  "use strict";

  const KA = window.KA;
  // article : « le », « la » ou « l' » devant le nom, pour la phrase lue à voix haute
  const COLORS = [
    { name: "rouge", art: "le ", bg: "#e53935" },
    { name: "bleu", art: "le ", bg: "#1e88e5" },
    { name: "jaune", art: "le ", bg: "#fdd835" },
    { name: "vert", art: "le ", bg: "#43a047" },
    { name: "orange", art: "l'", bg: "#fb8c00" },
    { name: "rose", art: "le ", bg: "#ec407a" },
  ];
  const CHOICES = 4;
  const SERIES = 5;

  let promptEl = null;
  let msgEl = null;
  let choicesEl = null;
  let starsEl = null;
  let playersBtn = null;
  let target = null;
  let busy = false;
  let nextTimer = null;
  // score : série (un joueur : score[0]) ou points de chacun (deux joueurs). turn : 0 = rouge, 1 = bleu
  let score = [0, 0];
  let turn = 0;
  let players = 1;

  const shuffle = KA.shuffle;

  // Ronds de la série (ou points à deux, avec le joueur qui a la main entouré) ; la grille prend le cadre de sa couleur
  function showScore() {
    if (players === 2) {
      starsEl.innerHTML = ["🔴", "🔵"]
        .map((c, p) => '<span class="memory-score' + (p === turn ? " on" : "") + '">' + c + " " + score[p] + "</span>")
        .join("");
    } else {
      starsEl.textContent = "🟢".repeat(score[0]) + "⚪".repeat(SERIES - score[0]);
    }
    choicesEl.classList.toggle("turn-red", players === 2 && turn === 0);
    choicesEl.classList.toggle("turn-blue", players === 2 && turn === 1);
  }

  // Nouvelle série (ou partie à deux) : scores à zéro, la main à celui indiqué, puis une nouvelle question
  function startSeries(first) {
    score = [0, 0];
    turn = first || 0;
    showScore();
    newRound();
  }

  // La consigne ; à deux, « Au rouge ! » ou « Au bleu ! » est dit avant (KA.speak coupe la phrase précédente)
  function say(text) {
    KA.speak((players === 2 ? (turn === 0 ? "Au rouge ! " : "Au bleu ! ") : "") + text);
  }

  // Affiche la consigne ; la dit à voix haute sauf au démarrage de l'appli (écran pas encore ouvert)
  function ask(silent) {
    promptEl.textContent = "Touche " + target.art + target.name + " !";
    if (!silent) say("Touche " + target.art + target.name + " !");
  }

  function newRound(silent) {
    clearTimeout(nextTimer);
    busy = false;
    const options = shuffle(COLORS.slice()).slice(0, CHOICES);
    target = options[Math.floor(Math.random() * options.length)];
    choicesEl.innerHTML = "";
    options.forEach((c) => {
      const b = document.createElement("button");
      b.className = "color-btn";
      b.style.background = c.bg;
      b.setAttribute("aria-label", c.name);
      b.addEventListener("click", () => answer(b, c === target));
      choicesEl.appendChild(b);
    });
    msgEl.textContent = "";
    ask(silent === true);
  }

  function answer(btn, ok) {
    if (busy) return;
    const p = turn;
    if (ok) {
      busy = true;
      btn.classList.add("ok");
      score[p] += 1;
      if (score[p] === SERIES) {
        // Fin de série (à deux : partie gagnée) : une seule étoile, puis une nouvelle série
        showScore();
        if (players === 2) {
          msgEl.textContent = p === 0 ? "🔴 gagne !" : "🔵 gagne !";
          KA.speak(p === 0 ? "Le rouge a gagné !" : "Le bleu a gagné !");
        } else {
          msgEl.textContent = "🎉 Bravo, tu as fini !";
          KA.speak("Bravo, tu as fini !");
        }
        KA.stars && KA.stars.add(1);
        // À deux, c'est le perdant qui commence la partie suivante
        nextTimer = setTimeout(() => startSeries(players === 2 ? 1 - p : 0), players === 2 ? 3000 : 2000);
      } else {
        msgEl.textContent = "🎉 Bravo !";
        KA.speak("Bravo !");
        if (players === 2) turn = 1 - p;
        showScore();
        nextTimer = setTimeout(newRound, 1400);
      }
    } else {
      btn.classList.add("bad");
      setTimeout(() => btn.classList.remove("bad"), 500);
      if (players === 2) {
        // À deux : pas de « Essaie encore », la main passe à l'autre, la même question reste
        turn = 1 - p;
        msgEl.textContent = "🔄";
        showScore();
        say("Touche " + target.art + target.name + " !");
      } else {
        msgEl.textContent = "Essaie encore 🙂";
        KA.speak("Essaie encore");
      }
    }
  }

  // 👤 / 👥 : le choix est gardé, la phrase est dite, puis une partie à zéro
  function togglePlayers() {
    players = players === 2 ? 1 : 2;
    KA.ls.set("mcm.couleurs.players", players);
    showPlayersBtn();
    KA.speak(playersBtn.dataset.say);
    busy = true;
    clearTimeout(nextTimer);
    nextTimer = setTimeout(() => startSeries(0), 1500);
  }

  function showPlayersBtn() {
    const label = players === 2 ? "Deux joueurs" : "Un joueur";
    playersBtn.textContent = players === 2 ? "👥" : "👤";
    playersBtn.setAttribute("aria-label", label);
    playersBtn.dataset.say = label;
  }

  KA.panels.couleurs = {
    init(root) {
      promptEl = root.querySelector("#color-prompt");
      msgEl = root.querySelector("#color-msg");
      choicesEl = root.querySelector("#color-choices");
      starsEl = root.querySelector("#color-stars");
      playersBtn = root.querySelector("#color-players");
      players = KA.ls.get("mcm.couleurs.players", 1) === 2 ? 2 : 1;
      showPlayersBtn();
      playersBtn.addEventListener("click", togglePlayers);
      showScore();
      root.querySelector("#color-again").addEventListener("click", () => {
        if (target) say("Touche " + target.art + target.name + " !");
      });
      root.querySelector("#color-new").addEventListener("click", () => newRound());
      newRound(true); // première question préparée sans la dire : l'écran n'est pas encore ouvert
    },
    enter() {
      // À chaque ouverture, la série recommence à zéro et la consigne est dite
      startSeries(0);
    },
    leave() {
      clearTimeout(nextTimer);
      busy = true;
    },
  };
})();

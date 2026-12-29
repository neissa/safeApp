/* Panneau Ombres : une image en couleur en haut, et trois ombres noires en bas.
   Il faut toucher l'ombre qui correspond à l'image.
   Une série = SERIES bonnes réponses (ronds 🟢⚪, comme Formes) ; une seule étoile à la fin de la série.
   Mode à deux (👥, comme Formes) : chacun son tour, le rouge commence ; bonne réponse = un point, mauvaise = la main
   passe ; le premier à SERIES points gagne, et le perdant commence la partie suivante. */
(function () {
  "use strict";

  const KA = window.KA;
  // [image, nom] : le nom sert à la phrase de félicitation
  const ITEMS = [
    ["🐱", "un chat"], ["🐶", "un chien"], ["🐸", "une grenouille"], ["🐘", "un éléphant"],
    ["🦁", "un lion"], ["🐟", "un poisson"], ["🚗", "une voiture"], ["🚀", "une fusée"],
    ["🏠", "une maison"], ["🌸", "une fleur"], ["🍎", "une pomme"], ["⚽", "un ballon"],
    ["🌙", "une lune"], ["⭐", "une étoile"], ["🐢", "une tortue"], ["🦋", "un papillon"],
    ["🚲", "un vélo"], ["🎂", "un gâteau"],
  ];
  const CHOICES = 3;
  const SERIES = 5;

  let msgEl = null;
  let targetEl = null;
  let choicesEl = null;
  let starsEl = null;
  let playersBtn = null;
  let nextTimer = null;
  let busy = false;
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

  function newRound() {
    clearTimeout(nextTimer);
    busy = false;
    const picks = shuffle(ITEMS.slice()).slice(0, CHOICES);
    const target = picks[0];
    const options = shuffle(picks.slice());

    targetEl.textContent = target[0];
    choicesEl.innerHTML = "";
    options.forEach((item) => {
      const b = document.createElement("button");
      b.className = "ombre-choice";
      b.setAttribute("aria-label", "Ombre");
      const sil = document.createElement("span");
      sil.className = "ombre-sil";
      sil.textContent = item[0];
      b.appendChild(sil);
      b.addEventListener("click", () => answer(b, item === target, target[1]));
      choicesEl.appendChild(b);
    });
    msgEl.textContent = "Trouve la bonne ombre !";
    say("Trouve la bonne ombre");
  }

  function answer(btn, ok, name) {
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
        msgEl.textContent = "🎉 Bravo, c'est " + name + " !";
        KA.speak("Bravo, c'est " + name + " !");
        if (players === 2) turn = 1 - p;
        showScore();
        nextTimer = setTimeout(newRound, 1400);
      }
    } else {
      btn.classList.add("bad");
      setTimeout(() => btn.classList.remove("bad"), 600);
      if (players === 2) {
        // À deux : pas de « Essaie encore », la main passe à l'autre, la même question reste
        turn = 1 - p;
        msgEl.textContent = "🔄";
        showScore();
        say("Trouve la bonne ombre");
      } else {
        msgEl.textContent = "Essaie encore 🙂";
        KA.speak("Essaie encore");
      }
    }
  }

  // 👤 / 👥 : le choix est gardé, la phrase est dite, puis une partie à zéro
  function togglePlayers() {
    players = players === 2 ? 1 : 2;
    KA.ls.set("mcm.ombres.players", players);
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

  KA.panels.ombres = {
    init(root) {
      msgEl = root.querySelector("#ombres-msg");
      targetEl = root.querySelector("#ombres-target");
      choicesEl = root.querySelector("#ombres-choices");
      starsEl = root.querySelector("#ombres-stars");
      playersBtn = root.querySelector("#ombres-players");
      players = KA.ls.get("mcm.ombres.players", 1) === 2 ? 2 : 1;
      showPlayersBtn();
      playersBtn.addEventListener("click", togglePlayers);
      root.querySelector("#ombres-new").addEventListener("click", newRound);
    },
    enter() {
      // À chaque ouverture, la série recommence à zéro
      startSeries(0);
    },
    leave() {
      clearTimeout(nextTimer);
    },
  };
})();

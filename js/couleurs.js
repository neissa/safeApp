/* Panneau Couleurs : la voix demande une couleur (« Touche le rouge ! »), l'enfant touche la bonne
   parmi quatre cases. Une bonne réponse fait « Bravo » et une nouvelle question part.
   Une série = SERIES bonnes réponses (ronds 🟢⚪, comme Formes) ; une seule étoile à la fin de la série. */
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
  let target = null;
  let busy = false;
  let nextTimer = null;
  let streak = 0;

  const shuffle = KA.shuffle;

  // Ronds de la série : 🟢 bonnes réponses, ⚪ restantes
  function showStreak() {
    starsEl.textContent = "🟢".repeat(streak) + "⚪".repeat(SERIES - streak);
  }

  // Nouvelle série : les ronds repartent à zéro, puis une nouvelle question
  function startSeries() {
    streak = 0;
    showStreak();
    newRound();
  }

  // Affiche la consigne ; la dit à voix haute sauf au démarrage de l'appli (écran pas encore ouvert)
  function ask(silent) {
    promptEl.textContent = "Touche " + target.art + target.name + " !";
    if (!silent) KA.speak("Touche " + target.art + target.name + " !");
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
    if (ok) {
      busy = true;
      btn.classList.add("ok");
      streak += 1;
      showStreak();
      if (streak === SERIES) {
        // Fin de série : une seule étoile, puis une nouvelle série
        msgEl.textContent = "🎉 Bravo, tu as fini !";
        KA.speak("Bravo, tu as fini !");
        KA.stars && KA.stars.add(1);
        nextTimer = setTimeout(startSeries, 2000);
      } else {
        msgEl.textContent = "🎉 Bravo !";
        KA.speak("Bravo !");
        nextTimer = setTimeout(newRound, 1400);
      }
    } else {
      btn.classList.add("bad");
      msgEl.textContent = "Essaie encore 🙂";
      KA.speak("Essaie encore");
      setTimeout(() => btn.classList.remove("bad"), 500);
    }
  }

  KA.panels.couleurs = {
    init(root) {
      promptEl = root.querySelector("#color-prompt");
      msgEl = root.querySelector("#color-msg");
      choicesEl = root.querySelector("#color-choices");
      starsEl = root.querySelector("#color-stars");
      showStreak();
      root.querySelector("#color-again").addEventListener("click", () => {
        if (target) KA.speak("Touche " + target.art + target.name + " !");
      });
      root.querySelector("#color-new").addEventListener("click", () => newRound());
      newRound(true); // première question préparée sans la dire : l'écran n'est pas encore ouvert
    },
    enter() {
      // À chaque ouverture, la série recommence à zéro et la consigne est dite
      startSeries();
    },
    leave() {
      clearTimeout(nextTimer);
      busy = true;
    },
  };
})();

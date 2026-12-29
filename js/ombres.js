/* Panneau Ombres : une image en couleur en haut, et trois ombres noires en bas.
   Il faut toucher l'ombre qui correspond à l'image.
   Une série = SERIES bonnes réponses (ronds 🟢⚪, comme Formes) ; une seule étoile à la fin de la série. */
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
  let nextTimer = null;
  let busy = false;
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
    KA.speak("Trouve la bonne ombre");
  }

  function answer(btn, ok, name) {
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
        msgEl.textContent = "🎉 Bravo, c'est " + name + " !";
        KA.speak("Bravo, c'est " + name + " !");
        nextTimer = setTimeout(newRound, 1400);
      }
    } else {
      btn.classList.add("bad");
      msgEl.textContent = "Essaie encore 🙂";
      KA.speak("Essaie encore");
      setTimeout(() => btn.classList.remove("bad"), 600);
    }
  }

  KA.panels.ombres = {
    init(root) {
      msgEl = root.querySelector("#ombres-msg");
      targetEl = root.querySelector("#ombres-target");
      choicesEl = root.querySelector("#ombres-choices");
      starsEl = root.querySelector("#ombres-stars");
      root.querySelector("#ombres-new").addEventListener("click", newRound);
    },
    enter() {
      // À chaque ouverture, la série recommence à zéro
      startSeries();
    },
    leave() {
      clearTimeout(nextTimer);
    },
  };
})();

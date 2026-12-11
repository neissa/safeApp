/* Étoiles partagées par tous les jeux. Une bonne réponse = une étoile.
   Tous les 10 étoiles, un autocollant spécial est débloqué (onglet « Mes trophées » du dessin).
   Le compteur s'affiche dans l'en-tête de l'accueil ; un appui dit combien on en a. */
(function () {
  "use strict";

  const KA = window.KA;
  const KEY = "mcm.stars";
  const STEP = 10; // un autocollant tous les 10 étoiles
  const GOLD = ["🏆", "👑", "🌟", "🦄", "🧜‍♀️", "🐉", "🛸", "🎠", "🦋", "🧁", "🍭", "🌠", "🎆", "💖", "🪅", "🐬", "🌺", "🎻", "🪐", "🏰"];
  const PARTY_MS = 2500;

  function total() {
    const n = Number(KA.ls.get(KEY, 0));
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  }

  // Autocollants débloqués jusqu'ici, dans l'ordre
  function unlocked() {
    return GOLD.slice(0, Math.floor(total() / STEP));
  }

  // Petite fête : un autocollant en très grand, qui grossit, puis la voix le annonce
  function celebrate(sticker) {
    const party = document.createElement("div");
    party.className = "star-party";
    party.setAttribute("role", "status");
    party.setAttribute("aria-label", "Nouvel autocollant");
    const ico = document.createElement("span");
    ico.className = "star-party-ico";
    ico.textContent = sticker;
    party.appendChild(ico);
    document.body.appendChild(party);
    setTimeout(() => party.remove(), PARTY_MS);
    KA.speak("Bravo ! Tu as gagné un nouvel autocollant !");
  }

  // Met à jour le badge de l'accueil (caché tant qu'on n'a aucune étoile)
  function refreshBadge() {
    const badge = document.getElementById("home-stars");
    if (!badge) return;
    const n = total();
    badge.hidden = n === 0;
    badge.textContent = "⭐ " + n;
  }

  // Ajoute n étoiles. Si on passe un multiple de 10, on fête le dernier autocollant débloqué.
  function add(n) {
    const amount = Math.max(0, Math.floor(Number(n) || 0));
    if (!amount) return total();
    const before = total();
    const after = before + amount;
    KA.ls.set(KEY, after);
    refreshBadge();
    const newly = Math.floor(after / STEP) - Math.floor(before / STEP);
    const sticker = GOLD[Math.floor(after / STEP) - 1];
    if (newly > 0 && sticker) celebrate(sticker);
    return after;
  }

  // Appui sur le badge : la voix dit le compte, et les autocollants si on en a
  function sayStars() {
    const n = total();
    const words = n === 1 ? "une étoile" : KA.frNumber(n) + " étoiles";
    let text = "Tu as " + words + " !";
    if (unlocked().length) text += " Va les voir dans le dessin !";
    KA.speak(text);
  }

  KA.stars = { add, total, unlocked, GOLD, refresh: refreshBadge };

  document.addEventListener("DOMContentLoaded", () => {
    const badge = document.getElementById("home-stars");
    if (badge) badge.addEventListener("click", sayStars);
    refreshBadge();
  });
})();

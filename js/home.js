/* Accueil personnalisable : un appui sur l'icône change d'icône (elles défilent).
   Le titre, les tuiles affichées et le menu parent se règlent dans le menu parent,
   ouvert en bas de l'accueil après une question de contrôle.
   Prénom et avatar de l'enfant (bouton rond qui dit bonjour), et neige de décembre. */
(function () {
  "use strict";

  const KA = window.KA;
  const TITLE_KEY = "mcm.homeTitle";
  const ICON_KEY = "mcm.homeIcon";
  const CHILD_NAME_KEY = "mcm.childName";
  const CHILD_AVATAR_KEY = "mcm.childAvatar";
  const DEFAULT_TITLE = "Mon coin magique";
  const DEFAULT_AVATAR = "🦄";
  const ICONS = ["🌈", "🦄", "🚀", "🐱", "🌟", "🌸", "🐠", "🚒", "🎈", "⚽"];
  const SNOW_FLAKES = 25;

  // Affiche les tuiles sauf celles désactivées dans le menu parent ; une famille sans tuile visible est cachée
  KA.applyTiles = function () {
    const hidden = KA.settings.get("hiddenTiles", []);
    document.querySelectorAll(".tile[data-open]").forEach((t) => {
      t.hidden = hidden.indexOf(t.dataset.open) >= 0;
    });
    document.querySelectorAll(".family").forEach((f) => {
      f.hidden = [...f.querySelectorAll(".tile[data-open]")].every((t) => t.hidden);
    });
    KA.renderFavorites();
  };

  // ---------- Tuiles rangées par familles ----------
  // Une tuile va dans la famille de son attribut data-family ; sinon dans celle de la liste ; sinon dans « Jouer ».
  const FAMILIES = [
    { key: "creer", ico: "🎨", label: "Créer", names: ["draw", "coloriage", "notes", "gallery", "recorder"] },
    { key: "jouer", ico: "🎲", label: "Jouer", names: ["memory", "snake", "morpion", "puissance4", "pacman", "cheval", "puzzle", "labyrinthe"] },
    { key: "apprendre", ico: "📚", label: "Apprendre", names: ["calc", "shapes", "intrus", "alphabet", "couleurs", "ombres", "timer"] },
    { key: "decouvrir", ico: "🔭", label: "Découvrir", names: ["animaux", "clock"] },
    { key: "musique", ico: "🎵", label: "Musique", names: ["music", "piano", "bruits", "farts", "megaphone"] },
  ];
  const FAMILIES_SETTING = "homeFamilies";
  let originalTiles = []; // tuiles dans l'ordre d'origine d'index.html, gardé au démarrage

  function familyKeyOf(tile) {
    const attr = tile.dataset.family;
    if (FAMILIES.some((f) => f.key === attr)) return attr;
    const fam = FAMILIES.find((f) => f.names.indexOf(tile.dataset.open) >= 0);
    return fam ? fam.key : "jouer";
  }

  // Range l'accueil : en familles (réglage « homeFamilies », vrai par défaut) ou en une seule grille d'origine.
  // Les tuiles sont déplacées, pas recréées : leurs écouteurs (main.js) restent en place.
  function layoutHome() {
    const nav = document.querySelector("nav.tiles");
    if (!nav || !originalTiles.length) return;
    originalTiles.forEach((t) => nav.appendChild(t));
    nav.querySelectorAll(".family").forEach((f) => f.remove());

    const families = KA.settings.get(FAMILIES_SETTING, true);
    nav.classList.toggle("fams", families);
    if (families) {
      FAMILIES.forEach((fam) => {
        const rank = (t) => {
          const i = fam.names.indexOf(t.dataset.open);
          return i < 0 ? 1000 + originalTiles.indexOf(t) : i;
        };
        const members = originalTiles
          .filter((t) => familyKeyOf(t) === fam.key)
          .sort((a, b) => rank(a) - rank(b));
        if (!members.length) return;

        const wrap = document.createElement("div");
        wrap.className = "family family-" + fam.key;
        const head = document.createElement("button");
        head.type = "button";
        head.className = "family-head";
        head.dataset.say = fam.label;
        head.setAttribute("aria-label", fam.label);
        const ico = document.createElement("span");
        ico.className = "family-ico";
        ico.textContent = fam.ico;
        const label = document.createElement("span");
        label.className = "family-label";
        label.textContent = fam.label;
        head.append(ico, label);
        head.addEventListener("click", () => KA.speak(head.dataset.say));

        const grid = document.createElement("div");
        grid.className = "tiles tiles-fam";
        members.forEach((t) => grid.appendChild(t));
        wrap.append(head, grid);
        nav.appendChild(wrap);
      });
    }
    KA.applyTiles();
  }
  KA.applyHomeLayout = layoutHome;
  KA.homeFamilies = () => KA.settings.get(FAMILIES_SETTING, true);

  // ---------- Favoris : appui long sur une tuile ----------
  // Les favoris apparaissent en tête de l'accueil (bloc « Mes favoris ») sous forme de copies des tuiles.
  // Une copie n'a pas les écouteurs de main.js : son clic est renvoyé sur l'originale.
  const FAV_SETTING = "favorites";
  const LONG_PRESS_MS = 600;
  const LONG_PRESS_MOVE = 10; // px : au-delà, c'est un glissement, pas un appui long
  let press = null; // appui en cours : { tile, x, y, timer }
  let suppressClick = false; // vrai juste après un appui long : le clic qui suit est annulé

  function favoriteNames() {
    const list = KA.settings.get(FAV_SETTING, []);
    return Array.isArray(list) ? list : [];
  }

  function originalOf(tile) {
    return originalTiles.find((t) => t.dataset.open === tile.dataset.open) || null;
  }

  function setBadge(tile, on) {
    let badge = tile.querySelector(":scope > .fav-badge");
    if (on && !badge) {
      badge = document.createElement("span");
      badge.className = "fav-badge";
      badge.setAttribute("aria-hidden", "true");
      badge.textContent = "⭐";
      tile.appendChild(badge);
    } else if (!on && badge) {
      badge.remove();
    }
  }

  // Reconstruit le bloc « Mes favoris » (rien s'il n'y a aucun favori visible)
  KA.renderFavorites = function () {
    const nav = document.querySelector("nav.tiles");
    if (!nav || !originalTiles.length) return;
    nav.querySelectorAll(".fav-block").forEach((b) => b.remove());

    const favs = favoriteNames();
    const hidden = KA.settings.get("hiddenTiles", []);
    originalTiles.forEach((t) => setBadge(t, favs.indexOf(t.dataset.open) >= 0));
    const shown = favs
      .map((name) => originalTiles.find((t) => t.dataset.open === name))
      .filter((t) => t && hidden.indexOf(t.dataset.open) < 0);
    if (!shown.length) return;

    const wrap = document.createElement("div");
    wrap.className = "family family-favoris fav-block";
    const head = document.createElement("button");
    head.type = "button";
    head.className = "family-head";
    head.dataset.say = "Mes favoris";
    head.setAttribute("aria-label", "Mes favoris");
    const ico = document.createElement("span");
    ico.className = "family-ico";
    ico.textContent = "⭐";
    const label = document.createElement("span");
    label.className = "family-label";
    label.textContent = "Favoris";
    head.append(ico, label);
    head.addEventListener("click", () => KA.speak(head.dataset.say));

    const grid = document.createElement("div");
    grid.className = "tiles tiles-fam";
    shown.forEach((t) => {
      const copy = t.cloneNode(true);
      copy.removeAttribute("id");
      copy.querySelectorAll(".fav-badge").forEach((b) => b.remove());
      copy.classList.remove("fav-pop");
      copy.classList.add("fav-copy");
      copy.setAttribute("aria-label", t.getAttribute("aria-label") || t.dataset.say);
      copy.hidden = false;
      grid.appendChild(copy);
    });
    wrap.append(head, grid);
    nav.insertBefore(wrap, nav.firstChild);
  };

  // Ajoute ou retire le favori, puis fait parler et sauter la tuile
  function toggleFavorite(tile) {
    const name = tile.dataset.open;
    const say = tile.dataset.say || name;
    const favs = favoriteNames().slice();
    const i = favs.indexOf(name);
    let spoken;
    if (i >= 0) {
      favs.splice(i, 1);
      spoken = "J'ai enlevé " + say + " des favoris.";
    } else {
      favs.push(name);
      spoken = say + " est dans tes favoris !";
    }
    KA.settings.set(FAV_SETTING, favs);
    KA.renderFavorites();

    if (navigator.vibrate) navigator.vibrate(60);
    const orig = originalTiles.find((t) => t.dataset.open === name);
    if (orig) {
      orig.classList.remove("fav-pop");
      void orig.offsetWidth; // relance l'animation si elle tournait déjà
      orig.classList.add("fav-pop");
    }
    KA.speak(spoken);
  }

  function cancelPress() {
    if (press) clearTimeout(press.timer);
    press = null;
  }

  function firePress(tile) {
    press = null;
    suppressClick = true; // le clic qui suit le relâchement ne doit pas ouvrir l'activité
    toggleFavorite(tile);
  }

  function setupFavorites(nav) {
    nav.addEventListener("pointerdown", (e) => {
      cancelPress();
      suppressClick = false;
      const tile = e.target.closest ? e.target.closest(".tile[data-open]") : null;
      if (!tile || e.button !== 0) return;
      press = { tile, x: e.clientX, y: e.clientY, timer: setTimeout(() => firePress(tile), LONG_PRESS_MS) };
    });
    nav.addEventListener("pointermove", (e) => {
      if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > LONG_PRESS_MOVE) cancelPress();
    });
    nav.addEventListener("pointerup", cancelPress);
    nav.addEventListener("pointercancel", cancelPress);
    // Défilement : le doigt qui glisse annule l'appui long
    document.addEventListener("scroll", cancelPress, true);

    // Pas de menu contextuel (appui long Android) sur les tuiles
    nav.addEventListener("contextmenu", (e) => {
      if (e.target.closest && e.target.closest(".tile[data-open]")) e.preventDefault();
    });

    // Phase de capture : un appui long annule le clic ; un clic sur une copie ouvre l'originale
    nav.addEventListener(
      "click",
      (e) => {
        if (suppressClick) {
          suppressClick = false;
          e.preventDefault();
          e.stopImmediatePropagation();
          return;
        }
        const copy = e.target.closest ? e.target.closest(".fav-copy") : null;
        if (!copy) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        const orig = originalOf(copy);
        if (orig) orig.click();
      },
      true
    );

    // Fin de l'animation « saut » : on retire la classe
    nav.addEventListener("animationend", (e) => {
      if (e.animationName === "fav-pop") e.target.classList.remove("fav-pop");
    });
  }

  // ---------- Prénom et avatar de l'enfant ----------
  KA.child = {
    name() {
      return String(KA.ls.get(CHILD_NAME_KEY, "") || "").trim();
    },
    avatar() {
      return KA.ls.get(CHILD_AVATAR_KEY, DEFAULT_AVATAR) || DEFAULT_AVATAR;
    },
  };

  // Met à jour le bouton avatar de l'accueil (visible seulement si un prénom est réglé)
  KA.applyChild = function () {
    const btn = document.getElementById("home-avatar");
    if (!btn) return;
    const name = KA.child.name();
    btn.hidden = !name;
    btn.textContent = KA.child.avatar();
    btn.setAttribute("aria-label", "Dire bonjour à " + name);
  };

  function sayHello(btn) {
    const name = KA.child.name();
    if (!name) return;
    KA.speak("Bonjour " + name + " !");
    // Petit saut : on retire puis remet la classe pour relancer l'animation à chaque appui
    btn.classList.remove("hop");
    void btn.offsetWidth;
    btn.classList.add("hop");
  }

  // ---------- Neige de décembre ----------
  // Du 1er décembre au 6 janvier inclus (date locale)
  KA.inSnowSeason = function (date) {
    const d = date || new Date();
    const m = d.getMonth();
    const day = d.getDate();
    return (m === 11 && day >= 1) || (m === 0 && day <= 6);
  };

  // Affiche la neige seulement en saison et si le réglage parent est activé
  KA.applySnow = function () {
    const layer = document.getElementById("home-snow");
    if (!layer) return;
    layer.hidden = !(KA.inSnowSeason() && KA.settings.get("snow", true));
  };

  // Flocons en span : chute (transform) et balancement (transform) sur deux éléments
  function buildSnow() {
    const layer = document.getElementById("home-snow");
    if (!layer || layer.childElementCount) return;
    const rnd = (a, b) => a + Math.random() * (b - a);
    for (let i = 0; i < SNOW_FLAKES; i++) {
      const flake = document.createElement("span");
      flake.className = "flake";
      flake.style.left = rnd(0, 100).toFixed(1) + "%";
      flake.style.fontSize = rnd(10, 22).toFixed(0) + "px";
      flake.style.animationDuration = rnd(9, 18).toFixed(1) + "s";
      flake.style.animationDelay = (-rnd(0, 18)).toFixed(1) + "s";
      const sway = document.createElement("span");
      sway.className = "sway";
      sway.style.animationDuration = rnd(2.5, 4.5).toFixed(1) + "s";
      sway.textContent = "❄️";
      flake.appendChild(sway);
      layer.appendChild(flake);
    }
  }

  function nextIcon(iconEl) {
    const current = KA.ls.get(ICON_KEY, ICONS[0]);
    const i = ICONS.indexOf(current);
    const next = ICONS[(i + 1) % ICONS.length];
    KA.ls.set(ICON_KEY, next);
    iconEl.textContent = next;
  }

  function init() {
    const iconEl = document.getElementById("home-icon");
    const titleEl = document.getElementById("home-title");
    const parentBtn = document.getElementById("open-parent");
    const avatarBtn = document.getElementById("home-avatar");
    if (!iconEl || !titleEl) return;

    iconEl.textContent = KA.ls.get(ICON_KEY, ICONS[0]);
    titleEl.textContent = KA.ls.get(TITLE_KEY, DEFAULT_TITLE);
    const nav = document.querySelector("nav.tiles");
    originalTiles = nav ? Array.from(nav.querySelectorAll(".tile[data-open]")) : [];
    layoutHome(); // appelle KA.applyTiles, qui reconstruit aussi les favoris
    if (nav) setupFavorites(nav);
    buildSnow();
    KA.applySnow();
    KA.applyChild();

    iconEl.addEventListener("click", () => nextIcon(iconEl));
    if (parentBtn) parentBtn.addEventListener("click", () => KA.askPin({ onOk: () => KA.parent.open() }));
    if (avatarBtn) {
      avatarBtn.addEventListener("click", () => sayHello(avatarBtn));
      avatarBtn.addEventListener("animationend", () => avatarBtn.classList.remove("hop"));
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();

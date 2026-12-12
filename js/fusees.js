/* Le jardin des fusées : les fusées célèbres debout côte à côte, à l'échelle, sur une pelouse.
   Les fusées sont des images (images/fusees/<id>.webp) : hauteurs réelles et proportions réelles.
   Toucher une fusée : fiche, voix, et bouton « Décollage ! » (fumée, flammes, grondement synthétisé). */
(function () {
  "use strict";

  const KA = window.KA;

  const MAX_H = 121; // la plus haute fusée (Starship) occupe 80 % de la hauteur disponible
  const TAG_H = 56; // bande sous le sol, où sont les noms
  const SLOT_MIN = 140; // place minimale par fusée (px), pour que le nom tienne
  const GAP = 10;
  const FAMILY_GAP = 36;
  const FAMILY_ORDER = ["us", "ru", "eu", "asie", "spacex"];

  const FILTERS = [
    { key: "all", ico: "🌍", say: "Toutes les fusées" },
    { key: "us", ico: "🇺🇸", say: "Fusées américaines" },
    { key: "eu", ico: "🇪🇺", say: "Fusées européennes" },
    { key: "ru", ico: "🇷🇺", say: "Fusées russes" },
    { key: "asie", ico: "🇨🇳🇯🇵", say: "Fusées chinoises et japonaises" },
    { key: "spacex", ico: '<img class="fus-logo" src="images/spacex.svg" alt="SpaceX">', say: "SpaceX" },
  ];

  // Drapeau du pays, ou logo de la marque pour SpaceX
  function badge(r) {
    return r.famille === "spacex" ? '<img class="fus-logo" src="images/spacex.svg" alt="SpaceX">' : r.pays;
  }

  // Les fusées, de la plus ancienne à la plus récente dans chaque famille.
  // h : hauteur (m) ; annee : premier vol ;
  // ar : largeur/hauteur de l'image images/fusees/<id>.webp (à recalculer si l'image change, voir tools/fusees-webp.py).
  const ROCKETS = [
    // ---- États-Unis ----
    {
      id: "redstone", nom: "Mercury-Redstone", pays: "🇺🇸", famille: "us", h: 25, annee: 1961,
      say: "Alan Shepard est monté dans l'espace avec cette petite fusée en 1961. C'était le premier Américain dans l'espace.",
      ar: 0.1738,
    },
    {
      id: "saturn5", nom: "Saturn V", pays: "🇺🇸", famille: "us", h: 110.6, annee: 1967,
      voix: "Saturne 5", say: "Saturne 5 a emmené les astronautes sur la Lune en 1969. C'est une des plus grandes fusées jamais construites.",
      ar: 0.1768,
    },
    {
      id: "navette", nom: "Navette spatiale", pays: "🇺🇸", famille: "us", h: 56.1, annee: 1981,
      say: "La navette spatiale partait comme une fusée et revenait comme un avion.",
      ar: 0.4033,
    },
    {
      id: "atlas5", nom: "Atlas V", pays: "🇺🇸", famille: "us", h: 58.3, annee: 2002,
      voix: "Atlas 5", say: "Atlas 5 est une fusée américaine. Elle a envoyé des robots explorer la planète Mars.",
      ar: 0.0898,
    },
    {
      id: "electron", nom: "Electron", pays: "🇺🇸", famille: "us", h: 18, annee: 2017,
      say: "Electron est une petite fusée. Elle décolle de Nouvelle-Zélande.",
      ar: 0.0869,
    },
    {
      id: "sls", nom: "SLS", pays: "🇺🇸", famille: "us", h: 98.1, annee: 2022,
      say: "SLS est la fusée qui doit emmener les astronautes autour de la Lune. Elle est orange au milieu.",
      ar: 0.1865,
    },
    {
      id: "newglenn", nom: "New Glenn", pays: "🇺🇸", famille: "us", h: 98, annee: 2025,
      say: "New Glenn est une très grande fusée américaine. Elle a été construite par l'entreprise Blue Origin.",
      ar: 0.1094,
    },

    // ---- Russie (URSS) ----
    {
      id: "vostok", nom: "Vostok", pays: "🇷🇺", famille: "ru", h: 31, annee: 1961,
      say: "Youri Gagarine a voyagé dans l'espace avec Vostok en 1961. C'était le premier humain à aller dans l'espace.",
      ar: 0.2539,
    },
    {
      id: "soyouz", nom: "Soyouz", pays: "🇷🇺", famille: "ru", h: 46, annee: 1966,
      say: "Soyouz a emmené beaucoup d'astronautes jusqu'à la station spatiale. Elle a quatre gros propulseurs.",
      ar: 0.2529,
    },
    {
      id: "n1", nom: "N1", pays: "🇷🇺", famille: "ru", h: 105, annee: 1969,
      say: "La N1 était une fusée géante de l'Union soviétique. Elle n'a jamais réussi à voler jusqu'au bout.",
      ar: 0.2275,
    },

    // ---- Europe ----
    {
      id: "ariane1", nom: "Ariane 1", pays: "🇪🇺", famille: "eu", h: 47, annee: 1979,
      say: "Ariane 1 est la première fusée de l'Europe pour aller dans l'espace.",
      ar: 0.1553,
    },
    {
      id: "ariane4", nom: "Ariane 4", pays: "🇪🇺", famille: "eu", h: 58.4, annee: 1988,
      say: "Ariane 4 avait des petits propulseurs sur les côtés pour s'envoler plus fort.",
      ar: 0.2295,
    },
    {
      id: "ariane5", nom: "Ariane 5", pays: "🇪🇺", famille: "eu", h: 52, annee: 1996,
      say: "Ariane 5 a deux gros propulseurs blancs qui l'aident à décoller.",
      ar: 0.207,
    },
    {
      id: "ariane6", nom: "Ariane 6", pays: "🇪🇺", famille: "eu", h: 62, annee: 2024,
      say: "Ariane 6 est la fusée européenne d'aujourd'hui. Elle a deux propulseurs à côté.",
      ar: 0.2031,
    },
    {
      id: "vega", nom: "Vega", pays: "🇪🇺", famille: "eu", h: 30, annee: 2012,
      say: "Vega est une petite fusée européenne. Elle emporte de petits satellites dans l'espace.",
      ar: 0.1064,
    },

    // ---- Chine et Japon ----
    {
      id: "h2a", nom: "H-IIA", pays: "🇯🇵", famille: "asie", h: 53, annee: 2001,
      voix: "H 2 A", say: "H 2 A est une fusée japonaise. Elle a deux petits propulseurs sur les côtés.",
      ar: 0.2041,
    },
    {
      id: "lm5", nom: "Longue Marche 5", pays: "🇨🇳", famille: "asie", h: 57, annee: 2016,
      say: "Longue Marche 5 est une grande fusée chinoise. Elle a envoyé des morceaux de la station spatiale chinoise.",
      ar: 0.2998,
    },

    // ---- SpaceX ----
    {
      id: "falcon1", nom: "Falcon 1", pays: "🇺🇸", famille: "spacex", h: 22.25, annee: 2006,
      say: "Falcon 1 est une petite fusée de SpaceX. Elle a été la première fusée construite par une entreprise privée à aller dans l'espace.",
      ar: 0.1143,
    },
    {
      id: "falcon9", nom: "Falcon 9", pays: "🇺🇸", famille: "spacex", h: 70, annee: 2010,
      say: "Falcon 9 peut revenir se poser toute seule après son envol. Elle a une bande noire sur le corps.",
      ar: 0.085,
    },
    {
      id: "fheavy", nom: "Falcon Heavy", pays: "🇺🇸", famille: "spacex", h: 70, annee: 2018,
      say: "Falcon Heavy a trois gros corps côte à côte. C'est une des fusées les plus puissantes du monde.",
      ar: 0.2188,
    },
    {
      id: "starship", nom: "Starship", pays: "🇺🇸", famille: "spacex", h: 121.3, annee: 2023,
      say: "Starship est la plus grande fusée du monde. Son premier étage revient se poser tout seul.",
      ar: 0.1582,
    },
  ];

  // Sol, et les « témoins » pour comparer : un enfant de 1,10 m, une voiture et une maison sans étage
  const CHILD_H = 1.1;
  // Témoins dessinés à l'échelle : largeur et hauteur en mètres, dessin SVG (origine au sol, au milieu)
  const THINGS = {
    voiture: {
      w: 4.4, h: 1.5, tag: "🚗 1,50 m",
      say: "Une voiture mesure environ un mètre cinquante de haut. Les fusées sont beaucoup plus grandes !",
      svg:
        '<path d="M-2.1 -0.3 L-2.1 -0.8 Q-2.1 -0.95 -1.9 -0.95 L-1.1 -0.95 L-0.6 -1.45 L0.9 -1.45 L1.4 -0.95 L2 -0.9 Q2.15 -0.85 2.15 -0.7 L2.15 -0.3 Z" fill="#e53935"/>' +
        '<path d="M-0.95 -0.95 L-0.5 -1.35 L0.1 -1.35 L0.1 -0.95 Z M0.25 -0.95 L0.25 -1.35 L0.8 -1.35 L1.2 -0.95 Z" fill="#bbdefb"/>' +
        '<circle cx="-1.3" cy="-0.35" r="0.35" fill="#263238"/><circle cx="1.3" cy="-0.35" r="0.35" fill="#263238"/>' +
        '<circle cx="-1.3" cy="-0.35" r="0.15" fill="#b0bec5"/><circle cx="1.3" cy="-0.35" r="0.15" fill="#b0bec5"/>',
    },
    maison: {
      w: 10, h: 5.5, tag: "🏠 5 m",
      say: "Une maison sans étage mesure environ cinq mètres de haut, avec son toit.",
      svg:
        '<rect x="-4.2" y="-3" width="8.4" height="3" fill="#ffe0b2" stroke="#8d6e63" stroke-width="0.08"/>' +
        '<path d="M-5 -3 L0 -5.5 L5 -3 Z" fill="#e57373" stroke="#8d6e63" stroke-width="0.08" stroke-linejoin="round"/>' +
        '<rect x="-0.5" y="-2" width="1" height="2" fill="#8d6e63"/>' +
        '<rect x="-3.2" y="-2.2" width="1.4" height="1.1" fill="#90caf9"/><rect x="1.8" y="-2.2" width="1.4" height="1.1" fill="#90caf9"/>',
    },
  };

  let root = null;
  let track = null;
  let scroll = null;
  let ruler = null;
  let card = null;
  let msgEl = null;
  let filterKey = "all";
  let pxPerM = 1;
  let flying = false;
  let currentRocket = null;
  let actx = null;
  let drag = null;
  let suppressClick = false;
  let renderQueued = false;

  const reduceMotion = () => !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const fmtM = (h) => String(Math.round(h * 10) / 10).replace(".", ",") + " m";

  // Image d'une fusée (images/fusees/<id>.webp), haute de hPx pixels
  const rocketImg = (r, hPx) =>
    '<img class="fus-svg" src="images/fusees/' + r.id + '.webp" alt="" draggable="false" width="' +
    (hPx * r.ar).toFixed(1) + '" height="' + hPx.toFixed(1) + '">';

  // Dessin d'un témoin (voiture, maison) à l'échelle px pixels par mètre
  function thingSvg(t, px) {
    return (
      '<svg class="fus-svg" viewBox="' + -t.w / 2 + " " + -t.h + " " + t.w + " " + t.h + '" width="' + (t.w * px).toFixed(1) +
      '" height="' + (t.h * px).toFixed(1) + '" aria-hidden="true">' + t.svg + "</svg>"
    );
  }

  const FLAME_SVG =
    '<svg viewBox="0 0 20 40" preserveAspectRatio="none"><path d="M0 0H20L13 40H7Z" fill="#ff9800"/>' +
    '<path d="M5 0H15L11 24H9Z" fill="#fff59d"/></svg>';

  // Grondement : bruit filtré qui monte puis s'éteint (comme js/bruits.js, sans fichier)
  function rumble(dur) {
    if (KA.quiet || !KA.settings.get("sounds", true)) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      actx = actx || new AC();
      if (actx.state === "suspended") actx.resume();
      const t = actx.currentTime;
      const len = actx.sampleRate * 2;
      const buf = actx.createBuffer(1, len, actx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = actx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const lp = actx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(180, t);
      lp.frequency.linearRampToValueAtTime(900, t + dur * 0.6);
      lp.frequency.linearRampToValueAtTime(300, t + dur);
      const g = actx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.5, t + 0.4);
      g.gain.setValueAtTime(0.5, t + dur - 0.8);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(lp);
      lp.connect(g);
      g.connect(actx.destination);
      src.start(t);
      src.stop(t + dur + 0.05);
    } catch (e) {
      /* audio indisponible */
    }
  }

  // Ordre d'affichage : par famille, puis dans l'ordre de la liste, avec le filtre
  function orderedRockets() {
    const list = [];
    FAMILY_ORDER.forEach((f) => {
      ROCKETS.forEach((r) => {
        if (r.famille === f && (filterKey === "all" || filterKey === f)) list.push(r);
      });
    });
    return list;
  }

  // Dessine toute la scène à la taille actuelle de l'écran
  function render() {
    if (!track || flying) return;
    const H = Math.max(scroll.clientHeight, 200); // même minimum que .fus-view sur écran bas
    const G = H - TAG_H; // ligne du sol
    pxPerM = (G * 0.8) / MAX_H;

    const list = [{ kind: "child" }, { kind: "voiture" }];
    let fam = null;
    orderedRockets().forEach((r) => {
      list.push({ kind: "rocket", r: r, gap: fam !== null && fam !== r.famille });
      fam = r.famille;
    });
    list.push({ kind: "maison" });

    track.innerHTML = "";
    let x = 12;
    list.forEach((it) => {
      if (it.gap) x += FAMILY_GAP;
      let w;
      let inner;
      let id = "";
      if (it.kind === "rocket") {
        const r = it.r;
        id = r.id;
        w = r.h * pxPerM * r.ar;
        const slot = Math.max(w, SLOT_MIN);
        inner =
          '<div class="fus-rocket" style="left:' + ((slot - w) / 2).toFixed(1) + "px;bottom:" + TAG_H +
          "px;width:" + w.toFixed(1) + "px;height:" + (r.h * pxPerM).toFixed(1) + 'px">' +
          rocketImg(r, r.h * pxPerM) + '<div class="fus-flame">' + FLAME_SVG + "</div></div>" +
          '<div class="fus-tag">' + badge(r) + " " + r.nom + "</div>";
        w = slot;
      } else if (it.kind === "child") {
        w = Math.max(CHILD_H * pxPerM, SLOT_MIN);
        inner =
          '<div class="fus-child" style="left:' + ((w - CHILD_H * pxPerM) / 2).toFixed(1) + "px;bottom:" + TAG_H +
          "px;font-size:" + (CHILD_H * pxPerM).toFixed(1) + 'px" aria-hidden="true">🧒</div>' +
          '<div class="fus-tag">🧒 1,10 m</div>';
      } else {
        const t = THINGS[it.kind];
        const sw = t.w * pxPerM;
        w = Math.max(sw, SLOT_MIN);
        inner =
          '<div class="fus-rocket" style="left:' + ((w - sw) / 2).toFixed(1) + "px;bottom:" + TAG_H +
          "px;width:" + sw.toFixed(1) + "px;height:" + (t.h * pxPerM).toFixed(1) + 'px">' + thingSvg(t, pxPerM) + "</div>" +
          '<div class="fus-tag">' + t.tag + "</div>";
      }
      const el = document.createElement("div");
      el.className = "fus-item";
      el.dataset.kind = it.kind;
      if (id) el.dataset.id = id;
      el.style.left = x + "px";
      el.style.width = w + "px";
      el.style.height = H + "px";
      el.innerHTML = inner;
      track.appendChild(el);
      x += w + GAP;
    });

    track.style.width = x + 12 + "px";
    track.style.height = H + "px";
    track.insertAdjacentHTML(
      "afterbegin",
      '<div class="fus-grass" style="top:' + G + "px;width:" + (x + 12) + "px;height:" + TAG_H + 'px"></div>'
    );

    // Règle graduée à gauche, fixe pendant le défilement
    ruler.innerHTML = [0, 25, 50, 75, 100, 125]
      .map((v) => '<div class="fus-tick" style="top:' + (G - v * pxPerM).toFixed(1) + 'px"><span>' + v + " m</span></div>")
      .join("");
  }

  function scheduleRender() {
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(() => {
      renderQueued = false;
      render();
    });
  }

  function clearHighlight() {
    if (!track) return;
    track.querySelectorAll(".fus-item.on").forEach((el) => el.classList.remove("on"));
  }

  function itemOf(r) {
    return track.querySelector('.fus-item[data-id="' + r.id + '"]');
  }

  function closeCard() {
    card.hidden = true;
    if (!flying) clearHighlight();
  }

  // La fiche d'une fusée : gros nom, drapeau, date, taille, dessin agrandi
  function openCard(r, item) {
    clearHighlight();
    item.classList.add("on");
    currentRocket = r;
    card.querySelector(".fus-art").innerHTML = rocketImg(r, 230);
    card.querySelector(".fus-name").textContent = r.nom;
    card.querySelector(".fus-flag").innerHTML = badge(r);
    card.querySelector(".fus-year").textContent = "🎂 " + r.annee;
    card.querySelector(".fus-height").textContent = "📏 " + fmtM(r.h);
    card.hidden = false;
    KA.speak((r.voix || r.nom) + ". " + r.say); // voix : le nom tel qu'il se prononce, s'il diffère de l'écrit
  }

  // Fumée qui monte au pied de la fusée
  function smoke(item) {
    for (let i = 0; i < 14; i++) {
      setTimeout(() => {
        if (!track) return;
        const p = document.createElement("div");
        p.className = "fus-puff";
        const cx = item.offsetLeft + item.offsetWidth / 2 + (Math.random() * 60 - 30);
        p.style.left = cx + "px";
        p.style.top = groundTop() - 10 + "px";
        track.appendChild(p);
        const dx = Math.random() * 60 - 30;
        const anim = p.animate(
          [
            { transform: "translate(-50%, 0) scale(0.4)", opacity: 0.95 },
            { transform: "translate(calc(-50% + " + dx + "px), -" + (60 + Math.random() * 60) + "px) scale(2.6)", opacity: 0 },
          ],
          { duration: 1600, easing: "ease-out" }
        );
        anim.onfinish = () => p.remove();
      }, i * 110);
    }
  }

  function groundTop() {
    return track.clientHeight - TAG_H;
  }

  // Décollage : la fusée monte et sort de l'écran, puis revient à sa place
  function launch(r) {
    const item = itemOf(r);
    if (!item || flying) return;
    flying = true;
    closeCard();
    item.classList.add("on");
    KA.speak("Décollage !");
    rumble(2.8);

    if (reduceMotion()) {
      msgEl.textContent = "🚀 Décollage ! 💨";
      setTimeout(() => {
        msgEl.textContent = "";
        flying = false;
        clearHighlight();
      }, 2500);
      return;
    }

    const rocket = item.querySelector(".fus-rocket");
    const dist = rocket.offsetTop + rocket.offsetHeight + 40;
    rocket.classList.add("burn");
    smoke(item);
    const up = rocket.animate(
      [{ transform: "translateY(0)" }, { transform: "translateY(" + -dist + "px)" }],
      { duration: 2600, easing: "cubic-bezier(.5,0,.9,.6)", fill: "forwards" }
    );
    up.finished
      .then(() => new Promise((res) => setTimeout(res, 900)))
      .then(() => {
        up.cancel();
        rocket.classList.remove("burn");
        const down = rocket.animate(
          [{ transform: "translateY(" + -dist + "px)" }, { transform: "translateY(0)" }],
          { duration: 1400, easing: "ease-in-out" }
        );
        return down.finished;
      })
      .catch(() => {
        /* animation interrompue (écran quitté) */
      })
      .then(() => {
        flying = false;
        clearHighlight();
        render();
      });
  }

  function markFilters() {
    root.querySelectorAll(".fus-filter").forEach((b) => {
      const on = b.dataset.f === filterKey;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  const SHELL =
    '<div class="fus-filters" role="group" aria-label="Choisir les fusées">' +
    FILTERS.map(
      (f) =>
        '<button type="button" class="fus-filter" data-f="' + f.key + '" data-say="' + f.say + '" aria-label="' + f.say +
        '" aria-pressed="false">' + f.ico + "</button>"
    ).join("") +
    "</div>" +
    '<div class="fus-view"><div class="fus-ruler"></div><div class="fus-scroll"><div class="fus-track"></div></div></div>' +
    '<p class="fus-msg" aria-live="polite"></p>' +
    '<div class="fus-card" hidden><div class="fus-box" role="dialog" aria-modal="true" aria-labelledby="fus-name">' +
    '<button type="button" class="chip fus-close" aria-label="Fermer" data-say="Fermer">✖️</button>' +
    '<div class="fus-art"></div>' +
    '<h3 id="fus-name" class="fus-name"></h3>' +
    '<div class="fus-chips"><span class="fus-chip fus-flag"></span><span class="fus-chip fus-year"></span><span class="fus-chip fus-height"></span></div>' +
    '<button type="button" class="btn fus-go" data-say="Décollage">🚀 Décollage !</button>' +
    "</div></div>";

  const panel = {
    init(screen) {
      root = screen;
      root.insertAdjacentHTML("beforeend", SHELL);
      track = root.querySelector(".fus-track");
      scroll = root.querySelector(".fus-scroll");
      ruler = root.querySelector(".fus-ruler");
      card = root.querySelector(".fus-card");
      msgEl = root.querySelector(".fus-msg");

      root.querySelector(".fus-filters").addEventListener("click", (e) => {
        const b = e.target.closest("[data-f]");
        if (!b || flying || b.dataset.f === filterKey) return;
        filterKey = b.dataset.f;
        markFilters();
        scroll.scrollLeft = 0;
        render();
      });

      // Toucher une fusée (ou le sol, l'enfant, la voiture ou la maison)
      track.addEventListener("click", (e) => {
        if (suppressClick) {
          suppressClick = false;
          return;
        }
        const it = e.target.closest(".fus-item");
        if (!it || flying) return;
        if (it.dataset.kind === "rocket") {
          const r = ROCKETS.find((t) => t.id === it.dataset.id);
          if (r) openCard(r, it);
        } else if (it.dataset.kind === "child") {
          KA.speak("Toi, tu mesures environ un mètre dix. Les fusées sont bien plus hautes que toi !");
        } else if (THINGS[it.dataset.kind]) {
          KA.speak(THINGS[it.dataset.kind].say);
        }
      });

      // Glisser la souris pour défiler (sur tablette, le doigt défile déjà)
      scroll.addEventListener("pointerdown", (e) => {
        if (e.pointerType !== "mouse") return;
        suppressClick = false;
        drag = { x: e.clientX, left: scroll.scrollLeft, moved: false };
      });
      scroll.addEventListener("pointermove", (e) => {
        if (!drag) return;
        const dx = e.clientX - drag.x;
        if (Math.abs(dx) > 5) {
          drag.moved = true;
          scroll.scrollLeft = drag.left - dx;
        }
      });
      const endDrag = () => {
        if (drag && drag.moved) suppressClick = true;
        drag = null;
      };
      scroll.addEventListener("pointerup", endDrag);
      scroll.addEventListener("pointerleave", endDrag);

      card.addEventListener("click", (e) => {
        if (e.target === card || e.target.closest(".fus-close")) {
          closeCard();
        } else if (e.target.closest(".fus-go") && currentRocket) {
          launch(currentRocket);
        }
      });

      if (window.ResizeObserver) {
        new ResizeObserver(() => scheduleRender()).observe(scroll);
      } else {
        window.addEventListener("resize", scheduleRender);
      }
      markFilters();
    },
    enter() {
      render();
    },
    leave() {
      closeCard();
    },
  };

  KA.panels.fusees = panel;
})();

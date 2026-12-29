/* Panneau Décore : une scène (sapin, château, espace, jungle, scène de spectacle) à décorer avec des autocollants.
   On glisse un autocollant du bac vers la scène (ou on le touche pour le poser au milieu), on le redéplace,
   un appui court le fait grossir, et on le tire sur la poubelle pour l'enlever. Chaque décor garde sa scène. */
(function () {
  "use strict";

  const KA = window.KA;

  // Décors : nom lu à voix haute, icône du bouton, autocollants du bac
  const DECORS = {
    sapin: {
      label: "Sapin de Noël",
      ico: "🎄",
      stickers: ["🔴", "🟡", "🔵", "⭐", "🎁", "🔔", "🍬", "🕯️", "🎅", "🦌", "⛄", "❄️"],
    },
    chateau: {
      label: "Château de princesse",
      ico: "🏰",
      stickers: ["👸", "🤴", "🦄", "🧚", "🐉", "👑", "💎", "🌹", "🦋", "🌈"],
    },
    espace: {
      label: "Espace",
      ico: "🪐",
      stickers: ["🚀", "🛸", "👽", "🌙", "⭐", "☄️", "🪐", "👩‍🚀", "🛰️"],
    },
    jungle: {
      label: "Jungle des dinosaures",
      ico: "🦕",
      stickers: ["🦕", "🦖", "🥚", "🌴", "🌋", "🦴", "🐊", "🦜"],
    },
    scene: {
      label: "Scène de spectacle",
      ico: "🎤",
      stickers: ["💃", "🕺", "🎤", "🎸", "🥁", "🎹", "🎺", "🪩", "🎵"],
    },
  };
  const ORDER = ["sapin", "chateau", "espace", "jungle", "scene"];
  const SIZES = [1, 1.5, 2, 0.7]; // paliers de l'appui court
  const MAX_PIECES = 80;
  const BASE = 0.1; // taille de base d'un autocollant, en fraction de la largeur de la scène (10cqw en CSS)

  let decor = "sapin";
  let items = []; // autocollants posés : { e, x, y, s } (x, y en % de la scène)
  let tab = 0; // onglet du bac : 0 = autocollants du décor, 1 = 🏆 (si débloqués)
  let keeping = false;
  let ghost = null; // autocollant qui suit le doigt pendant un glisser depuis le bac
  const els = {};

  // ---------- Décors en SVG (sans image externe, pour pouvoir les sérialiser en PNG) ----------
  // Étoiles fixes : même ciel à chaque ouverture (générateur pseudo-aléatoire à graine)
  function stars(seed, n, maxY, color) {
    let s = seed;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    let out = "";
    for (let i = 0; i < n; i++) {
      const x = (rnd() * 400).toFixed(1);
      const y = (rnd() * maxY).toFixed(1);
      const r = (0.6 + rnd() * 1.6).toFixed(1);
      out += `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" opacity="${(0.5 + rnd() * 0.5).toFixed(2)}"/>`;
    }
    return out;
  }

  // Palmier : tronc courbe et six feuilles autour du sommet
  function palm(x, y, h, lean) {
    const tx = x + lean;
    const ty = y - h;
    let out = `<path d="M${x} ${y} Q${x + lean / 3} ${y - h / 2} ${tx} ${ty}" stroke="#8d6e63" stroke-width="8" fill="none" stroke-linecap="round"/>`;
    [-165, -120, -70, -20, 25, 150].forEach((a) => {
      out += `<ellipse cx="${tx + 28}" cy="${ty}" rx="30" ry="8" fill="#2e7d32" transform="rotate(${a} ${tx} ${ty})"/>`;
    });
    return out;
  }

  const ART = {
    sapin: () => `
      <defs><linearGradient id="sc-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1d3a"/><stop offset="1" stop-color="#2a4f8f"/></linearGradient></defs>
      <rect width="400" height="300" fill="url(#sc-sky)"/>
      ${stars(7, 35, 170, "#ffffff")}
      <rect x="186" y="236" width="28" height="30" fill="#6d4c41"/>
      <polygon points="200,40 240,110 160,110" fill="#2e7d32"/>
      <polygon points="200,85 262,175 138,175" fill="#2e7d32"/>
      <polygon points="200,135 282,236 118,236" fill="#388e3c"/>
      <polygon points="200,4 207,20 224,20 210,30 216,46 200,36 184,46 190,30 176,20 193,20" fill="#ffd54f"/>
      <g fill="#ffffff" opacity="0.85">
        <circle cx="200" cy="118" r="4"/><circle cx="178" cy="150" r="4"/><circle cx="222" cy="152" r="4"/>
        <circle cx="150" cy="200" r="4"/><circle cx="250" cy="204" r="4"/><circle cx="200" cy="205" r="4"/>
      </g>
      <path d="M0 262 Q100 240 200 254 T400 248 V300 H0Z" fill="#f4fbff"/>`,

    chateau: () => `
      <defs><linearGradient id="sc-ch" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f8bbd0"/><stop offset="1" stop-color="#fce4ec"/></linearGradient></defs>
      <rect width="400" height="300" fill="url(#sc-ch)"/>
      <circle cx="60" cy="60" r="30" fill="#fff59d"/>
      <ellipse cx="300" cy="52" rx="42" ry="14" fill="#ffffff" opacity="0.85"/>
      <ellipse cx="250" cy="82" rx="28" ry="10" fill="#ffffff" opacity="0.85"/>
      <path d="M0 230 Q120 170 230 230 T400 215 V300 H0Z" fill="#a5d6a7"/>
      <path d="M0 255 Q150 215 300 255 T400 245 V300 H0Z" fill="#81c784"/>
      <rect x="110" y="130" width="180" height="110" fill="#fafafa" stroke="#ce93d8" stroke-width="3"/>
      <rect x="72" y="100" width="54" height="140" fill="#fafafa" stroke="#ce93d8" stroke-width="3"/>
      <rect x="274" y="100" width="54" height="140" fill="#fafafa" stroke="#ce93d8" stroke-width="3"/>
      <rect x="165" y="74" width="70" height="166" fill="#fafafa" stroke="#ce93d8" stroke-width="3"/>
      <polygon points="66,100 99,56 132,100" fill="#ab47bc"/>
      <polygon points="268,100 301,56 334,100" fill="#ab47bc"/>
      <polygon points="159,74 200,22 241,74" fill="#ec407a"/>
      <line x1="200" y1="22" x2="200" y2="2" stroke="#555555" stroke-width="2"/>
      <polygon points="200,2 224,10 200,18" fill="#ffeb3b"/>
      <circle cx="99" cy="150" r="7" fill="#90caf9"/>
      <circle cx="301" cy="150" r="7" fill="#90caf9"/>
      <rect x="190" y="104" width="20" height="28" rx="10" fill="#90caf9"/>
      <path d="M182 240 V208 Q200 186 218 208 V240Z" fill="#6a1b9a"/>`,

    espace: () => `
      <defs><linearGradient id="sc-sp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0d0221"/><stop offset="0.6" stop-color="#1a1a40"/><stop offset="1" stop-color="#3c1361"/></linearGradient></defs>
      <rect width="400" height="300" fill="url(#sc-sp)"/>
      ${stars(11, 60, 300, "#ffffff")}
      <circle cx="290" cy="105" r="52" fill="#ff8a65"/>
      <path d="M244 95 Q290 124 336 95" stroke="#e64a19" stroke-width="6" fill="none" opacity="0.5"/>
      <ellipse cx="290" cy="112" rx="88" ry="20" fill="none" stroke="#ffe082" stroke-width="7" opacity="0.9" transform="rotate(-14 290 112)"/>
      <circle cx="80" cy="220" r="22" fill="#cfd8dc"/>
      <circle cx="72" cy="214" r="5" fill="#b0bec5"/>
      <circle cx="88" cy="228" r="3" fill="#b0bec5"/>`,

    jungle: () => `
      <defs><linearGradient id="sc-ju" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4fc3f7"/><stop offset="1" stop-color="#e1f5fe"/></linearGradient></defs>
      <rect width="400" height="300" fill="url(#sc-ju)"/>
      <circle cx="340" cy="50" r="26" fill="#fff176"/>
      <circle cx="230" cy="60" r="14" fill="#cfd8dc" opacity="0.8"/>
      <circle cx="246" cy="44" r="18" fill="#cfd8dc" opacity="0.8"/>
      <circle cx="268" cy="30" r="12" fill="#cfd8dc" opacity="0.8"/>
      <polygon points="120,240 200,90 230,90 300,240" fill="#6d4c41"/>
      <ellipse cx="212" cy="88" rx="22" ry="8" fill="#ff5722"/>
      <path d="M0 230 Q200 210 400 232 V300 H0Z" fill="#43a047"/>
      ${palm(40, 250, 130, 24)}
      ${palm(360, 255, 110, -20)}
      <ellipse cx="90" cy="262" rx="46" ry="20" fill="#2e7d32"/>
      <ellipse cx="320" cy="270" rx="52" ry="18" fill="#1b5e20"/>`,

    scene: () => `
      <rect width="400" height="300" fill="#1a0033"/>
      <polygon points="115,35 125,35 170,250 50,250" fill="#fff59d" opacity="0.15"/>
      <polygon points="285,35 275,35 230,250 350,250" fill="#fff59d" opacity="0.15"/>
      <rect x="0" y="252" width="400" height="48" fill="#4e342e"/>
      <rect x="0" y="246" width="400" height="8" fill="#8d6e63"/>
      <path d="M0 0 H140 Q100 150 130 300 H0Z" fill="#c62828"/>
      <path d="M400 0 H260 Q300 150 270 300 H400Z" fill="#c62828"/>
      <path d="M30 0 Q60 150 20 300" stroke="#8e0000" stroke-width="6" fill="none"/>
      <path d="M80 0 Q110 150 70 300" stroke="#8e0000" stroke-width="5" fill="none"/>
      <path d="M370 0 Q340 150 380 300" stroke="#8e0000" stroke-width="6" fill="none"/>
      <path d="M320 0 Q290 150 330 300" stroke="#8e0000" stroke-width="5" fill="none"/>
      <path d="M0 0 H400 V30 Q370 50 340 30 Q310 50 280 30 Q250 50 220 30 Q190 50 160 30 Q130 50 100 30 Q70 50 40 30 Q10 50 0 30Z" fill="#b71c1c"/>
      <circle cx="120" cy="30" r="10" fill="#ffee58"/>
      <circle cx="280" cy="30" r="10" fill="#ffee58"/>`,
  };

  // Décor complet en SVG (taille w × h, même dessin partout : à l'écran et dans le PNG)
  function artSvg(key, w, h, cls) {
    return `<svg xmlns="http://www.w3.org/2000/svg" class="${cls || ""}" width="${w}" height="${h}" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice">${ART[key]()}</svg>`;
  }

  // ---------- Outils ----------
  function mk(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  }

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  function inside(el, x, y) {
    const r = el.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  }

  // Position d'un point de l'écran en % de la scène
  function pctOf(x, y) {
    const r = els.stage.getBoundingClientRect();
    return {
      x: clamp(((x - r.left) / r.width) * 100, 2, 98),
      y: clamp(((y - r.top) / r.height) * 100, 2, 98),
    };
  }

  function tone(freq, dur) {
    if (typeof KA.tone === "function") KA.tone(freq, dur, "triangle", 0.2);
  }

  function nearestSize(s) {
    let best = 0;
    SIZES.forEach((v, i) => {
      if (Math.abs(v - s) < Math.abs(SIZES[best] - s)) best = i;
    });
    return best;
  }

  // ---------- Sauvegarde : une scène par décor ----------
  function loadItems(key) {
    const list = KA.ls.get("mcm.scene." + key, []);
    if (!Array.isArray(list)) return [];
    return list
      .filter((i) => i && typeof i.e === "string")
      .map((i) => ({ e: i.e, x: Number(i.x) || 50, y: Number(i.y) || 50, s: Number(i.s) || 1 }));
  }

  function save() {
    changed.add(decor); // la scène a changé depuis son dernier « J'ai fini »
    KA.ls.set(
      "mcm.scene." + decor,
      items.map((i) => ({ e: i.e, x: Math.round(i.x * 10) / 10, y: Math.round(i.y * 10) / 10, s: i.s }))
    );
  }

  // ---------- Bac d'autocollants : onglets ----------
  // 🏆 n'apparaît que si des autocollants sont débloqués (KA.stars.unlocked, un tableau d'emojis)
  function unlockedStickers() {
    try {
      const u = KA.stars && KA.stars.unlocked ? KA.stars.unlocked() : null;
      return Array.isArray(u) ? u.filter((x) => typeof x === "string") : [];
    } catch (e) {
      return [];
    }
  }

  function tabList() {
    const tabs = [{ ico: DECORS[decor].ico, label: "Autocollants", list: DECORS[decor].stickers }];
    const won = unlockedStickers();
    if (won.length) tabs.push({ ico: "🏆", label: "Mes trophées", list: won });
    return tabs;
  }

  function renderTabs() {
    const tabs = tabList();
    if (tab >= tabs.length) tab = 0;
    els.tabs.innerHTML = "";
    tabs.forEach((t, i) => {
      const b = mk("button", "scene-tab" + (i === tab ? " on" : ""), t.ico);
      b.setAttribute("aria-label", t.label);
      b.addEventListener("click", () => {
        tab = i;
        renderTabs();
        renderTray();
      });
      els.tabs.appendChild(b);
    });
  }

  function renderTray() {
    const list = tabList()[tab].list;
    els.tray.innerHTML = "";
    list.forEach((emoji) => {
      const b = mk("button", "scene-sticker", emoji);
      b.setAttribute("aria-label", emoji);
      b.addEventListener("pointerdown", (ev) => startTrayDrag(ev, emoji));
      // Clavier (Entrée) : pose l'autocollant au milieu ; un appui tactile a detail > 0 et est géré au pointerup
      b.addEventListener("click", (ev) => {
        if (ev.detail === 0) addPiece(emoji, 50, 50);
      });
      els.tray.appendChild(b);
    });
  }

  // ---------- Scène ----------
  function makePiece(it) {
    const el = mk("div", "scene-piece", it.e);
    el.style.left = it.x + "%";
    el.style.top = it.y + "%";
    el.style.setProperty("--s", it.s);
    el.addEventListener("pointerdown", (ev) => pieceDown(ev, it, el));
    return el;
  }

  function renderPieces() {
    els.layer.innerHTML = "";
    items.forEach((it) => els.layer.appendChild(makePiece(it)));
  }

  function renderArt() {
    els.stage.innerHTML =
      artSvg(decor, 400, 300, "scene-art") +
      '<div class="scene-layer"></div><div class="scene-bin" aria-hidden="true">🗑️</div>';
    els.layer = els.stage.querySelector(".scene-layer");
    els.bin = els.stage.querySelector(".scene-bin");
    renderPieces();
  }

  function addPiece(emoji, x, y) {
    if (items.length >= MAX_PIECES) {
      KA.speak("Il n'y a plus de place !");
      return;
    }
    const it = { e: emoji, x: clamp(x, 2, 98), y: clamp(y, 2, 98), s: 1 };
    items.push(it);
    els.layer.appendChild(makePiece(it));
    save();
    tone(880, 0.12);
  }

  // Lumière pendant un glisser : la scène s'éclaire, la poubelle apparaît
  function dragLook(on) {
    els.stage.classList.toggle("dragging", on);
    if (!on) els.bin.classList.remove("hot");
  }

  // Glisser un autocollant du bac : il suit le doigt, puis se pose sur la scène
  function startTrayDrag(ev, emoji) {
    if (ev.button > 0) return;
    // Pas de preventDefault : le bac défile au doigt (touch-action: pan-x sur l'autocollant)
    const btn = ev.currentTarget;
    const pid = ev.pointerId;
    btn.setPointerCapture(pid);
    const sx = ev.clientX;
    const sy = ev.clientY;
    let moved = false;
    ghost.textContent = emoji;

    // Fin du suivi du geste (sans toucher à l'affichage)
    const end = () => {
      btn.removeEventListener("pointermove", move);
      btn.removeEventListener("pointerup", up);
      btn.removeEventListener("pointercancel", stop);
      if (btn.hasPointerCapture(pid)) btn.releasePointerCapture(pid);
    };

    const move = (m) => {
      const dx = m.clientX - sx;
      const dy = m.clientY - sy;
      if (!moved) {
        if (Math.hypot(dx, dy) <= 10) return;
        // Mouvement surtout horizontal : c'est un défilement du bac, on abandonne le geste
        if (Math.abs(dx) >= Math.abs(dy)) {
          end();
          return;
        }
        // Mouvement surtout vertical : le glisser commence
        moved = true;
        ghost.style.display = "block";
        dragLook(true);
      }
      ghost.style.left = m.clientX + "px";
      ghost.style.top = m.clientY + "px";
      els.bin.classList.toggle("hot", inside(els.bin, m.clientX, m.clientY));
    };

    const stop = () => {
      end();
      ghost.style.display = "none";
      dragLook(false);
    };

    const up = (u) => {
      const wasMoved = moved;
      stop();
      if (!wasMoved) {
        // Simple appui : l'autocollant se pose près du centre
        addPiece(emoji, 50 + (Math.random() - 0.5) * 30, 50 + (Math.random() - 0.5) * 24);
      } else if (inside(els.stage, u.clientX, u.clientY) && !inside(els.bin, u.clientX, u.clientY)) {
        const p = pctOf(u.clientX, u.clientY);
        addPiece(emoji, p.x, p.y);
      }
    };

    btn.addEventListener("pointermove", move);
    btn.addEventListener("pointerup", up);
    btn.addEventListener("pointercancel", stop);
  }

  // Un autocollant posé : glisser pour le déplacer, le tirer sur la poubelle pour l'enlever,
  // un appui court le fait grossir (1 → 1,5 → 2 → 0,7 → 1)
  function pieceDown(ev, it, el) {
    if (ev.button > 0) return;
    ev.preventDefault();
    ev.stopPropagation();
    el.setPointerCapture(ev.pointerId);
    const r = el.getBoundingClientRect();
    const offX = ev.clientX - (r.left + r.width / 2);
    const offY = ev.clientY - (r.top + r.height / 2);
    const sx = ev.clientX;
    const sy = ev.clientY;
    const t0 = Date.now();
    let moved = false;
    el.classList.add("held");
    dragLook(true);

    const move = (m) => {
      if (!moved && Math.hypot(m.clientX - sx, m.clientY - sy) > 10) moved = true;
      if (!moved) return;
      const sr = els.stage.getBoundingClientRect();
      it.x = clamp(((m.clientX - offX - sr.left) / sr.width) * 100, 2, 98);
      it.y = clamp(((m.clientY - offY - sr.top) / sr.height) * 100, 2, 98);
      el.style.left = it.x + "%";
      el.style.top = it.y + "%";
      els.bin.classList.toggle("hot", inside(els.bin, m.clientX, m.clientY));
    };

    const stop = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", stop);
      el.classList.remove("held");
      dragLook(false);
    };

    const up = (u) => {
      const wasMoved = moved;
      const quick = Date.now() - t0 < 400;
      stop();
      if (wasMoved) {
        if (inside(els.bin, u.clientX, u.clientY)) {
          items = items.filter((i) => i !== it);
          el.remove();
          tone(330, 0.15);
        }
        save();
      } else if (quick) {
        const i = nearestSize(it.s);
        it.s = SIZES[(i + 1) % SIZES.length];
        el.style.setProperty("--s", it.s);
        save();
        tone(660, 0.1);
      }
    };

    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", stop);
  }

  function setDecor(key) {
    decor = key;
    tab = 0;
    KA.ls.set("mcm.scene.last", key);
    items = loadItems(key);
    els.backs.forEach((b) => {
      const on = b.dataset.decor === key;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    renderArt();
    renderTabs();
    renderTray();
  }

  // Image PNG (800 × 600) de la scène telle qu'elle est affichée. Le décor et les autocollants
  // sont lus avant la première attente, donc l'image correspond bien à la scène du moment.
  async function sceneBlob() {
    const dec = decor;
    const pieces = items.slice();
    const W = 800;
    const H = 600;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    const svgText = artSvg(dec, W, H);
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgText);
    });
    ctx.drawImage(img, 0, 0, W, H);

    // Autocollants : même taille et même position qu'à l'écran
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    pieces.forEach((it) => {
      ctx.font = BASE * W * it.s + "px 'Segoe UI Emoji', 'Apple Color Emoji', 'Noto Color Emoji', sans-serif";
      ctx.fillText(it.e, (it.x / 100) * W, (it.y / 100) * H);
    });

    return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  }

  // ---------- 📷 Garder en dessin : la scène devient une image PNG dans « Mes dessins » ----------
  async function keepDrawing() {
    if (keeping) return;
    keeping = true;
    try {
      const blob = await sceneBlob();
      await KA.db.put({ id: KA.db.newId("drawing"), kind: "drawing", createdAt: Date.now(), blob });
      KA.speak("C'est rangé dans tes dessins !");
    } catch (e) {
      KA.speak("Oups, ça n'a pas marché");
    } finally {
      keeping = false;
    }
  }

  // ---------- ✅ J'ai fini : la scène va dans la Galerie, une étoile seulement la première fois par décor ----------
  const DONE_KEY = "mcm.scene.done"; // décors déjà finis
  const changed = new Set(); // décors modifiés depuis leur dernier « J'ai fini » (en mémoire)

  async function finishScene() {
    if (keeping) return;
    if (!items.length) {
      KA.speak("Mets d'abord un autocollant !");
      return;
    }
    const key = decor;
    const done = KA.ls.get(DONE_KEY, []);
    const already = done.includes(key);
    if (already && !changed.has(key)) {
      KA.speak("C'est déjà dans la galerie.");
      return;
    }
    keeping = true;
    try {
      const blob = await sceneBlob();
      // Même forme que les photos de la Galerie (kind « photo », blob)
      await KA.db.put({ id: KA.db.newId("photo"), kind: "photo", createdAt: Date.now(), name: "scene.png", blob });
      changed.delete(key);
      if (!already) {
        done.push(key);
        KA.ls.set(DONE_KEY, done);
        KA.stars.add(1);
      }
      KA.speak("Bravo ! C'est dans la galerie.");
    } catch (e) {
      KA.speak("Oups, ça n'a pas marché");
    } finally {
      keeping = false;
    }
  }

  KA.panels.scene = {
    init(root) {
      els.stage = root.querySelector("#scene-stage");
      els.tabs = root.querySelector("#scene-tabs");
      els.tray = root.querySelector("#scene-tray");
      els.clear = root.querySelector("#scene-clear");
      els.keep = root.querySelector("#scene-keep");
      els.backs = Array.from(root.querySelectorAll("[data-decor]"));

      ghost = mk("div", "scene-ghost");
      ghost.style.display = "none";
      document.body.appendChild(ghost);

      els.backs.forEach((b) => {
        b.addEventListener("click", () => {
          setDecor(b.dataset.decor);
          KA.speak(DECORS[b.dataset.decor].label);
        });
      });

      // Tout enlever : double appui pour confirmer
      els.clear.addEventListener("click", () =>
        KA.armed(els.clear, () => {
          items = [];
          save();
          renderPieces();
          tone(440, 0.15);
        })
      );

      els.keep.addEventListener("click", keepDrawing);
      root.querySelector("#scene-done").addEventListener("click", finishScene);

      const last = KA.ls.get("mcm.scene.last", "sapin");
      setDecor(DECORS[last] ? last : "sapin");
    },
    enter() {
      // Les trophées peuvent avoir changé pendant qu'on jouait ailleurs
      renderTabs();
      renderTray();
    },
  };
})();

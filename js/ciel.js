/* Le ciel étoilé : une carte du ciel à faire tourner du doigt.
   Données : data/constellations.js (d3-celestial, Olaf Frohn, BSD-3-Clause).
   Projection stéréographique centrée sur un point ; l'est est à gauche, comme sur une carte du ciel.
   Modes (🌙 ce soir par défaut, puis les saisons à 22 h, puis tout le ciel) : seules les constellations
   connues et visibles (hauteur ≥ 20°) au moment du mode sont dessinées et touchables.
   Lieu : la position de l'appareil (demandée à l'entrée dans l'écran, gardée dans mcm.ciel.geo), sinon Paris. */
(function () {
  "use strict";

  const KA = window.KA;
  const D2R = Math.PI / 180;
  const R2D = 180 / Math.PI;
  const HOME = { ra: 172, dec: 64 }; // départ : la Grande Ourse et l'Étoile polaire
  const ZOOM_MIN = 0.5;
  const ZOOM_MAX = 8;
  const TAP_RADIUS = 42; // px : distance max entre le doigt et une constellation
  // Constellations célèbres : pour 🎲 et pour 🎯
  const FAMOUS = ["UMa", "Ori", "Cas", "Cyg", "Leo", "Sco", "Tau", "Cru", "Lyr", "Gem", "Cnc", "Sgr", "UMi", "Peg", "Aql"];
  // Constellations connues : seules celles-ci apparaissent dans les modes 1 à 5
  const NOTABLE = ["UMa","UMi","Cas","Cep","Dra","Cyg","Lyr","Aql","Her","Boo","CrB","Leo","Vir","Lib","Sco","Sgr","Cap","Aqr","Psc","Ari","Tau","Gem","Cnc","Ori","CMa","CMi","Aur","Per","And","Peg","Del","Oph","Cru","Cen","Car","PsA"];
  // Modes : date [mois, jour] à 22 h (null = ce soir) ; « all » = tout le ciel
  const MODES = [
    { id: "soir", ico: "🌙", name: "Ce soir", say: "Le ciel de ce soir", date: null },
    { id: "printemps", ico: "🌸", name: "Printemps", say: "Le ciel du printemps", date: [3, 15] },
    { id: "ete", ico: "☀️", name: "Été", say: "Le ciel de l'été", date: [6, 15] },
    { id: "automne", ico: "🍂", name: "Automne", say: "Le ciel de l'automne", date: [9, 15] },
    { id: "hiver", ico: "❄️", name: "Hiver", say: "Le ciel de l'hiver", date: [0, 15] },
    { id: "tout", ico: "🌌", name: "Tout le ciel", say: "Tout le ciel", all: true },
  ];
  // Étoile polaire et les deux « étoiles gardes » de la casserole (Merak, Dubhe) qui la montrent
  const POLARIS = [37.95, 89.26];
  const MERAK = [165.4603, 56.3824];
  const DUBHE = [165.932, 61.751];

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const wrap180 = (v) => ((((v + 180) % 360) + 360) % 360) - 180;
  const reduceMotion = () => !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  let root, wrapEl, canvas, ctx, banner, bannerIco, bannerName, loadingEl, findBtn;
  let gameBox, againBtn, quitBtn; // boutons 🔁 et ✖️ dans le bandeau (en partie)
  let modeBtn, modeMenu, modeOpts = []; // menu des modes (en haut à droite)
  let data = null; // liste des constellations, une fois chargée
  let byId = {};
  let mode = MODES[0]; // mode affiché (🌙 ce soir par défaut)
  let shown = null; // ids des constellations du mode ; null = toutes
  let loading = false;
  let W = 0;
  let H = 0;
  let dpr = 1;
  const view = { ra: HOME.ra, dec: HOME.dec, zoom: 1 };
  let stars = []; // étoiles de fond, fixes à l'écran (décor)
  let sel = null; // constellation allumée
  let find = null; // partie en cours : { id, errors, phase } (question « Où est … ? »)
  let nextTimer = null; // question suivante, après une bonne réponse
  let lastAsked = null; // dernière question posée (pour ne pas la répéter)
  let flash = null; // { id, t0 } : clignotement après deux erreurs
  let anim = null; // rotation ou zoom animés
  let inertia = null; // glissement qui continue après le doigt levé
  let drag = null; // geste en cours (un doigt)
  let pinch = null; // pincement à deux doigts
  const pts = new Map(); // pointeurs actifs : id -> { x, y } (px, dans le canvas)
  let frameQueued = false;

  // ---------- Données ----------
  // Temps sidéral local en degrés (longitude est positive)
  function lstDeg(date, lon) {
    const jd = date.getTime() / 86400000 + 2440587.5;
    return 280.46061837 + 360.98564736629 * (jd - 2451545) + lon;
  }

  // Ids des constellations connues (NOTABLE) dont le centre est à 20° ou plus au-dessus de l'horizon,
  // ou qui ne se couchent jamais à cette latitude
  function visibleIds(date, lat, lon) {
    const lst = lstDeg(date, lon) * D2R;
    const la = lat * D2R;
    return NOTABLE.filter((id) => {
      const c = byId[id];
      if (!c) return false;
      const dec = c.c[1] * D2R;
      const s = Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(lst - c.c[0] * D2R);
      // Toujours au-dessus de l'horizon ici (Grande Ourse, Cassiopée… en France) : on la montre toute l'année
      const neverSets = c.c[1] * Math.sign(lat) + Math.abs(lat) - 90 >= 5;
      return neverSets || Math.asin(clamp(s, -1, 1)) >= 20 * D2R;
    });
  }

  // Position valide : nombres finis, lat dans [-90, 90], lon dans [-180, 180]
  function validGeo(g) {
    return !!g && Number.isFinite(g.lat) && Number.isFinite(g.lon) && Math.abs(g.lat) <= 90 && Math.abs(g.lon) <= 180;
  }

  // Lieu du calcul : la dernière position de l'appareil (mcm.ciel.geo), sinon Paris
  function site() {
    const g = KA.ls.get("mcm.ciel.geo", null);
    return validGeo(g) ? { lat: g.lat, lon: g.lon } : KA.config.fallbackLocation;
  }

  // Position de l'appareil, demandée à l'entrée dans l'écran (une fois par entrée, repli silencieux).
  // Si elle diffère de plus d'un degré, on recalcule le mode et on recentre ; si l'écran est fermé, on garde seulement la position.
  function askPlace() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const g = { lat: p.coords.latitude, lon: p.coords.longitude };
        if (!validGeo(g)) return;
        const cur = site();
        KA.ls.set("mcm.ciel.geo", g);
        if (!root.classList.contains("active")) return; // écran quitté : pas de redessin
        if (!mode.all && (Math.abs(g.lat - cur.lat) > 1 || Math.abs(g.lon - cur.lon) > 1)) {
          stopFind();
          applyMode(mode, false);
        }
      },
      () => {}, // refus ou échec : on garde le lieu courant, sans message
      { timeout: 8000, maximumAge: 3600000 }
    );
  }

  // Date du mode : 22 h, à la date du mode (ou aujourd'hui pour « ce soir »)
  function modeTime(m) {
    const n = new Date();
    const [mo, d] = m.date || [n.getMonth(), n.getDate()];
    return new Date(n.getFullYear(), mo, d, 22, 0);
  }

  // Une constellation fait-elle partie du mode ?
  function on(c) {
    return !shown || shown.has(c.id);
  }

  // Étoile polaire et casserole : montrées si la Grande Ourse ou la Petite Ourse sont dans le mode
  function polarisOn() {
    return !shown || shown.has("UMa") || shown.has("UMi");
  }

  // Candidates pour 🎲 et 🎯 : les célèbres du mode, sinon toutes celles du mode
  function candidates(exclude) {
    let p = FAMOUS.filter((id) => id !== exclude && on(byId[id]));
    if (p.length < 3) p = data.filter((c) => c.id !== exclude && on(c)).map((c) => c.id);
    return p;
  }

  function prepare(list) {
    byId = {};
    for (const c of list) {
      byId[c.id] = c;
      // Rayon angulaire : distance du centre au point le plus éloigné des lignes
      const r0 = c.c[0] * D2R;
      const d0 = c.c[1] * D2R;
      let m = 0;
      for (const seg of c.l) {
        for (const p of seg) {
          const d = p[1] * D2R;
          const cosd = Math.sin(d0) * Math.sin(d) + Math.cos(d0) * Math.cos(d) * Math.cos(p[0] * D2R - r0);
          m = Math.max(m, Math.acos(clamp(cosd, -1, 1)));
        }
      }
      c.rad = Math.max(m, 0.02);
      // Points des astérismes, pour les dessiner plus gros dans la boucle des sommets
      if (c.a) c.aKeys = new Set(c.a.flat().map((p) => p[0] + "," + p[1]));
    }
  }

  function load() {
    if (data || loading) return;
    loading = true;
    loadingEl.textContent = "⏳";
    loadingEl.hidden = false;
    KA.loadData("constellations")
      .then((list) => {
        prepare(list);
        data = list;
        applyMode(mode, true); // les constellations du mode ne sont connues qu'à présent
        loading = false;
        loadingEl.hidden = true;
        requestDraw();
      })
      .catch(() => {
        loading = false;
        loadingEl.textContent = "⚠️";
        loadingEl.hidden = false;
      });
  }

  // ---------- Projection ----------
  // Taille de la carte : 80 % du petit côté de l'écran à zoom 1 (environ 70° visibles)
  function scale() {
    return Math.min(W, H) * 0.8 * view.zoom;
  }

  // [x, y] en radians autour du centre de vue (x vers l'est), ou null si le point est derrière
  function proj(ra, dec) {
    const a = (ra - view.ra) * D2R;
    const d = dec * D2R;
    const d0 = view.dec * D2R;
    const sd = Math.sin(d);
    const cd = Math.cos(d);
    const sd0 = Math.sin(d0);
    const cd0 = Math.cos(d0);
    const den = 1 + sd0 * sd + cd0 * cd * Math.cos(a);
    if (den < 0.03) return null;
    const k = 2 / den;
    return [k * cd * Math.sin(a), k * (cd0 * sd - sd0 * cd * Math.cos(a))];
  }

  // Position à l'écran (px CSS) : x inversé pour que l'est soit à gauche
  function screenOf(ra, dec) {
    const p = proj(ra, dec);
    if (!p) return null;
    const s = scale();
    return [W / 2 - p[0] * s, H / 2 - p[1] * s];
  }

  // Déplace le centre de vue de (dx, dy) px : la carte suit le doigt
  function pan(dx, dy) {
    const s = scale();
    const cosd = Math.max(0.15, Math.cos(view.dec * D2R));
    view.ra = wrap180(view.ra + (dx / s / cosd) * R2D);
    view.dec = clamp(view.dec + (dy / s) * R2D, -85, 85);
  }

  // Tourne (et zoome) doucement vers un point ; saut direct si l'animation est désactivée
  function goTo(ra, dec, zoom) {
    inertia = null;
    const dec1 = clamp(dec, -85, 85);
    const z1 = clamp(zoom == null ? view.zoom : zoom, ZOOM_MIN, ZOOM_MAX);
    if (reduceMotion()) {
      view.ra = wrap180(ra);
      view.dec = dec1;
      view.zoom = z1;
      anim = null;
    } else {
      anim = {
        t0: performance.now(),
        dur: 1400,
        ra0: view.ra,
        dra: wrap180(ra - view.ra),
        dec0: view.dec,
        dec1,
        z0: view.zoom,
        z1,
      };
    }
    requestDraw();
  }

  // Point de la sphère (vecteur unitaire) pour [RA, Dec] en degrés
  function unitVec(p) {
    const a = p[0] * D2R;
    const d = p[1] * D2R;
    return [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
  }

  // Points le long du grand cercle de a à b (interpolation sphérique), en [RA, Dec] en degrés
  function arcPoints(a, b, n) {
    const u = unitVec(a);
    const v = unitVec(b);
    const dot = clamp(u[0] * v[0] + u[1] * v[1] + u[2] * v[2], -1, 1);
    const w = Math.acos(dot);
    const out = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      let x;
      let y;
      let z;
      if (w < 1e-9) {
        x = u[0];
        y = u[1];
        z = u[2];
      } else {
        const k1 = Math.sin((1 - t) * w) / Math.sin(w);
        const k2 = Math.sin(t * w) / Math.sin(w);
        x = k1 * u[0] + k2 * v[0];
        y = k1 * u[1] + k2 * v[1];
        z = k1 * u[2] + k2 * v[2];
      }
      out.push([wrap180(Math.atan2(y, x) * R2D), Math.asin(clamp(z, -1, 1)) * R2D]);
    }
    return out;
  }

  // ---------- Dessin ----------
  function makeStars() {
    let s = 12345; // suite pseudo-aléatoire fixe : le décor ne change pas d'une fois à l'autre
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    stars = [];
    for (let i = 0; i < 260; i++) {
      stars.push({ x: rnd(), y: rnd(), r: 0.4 + rnd() * 1.1, a: 0.3 + rnd() * 0.7 });
    }
  }

  function flashing(id, now) {
    if (!flash || flash.id !== id) return false;
    return Math.floor((now - flash.t0) / 300) % 2 === 0;
  }

  function draw(now) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#050820");
    g.addColorStop(1, "#0d1a3d");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "#ffffff";
    for (const s of stars) {
      ctx.globalAlpha = s.a;
      ctx.beginPath();
      ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (!data) return;

    const sc = scale();
    // Lignes de chaque constellation
    for (const c of data) {
      if (!on(c)) continue;
      const hot = c.id === sel || flashing(c.id, now);
      ctx.strokeStyle = hot ? "#ffd54a" : "rgba(150, 195, 255, 0.45)";
      ctx.lineWidth = hot ? 3.5 : 1.5;
      ctx.beginPath();
      for (const seg of c.l) {
        let pen = false;
        for (const p of seg) {
          const s = screenOf(p[0], p[1]);
          if (!s) {
            pen = false;
            continue;
          }
          if (pen) ctx.lineTo(s[0], s[1]);
          else ctx.moveTo(s[0], s[1]);
          pen = true;
        }
      }
      ctx.stroke();
    }

    // Astérismes (la casserole de la Grande Ourse) : traits dorés, visibles en permanence
    for (const c of data) {
      if (!c.a || !on(c)) continue;
      const hot = c.id === sel || flashing(c.id, now);
      ctx.strokeStyle = "#ffd54a";
      ctx.lineWidth = hot ? 5 : 3.5;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      for (const seg of c.a) {
        let pen = false;
        for (const p of seg) {
          const s = screenOf(p[0], p[1]);
          if (!s) {
            pen = false;
            continue;
          }
          if (pen) ctx.lineTo(s[0], s[1]);
          else ctx.moveTo(s[0], s[1]);
          pen = true;
        }
      }
      ctx.stroke();
    }

    // Étoiles gardes : trait en pointillés qui prolonge la casserole jusqu'à l'Étoile polaire
    // (deux grands cercles : Merak -> Dubhe, puis Dubhe -> Étoile polaire)
    ctx.setLineDash([6, 8]);
    ctx.strokeStyle = "rgba(255, 213, 74, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    let penG = false;
    for (const q of polarisOn() ? [...arcPoints(MERAK, DUBHE, 20), ...arcPoints(DUBHE, POLARIS, 20)] : []) {
      const s = screenOf(q[0], q[1]);
      if (!s) {
        penG = false;
        continue;
      }
      if (penG) ctx.lineTo(s[0], s[1]);
      else ctx.moveTo(s[0], s[1]);
      penG = true;
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Sommets : point blanc avec un léger halo (plus gros et doré pour les astérismes)
    for (const c of data) {
      if (!on(c)) continue;
      const hot = c.id === sel || flashing(c.id, now);
      for (const seg of c.l) {
        for (const p of seg) {
          const s = screenOf(p[0], p[1]);
          if (!s) continue;
          const ast = c.aKeys && c.aKeys.has(p[0] + "," + p[1]);
          ctx.fillStyle = ast ? "#fff4c2" : hot ? "#ffe9a0" : "#ffffff";
          ctx.globalAlpha = 0.25;
          ctx.beginPath();
          ctx.arc(s[0], s[1], ast ? 9 : hot ? 7 : 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.beginPath();
          ctx.arc(s[0], s[1], ast ? 3.8 : hot ? 3.2 : 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Étoile polaire : halo fixe (la boucle n'est pas continue), croix de rayons et point
    const pol = polarisOn() ? screenOf(POLARIS[0], POLARIS[1]) : null;
    if (pol) {
      const hg = ctx.createRadialGradient(pol[0], pol[1], 0, pol[0], pol[1], 16);
      hg.addColorStop(0, "rgba(255, 251, 224, 0.95)");
      hg.addColorStop(0.35, "rgba(255, 240, 170, 0.6)");
      hg.addColorStop(1, "rgba(255, 240, 170, 0)");
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(pol[0], pol[1], 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 251, 224, 0.9)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pol[0] - 14, pol[1]);
      ctx.lineTo(pol[0] + 14, pol[1]);
      ctx.moveTo(pol[0], pol[1] - 14);
      ctx.lineTo(pol[0], pol[1] + 14);
      ctx.stroke();
      ctx.fillStyle = "#fffbe0";
      ctx.beginPath();
      ctx.arc(pol[0], pol[1], 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Noms : emoji et nom au centre, seulement si la constellation est assez grande à l'écran
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const c of data) {
      if (!on(c)) continue;
      const hot = c.id === sel || flashing(c.id, now);
      const size = c.rad * sc;
      if (!hot && size < 16) continue;
      const p = screenOf(c.c[0], c.c[1]);
      if (!p || p[0] < -100 || p[0] > W + 100 || p[1] < -100 || p[1] > H + 100) continue;
      const fs = clamp(size * 0.4, 13, 26);
      ctx.font = `600 ${fs}px "Segoe UI", system-ui, sans-serif`;
      const text = c.ico + " " + c.fr;
      ctx.lineWidth = fs * 0.35;
      ctx.strokeStyle = "rgba(3, 6, 20, 0.85)";
      ctx.strokeText(text, p[0], p[1]);
      ctx.fillStyle = hot ? "#ffd54a" : "#e8f0ff";
      ctx.fillText(text, p[0], p[1]);
    }

    // Nom de l'Étoile polaire, toujours affiché à droite de l'étoile
    if (pol) {
      const fs = 15;
      ctx.font = `600 ${fs}px "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = "left";
      const text = "⭐ Étoile polaire";
      ctx.lineWidth = fs * 0.35;
      ctx.strokeStyle = "rgba(3, 6, 20, 0.85)";
      ctx.strokeText(text, pol[0] + 14, pol[1]);
      ctx.fillStyle = "#ffd54a";
      ctx.fillText(text, pol[0] + 14, pol[1]);
    }
  }

  // ---------- Boucle d'animation ----------
  function requestDraw() {
    if (!frameQueued) {
      frameQueued = true;
      requestAnimationFrame(frame);
    }
  }

  function frame(now) {
    frameQueued = false;
    let busy = false;
    if (anim) {
      busy = true;
      const t = clamp((now - anim.t0) / anim.dur, 0, 1);
      const e = 1 - Math.pow(1 - t, 3);
      view.ra = wrap180(anim.ra0 + anim.dra * e);
      view.dec = anim.dec0 + (anim.dec1 - anim.dec0) * e;
      view.zoom = anim.z0 + (anim.z1 - anim.z0) * e;
      if (t >= 1) anim = null;
    }
    if (inertia && !drag) {
      busy = true;
      pan(inertia.vx, inertia.vy);
      inertia.vx *= 0.92;
      inertia.vy *= 0.92;
      if (Math.hypot(inertia.vx, inertia.vy) < 0.3) inertia = null;
    }
    if (flash) {
      if (now - flash.t0 > 2400) flash = null;
      else busy = true;
    }
    if (W > 0 && H > 0) draw(now);
    if (busy) requestDraw();
  }

  function resize() {
    if (!wrapEl) return;
    const r = wrapEl.getBoundingClientRect();
    W = Math.floor(r.width);
    H = Math.floor(r.height);
    dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.round(W * dpr));
    canvas.height = Math.max(1, Math.round(H * dpr));
    requestDraw();
  }

  // ---------- Choix d'une constellation ----------
  function segDist(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const l = dx * dx + dy * dy;
    const t = l ? clamp(((px - ax) * dx + (py - ay) * dy) / l, 0, 1) : 0;
    return Math.hypot(ax + dx * t - px, ay + dy * t - py);
  }

  // La constellation la plus proche du doigt (distance aux lignes ou au centre)
  function pick(x, y) {
    if (!data) return null;
    let best = null;
    let bestD = TAP_RADIUS;
    for (const c of data) {
      if (!on(c)) continue;
      let d = Infinity;
      const cs = screenOf(c.c[0], c.c[1]);
      if (cs) d = Math.hypot(cs[0] - x, cs[1] - y);
      for (const seg of c.l) {
        let prev = null;
        for (const p of seg) {
          const s = screenOf(p[0], p[1]);
          if (s && prev) d = Math.min(d, segDist(x, y, prev[0], prev[1], s[0], s[1]));
          prev = s;
        }
      }
      if (d < bestD) {
        bestD = d;
        best = c.id;
      }
    }
    return best;
  }

  // Bandeau : en partie, il montre la question et les boutons 🔁 et ✖️
  function showBanner(c) {
    bannerIco.textContent = c.ico;
    bannerName.textContent = c.fr;
    banner.hidden = false;
    gameBox.style.display = find ? "" : "none";
  }

  function hideBanner() {
    banner.hidden = true;
    gameBox.style.display = "none";
  }

  // Nouvelle question : une constellation célèbre, jamais la précédente
  function askNext() {
    clearTimeout(nextTimer);
    nextTimer = null;
    flash = null;
    const pool = candidates(lastAsked);
    const id = pool[Math.floor(Math.random() * pool.length)];
    const c = byId[id];
    lastAsked = id;
    find = { id, errors: 0, phase: "ask" }; // phase : ask, won (trouvée), shown (après deux erreurs)
    sel = null;
    bannerIco.textContent = c.ico;
    bannerName.textContent = c.fr;
    banner.hidden = false;
    gameBox.style.display = "";
    findBtn.setAttribute("aria-pressed", "true");
    KA.speak("Où est " + c.de + " ?");
    requestDraw();
  }

  function startFind() {
    if (!data) return;
    lastAsked = null;
    askNext();
  }

  // Quitte la partie (🎯 ou ✖️) : plus de question ni de question suivante
  function stopFind() {
    clearTimeout(nextTimer);
    nextTimer = null;
    find = null;
    flash = null;
    sel = null;
    findBtn.setAttribute("aria-pressed", "false");
    hideBanner();
    requestDraw();
  }

  // 🔁 : redit la question en cours
  function replay() {
    if (!find || find.phase !== "ask") return;
    KA.speak("Où est " + byId[find.id].de + " ?");
  }

  function choose(id) {
    const c = byId[id];
    if (!c) return;
    if (!find) {
      sel = id;
      showBanner(c);
      KA.speak(c.say);
      requestDraw();
      return;
    }
    if (find.phase === "won") return; // « Bravo ! » déjà dit : la suivante arrive toute seule
    if (find.phase === "shown") {
      // Après deux erreurs, un toucher sur la bonne passe à la suivante
      if (id === find.id) askNext();
      else KA.speak("Ça, c'est " + c.de);
      return;
    }
    if (id === find.id) {
      find.phase = "won";
      sel = id;
      showBanner(c);
      KA.speak("Bravo !");
      KA.stars && KA.stars.add(1);
      nextTimer = setTimeout(askNext, 2000);
    } else {
      find.errors += 1;
      if (find.errors >= 2) {
        // Après deux erreurs, le ciel tourne vers la bonne et la fait clignoter
        const t = byId[find.id];
        find.phase = "shown";
        sel = t.id;
        showBanner(t);
        goTo(t.c[0], t.c[1]);
        flash = { id: t.id, t0: performance.now() };
        KA.speak("Regarde, là !");
      } else {
        // Première erreur : on montre la constellation touchée, la question reste à l'écran
        sel = id;
        KA.speak("Ça, c'est " + c.de);
      }
    }
    requestDraw();
  }

  function mkBtn(txt, label, fn) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = txt;
    b.title = label;
    b.setAttribute("aria-label", label);
    b.style.cssText = "font-size:1.6rem;min-width:56px;min-height:56px;border:0;border-radius:50%;background:rgba(255,255,255,0.18);cursor:pointer";
    b.addEventListener("click", fn);
    return b;
  }

  // ---------- Doigt et souris ----------
  function loc(e) {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function dist2(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function onDown(e) {
    if (!data) return;
    e.preventDefault();
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch (err) {
      /* capture indisponible : on continue sans */
    }
    const p = loc(e);
    pts.set(e.pointerId, p);
    if (pts.size === 1) {
      anim = null;
      inertia = null;
      pinch = null;
      drag = { x: p.x, y: p.y, t0: performance.now(), moved: false, lx: p.x, ly: p.y, lt: performance.now(), vx: 0, vy: 0 };
    } else if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      if (drag) drag.moved = true; // pas un appui simple
      pinch = { d: dist2(a, b), z: view.zoom };
    }
  }

  function onMove(e) {
    if (!pts.has(e.pointerId)) return;
    const p = loc(e);
    pts.set(e.pointerId, p);
    if (pts.size >= 2 && pinch) {
      const [a, b] = [...pts.values()];
      view.zoom = clamp((pinch.z * dist2(a, b)) / pinch.d, ZOOM_MIN, ZOOM_MAX);
      requestDraw();
      return;
    }
    if (pts.size === 1 && drag) {
      if (!drag.moved && Math.hypot(p.x - drag.x, p.y - drag.y) > 10) {
        drag.moved = true;
        drag.lx = p.x;
        drag.ly = p.y;
      }
      if (drag.moved) {
        const dx = p.x - drag.lx;
        const dy = p.y - drag.ly;
        pan(dx, dy);
        drag.vx = dx;
        drag.vy = dy;
        drag.lx = p.x;
        drag.ly = p.y;
        drag.lt = performance.now();
        requestDraw();
      }
    }
  }

  function onUp(e) {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (pts.size === 0 && drag) {
      const now = performance.now();
      if (!drag.moved && now - drag.t0 < 600) {
        // Appui court sans glisser : on choisit la constellation touchée
        const pol = find || !polarisOn() ? null : screenOf(POLARIS[0], POLARIS[1]);
        if (pol && Math.hypot(pol[0] - drag.x, pol[1] - drag.y) < 30) {
          // L'Étoile polaire n'est pas une constellation : on explique, rien n'est allumé
          sel = null;
          showBanner({ ico: "⭐", fr: "Étoile polaire" });
          KA.speak("L'Étoile polaire ! Elle montre toujours le nord. Pour la trouver, prolonge le bord de la casserole de la Grande Ourse.");
          requestDraw();
        } else {
          const id = pick(drag.x, drag.y);
          if (id) {
            choose(id);
          } else if (!find) {
            sel = null;
            hideBanner();
            requestDraw();
          }
        }
      } else if (drag.moved && now - drag.lt < 80 && Math.hypot(drag.vx, drag.vy) > 2) {
        inertia = { vx: drag.vx, vy: drag.vy };
        requestDraw();
      }
      drag = null;
      pinch = null;
    } else if (pts.size === 1) {
      // Un doigt reste après un pincement : on continue le glissement avec lui
      const p = [...pts.values()][0];
      drag = { x: p.x, y: p.y, t0: performance.now(), moved: true, lx: p.x, ly: p.y, lt: performance.now(), vx: 0, vy: 0 };
      pinch = null;
    }
  }

  function onCancel(e) {
    pts.delete(e.pointerId);
    if (pts.size === 0) {
      drag = null;
      pinch = null;
    }
  }

  function zoomBy(f) {
    goTo(view.ra, view.dec, view.zoom * f);
  }

  function randomFamous() {
    if (!data) return;
    const prev = sel;
    stopFind();
    const pool = candidates(prev);
    const id = pool[Math.floor(Math.random() * pool.length)];
    const c = byId[id];
    sel = id;
    goTo(c.c[0], c.c[1]);
    showBanner(c);
    KA.speak(c.say);
    requestDraw();
  }

  // ---------- Modes ----------
  // Ne montre que les constellations du mode et recentre la vue sur son milieu du ciel (saut direct si instant)
  function applyMode(m, instant) {
    mode = m;
    let ra = HOME.ra;
    let dec = HOME.dec;
    if (m.all) {
      shown = null;
    } else {
      const t = modeTime(m);
      const p = site();
      shown = new Set(visibleIds(t, p.lat, p.lon));
      ra = wrap180(lstDeg(t, p.lon));
      dec = p.lat;
    }
    if (instant) {
      anim = null;
      view.ra = ra;
      view.dec = dec;
      view.zoom = 1;
    } else {
      goTo(ra, dec, 1);
    }
    requestDraw();
  }

  function refreshModeMenu() {
    modeBtn.querySelector("span").textContent = mode.ico;
    modeBtn.setAttribute("aria-label", "Quel ciel : " + mode.name);
    modeOpts.forEach((b) => {
      const cur = b.dataset.mode === mode.id;
      b.classList.toggle("on", cur);
      b.setAttribute("aria-pressed", cur ? "true" : "false");
    });
  }

  function closeModeMenu() {
    modeMenu.hidden = true;
    modeBtn.setAttribute("aria-expanded", "false");
  }

  // Choisir un mode : on arrête la constellation allumée et la partie 🎯, puis on le dit à voix haute
  function chooseMode(m) {
    stopFind();
    closeModeMenu();
    KA.ls.set("mcm.ciel.mode", m.id);
    applyMode(m, false);
    refreshModeMenu();
    KA.speak(m.say);
  }

  // ---------- Panneau ----------
  KA.panels.ciel = {
    visibleIds,
    shownIds: () => (shown ? [...shown] : null), // ids montrés (null = tout) : pour le test
    init(r) {
      root = r;
      wrapEl = root.querySelector("#ciel-wrap");
      canvas = root.querySelector("#ciel-canvas");
      ctx = canvas.getContext("2d");
      banner = root.querySelector("#ciel-banner");
      bannerIco = root.querySelector("#ciel-banner-ico");
      bannerName = root.querySelector("#ciel-banner-name");
      loadingEl = root.querySelector("#ciel-loading");
      findBtn = root.querySelector("#ciel-find");
      modeBtn = root.querySelector("#ciel-mode-btn");
      modeMenu = root.querySelector("#ciel-mode-menu");
      modeOpts = Array.from(modeMenu.querySelectorAll("[data-mode]"));
      mode = MODES.find((m) => m.id === KA.ls.get("mcm.ciel.mode", "")) || MODES[0];
      applyMode(mode, true);
      refreshModeMenu();
      // Menu des modes : ouvre ou ferme ; un appui ailleurs le referme (comme le menu de vitesse du Snake)
      modeBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const open = modeMenu.hidden;
        modeMenu.hidden = !open;
        modeBtn.setAttribute("aria-expanded", open ? "true" : "false");
      });
      modeOpts.forEach((b) => b.addEventListener("click", () => chooseMode(MODES.find((m) => m.id === b.dataset.mode))));
      document.addEventListener("click", (e) => {
        if (!e.target.closest || !e.target.closest(".dropdown")) closeModeMenu();
      });
      gameBox = document.createElement("span");
      gameBox.style.display = "none";
      againBtn = mkBtn("🔁", "Réentendre la question", replay);
      quitBtn = mkBtn("✖️", "Quitter le jeu", stopFind);
      gameBox.append(againBtn, quitBtn);
      banner.append(gameBox);

      makeStars();
      canvas.addEventListener("pointerdown", onDown);
      canvas.addEventListener("pointermove", onMove);
      canvas.addEventListener("pointerup", onUp);
      canvas.addEventListener("pointercancel", onCancel);
      canvas.addEventListener(
        "wheel",
        (e) => {
          e.preventDefault();
          anim = null;
          inertia = null;
          view.zoom = clamp(view.zoom * Math.exp(-e.deltaY * 0.0015), ZOOM_MIN, ZOOM_MAX);
          requestDraw();
        },
        { passive: false }
      );

      root.querySelector("#ciel-random").addEventListener("click", randomFamous);
      findBtn.addEventListener("click", () => {
        if (find) stopFind();
        else startFind();
      });
      root.querySelector("#ciel-zoom-in").addEventListener("click", () => zoomBy(1.35));
      root.querySelector("#ciel-zoom-out").addEventListener("click", () => zoomBy(1 / 1.35));

      window.addEventListener("resize", resize);
      if (window.ResizeObserver) new ResizeObserver(() => resize()).observe(wrapEl);
      resize();
    },
    enter() {
      resize();
      load();
      askPlace();
      requestDraw();
    },
    leave() {
      if (find) stopFind();
      closeModeMenu();
      clearTimeout(nextTimer);
      nextTimer = null;
      flash = null;
      anim = null;
      inertia = null;
      drag = null;
      pinch = null;
      pts.clear();
    },
  };
})();

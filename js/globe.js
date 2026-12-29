// Le globe : une Terre vue de l'espace, à faire tourner du doigt.
// Projection orthographique écrite à la main (sans bibliothèque). Les pays viennent de data/pays.js
// (Natural Earth, 1:110m, généré par tools/build-pays.js).
// Toucher un pays : son nom est dit, il s'illumine, et le bandeau montre son drapeau.
// Jeu 🎯 « trouve le pays » : la voix demande un pays, on le touche. Une série = SERIE bonnes réponses
// (une seule étoile à la fin, comme Formes et L'intrus) ; une erreur ne fait rien perdre.
(function () {
  "use strict";
  const KA = window.KA;

  // Coins : des repères qui ne sont pas des pays (villes, régions). dit = texte prononcé (sinon n)
  KA.COINS = [
    { n: "Laponie", dit: "la Laponie", lat: 67.5, lon: 26, e: "🎅" },
    { n: "Corse", dit: "la Corse", lat: 42.15, lon: 9.1, e: "🏝️" },
  ];

  const D2R = Math.PI / 180;
  const TAU = Math.PI * 2;
  const AUTO_SPEED = 0.5 * D2R; // rotation toute seule, en radians par seconde (très lente)
  const FRANCE = [2.5 * D2R, 46.5 * D2R];
  const GOLD = "#ffd54a";
  const FONT = '"Marelle", "Comic Sans MS", cursive';
  const CONT_COLORS = {
    Europe: "#f48fb1",
    Afrique: "#ffe082",
    Asie: "#a5d6a7",
    "Amérique du Nord": "#ffab91",
    "Amérique du Sud": "#ce93d8",
    Océanie: "#80cbc4",
    Antarctique: "#eceff1",
    Océans: "#bcaaa4",
  };
  const CONFETTI_COLORS = ["#ff5252", "#ffd740", "#69f0ae", "#40c4ff", "#e040fb", "#ff9100"];
  // Couleurs des pays en mode voyages (deja = vert, avoir = orange, autres = gris)
  const VOYAGE_COLORS = { deja: "#43a047", avoir: "#ffa726" };
  // Bonnes réponses pour finir une série du jeu (ronds 🟢⚪ affichés pendant le quiz)
  const SERIE = 5;
  // Pays connus et grands, pour le jeu (codes ISO alpha-2)
  const QUIZ_ISO = [
    "FR", "ES", "IT", "DE", "GB", "US", "CA", "MX", "BR", "AR", "CL", "PE", "CN", "JP", "IN", "RU",
    "AU", "EG", "MA", "DZ", "ZA", "MG", "GL", "NO", "SE", "TR", "KE", "NG", "ET", "ID", "SA", "NZ",
  ];
  // Article des noms qui ne suivent pas la règle générale (voir article())
  const ART_EXC = {
    "États-Unis": "les",
    "Émirats arabes unis": "les",
    "Pays-Bas": "les",
    Philippines: "les",
    "Royaume-Uni": "le",
    Mexique: "le",
    "Corée du Sud": "la",
    "Afrique du Sud": "l'",
  };
  const reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  let root, wrap, canvas, ctx, info, btnFrance, btnQuiz, btnReplay, btnQuit, btnVoyage, starsEl;
  let W = 1, H = 1, dpr = 1;
  let countries = null;
  let loading = false;
  let loadFailed = false;
  const view = { lon: FRANCE[0], lat: FRANCE[1], zoom: 1 };
  const prevView = { lon: NaN, lat: NaN, zoom: NaN };
  const vel = { lon: 0, lat: 0 };
  let tween = null;
  let lastTouch = 0;
  let sel = -1;
  let flash = { idx: -1, until: 0 };
  let quiz = null;
  let confetti = [];
  let stars = [];
  let dirty = true;
  let running = false;
  let rafId = 0;
  let lastT = 0;
  const pointers = new Map();
  let gesture = null;
  let pinch = null;
  let lieux = []; // lieux de KA.settings « lieux » (voir loadLieux)
  let voyage = false; // mode « là où je suis allé »
  let selCoin = null; // nom du coin choisi
  let coinHits = []; // coins dessinés à la dernière image : { coin, x, y }
  // Base de la projection courante : br = axe droite, bu = axe haut, bf = direction vers le centre de la vue
  const br = [1, 0, 0];
  const bu = [0, 0, 1];
  const bf = [1, 0, 0];

  function clamp(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }

  function radius() {
    return Math.min(W, H) * 0.44 * view.zoom;
  }

  function computeBasis() {
    const cl = Math.cos(view.lon), sl = Math.sin(view.lon);
    const cp = Math.cos(view.lat), sp = Math.sin(view.lat);
    bf[0] = cp * cl; bf[1] = cp * sl; bf[2] = sp;
    br[0] = -sl; br[1] = cl; br[2] = 0;
    bu[0] = -sp * cl; bu[1] = -sp * sl; bu[2] = cp;
  }

  function dotF(v) { return v[0] * bf[0] + v[1] * bf[1] + v[2] * bf[2]; }
  function dotR(v) { return v[0] * br[0] + v[1] * br[1]; }
  function dotU(v) { return v[0] * bu[0] + v[1] * bu[1] + v[2] * bu[2]; }

  // Coordonnées de vue (X à droite, Y en haut, D vers le spectateur) de chaque point d'un anneau
  function toView(ring) {
    const n = ring.ll.length, xyz = ring.xyz, v = ring.v;
    for (let i = 0; i < n; i++) {
      const x = xyz[3 * i], y = xyz[3 * i + 1], z = xyz[3 * i + 2];
      v[3 * i] = x * br[0] + y * br[1];
      v[3 * i + 1] = x * bu[0] + y * bu[1] + z * bu[2];
      v[3 * i + 2] = x * bf[0] + y * bf[1] + z * bf[2];
    }
  }

  // Produit vectoriel et produit scalaire de vecteurs 3D ([x, y, z])
  function cross(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }
  function dot(a, b) {
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  }

  // Angle ramené dans [0, 2π[
  function mod(a) {
    return ((a % TAU) + TAU) % TAU;
  }

  // Centre d'un ensemble de points (xyz plat) : moyenne, puis normalisée sur la sphère
  function centerOf(xyz, n) {
    let x = 0, y = 0, z = 0;
    for (let i = 0; i < n; i++) {
      x += xyz[3 * i];
      y += xyz[3 * i + 1];
      z += xyz[3 * i + 2];
    }
    const len = Math.hypot(x, y, z) || 1;
    return [x / len, y / len, z / len];
  }

  // Somme S des angles solides signés des arêtes de l'anneau, vus depuis son centre.
  // S > 0 : la région entourée (la plus petite) est à gauche quand on parcourt l'anneau de l'extérieur.
  function ringArea(xyz, n) {
    const C = centerOf(xyz, n);
    let S = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const a = [xyz[3 * i], xyz[3 * i + 1], xyz[3 * i + 2]];
      const b = [xyz[3 * j], xyz[3 * j + 1], xyz[3 * j + 2]];
      S += 2 * Math.atan2(dot(C, cross(a, b)), 1 + dot(C, a) + dot(a, b) + dot(b, C));
    }
    return S;
  }

  // Point P (sur la sphère) dans un anneau : somme des angles signés vus depuis P (test sphérique)
  function insideRing(P, ring) {
    const xyz = ring.xyz, n = ring.ll.length;
    let s = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const a = [xyz[3 * i], xyz[3 * i + 1], xyz[3 * i + 2]];
      const b = [xyz[3 * j], xyz[3 * j + 1], xyz[3 * j + 2]];
      s += Math.atan2(dot(P, cross(a, b)), dot(a, b) - dot(P, a) * dot(P, b));
    }
    return Math.abs(s) > Math.PI;
  }

  // Point où l'arête a-b coupe le limbe (D = 0), ramené sur le bord du disque
  function limbPoint(v, a, b) {
    const da = v[3 * a + 2], db = v[3 * b + 2];
    const t = da / (da - db);
    const X = v[3 * a] + t * (v[3 * b] - v[3 * a]);
    const Y = v[3 * a + 1] + t * (v[3 * b + 1] - v[3 * a + 1]);
    const r = Math.hypot(X, Y);
    if (r < 1e-9) return [1, 0];
    return [X / r, Y / r];
  }

  // Aire plane d'un contour [x0, y0, x1, y1, ...] (formule du lacet), en unités du disque de rayon 1
  function planarArea(flat) {
    const m = flat.length / 2;
    let s = 0;
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m;
      s += flat[2 * i] * flat[2 * j + 1] - flat[2 * j] * flat[2 * i + 1];
    }
    return Math.abs(s) / 2;
  }

  // Découpe un anneau au limbe. Renvoie :
  // - fill : liste de contours fermés (points visibles + arcs du limbe), pour remplir ;
  // - runs : morceaux visibles, sans arcs, pour tracer les frontières ;
  // - closed : vrai si tout l'anneau est visible.
  // Renvoie null si rien n'est visible.
  function ringShape(ring) {
    const v = ring.v, n = ring.ll.length;
    let hidden = 0, s = -1;
    for (let i = 0; i < n; i++) {
      if (v[3 * i + 2] < 0) {
        hidden++;
        if (s < 0) s = i;
      }
    }
    if (hidden === n) return null;
    if (hidden === 0) {
      const flat = new Array(2 * n);
      for (let i = 0; i < n; i++) {
        flat[2 * i] = v[3 * i];
        flat[2 * i + 1] = v[3 * i + 1];
      }
      return { fill: [flat], runs: [flat], closed: true };
    }
    // On part d'un point caché, pour que chaque morceau visible ait un début et une fin sur le limbe
    const runs = [];
    let cur = null;
    for (let k = 0; k < n; k++) {
      const a = (s + k) % n, b = (a + 1) % n;
      const da = v[3 * a + 2], db = v[3 * b + 2];
      if (da >= 0) {
        if (!cur) cur = [v[3 * a], v[3 * a + 1]];
        if (db >= 0) {
          cur.push(v[3 * b], v[3 * b + 1]);
        } else {
          const e = limbPoint(v, a, b);
          cur.push(e[0], e[1]);
          runs.push(cur);
          cur = null;
        }
      } else if (db >= 0) {
        const st = limbPoint(v, a, b);
        cur = [st[0], st[1], v[3 * b], v[3 * b + 1]];
      }
    }
    if (cur) runs.push(cur);
    if (!runs.length) return null;
    // Angle d'entrée (st) et de sortie (en) de chaque morceau, sur le limbe
    const st = runs.map((r) => Math.atan2(r[1], r[0]));
    const en = runs.map((r) => Math.atan2(r[r.length - 1], r[r.length - 2]));
    const dir = ring.ccw ? 1 : -1; // +1 : on longe le limbe dans le sens des angles croissants
    const used = runs.map(() => false);
    const fill = [];
    for (let i = 0; i < runs.length; i++) {
      if (used[i]) continue;
      const contour = [];
      let k = i;
      for (;;) {
        used[k] = true;
        const run = runs[k];
        for (let j = 0; j < run.length; j++) contour.push(run[j]);
        const e = en[k];
        // Morceau suivant : l'entrée la plus proche, en longeant le limbe dans le sens de l'anneau
        let best = k, bestD = Infinity;
        for (let j = 0; j < runs.length; j++) {
          const d = dir > 0 ? mod(st[j] - e) : mod(e - st[j]);
          if (d < bestD) {
            bestD = d;
            best = j;
          }
        }
        const steps = Math.max(1, Math.ceil(bestD / (2 * D2R)));
        for (let t = 1; t < steps; t++) {
          const a = e + (dir * bestD * t) / steps;
          contour.push(Math.cos(a), Math.sin(a));
        }
        if (used[best]) break; // retour au début du contour : il est fermé
        k = best;
      }
      // Sécurité : la projection orthographique ne fait que réduire les aires. Un contour plus grand que
      // l'aire sphérique de l'anneau (ring.area, en stéradians) + 0,01 est donc forcément faux :
      // on ne le remplit pas (sinon tout le disque peut se colorier).
      if (planarArea(contour) <= ring.area + 0.01) fill.push(contour);
    }
    return { fill, runs, closed: false };
  }

  function tracePath(flat, cx, cy, R, closed) {
    if (flat.length < 2) return;
    ctx.moveTo(cx + flat[0] * R, cy - flat[1] * R);
    for (let i = 2; i < flat.length; i += 2) ctx.lineTo(cx + flat[i] * R, cy - flat[i + 1] * R);
    if (closed) ctx.closePath();
  }

  // Transforme les données en pays prêts à dessiner
  function prepare(data) {
    return data.map((c, idx) => {
      const polys = c.p.map((poly) =>
        poly.map((ll) => {
          const n = ll.length, xyz = new Float64Array(3 * n);
          for (let i = 0; i < n; i++) {
            const lon = ll[i][0] * D2R, lat = ll[i][1] * D2R, cl = Math.cos(lat);
            xyz[3 * i] = cl * Math.cos(lon);
            xyz[3 * i + 1] = cl * Math.sin(lon);
            xyz[3 * i + 2] = Math.sin(lat);
          }
          // area : aire sphérique de la région entourée, en stéradians (sert à valider les contours de remplissage)
          const S = ringArea(xyz, n);
          return { ll, xyz, v: new Float64Array(3 * n), ccw: S > 0, area: Math.abs(S) };
        })
      );
      const rings = [].concat(...polys);
      let minLon = Infinity, maxLon = -Infinity, minLat = Infinity, maxLat = -Infinity;
      let sx = 0, sy = 0, sz = 0;
      for (const r of rings) {
        for (const p of r.ll) {
          if (p[0] < minLon) minLon = p[0];
          if (p[0] > maxLon) maxLon = p[0];
          if (p[1] < minLat) minLat = p[1];
          if (p[1] > maxLat) maxLat = p[1];
        }
        for (let i = 0; i < r.xyz.length; i += 3) {
          sx += r.xyz[i];
          sy += r.xyz[i + 1];
          sz += r.xyz[i + 2];
        }
      }
      const len = Math.hypot(sx, sy, sz) || 1;
      const cx = sx / len, cy = sy / len, cz = sz / len;
      // Rayon angulaire du pays autour de son centre : sert à sauter les pays cachés
      let minDot = 1;
      for (const r of rings) {
        for (let i = 0; i < r.xyz.length; i += 3) {
          const d = cx * r.xyz[i] + cy * r.xyz[i + 1] + cz * r.xyz[i + 2];
          if (d < minDot) minDot = d;
        }
      }
      const rho = Math.acos(clamp(minDot, -1, 1));
      // Point d'étiquette : centre du plus grand anneau extérieur (France métropolitaine, continent des États-Unis)
      let outer = polys[0][0];
      for (const poly of polys) if (poly[0].ll.length > outer.ll.length) outer = poly[0];
      const lab = centerOf(outer.xyz, outer.ll.length);
      let minLab = 1;
      for (let i = 0; i < outer.xyz.length; i += 3) {
        const d = dot(lab, [outer.xyz[i], outer.xyz[i + 1], outer.xyz[i + 2]]);
        if (d < minLab) minLab = d;
      }
      return {
        idx,
        n: c.n,
        iso: c.iso,
        ct: c.ct,
        color: CONT_COLORS[c.ct] || "#bcaaa4",
        polys,
        rings,
        bb: [minLon, maxLon, minLat, maxLat],
        cen: [cx, cy, cz],
        cut: rho < Math.PI / 2 ? -Math.sin(rho) : -2,
        clon: Math.atan2(cy, cx),
        clat: Math.asin(clamp(cz, -1, 1)),
        lab,
        size: Math.acos(clamp(minLab, -1, 1)), // rayon angulaire approximatif du plus grand anneau
      };
    });
  }

  // Lieux ajoutés par un grand (KA.settings « lieux »), relus à l'entrée du globe et au mode voyages
  function loadLieux() {
    const l = KA.settings.get("lieux", []);
    lieux = Array.isArray(l) ? l : [];
  }

  // Statut « deja » / « avoir » d'un lieu (undefined s'il n'est pas dans la liste)
  function lieuS(name) {
    const l = lieux.find((x) => x.n === name);
    return l ? l.s : undefined;
  }

  // Coins à dessiner. Normal : coins intégrés + lieux avec lat/lon (fusion par nom).
  // Voyages : seulement les lieux avec lat/lon (dit/e repris du coin intégré de même nom).
  function coinList() {
    const geo = lieux.filter((l) => typeof l.lat === "number" && typeof l.lon === "number");
    const out = [];
    const done = new Set();
    for (const c of KA.COINS) {
      const l = geo.find((x) => x.n === c.n);
      if (voyage && !l) continue;
      out.push({ ...c, s: l && l.s });
      done.add(c.n);
    }
    for (const l of geo) if (!done.has(l.n)) out.push({ n: l.n, lat: l.lat, lon: l.lon, e: l.e || "📍", s: l.s });
    for (const c of out) {
      const a = c.lat * D2R, o = c.lon * D2R, cl = Math.cos(a);
      c.xyz = [cl * Math.cos(o), cl * Math.sin(o), Math.sin(a)];
    }
    return out;
  }

  // Trouve le pays touché : point d'écran -> lon/lat sur la face visible -> test dans les contours
  function pick(x, y) {
    computeBasis();
    const R = radius();
    const X = (x - W / 2) / R, Y = -(y - H / 2) / R;
    const q = X * X + Y * Y;
    if (q >= 1) return -1;
    const D = Math.sqrt(1 - q);
    const wx = X * br[0] + Y * bu[0] + D * bf[0];
    const wy = X * br[1] + Y * bu[1] + D * bf[1];
    const wz = Y * bu[2] + D * bf[2];
    const P = [wx, wy, wz];
    const lon = Math.atan2(wy, wx) / D2R;
    const lat = Math.asin(clamp(wz, -1, 1)) / D2R;
    let best = -1, bestArea = Infinity;
    for (const c of countries) {
      const bb = c.bb;
      if (lon < bb[0] || lon > bb[1] || lat < bb[2] || lat > bb[3]) continue;
      const area = (bb[1] - bb[0]) * (bb[3] - bb[2]);
      if (area >= bestArea) continue;
      let hit = false;
      for (const poly of c.polys) {
        let k = 0;
        for (const ring of poly) if (insideRing(P, ring)) k++;
        if (k % 2 === 1) hit = true;
      }
      if (hit) {
        best = c.idx;
        bestArea = area;
      }
    }
    return best;
  }

  // « la France », « l'Italie », « les États-Unis » : l'article pour la voix et les phrases
  function article(name) {
    if (ART_EXC[name]) {
      const a = ART_EXC[name];
      return a === "l'" ? a + name : a + " " + name;
    }
    if (/^[AEIOUÀÂÄÉÈÊËÎÏÔÖÙÛÜŒ]/i.test(name)) return "l'" + name;
    if (/e$/i.test(name)) return "la " + name;
    if (/s$/i.test(name)) return "les " + name;
    return "le " + name;
  }

  // Drapeau emoji à partir du code ISO (lettres régionales indicatrices)
  function flagOf(iso) {
    if (!iso || !/^[A-Z]{2}$/.test(iso)) return "🏳️";
    return String.fromCodePoint(...[...iso].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65));
  }

  function makeStars() {
    let s = 7;
    const rnd = () => {
      s = (s * 16807) % 2147483647;
      return s / 2147483647;
    };
    stars = [];
    for (let i = 0; i < 140; i++) {
      stars.push({ x: rnd(), y: rnd(), r: 0.4 + rnd() * 1.2, a: 0.3 + rnd() * 0.6 });
    }
  }

  function drawStars() {
    ctx.fillStyle = "#ffffff";
    for (const st of stars) {
      ctx.globalAlpha = st.a;
      ctx.beginPath();
      ctx.arc(st.x * W, st.y * H, st.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function draw(t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2, R = radius();
    coinHits = [];
    drawStars();

    // Halo d'atmosphère
    const ag = ctx.createRadialGradient(cx, cy, R * 0.96, cx, cy, R * 1.14);
    ag.addColorStop(0, "rgba(130, 210, 255, 0.6)");
    ag.addColorStop(1, "rgba(130, 210, 255, 0)");
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.14, 0, TAU);
    ctx.fill();

    // Océan
    const og = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.05, cx, cy, R);
    og.addColorStop(0, "#8fe3ff");
    og.addColorStop(0.55, "#1e88e5");
    og.addColorStop(1, "#0b3d91");
    ctx.fillStyle = og;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TAU);
    ctx.fill();

    if (!countries) return;
    computeBasis();

    // Pays visibles : on saute ceux qui sont de l'autre côté
    const drawn = [];
    for (const c of countries) {
      if (dotF(c.cen) <= c.cut) continue;
      const shapes = [];
      for (const ring of c.rings) {
        toView(ring);
        const sh = ringShape(ring);
        if (sh) shapes.push(sh);
      }
      if (shapes.length) drawn.push({ c, shapes });
    }

    // Remplissage : une couleur par continent, doré pour le pays choisi ou qui clignote
    const blink = flash.idx >= 0 && t < flash.until && Math.floor(t / 250) % 2 === 0;
    for (const d of drawn) {
      const base = voyage ? VOYAGE_COLORS[lieuS(d.c.n)] || "#b0bec5" : d.c.color;
      let color = base;
      if (d.c.idx === sel) color = GOLD;
      if (d.c.idx === flash.idx && t < flash.until) color = blink ? GOLD : base;
      ctx.fillStyle = color;
      ctx.beginPath();
      for (const sh of d.shapes) for (const contour of sh.fill) tracePath(contour, cx, cy, R, true);
      ctx.fill("evenodd");
    }

    // Frontières fines blanches (morceaux visibles seulement)
    ctx.beginPath();
    for (const d of drawn) for (const sh of d.shapes) for (const run of sh.runs) tracePath(run, cx, cy, R, sh.closed);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
    ctx.lineWidth = Math.max(0.5, R / 330);
    ctx.lineJoin = "round";
    ctx.stroke();

    // Relief : ombre vers le bord de la Terre
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TAU);
    ctx.clip();
    const sg = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.35, R * 0.3, cx, cy, R);
    sg.addColorStop(0, "rgba(0, 0, 0, 0)");
    sg.addColorStop(0.75, "rgba(0, 20, 60, 0.18)");
    sg.addColorStop(1, "rgba(0, 10, 40, 0.55)");
    ctx.fillStyle = sg;
    ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
    ctx.restore();

    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TAU);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Noms des pays (à tout zoom) : les plus grands d'abord, le pays choisi en premier, sans chevauchement ; en mode voyages : seulement les pays de la liste et le pays choisi
    const cand = drawn.filter((d) => dotF(d.c.lab) > 0.4 && (!voyage || lieuS(d.c.n) || d.c.idx === sel)).sort((a, b) => b.c.size - a.c.size);
    const si = cand.findIndex((d) => d.c.idx === sel);
    if (si > 0) cand.unshift(...cand.splice(si, 1));
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
    ctx.fillStyle = "#263238";
    const placed = [];
    for (const d of cand) {
      const c = d.c;
      const fs = clamp(c.size * R * 0.35, 10, 22);
      ctx.font = `700 ${fs}px ${FONT}`;
      const w = ctx.measureText(c.n).width;
      // Pays trop petit à l'écran : son nom apparaîtra en zoomant
      if (w >= 2.2 * c.size * R) continue;
      const x = cx + dotR(c.lab) * R, y = cy - dotU(c.lab) * R;
      const x0 = x - w / 2, x1 = x + w / 2, y0 = y - fs / 2, y1 = y + fs / 2;
      let clash = false;
      for (const p of placed) {
        if (x0 < p[2] + 3 && p[0] < x1 + 3 && y0 < p[3] + 3 && p[1] < y1 + 3) {
          clash = true;
          break;
        }
      }
      if (clash) continue;
      placed.push([x0, y0, x1, y1]);
      ctx.lineWidth = Math.max(3, fs / 4);
      ctx.strokeText(c.n, x, y);
      ctx.fillText(c.n, x, y);
    }

    // Coins (villes, régions) : emoji + nom dessous. Le coin choisi passe en premier.
    const cs = coinList().filter((c) => dotF(c.xyz) > 0.2);
    const ci = cs.findIndex((c) => c.n === selCoin);
    if (ci > 0) cs.unshift(...cs.splice(ci, 1));
    const cPlaced = [];
    for (const c of cs) {
      const x = cx + dotR(c.xyz) * R, y = cy - dotU(c.xyz) * R;
      ctx.font = `700 14px ${FONT}`;
      const w = Math.max(ctx.measureText(c.n).width, 34);
      const x0 = x - w / 2, x1 = x + w / 2, y0 = y - 22, y1 = y + 34;
      if (cPlaced.some((p) => x0 < p[2] + 3 && p[0] < x1 + 3 && y0 < p[3] + 3 && p[1] < y1 + 3)) continue;
      cPlaced.push([x0, y0, x1, y1]);
      coinHits.push({ coin: c, x, y });
      if (c.n === selCoin) {
        ctx.fillStyle = GOLD;
        ctx.beginPath();
        ctx.arc(x, y, 22, 0, TAU);
        ctx.fill();
      }
      ctx.font = `30px ${FONT}`;
      ctx.fillStyle = "#263238";
      ctx.fillText(c.e, x, y);
      if (voyage && c.s) {
        ctx.font = `16px ${FONT}`;
        ctx.fillText(c.s === "deja" ? "✅" : "⭐", x + 14, y - 14);
      }
      ctx.font = `700 14px ${FONT}`;
      ctx.lineWidth = 3;
      ctx.strokeText(c.n, x, y + 26);
      ctx.fillText(c.n, x, y + 26);
    }

    drawConfetti();
  }

  function drawConfetti() {
    for (const p of confetti) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.life);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.col;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function spawnConfetti(n) {
    for (let i = 0; i < n; i++) {
      confetti.push({
        x: W / 2 + (Math.random() - 0.5) * W * 0.6,
        y: H * 0.35,
        vx: (Math.random() - 0.5) * 520,
        vy: -260 - Math.random() * 360,
        rot: Math.random() * TAU,
        vr: (Math.random() - 0.5) * 16,
        life: 2.6,
        w: 6 + Math.random() * 4,
        h: 4 + Math.random() * 3,
        col: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      });
    }
  }

  function stepConfetti(dt) {
    for (const p of confetti) {
      p.vy += 900 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      p.life -= dt;
    }
    confetti = confetti.filter((p) => p.life > 0 && p.y < H + 20);
  }

  function startTween(lon, lat, dur) {
    let dl = lon - view.lon;
    dl = ((((dl + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
    tween = { l0: view.lon, b0: view.lat, dl, db: lat - view.lat, t0: performance.now(), dur };
    vel.lon = 0;
    vel.lat = 0;
    dirty = true;
  }

  function update(t, dt) {
    if (tween) {
      const k = clamp((t - tween.t0) / (tween.dur * 1000), 0, 1);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      view.lon = tween.l0 + tween.dl * e;
      view.lat = tween.b0 + tween.db * e;
      if (k >= 1) tween = null;
    } else if (!gesture && !pinch) {
      if (Math.abs(vel.lon) + Math.abs(vel.lat) > 1e-4) {
        view.lon += vel.lon * dt;
        view.lat += vel.lat * dt;
        const damp = Math.exp(-3 * dt);
        vel.lon *= damp;
        vel.lat *= damp;
      } else {
        vel.lon = 0;
        vel.lat = 0;
        // Rotation toute seule après 5 s sans toucher (pas pendant le jeu, ni si mouvement réduit)
        if (!reduced && !quiz && t - lastTouch > 5000) view.lon += AUTO_SPEED * dt;
      }
    }
    view.lat = clamp(view.lat, -85 * D2R, 85 * D2R);
    if (view.lon > Math.PI) view.lon -= TAU;
    else if (view.lon < -Math.PI) view.lon += TAU;
    if (view.lon !== prevView.lon || view.lat !== prevView.lat || view.zoom !== prevView.zoom) {
      prevView.lon = view.lon;
      prevView.lat = view.lat;
      prevView.zoom = view.zoom;
      dirty = true;
    }
    if (flash.idx >= 0) {
      dirty = true;
      if (t >= flash.until) flash.idx = -1;
    }
    if (confetti.length) {
      stepConfetti(dt);
      dirty = true;
    }
  }

  function loop(t) {
    if (!running) return;
    rafId = requestAnimationFrame(loop);
    const dt = lastT ? Math.min(0.05, (t - lastT) / 1000) : 0;
    lastT = t;
    update(t, dt);
    if (dirty) {
      dirty = false;
      draw(t);
    }
  }

  function resize() {
    if (!canvas) return;
    const r = wrap.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width));
    H = Math.max(1, Math.round(r.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    dirty = true;
  }

  // ---------- Infos du pays ----------

  // Texte du statut en mode voyages (vide hors mode voyages)
  function statusText(s) {
    return s === "deja" ? "✅ Déjà visité" : s === "avoir" ? "⭐ À visiter" : "";
  }

  // Suffixe lu après le nom en mode voyages
  function statusSay(s) {
    return s === "deja" ? " : tu y es déjà allé !" : s === "avoir" ? " : tu iras un jour !" : "";
  }

  function banner(flag, name, cont) {
    info.textContent = "";
    const f = document.createElement("span");
    f.className = "globe-flag";
    f.textContent = flag;
    const nm = document.createElement("span");
    nm.className = "globe-name";
    nm.textContent = name;
    const ct = document.createElement("span");
    ct.className = "globe-cont";
    ct.textContent = cont;
    info.append(f, nm, ct);
    info.classList.add("on");
  }

  function showInfo(i) {
    const c = countries[i];
    banner(flagOf(c.iso), c.n, voyage ? statusText(lieuS(c.n)) : c.ct);
  }

  function showLoading() {
    info.textContent = "⏳";
    info.classList.add("on");
  }

  function hideInfo() {
    info.textContent = "";
    info.classList.remove("on");
  }

  function selectCountry(i) {
    sel = i;
    selCoin = null;
    showInfo(i);
    const n = countries[i].n;
    KA.speak(article(n) + (voyage ? statusSay(lieuS(n)) : ""));
    dirty = true;
  }

  function selectCoin(c) {
    selCoin = c.n;
    sel = -1;
    const s = voyage ? c.s : undefined;
    banner(c.e, c.n, statusText(s));
    KA.speak((c.dit || c.n) + statusSay(s));
    dirty = true;
  }

  function tap(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left, py = clientY - rect.top;
    if (!quiz) {
      const hit = coinHits.find((h) => Math.hypot(h.x - px, h.y - py) < 28);
      if (hit) {
        selectCoin(hit.coin);
        return;
      }
    }
    const i = pick(px, py);
    if (quiz) {
      quizTap(i);
      return;
    }
    if (i >= 0) {
      selectCountry(i);
    } else {
      sel = -1;
      selCoin = null;
      hideInfo();
      dirty = true;
    }
  }

  // ---------- Jeu : trouve le pays ----------

  // Ronds de la série : visibles seulement pendant le quiz (pas en exploration libre)
  function afficheSerie() {
    const n = quiz ? quiz.serie : 0;
    starsEl.hidden = !quiz;
    starsEl.textContent = "🟢".repeat(n) + "⚪".repeat(SERIE - n);
  }

  function updateButtons() {
    btnQuiz.hidden = !!quiz;
    btnVoyage.hidden = !!quiz;
    btnReplay.hidden = !quiz;
    btnQuit.hidden = !quiz;
    afficheSerie();
  }

  // Après la série finie (et sa pause) : les ronds repartent à zéro, puis une nouvelle question
  function serieSuivante() {
    quiz.serie = 0;
    afficheSerie();
    quizNext();
  }

  function later(fn, ms) {
    if (!quiz) return;
    const id = setTimeout(() => {
      if (quiz) quiz.timers = quiz.timers.filter((x) => x !== id);
      fn();
    }, ms);
    quiz.timers.push(id);
  }

  function ask() {
    if (quiz && quiz.target >= 0) KA.speak(`Où est ${article(countries[quiz.target].n)} ?`);
  }

  function quizStart() {
    if (!countries) return;
    const list = QUIZ_ISO.map((code) => countries.findIndex((c) => c.iso === code)).filter((i) => i >= 0);
    quiz = { list, bag: [], target: -1, errors: 0, busy: false, timers: [], serie: 0 };
    voyage = false;
    btnVoyage.classList.remove("on");
    selCoin = null;
    updateButtons();
    quizNext();
  }

  function quizNext() {
    if (!quiz) return;
    if (!quiz.bag.length) {
      quiz.bag = quiz.list.slice();
      KA.shuffle(quiz.bag);
    }
    quiz.target = quiz.bag.pop();
    quiz.errors = 0;
    quiz.busy = false;
    sel = -1;
    showInfo(quiz.target);
    dirty = true;
    ask();
  }

  function quizTap(i) {
    if (!quiz || quiz.busy || i < 0) return;
    lastTouch = performance.now();
    if (i === quiz.target) {
      quiz.busy = true;
      sel = i;
      dirty = true;
      quiz.serie += 1;
      afficheSerie();
      spawnConfetti(90);
      if (quiz.serie === SERIE) {
        // Série finie : une étoile, puis une nouvelle série à zéro (pas d'étoile à chaque bonne réponse)
        KA.speak("Bravo, tu as fini !");
        if (KA.stars && KA.stars.add) KA.stars.add(1);
        later(serieSuivante, 2000);
      } else {
        KA.speak("Bravo !");
        later(quizNext, 2600);
      }
      return;
    }
    quiz.errors++;
    sel = i;
    dirty = true;
    KA.speak(`Ça, c'est ${article(countries[i].n)}`);
    if (quiz.errors >= 2) {
      // Après deux erreurs : le globe tourne vers le bon pays, qui clignote
      quiz.busy = true;
      const tc = countries[quiz.target];
      startTween(tc.clon, tc.clat, 1.4);
      sel = tc.idx;
      flash = { idx: tc.idx, until: performance.now() + 3000 };
      later(() => KA.speak(`Voilà ${article(tc.n)} !`), 1800);
      later(quizNext, 4800);
    } else {
      later(ask, 2400);
    }
  }

  function quizQuit() {
    if (!quiz) return;
    quiz.timers.forEach((id) => clearTimeout(id));
    quiz = null;
    sel = -1;
    flash.idx = -1;
    hideInfo();
    updateButtons();
    dirty = true;
  }

  // ---------- Doigt, souris, molette ----------

  function dist(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function onDown(e) {
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch (err) {
      /* capture indisponible */
    }
    const now = performance.now();
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    tween = null;
    vel.lon = 0;
    vel.lat = 0;
    lastTouch = now;
    if (pointers.size === 1) {
      gesture = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t0: now, t: now, moved: false, vlon: 0, vlat: 0 };
    } else if (pointers.size === 2) {
      gesture = null;
      const [a, b] = pointers.values();
      pinch = { d0: Math.max(1, dist(a, b)), z0: view.zoom };
    }
  }

  function onMove(e) {
    if (!pointers.has(e.pointerId)) return;
    const now = performance.now();
    pointers.get(e.pointerId).x = e.clientX;
    pointers.get(e.pointerId).y = e.clientY;
    lastTouch = now;
    if (pinch && pointers.size >= 2) {
      const [a, b] = pointers.values();
      view.zoom = clamp((pinch.z0 * dist(a, b)) / pinch.d0, 0.8, 20);
      return;
    }
    if (gesture && pointers.size === 1) {
      const g = gesture;
      const R = radius();
      const dx = e.clientX - g.x, dy = e.clientY - g.y;
      if (!g.moved && Math.hypot(e.clientX - g.x0, e.clientY - g.y0) > 10) g.moved = true;
      // Le doigt « attrape » la Terre : glisser à droite fait venir l'ouest vers nous
      const dl = -dx / R, db = dy / R;
      view.lon += dl;
      view.lat = clamp(view.lat + db, -85 * D2R, 85 * D2R);
      const dtS = Math.max(0.008, (now - g.t) / 1000);
      g.vlon = 0.5 * g.vlon + 0.5 * (dl / dtS);
      g.vlat = 0.5 * g.vlat + 0.5 * (db / dtS);
      g.x = e.clientX;
      g.y = e.clientY;
      g.t = now;
    }
  }

  function onUp(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    const now = performance.now();
    lastTouch = now;
    if (pinch && pointers.size < 2) pinch = null;
    if (pointers.size === 0) {
      const g = gesture;
      gesture = null;
      if (g && !g.moved && now - g.t0 < 600) {
        tap(e.clientX, e.clientY);
      } else if (g && g.moved && now - g.t < 120) {
        vel.lon = clamp(g.vlon, -4, 4);
        vel.lat = clamp(g.vlat, -4, 4);
      }
    }
  }

  function onWheel(e) {
    e.preventDefault();
    view.zoom = clamp(view.zoom * Math.exp(-e.deltaY * 0.0015), 0.8, 20);
    lastTouch = performance.now();
    dirty = true;
  }

  // ---------- Cycle de vie du panneau ----------

  function load() {
    if (countries || loading) return;
    loading = true;
    loadFailed = false;
    showLoading();
    KA.loadData("pays")
      .then((data) => {
        countries = prepare(data);
        loading = false;
        if (!quiz) hideInfo();
        dirty = true;
      })
      .catch(() => {
        loading = false;
        loadFailed = true;
        info.textContent = "⚠️";
        info.classList.add("on");
      });
  }

  KA.panels = KA.panels || {};
  KA.panels.globe = {
    init(el) {
      root = el;
      wrap = root.querySelector("#globe-wrap");
      canvas = root.querySelector("#globe-canvas");
      info = root.querySelector("#globe-info");
      btnFrance = root.querySelector("#globe-france");
      btnQuiz = root.querySelector("#globe-quiz");
      btnReplay = root.querySelector("#globe-replay");
      btnQuit = root.querySelector("#globe-quit");
      btnVoyage = root.querySelector("#globe-voyage");
      starsEl = root.querySelector("#globe-stars");
      ctx = canvas.getContext("2d");
      canvas.style.touchAction = "none";
      makeStars();

      canvas.addEventListener("pointerdown", onDown);
      canvas.addEventListener("pointermove", onMove);
      canvas.addEventListener("pointerup", onUp);
      canvas.addEventListener("pointercancel", onUp);
      canvas.addEventListener("wheel", onWheel, { passive: false });

      btnFrance.addEventListener("click", () => {
        if (!countries) return;
        if (quiz) return;
        sel = -1;
        selCoin = null;
        hideInfo();
        startTween(FRANCE[0], FRANCE[1], 1.2);
      });
      btnVoyage.addEventListener("click", () => {
        if (quiz) return;
        voyage = !voyage;
        btnVoyage.classList.toggle("on", voyage);
        btnVoyage.setAttribute("aria-pressed", String(voyage));
        sel = -1;
        selCoin = null;
        hideInfo();
        if (voyage) {
          loadLieux();
          KA.speak(
            lieux.length
              ? "Là où tu es déjà allé, c'est en vert. Là où tu iras, c'est en orange."
              : "Demande à un grand d'ajouter tes voyages."
          );
        }
        dirty = true;
      });
      btnQuiz.addEventListener("click", quizStart);
      btnReplay.addEventListener("click", ask);
      btnQuit.addEventListener("click", quizQuit);

      if (window.ResizeObserver) new ResizeObserver(resize).observe(wrap);
      else window.addEventListener("resize", resize);
      updateButtons();
    },
    enter() {
      load();
      loadLieux();
      resize();
      running = true;
      lastT = 0;
      lastTouch = performance.now();
      prevView.lon = NaN;
      dirty = true;
      rafId = requestAnimationFrame(loop);
    },
    leave() {
      running = false;
      cancelAnimationFrame(rafId);
      pointers.clear();
      gesture = null;
      pinch = null;
      tween = null;
      vel.lon = 0;
      vel.lat = 0;
      quizQuit();
    },
  };
})();

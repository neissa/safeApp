/* Panneau Tracer : un modèle gris montre la lettre (ou le chiffre) trait par trait, dans l'ordre et dans le
   sens du tracé (données dans tracer-data.js). Le point vert indique où commencer, les traits à venir sont
   numérotés, et la ligne en pointillés avec des flèches montre où aller. Si le doigt quitte le chemin, le trait
   rougit, la tablette secoue, et le trait disparaît : on recommence de là. Le bouton 👀 fait courir une boule
   jaune le long du trait en cours. Quand tous les traits sont bien faits : bravo, une étoile, et le bouton ▶ se
   met en évidence (l'enfant passe à la suivante quand il veut). Rien de négatif n'est dit : pas de voix en cas
   d'erreur. Le bouton 🔄 efface. */
(function () {
  "use strict";

  const KA = window.KA;

  // Lettre et mot qui commence par elle (même liste que le panneau Alphabet)
  const LETTERS = [
    ["A", "avion"], ["B", "ballon"], ["C", "carotte"], ["D", "dauphin"],
    ["E", "éléphant"], ["F", "fraise"], ["G", "gâteau"], ["H", "hibou"],
    ["I", "île"], ["J", "jus"], ["K", "koala"], ["L", "lion"],
    ["M", "maison"], ["N", "nez"], ["O", "orange"], ["P", "poisson"],
    ["Q", "quille"], ["R", "rose"], ["S", "soleil"], ["T", "tortue"],
    ["U", "usine"], ["V", "vache"], ["W", "wifi"], ["X", "xylophone"],
    ["Y", "yaourt"], ["Z", "zèbre"],
  ];
  const DIGITS = [
    ["0", "zéro"], ["1", "un"], ["2", "deux"], ["3", "trois"], ["4", "quatre"],
    ["5", "cinq"], ["6", "six"], ["7", "sept"], ["8", "huit"], ["9", "neuf"],
  ];
  const COLORS = ["#e53935", "#1e88e5", "#43a047", "#fb8c00", "#8e24aa", "#00acc1"];

  const MODEL = 0.075; // épaisseur du modèle gris, en fraction du carré
  const TRACE = 0.055; // épaisseur du trait de l'enfant, en fraction du carré
  const STEP = 0.02; // pas de rééchantillonnage des traits modèles, en fraction du carré
  const TOL = 0.11; // écart permis avec le chemin, en fraction du carré
  const WIN = 6; // nombre de points du chemin regardés en avant

  let root = null;
  let canvas = null;
  let ctx = null;
  let modeLetters = null;
  let modeDigits = null;
  let capsBtn = null;
  let nextBtn = null;
  let S = 0; // taille du carré, en pixels CSS
  let dpr = 1;
  let mode = "letters";
  let pos = { letters: 0, digits: 0 };
  let caps = true; // true = capitale bâton, false = minuscule cursive
  let strokes = []; // tracés de l'enfant, en pixels CSS
  let activeId = null; // pointeur qui trace en ce moment
  let done = false; // lettre réussie : pas de nouvelle validation avant effacement ou changement
  let paths = []; // traits du caractère courant, rééchantillonnés, en pixels CSS
  let k = 0; // numéro du trait en cours
  let prog = 0; // indice du point atteint dans le trait k
  let prog0 = 0; // valeur de prog au moment où le doigt se pose
  let lock = false; // on ignore le reste du geste
  let bad = false; // erreur en cours d'affichage
  let badTimer = null;
  let hintI = -1; // indice du point montré par l'animation (-1 = pas d'animation)
  let hintRaf = 0;

  function clampInt(v, n) {
    return Number.isInteger(v) && v >= 0 && v < n ? v : 0;
  }

  function save() {
    KA.ls.set("mcm.tracer", { mode, pos, caps });
  }

  // Glyphes déjà réussis : « A » (capitale), « a » (cursive), « 3 » (chiffre). Le caractère suffit comme clé.
  const DONE_KEY = "mcm.tracer.done";
  function isDoneNow() {
    return KA.ls.get(DONE_KEY, []).includes(current().ch);
  }

  function markDone() {
    const list = KA.ls.get(DONE_KEY, []);
    const ch = current().ch;
    if (!list.includes(ch)) {
      list.push(ch);
      KA.ls.set(DONE_KEY, list);
    }
  }

  // Ce qu'il faut dessiner : caractère, mot dit à voix haute, couleur du tracé
  function current() {
    if (mode === "digits") {
      const i = pos.digits;
      const [d, word] = DIGITS[i];
      return { ch: d, say: word, praise: word, color: COLORS[i % COLORS.length] };
    }
    const i = pos.letters;
    const [L, word] = LETTERS[i];
    return {
      ch: caps ? L : L.toLowerCase(),
      say: L,
      praise: L + " comme " + word,
      color: COLORS[i % COLORS.length],
    };
  }

  function dist(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  // Points à pas constant le long de la ligne (premier et dernier points gardés)
  function resample(pts, step) {
    if (pts.length < 2) return pts;
    const out = [pts[0]];
    let left = step; // distance à parcourir avant le prochain point
    for (let i = 1; i < pts.length; i++) {
      let a = pts[i - 1];
      const b = pts[i];
      let len = dist(a, b);
      while (len >= left) {
        const t = left / len;
        a = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
        out.push(a);
        len = dist(a, b);
        left = step;
      }
      left -= len;
    }
    const last = pts[pts.length - 1];
    if (dist(last, out[out.length - 1]) > step / 2) out.push(last);
    else out[out.length - 1] = last;
    return out;
  }

  // Chemin du caractère courant, en pixels CSS (les données sont dans un carré 0..100)
  function build() {
    if (!S) return;
    const data = (KA.tracerPaths && KA.tracerPaths[current().ch]) || [];
    paths = data
      .filter((tr) => tr.length >= 2)
      .map((tr) => {
        const pts = [];
        for (let i = 0; i < tr.length; i += 2) pts.push({ x: (tr[i] * S) / 100, y: (tr[i + 1] * S) / 100 });
        return resample(pts, STEP * S);
      });
  }

  // Trace une ligne (ou un point) : pts en pixels CSS, multipliés par f
  function drawStroke(c, pts, f, lw, color) {
    c.strokeStyle = color;
    c.fillStyle = color;
    c.lineWidth = lw;
    c.lineCap = "round";
    c.lineJoin = "round";
    if (pts.length === 1) {
      c.beginPath();
      c.arc(pts[0].x * f, pts[0].y * f, lw / 2, 0, Math.PI * 2);
      c.fill();
      return;
    }
    c.beginPath();
    c.moveTo(pts[0].x * f, pts[0].y * f);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x * f, pts[i].y * f);
    c.stroke();
  }

  // Rond plein avec son numéro en blanc, centré
  function badge(pt, r, color, n) {
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold " + (r * 1.3).toFixed(1) + "px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(n), pt.x, pt.y);
  }

  // Petite flèche pleine de a vers b (sens du tracé), de longueur L
  function arrow(a, b, L) {
    const len = dist(a, b);
    if (!len) return;
    const ux = (b.x - a.x) / len;
    const uy = (b.y - a.y) / len;
    const bx = a.x - (ux * L) / 2;
    const by = a.y - (uy * L) / 2;
    const w = L * 0.4; // demi-largeur de la base
    ctx.beginPath();
    ctx.moveTo(a.x + (ux * L) / 2, a.y + (uy * L) / 2);
    ctx.lineTo(bx - uy * w, by + ux * w);
    ctx.lineTo(bx + uy * w, by - ux * w);
    ctx.closePath();
    ctx.fillStyle = "#424242";
    ctx.fill();
  }

  // Met la taille du canvas à la place disponible. Renvoie true si la taille a changé.
  function sizeCanvas() {
    const cssS = Math.round(canvas.getBoundingClientRect().width);
    if (!cssS) return false; // écran caché
    if (cssS === S) return false;
    S = cssS;
    dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(S * dpr);
    canvas.height = Math.round(S * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return true;
  }

  // Guide : numéros des traits à venir, pointillés et flèches du trait en cours, point vert, boule jaune
  function drawGuide() {
    paths.forEach((p, j) => {
      if (j > k) badge(p[0], S * 0.028, "#9e9e9e", j + 1);
    });
    const p = paths[k];
    if (!p) return;
    ctx.setLineDash([S * 0.02, S * 0.02]);
    drawStroke(ctx, p.slice(prog), 1, S * 0.008, "#616161");
    ctx.setLineDash([]);
    for (let i = prog + 4; i + 1 < p.length; i += 7) arrow(p[i], p[i + 1], S * 0.035);
    badge(p[prog], S * 0.04, "#2e7d32", k + 1);
    if (hintI >= 0 && p[Math.floor(hintI)]) {
      const h = p[Math.floor(hintI)];
      ctx.beginPath();
      ctx.arc(h.x, h.y, S * 0.045, 0, Math.PI * 2);
      ctx.fillStyle = "#ffca28";
      ctx.fill();
      ctx.lineWidth = S * 0.008;
      ctx.strokeStyle = "#e65100";
      ctx.stroke();
    }
  }

  // Redessine le modèle (gris), le tracé de l'enfant, puis le guide si la lettre n'est pas finie
  function paint() {
    if (!S) return;
    const cur = current();
    ctx.clearRect(0, 0, S, S);
    paths.forEach((p) => drawStroke(ctx, p, 1, S * MODEL, "#dcdcdc"));
    strokes.forEach((s) => drawStroke(ctx, s, 1, S * TRACE, cur.color));
    if (!done) drawGuide();
    if (isDoneNow()) drawCheck();
  }

  // Coche verte dans le coin : cette lettre a déjà été réussie
  function drawCheck() {
    const x = S * 0.86;
    const y = S * 0.14;
    const r = S * 0.075;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = "#43a047";
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - r * 0.5, y);
    ctx.lineTo(x - r * 0.1, y + r * 0.45);
    ctx.lineTo(x + r * 0.55, y - r * 0.4);
    ctx.lineWidth = S * 0.025;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#fff";
    ctx.stroke();
  }

  function playWin() {
    if (typeof KA.tone !== "function") return;
    KA.tone(523, 0.12, "triangle", 0.2);
    setTimeout(() => KA.tone(659, 0.12, "triangle", 0.2), 130);
    setTimeout(() => KA.tone(784, 0.25, "triangle", 0.2), 260);
  }

  // Petits carrés de couleur qui tombent (CSS « tracer-confetti »)
  function confetti() {
    for (let i = 0; i < 24; i++) {
      const s = document.createElement("span");
      s.className = "tracer-confetti";
      s.style.left = 10 + Math.random() * 80 + "%";
      s.style.background = COLORS[i % COLORS.length];
      s.style.animationDelay = (Math.random() * 0.2).toFixed(2) + "s";
      root.appendChild(s);
      setTimeout(() => s.remove(), 1800);
    }
  }

  // Réussite : musique, confettis, « Bravo ! A comme avion », une étoile. Le tracé reste ;
  // c'est l'enfant (ou le parent) qui passe à la suivante avec ▶, mis en évidence.
  function success() {
    done = true;
    playWin();
    confetti();
    const cur = current();
    KA.speak("Bravo ! " + cur.praise);
    markDone();
    if (KA.stars && typeof KA.stars.add === "function") KA.stars.add(1);
    nextBtn.classList.add("tracer-next-ready");
  }

  // Animation « regarde le chemin » : une boule jaune court le long du trait en cours (sans CSS,
  // pour marcher même quand le téléphone réduit les animations)
  function hint() {
    stopHint();
    const p = paths[k];
    if (done || !S || !p || !root.classList.contains("active")) return;
    const from = prog;
    const end = p.length - 1;
    const rate = 0.45 / STEP; // points par seconde (0,45 × S pixels par seconde)
    const dur = Math.max(500, ((end - from) / rate) * 1000);
    const t0 = performance.now();
    const frame = (now) => {
      const t = Math.min(1, (now - t0) / dur);
      hintI = from + (end - from) * t;
      paint();
      if (t < 1) {
        hintRaf = requestAnimationFrame(frame);
      } else {
        hintRaf = 0;
        hintI = -1;
        paint();
      }
    };
    hintRaf = requestAnimationFrame(frame);
  }

  function stopHint() {
    cancelAnimationFrame(hintRaf);
    hintRaf = 0;
    hintI = -1;
  }

  // Fin d'un trait bien suivi : on passe au suivant, ou c'est réussi
  function strokeDone() {
    lock = true;
    k++;
    prog = 0;
    if (k >= paths.length) {
      success();
      paint();
      return;
    }
    if (typeof KA.tone === "function") KA.tone(660, 0.08, "triangle", 0.15);
    paint();
    hint();
  }

  // Le trait ne suit pas le chemin : il rougit, secoue, puis disparaît et l'enfant reprend de là
  function wrong() {
    bad = true;
    lock = true;
    paint();
    drawStroke(ctx, strokes[strokes.length - 1], 1, S * TRACE, "#e53935");
    if (typeof KA.tone === "function") KA.tone(196, 0.25, "triangle", 0.2);
    canvas.classList.add("tracer-shake");
    clearTimeout(badTimer);
    badTimer = setTimeout(() => {
      strokes.pop();
      prog = prog0;
      bad = false;
      canvas.classList.remove("tracer-shake");
      paint();
      hint();
    }, 600);
  }

  function speakStart() {
    KA.speak(current().say);
  }

  function refreshButtons() {
    modeLetters.classList.toggle("on", mode === "letters");
    modeDigits.classList.toggle("on", mode === "digits");
    modeLetters.setAttribute("aria-pressed", mode === "letters" ? "true" : "false");
    modeDigits.setAttribute("aria-pressed", mode === "digits" ? "true" : "false");
    capsBtn.disabled = mode === "digits";
    capsBtn.classList.toggle("on", caps);
    // Le bouton montre l'autre écriture : « aa » quand on voit les capitales
    capsBtn.textContent = caps ? "aa" : "AA";
    capsBtn.setAttribute("aria-pressed", caps ? "true" : "false");
  }

  function resetTrace() {
    strokes = [];
    done = false;
    k = 0;
    prog = 0;
    lock = activeId !== null; // un doigt encore posé (autre doigt sur un bouton) : son geste ne compte plus
    bad = false;
    clearTimeout(badTimer);
    canvas.classList.remove("tracer-shake");
    nextBtn.classList.remove("tracer-next-ready");
    stopHint();
    build();
  }

  // Lettre ou chiffre suivant (d = 1) ou précédent (d = -1)
  function step(d) {
    const n = mode === "digits" ? DIGITS.length : LETTERS.length;
    pos[mode] = (pos[mode] + d + n) % n;
    save();
    resetTrace();
    paint();
    refreshButtons();
    speakStart();
    hint();
  }

  function setMode(m) {
    if (m === mode) return;
    mode = m;
    save();
    resetTrace();
    paint();
    refreshButtons();
    speakStart();
    hint();
  }

  function toPoint(e) {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * S) / r.width, y: ((e.clientY - r.top) * S) / r.height };
  }

  KA.panels.tracer = {
    init(el) {
      root = el;
      canvas = root.querySelector("#tracer-canvas");
      ctx = canvas.getContext("2d");
      modeLetters = root.querySelector("#tracer-mode-letters");
      modeDigits = root.querySelector("#tracer-mode-digits");
      capsBtn = root.querySelector("#tracer-caps");
      nextBtn = root.querySelector("#tracer-next");

      const saved = KA.ls.get("mcm.tracer", null);
      if (saved && typeof saved === "object") {
        mode = saved.mode === "digits" ? "digits" : "letters";
        pos = {
          letters: clampInt(saved.pos && saved.pos.letters, LETTERS.length),
          digits: clampInt(saved.pos && saved.pos.digits, DIGITS.length),
        };
        caps = saved.caps !== false;
      }

      modeLetters.addEventListener("click", () => setMode("letters"));
      modeDigits.addEventListener("click", () => setMode("digits"));
      capsBtn.addEventListener("click", () => {
        if (mode === "digits") return;
        caps = !caps;
        save();
        resetTrace();
        paint();
        refreshButtons();
        hint();
      });
      root.querySelector("#tracer-prev").addEventListener("click", () => step(-1));
      root.querySelector("#tracer-next").addEventListener("click", () => step(1));
      root.querySelector("#tracer-clear").addEventListener("click", () => {
        resetTrace();
        paint();
      });
      root.querySelector("#tracer-say").addEventListener("click", () => {
        KA.speak(current().say, { force: true });
      });
      root.querySelector("#tracer-show").addEventListener("click", hint);

      canvas.addEventListener("pointerdown", (e) => {
        if (activeId !== null || !S || done || bad || !paths[k]) return;
        e.preventDefault();
        activeId = e.pointerId;
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch (err) {
          /* pointeur non capturable : on continue sans */
        }
        stopHint();
        const p = toPoint(e);
        lock = false;
        prog0 = prog;
        strokes.push([p]);
        paint();
        if (dist(p, paths[k][prog]) > TOL * S) wrong();
        else if (paths[k].length === 1) strokeDone();
      });
      canvas.addEventListener("pointermove", (e) => {
        if (e.pointerId !== activeId || lock) return;
        const s = strokes[strokes.length - 1];
        const p = toPoint(e);
        const last = s[s.length - 1];
        if (dist(p, last) < 1) return;
        s.push(p);
        drawStroke(ctx, [last, p], 1, S * TRACE, current().color);
        // Geste rapide = positions espacées : on suit le segment par petits pas, pas seulement son bout
        const pts = paths[k];
        const n = Math.ceil(dist(last, p) / (STEP * S));
        for (let q = 1; q <= n && !lock; q++) {
          const m = { x: last.x + ((p.x - last.x) * q) / n, y: last.y + ((p.y - last.y) * q) / n };
          // Le point du chemin le plus proche, parmi les WIN suivants
          const end = Math.min(prog + WIN, pts.length - 1);
          let j = prog;
          for (let i = prog; i <= end; i++) if (dist(m, pts[i]) < dist(m, pts[j])) j = i;
          if (dist(m, pts[j]) > TOL * S) wrong();
          else {
            prog = j;
            if (prog === pts.length - 1) strokeDone();
          }
        }
      });
      const endStroke = (e) => {
        if (e.pointerId !== activeId) return;
        activeId = null;
        if (!lock) {
          // Trait presque fini : il compte. Sinon le point vert reste là où l'enfant s'est arrêté.
          if (prog >= paths[k].length - 3) strokeDone();
          else paint();
        }
        lock = false;
      };
      canvas.addEventListener("pointerup", endStroke);
      canvas.addEventListener("pointercancel", endStroke);

      // Rotation de la tablette : on redessine le modèle et on efface le tracé
      let resizeTimer = null;
      window.addEventListener("resize", () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          if (!root.classList.contains("active")) return; // enter() s'en charge à l'affichage
          if (sizeCanvas()) {
            resetTrace();
            paint();
          }
        }, 150);
      });
      refreshButtons();
    },
    enter() {
      if (sizeCanvas()) resetTrace();
      else if (!paths.length) build();
      paint();
      refreshButtons();
      speakStart();
      hint();
    },
    leave() {
      stopHint();
      activeId = null;
    },
  };
})();

/* Panneau Tracer : l'enfant suit au doigt une lettre (ou un chiffre) affichée en gris, en pointillés.
   Quand le doigt se lève, on compare le tracé au modèle (couverture et débordement) ; si c'est bon,
   bravo, une étoile, et le bouton ▶ se met en évidence (l'enfant passe à la suivante quand il veut).
   Rien de négatif n'est dit : le tracé reste, le bouton 🔄 efface. */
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

  const GLYPH = 0.75; // hauteur du caractère, en fraction du carré
  const TRACE = 0.07; // épaisseur du trait de l'enfant, en fraction du carré
  const N = 100; // résolution des masques de vérification (100 × 100)
  const THIN = TRACE * N; // trait réel de l'enfant dans les masques
  const THICK = 0.16 * N; // trait épaissi : pour la couverture du modèle
  const DILATE = 4; // marge autour du caractère, en pixels du masque
  const COVER_MIN = 0.7; // part du caractère touchée par le tracé
  const OVER_MAX = 0.35; // part du tracé qui sort du caractère élargi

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

  // Masques hors écran (N × N) : modèle plein, modèle élargi, tracé fin, tracé épaissi
  function mask() {
    const c = document.createElement("canvas");
    c.width = N;
    c.height = N;
    return c.getContext("2d", { willReadFrequently: true });
  }
  const cM = mask();
  const cD = mask();
  const cT = mask();
  const cTT = mask();

  function clampInt(v, n) {
    return Number.isInteger(v) && v >= 0 && v < n ? v : 0;
  }

  function save() {
    KA.ls.set("mcm.tracer", { mode, pos, caps });
  }

  // Ce qu'il faut dessiner : caractère, mot dit à voix haute, couleur du tracé
  function current() {
    if (mode === "digits") {
      const i = pos.digits;
      const [d, word] = DIGITS[i];
      return { ch: d, print: true, say: word, praise: word, color: COLORS[i % COLORS.length] };
    }
    const i = pos.letters;
    const [L, word] = LETTERS[i];
    return {
      ch: caps ? L : L.toLowerCase(),
      print: caps,
      say: L,
      praise: L + " comme " + word,
      color: COLORS[i % COLORS.length],
    };
  }

  // Police, position et taille du caractère pour un carré de côté « size » (le caractère tient
  // à 75 % de la hauteur, centré). Les mesures se font sur 100 px puis se remettent à l'échelle.
  function layout(c, cur, size) {
    const fam = cur.print ? '"Trebuchet MS", system-ui, sans-serif' : '"Marelle", "Comic Sans MS", cursive';
    const bold = cur.print ? "bold " : "";
    c.font = bold + "100px " + fam;
    c.textAlign = "left";
    c.textBaseline = "alphabetic";
    const m = c.measureText(cur.ch);
    const asc = m.actualBoundingBoxAscent || 1;
    const desc = m.actualBoundingBoxDescent || 0;
    const l = m.actualBoundingBoxLeft || 0; // ce qui dépasse à gauche de l'origine
    const r = m.actualBoundingBoxRight || 0; // ce qui dépasse à droite
    const w = l + r;
    let k = (GLYPH * size) / (asc + desc);
    if (w * k > 0.8 * size) k = (0.8 * size) / w; // très large (« W ») : on réduit un peu
    const x = size / 2 - ((r - l) * k) / 2;
    const y = size / 2 + ((asc - desc) * k) / 2;
    return {
      font: bold + (100 * k).toFixed(2) + "px " + fam,
      x,
      y,
      box: { left: x - l * k, top: y - asc * k },
    };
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

  // Redessine le modèle (gris, pointillés, point vert) puis le tracé de l'enfant
  function paint() {
    if (!S) return;
    const cur = current();
    ctx.clearRect(0, 0, S, S);
    const lay = layout(ctx, cur, S);
    ctx.font = lay.font;
    ctx.fillStyle = "#dcdcdc";
    ctx.fillText(cur.ch, lay.x, lay.y);
    ctx.lineWidth = S * 0.008;
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#9e9e9e";
    ctx.setLineDash([S * 0.025, S * 0.018]);
    ctx.strokeText(cur.ch, lay.x, lay.y);
    ctx.setLineDash([]);
    // Point vert : là où commencer (en haut à gauche de la boîte du caractère)
    ctx.fillStyle = "#2e7d32";
    ctx.beginPath();
    ctx.arc(lay.box.left, lay.box.top, S * 0.03, 0, Math.PI * 2);
    ctx.fill();
    strokes.forEach((s) => drawStroke(ctx, s, 1, S * TRACE, cur.color));
  }

  // Lit les pixels d'un masque : 1 si le pixel est rempli
  function bits(c) {
    const d = c.getImageData(0, 0, N, N).data;
    const out = new Uint8Array(N * N);
    for (let i = 0; i < N * N; i++) out[i] = d[i * 4 + 3] > 127 ? 1 : 0;
    return out;
  }

  // Compare le tracé au modèle. true si le tracé est assez bon.
  function verdict() {
    const cur = current();
    const f = N / S;
    [cM, cD, cT, cTT].forEach((c) => c.clearRect(0, 0, N, N));
    // 1) caractère plein
    const lay = layout(cM, cur, N);
    cM.font = lay.font;
    cM.fillStyle = "#000";
    cM.fillText(cur.ch, lay.x, lay.y);
    // 2) caractère élargi de quelques pixels (contour épaissi)
    cD.font = lay.font;
    cD.fillStyle = "#000";
    cD.strokeStyle = "#000";
    cD.lineJoin = "round";
    cD.lineWidth = 2 * DILATE;
    cD.fillText(cur.ch, lay.x, lay.y);
    cD.strokeText(cur.ch, lay.x, lay.y);
    // 3) tracé de l'enfant, fin (pour le débordement) et épaissi (pour la couverture)
    strokes.forEach((s) => {
      drawStroke(cT, s, f, THIN, "#000");
      drawStroke(cTT, s, f, THICK, "#000");
    });
    const M = bits(cM);
    const D = bits(cD);
    const T = bits(cT);
    const TT = bits(cTT);
    let m = 0;
    let cov = 0;
    let t = 0;
    let over = 0;
    for (let i = 0; i < N * N; i++) {
      if (M[i]) {
        m++;
        if (TT[i]) cov++;
      }
      if (T[i]) {
        t++;
        if (!D[i]) over++;
      }
    }
    if (!m || !t) return false;
    return cov / m >= COVER_MIN && over / t <= OVER_MAX;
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
    if (KA.stars && typeof KA.stars.add === "function") KA.stars.add(1);
    nextBtn.classList.add("tracer-next-ready");
  }

  // Vérifie le tracé (à chaque fois que le doigt se lève, ou avec ✅)
  function check() {
    if (done || !strokes.length || !S) return;
    if (verdict()) success();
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
    nextBtn.classList.remove("tracer-next-ready");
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
  }

  function setMode(m) {
    if (m === mode) return;
    mode = m;
    save();
    resetTrace();
    paint();
    refreshButtons();
    speakStart();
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
      root.querySelector("#tracer-ok").addEventListener("click", check);

      canvas.addEventListener("pointerdown", (e) => {
        if (activeId !== null || !S) return;
        e.preventDefault();
        activeId = e.pointerId;
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch (err) {
          /* pointeur non capturable : on continue sans */
        }
        const s = [toPoint(e)];
        strokes.push(s);
        drawStroke(ctx, s, 1, S * TRACE, current().color);
      });
      canvas.addEventListener("pointermove", (e) => {
        if (e.pointerId !== activeId) return;
        const s = strokes[strokes.length - 1];
        const p = toPoint(e);
        const last = s[s.length - 1];
        if (Math.hypot(p.x - last.x, p.y - last.y) < 1) return;
        s.push(p);
        drawStroke(ctx, [last, p], 1, S * TRACE, current().color);
      });
      const endStroke = (e) => {
        if (e.pointerId !== activeId) return;
        activeId = null;
        check();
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

      // Redessine dès que la police cursive est prête (sinon la première fois, c'est la police de secours)
      if (document.fonts && document.fonts.load) {
        document.fonts
          .load('100px "Marelle"')
          .then(() => {
            if (root.classList.contains("active")) paint();
          })
          .catch(() => {});
      }
      refreshButtons();
    },
    enter() {
      if (sizeCanvas()) resetTrace();
      paint();
      refreshButtons();
      speakStart();
    },
    leave() {
      activeId = null;
    },
  };
})();

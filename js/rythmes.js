/* Panneau « Rythmes » : une boîte à rythmes pour jouer et danser.
   Huit gros pads synthétisés (aucun fichier) : grosse caisse, caisse claire, charleston, clap, trois notes et une cloche.
   🪩 « Danse ! » lance une boucle à 4 temps, planifiée avec l'horloge audio (lookahead), et des lumières disco.
   Quitter l'écran arrête tout. Si les bruitages sont coupés, un 🔇 le montre (les lumières restent). */
(function () {
  "use strict";

  const KA = window.KA;

  // Tempos du bouton 🐢 / 🐇 / 🐎 (battements par minute)
  const TEMPOS = [
    { ico: "🐢", label: "Tempo lent", bpm: 90 },
    { ico: "🐇", label: "Tempo rapide", bpm: 110 },
    { ico: "🐎", label: "Tempo très rapide", bpm: 130 },
  ];
  // Couleurs du fond de l'écran pendant la danse, une par temps
  const BEAT_COLORS = ["#6a1b9a", "#00695c", "#ad1457", "#1565c0", "#ef6c00", "#2e7d32"];
  const LOOKAHEAD = 0.12; // secondes de son planifiées à l'avance
  const TICK_MS = 25; // fréquence de la boucle qui planifie

  let ctx = null; // un seul contexte audio, créé au premier appui
  let noiseBuf = null; // bruit blanc partagé (caisse claire, charleston, clap)
  let live = []; // sons en cours, arrêtés quand on quitte l'écran
  let rootEl = null;
  let muteEl = null;
  let danceBtn = null;
  let tempoBtn = null;
  let tempo = 0; // index dans TEMPOS

  const dance = {
    on: false,
    timer: null, // boucle qui planifie les sons
    next: 0, // heure audio de la prochaine croche
    step: 0, // position dans la mesure : 8 croches
    beats: 0, // nombre de temps joués (pour choisir la couleur)
    flashes: new Set(), // couleurs programmées, à annuler à l'arrêt
  };

  // Les bruitages ne sonnent que si le réglage « bruitages » est activé (comme le piano)
  function soundOn() {
    return !KA.quiet && KA.settings.get("sounds", true);
  }

  // Le 🔇 s'affiche quand les bruitages sont coupés, pour que l'enfant ne reste pas muet sans raison
  function refreshMute() {
    if (muteEl) muteEl.hidden = soundOn();
  }

  // Crée le contexte audio au premier appui (le navigateur l'exige) et le relance s'il est suspendu
  function audio() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  // Retient un nœud sonore pour pouvoir l'arrêter, et l'oublie quand il s'éteint
  function track(node) {
    live.push(node);
    node.onended = () => {
      live = live.filter((n) => n !== node);
    };
    return node;
  }

  function stopAll() {
    live.forEach((n) => {
      try {
        n.stop();
      } catch (e) {
        /* déjà arrêté */
      }
    });
    live = [];
  }

  // ---------- Briques sonores ----------
  // Une note : oscillateur à enveloppe (attaque rapide, extinction douce). slideTo = glissando optionnel
  function tone(c, t, freq, type, dur, vol, slideTo) {
    const o = track(c.createOscillator());
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  // Un bruit court et filtré (bruit blanc qui s'éteint)
  function noise(c, t, dur, vol, filterType, freq, q) {
    if (!noiseBuf) {
      noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = track(c.createBufferSource());
    src.buffer = noiseBuf;
    const f = c.createBiquadFilter();
    f.type = filterType;
    f.frequency.value = freq;
    if (q) f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(c.destination);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  // ---------- Les sons (chacun reçoit le contexte et l'heure de départ) ----------
  const KICK = (c, t) => tone(c, t, 150, "sine", 0.3, 0.9, 45);
  const SNARE = (c, t) => {
    noise(c, t, 0.18, 0.5, "highpass", 1800);
    tone(c, t, 190, "triangle", 0.12, 0.35);
  };
  // Charleston : « tss » fermé, ou « tchhh » ouvert
  const HAT = (c, t, open) => noise(c, t, open ? 0.35 : 0.07, open ? 0.3 : 0.35, "highpass", 7000);
  const CLAP = (c, t) => {
    [0, 0.012, 0.024].forEach((d) => noise(c, t + d, 0.03, 0.5, "bandpass", 1400, 0.8));
    noise(c, t + 0.03, 0.22, 0.3, "bandpass", 1200, 0.8);
  };
  const NOTE = (freq) => (c, t) => {
    tone(c, t, freq, "triangle", 0.8, 0.4);
    tone(c, t, freq * 2, "sine", 0.4, 0.08);
  };
  const BELL = (c, t) => {
    tone(c, t, 1567.98, "sine", 1.6, 0.3);
    tone(c, t, 2093, "sine", 1.6, 0.15);
    tone(c, t, 4327, "sine", 0.8, 0.07);
  };
  // Même ordre que les pads dans index.html (data-i)
  const PAD_SOUNDS = [
    KICK, // 🥁 grosse caisse
    SNARE, // 🪘 caisse claire
    (c, t) => HAT(c, t, true), // 🔔 charleston
    CLAP, // 👏 clap
    NOTE(523.25), // 🎵 do
    NOTE(659.25), // 🎶 mi
    NOTE(783.99), // 🎼 sol
    BELL, // ✨ cloche magique
  ];

  // Un appui sur un pad : rebond visuel immédiat, puis le son
  function hit(i, el) {
    el.classList.remove("ry-hit");
    void el.offsetWidth; // relance l'animation de rebond
    el.classList.add("ry-hit");
    refreshMute();
    if (!soundOn()) return;
    const c = audio();
    if (c) PAD_SOUNDS[i](c, c.currentTime + 0.005);
  }

  // ---------- Danse : boucle à 4 temps, 8 croches par mesure ----------
  // Grosse caisse sur les temps 1 et 3, caisse claire sur 2 et 4, charleston en croches
  function schedule() {
    const c = ctx;
    const sound = soundOn();
    const eighth = 30 / TEMPOS[tempo].bpm; // une croche = la moitié d'un temps
    while (dance.next < c.currentTime + LOOKAHEAD) {
      const s = dance.step;
      const t = dance.next;
      if (sound) {
        if (s === 0 || s === 4) KICK(c, t);
        if (s === 2 || s === 6) SNARE(c, t);
        HAT(c, t, s % 2 === 1); // charleston ouvert sur les « et »
      }
      if (s % 2 === 0) flashBeat(t);
      dance.next += eighth;
      dance.step = (s + 1) % 8;
    }
  }

  // Change la couleur du fond à l'heure où le temps sera entendu
  function flashBeat(t) {
    const color = BEAT_COLORS[dance.beats % BEAT_COLORS.length];
    dance.beats += 1;
    const id = setTimeout(() => {
      dance.flashes.delete(id);
      if (dance.on) rootEl.style.setProperty("--ry-bg", color);
    }, Math.max(0, (t - ctx.currentTime) * 1000));
    dance.flashes.add(id);
  }

  function startDance() {
    if (dance.on) return;
    const c = audio();
    if (!c) return;
    dance.on = true;
    dance.step = 0;
    dance.beats = 0;
    dance.next = c.currentTime + 0.1;
    rootEl.classList.add("ry-on");
    danceBtn.setAttribute("aria-pressed", "true");
    danceBtn.textContent = "🪩 ⏹️";
    schedule();
    dance.timer = setInterval(schedule, TICK_MS);
  }

  function stopDance() {
    if (dance.timer) clearInterval(dance.timer);
    dance.timer = null;
    dance.on = false;
    dance.flashes.forEach(clearTimeout);
    dance.flashes.clear();
    if (rootEl) {
      rootEl.classList.remove("ry-on");
      rootEl.style.removeProperty("--ry-bg");
    }
    if (danceBtn) {
      danceBtn.setAttribute("aria-pressed", "false");
      danceBtn.textContent = "🪩 Danse !";
    }
    stopAll();
  }

  KA.panels.rythmes = {
    init(root) {
      rootEl = root;
      muteEl = root.querySelector(".ry-mute");
      danceBtn = root.querySelector("#ry-dance");
      tempoBtn = root.querySelector("#ry-tempo");

      // Pads au toucher (pointerdown) : réactif, et plusieurs doigts à la fois
      root.querySelectorAll(".ry-pad").forEach((b) => {
        const i = Number(b.dataset.i);
        b.addEventListener("pointerdown", () => hit(i, b));
      });

      danceBtn.addEventListener("click", () => (dance.on ? stopDance() : startDance()));

      tempoBtn.addEventListener("click", () => {
        tempo = (tempo + 1) % TEMPOS.length;
        tempoBtn.textContent = TEMPOS[tempo].ico;
        tempoBtn.setAttribute("aria-label", TEMPOS[tempo].label);
      });
    },
    enter() {
      refreshMute();
    },
    leave() {
      // Rien ne doit continuer à jouer ni clignoter après être sorti de l'écran
      stopDance();
      stopAll();
    },
  };
})();

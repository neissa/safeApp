/* Panneau Lecture : apprendre à lire pas à pas (voyelles, syllabes, petits mots, phrases).
   La voix dit un son ou un mot ; l'enfant touche la bonne écriture, la bonne image, ou remet les
   syllabes dans l'ordre. Niveau « phrase » : l'enfant lit une phrase écrite (la voix ne la lit pas)
   et touche la bonne image ; la phrase est dite après la bonne réponse.
   Une erreur est expliquée à voix haute et la question revient plus tard. */
(function () {
  "use strict";

  const KA = window.KA;

  // Notation : syllabes séparées par « - », lettres muettes entre ( ), sons à 2 ou 3 lettres entre [ ]
  const LEVELS = [
    { sample: "a", tag: "GS", say: "Les voyelles", type: "son", items: ["a", "i", "o", "u", "e", "é"] },
    { sample: "ma", tag: "GS", say: "Les syllabes avec m, l, r, s", type: "son",
      items: ["ma","mi","mo","mu","mé","la","li","lo","lu","lé","ra","ri","ro","ru","ré","sa","si","so","su","sé"] },
    { sample: "pa", tag: "GS", say: "Les syllabes avec p, t, n, f, v, d, b", type: "son",
      items: ["pa","pi","po","pu","ta","ti","to","tu","na","ni","no","nu","fa","fi","fo","fu","va","vi","vo","da","di","do","du","ba","bi","bo","bu"] },
    { sample: "mo-to", tag: "CP", say: "Les petits mots", type: "mot", items: [
      ["mo-to","🏍️"],["la-ma","🦙"],["vé-lo","🚲"],["bé-bé","👶"],["lun(e)","🌙"],["rob(e)","👗"],["li(t)","🛏️"],["ra(t)","🐀"],
      ["dé","🎲"],["fé(e)","🧚"],["é-pé(e)","🗡️"],["ba-nan(e)","🍌"],["to-mat(e)","🍅"],["sa-lad(e)","🥗"],
      ["pa-tat(e)","🥔"],["tu-lip(e)","🌷"],["pi-rat(e)","🏴‍☠️"],["a-na-na(s)","🍍"],["bol","🥣"],["bus","🚌"] ] },
    { sample: "m[ou]-t[on]", tag: "CP", say: "Les mots avec ou, on, an, in, oi, ch, eau", type: "mot", items: [
      ["m[ou]-t[on]","🐑"],["l[ou](p)","🐺"],["p[ou]l(e)","🐔"],["hi-b[ou]","🦉"],["b[on]-b[on]","🍬"],["co-[ch][on]","🐷"],["la-p[in]","🐰"],
      ["[ch]a(t)","🐱"],["[ch]e-val","🐴"],["va[ch](e)","🐮"],["é-t[oi]l(e)","⭐"],["r[oi]","👑"],["ba-t[eau]","⛵"],["gâ-t[eau]","🎂"],
      ["[ch]a-p[eau]","🎩"],["s[ou]-ri(s)","🐭"],["bal-l[on]","🎈"],["ci-tr[on]","🍋"],["ca-mi-[on]","🚚"],["a-vi-[on]","✈️"],["sa-v[on]","🧼"],
      ["dra-g[on]","🐉"],["sa-p[in]","🎄"],["m[ain]","✋"],["p[ain]","🍞"],["p[an]-ta-l[on]","👖"] ] },
    { sample: "f[eu]", tag: "CP", say: "Les mots avec ai, au, eu, gn, qu, ph, è, ê, er, ez", type: "mot", items: [
      ["f[eu]","🔥"],["l[ai](t)","🥛"],["fr[ai]s(e)","🍓"],["[ch][ai]s(e)","🪑"],["m[ai]-s[on]","🏠"],["ne(z)","👃"],
      ["co(q)","🐓"],["bri-[qu](e)","🧱"],["[ph]o-to","📷"],["é-lé-[ph]an(t)","🐘"],["fo-rê(t)","🌲"],["ca-d[eau]","🎁"],
      ["é-cu-r[eu]il","🐿️"],["cy-[gn](e)","🦢"],["mon-ta-[gn](e)","⛰️"],["pom-pi-[er]","🚒"],["ba-l[ai]","🧹"] ] },
    { sample: "Papa a un", tag: "CP", say: "Les petites phrases", type: "phrase", items: [
      { t: "Papa a un vélo.", ico: "🚲", k: "vélo" }, { t: "Le lapin a une carotte.", ico: "🥕", k: "carotte" },
      { t: "Léa a vu un loup.", ico: "🐺", k: "loup" }, { t: "Le pirate a un bateau.", ico: "⛵", k: "bateau" },
      { t: "Tom a mis un chapeau.", ico: "🎩", k: "chapeau" }, { t: "Lili a une robe.", ico: "👗", k: "robe" },
      { t: "Le bébé a un ballon.", ico: "🎈", k: "ballon" }, { t: "Le roi a un mouton.", ico: "🐑", k: "mouton" },
      { t: "Mamie fait un gâteau.", ico: "🎂", k: "gâteau" }, { t: "Papi a une moto.", ico: "🏍️", k: "moto" },
      { t: "Le chat a vu une souris.", ico: "🐭", k: "souris" }, { t: "Il y a un hibou.", ico: "🦉", k: "hibou" },
      { t: "Nina lave une tomate.", ico: "🍅", k: "tomate" }, { t: "Le lama a un bonbon.", ico: "🍬", k: "bonbon" },
      { t: "Léo a un camion.", ico: "🚚", k: "camion" } ] },
  ];

  const QUESTIONS = 6; // questions par partie
  const MAX_REQUEUE = 3; // questions remises en révision par partie
  const CASES = ["script", "caps", "cursive"];
  const CASE_LABEL = { script: "abc", caps: "ABC", cursive: "abc" };
  const CASE_SAY = { script: "Minuscules", caps: "Majuscules", cursive: "Écriture attachée" };
  // Lettres ou syllabes que la synthèse lit mal seules
  const SAY = {
    e: "eu", che: "cheu", gne: "gneu", teau: "tôt",
    // Syllabes en « on » qui ne sont pas des mots : on écrit le vrai mot de même son
    gon: "gond", von: "vont", lon: "long", tron: "tronc", chon: "chons",
    // Syllabes en « o » lues à l'anglaise (to → « tou ») : on écrit un vrai mot de même son
    to: "tôt", do: "dos", mo: "mot", lo: "lot", ro: "rot", so: "sot", po: "pot",
    no: "nos", fo: "faux", vo: "vos", bo: "beau",
    // Syllabes épelées ou lues comme un autre mot : on écrit un mot de même son
    "é": "hé", er: "hé", pom: "pont", cy: "si", nas: "na",
  };
  const STORE = "mcm.lecture";
  const CASE_KEY = "mcm.lecture.case";
  const MISS_KEY = "mcm.lecture.miss"; // mots ratés, par niveau, pour la révision
  const MISS_MAX = 12;

  let rootEl = null, menuEl = null, learnEl = null, gameEl = null, endEl = null;
  let cardsEl = null, goBtn = null, learnQuitBtn = null;
  let promptEl = null, choicesEl = null, dotsEl = null, endStarsEl = null;
  let quitBtn = null, replayBtn = null, nextBtn = null, caseBtn = null;
  let levelIndex = 0;
  let session = [];    // les 6 items de la partie en cours
  let queue = [];      // questions à poser ; la première est en cours
  let doneCount = 0;   // questions d'origine réussies (les points)
  let requeues = 0;    // questions remises en révision
  let asked = 0;       // questions posées (alternance A / B pour les petits mots)
  let errors = 0;      // erreurs de la partie
  let introA = false;
  let introB = false;
  let busy = false;    // vrai pendant la pause entre deux questions
  let timers = [];
  let caseMode = "script";

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  // Minuteries suivies, pour pouvoir toutes les annuler en quittant
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
  function clearLater() { timers.forEach(clearTimeout); timers = []; }
  function say(text) { KA.speak(text, { force: true }); }

  function syllables(word) { return word.split("-"); }
  // Le mot entier, sans les marques de notation : c'est ce que dit la voix
  function plain(word) { return word.replace(/[-()\[\]]/g, ""); }
  // Texte lu pour une syllabe ou un son isolé
  function sayOf(s) {
    const clean = s.replace(/[()\[\]]/g, "");
    return SAY[clean] || clean;
  }
  const VOWELS = "aeiouyéèêàâîôûùëï";
  // Liaison : « s » seul suivi d'une voyelle, après une syllabe qui finit par une voyelle, se dit « z » (mai-son → mai-zon)
  function sayAt(syls, i) {
    const bare = (x) => x.replace(/\([^)]*\)/g, "").replace(/[\[\]]/g, ""); // sans lettres muettes ni crochets
    const cur = bare(syls[i]);
    const prev = i > 0 ? bare(syls[i - 1]) : "";
    const isVowel = (c) => !!c && VOWELS.includes(c);
    // « ss » exclu : le second caractère n'est alors pas une voyelle
    if (cur[0] === "s" && isVowel(cur[1]) && isVowel(prev.slice(-1))) {
      const z = "z" + sayOf(syls[i]).slice(1);
      return SAY[z] || z;
    }
    return sayOf(syls[i]);
  }
  function starsText(n) { return "⭐".repeat(n) + "☆".repeat(3 - n); }

  function itemsOf(level) {
    if (level.type === "phrase") return level.items.map((x) => ({ word: x.t, ico: x.ico, key: x.k }));
    return level.items.map((x) => (level.type === "son" ? { word: x, ico: "" } : { word: x[0], ico: x[1] }));
  }
  function newQ(it, copy) {
    return { word: it.word, ico: it.ico, key: it.key, copy: !!copy, misses: 0, placed: 0 };
  }

  // Découpe une syllabe : texte simple, lettres muettes (entre parenthèses), sons (entre crochets)
  function parts(syl) {
    const out = [];
    let kind = "";
    let buf = "";
    const flush = () => { if (buf) out.push({ text: buf, kind }); buf = ""; };
    for (const ch of syl) {
      if (ch === "(") { flush(); kind = "mute"; }
      else if (ch === "[") { flush(); kind = "di"; }
      else if (ch === ")" || ch === "]") { flush(); kind = ""; }
      else buf += ch;
    }
    flush();
    return out;
  }

  // Mot en syllabes colorées ; start = 0 ou 1 décale la couleur (s0 bleu, s1 rouge)
  function renderWord(word, start) {
    const wrap = el("span", "lec-word");
    syllables(word).forEach((syl, i) => {
      const s = el("span", "lec-syl " + ((i + (start || 0)) % 2 ? "s1" : "s0"));
      s.dataset.say = sayAt(syllables(word), i);
      parts(syl).forEach((p) => {
        if (p.kind === "mute") s.appendChild(el("span", "lec-mute", p.text));
        else if (p.kind === "di") s.appendChild(el("span", "lec-di", p.text));
        else s.appendChild(document.createTextNode(p.text));
      });
      wrap.appendChild(s);
    });
    return wrap;
  }

  // Deux sons se ressemblent s'ils commencent ou finissent pareil (consonne ou voyelle)
  function sameSound(a, b) {
    return a[0] === b[0] || a[a.length - 1] === b[b.length - 1];
  }

  function sonDistractors(q, items) {
    const others = KA.shuffle(items.filter((it) => it.word !== q.word));
    const picks = others.filter((it) => sameSound(it.word, q.word)).slice(0, 2);
    others.forEach((it) => { if (picks.length < 2 && !picks.includes(it)) picks.push(it); });
    return picks;
  }

  // Deux consonnes et trois voyelles communes : ma mi mo / la li lo (6 syllabes).
  // Au plus 10 essais, puis tirage au hasard si aucune paire ne convient.
  function syllablePairs(all, missed) {
    const cons = [...new Set(all.map((it) => it.word[0]))];
    const vowels = (c) => all.filter((it) => it.word[0] === c).map((it) => it.word[1]);
    const first = missed.length ? KA.shuffle(missed.slice())[0][0] : null; // consonne d'une syllabe ratée
    let pair = null;
    for (let t = 0; t < 10 && !pair; t++) {
      const c1 = first || KA.shuffle(cons.slice())[0];
      const c2 = KA.shuffle(cons.filter((c) => c !== c1))[0];
      const common = KA.shuffle(vowels(c1).filter((v) => vowels(c2).includes(v)));
      if (common.length >= 3) pair = { c1, c2, vs: common.slice(0, 3) };
    }
    // Renvoyées dans l'ordre du niveau : la phase « J'écoute » les montre ainsi
    if (!pair) return inLevelOrder(all, KA.shuffle(all.slice()).slice(0, QUESTIONS));
    return all.filter((it) =>
      (it.word[0] === pair.c1 || it.word[0] === pair.c2) && pair.vs.includes(it.word[1]));
  }

  function inLevelOrder(all, picks) { return all.filter((it) => picks.includes(it)); }

  // Les 6 items d'une partie : paires contrastées pour les syllabes, révision des mots ratés
  function pickSession(idx) {
    const all = itemsOf(LEVELS[idx]);
    const missed = (KA.ls.get(MISS_KEY, {})[idx] || []).filter((w) => all.some((it) => it.word === w));
    if (LEVELS[idx].type === "son") {
      if (all.every((it) => it.word.length === 2)) return syllablePairs(all, missed);
      return inLevelOrder(all, KA.shuffle(all.slice()).slice(0, QUESTIONS));
    }
    // Niveaux « mot » : d'abord jusqu'à 3 mots ratés, puis au hasard sans doublon
    const picks = KA.shuffle(missed.slice()).slice(0, 3).map((w) => all.find((it) => it.word === w));
    KA.shuffle(all.filter((it) => !picks.includes(it))).forEach((it) => { if (picks.length < QUESTIONS) picks.push(it); });
    return KA.shuffle(picks);
  }

  // Une question réussie du premier coup sort de la révision ; une question ratée y entre
  function updateMissList(word, missed) {
    const all = KA.ls.get(MISS_KEY, {});
    let list = (all[levelIndex] || []).filter((w) => w !== word);
    if (missed) list.push(word);
    all[levelIndex] = list.slice(-MISS_MAX);
    KA.ls.set(MISS_KEY, all);
  }

  function show(view) {
    menuEl.hidden = view !== "menu";
    learnEl.hidden = view !== "learn";
    gameEl.hidden = view !== "game";
    endEl.hidden = view !== "end";
  }

  function buildMenu() {
    menuEl.textContent = "";
    const stars = KA.ls.get(STORE, {});
    const nextIdx = LEVELS.findIndex((_, i) => (stars[i] || 0) < 2);
    LEVELS.forEach((lv, i) => {
      const b = el("button", "lec-level");
      b.setAttribute("aria-label", lv.say);
      if (i === nextIdx) b.classList.add("next");
      // Numéro, puis escalier de barres (1 à 7 barres allumées) : la difficulté se voit sans lire
      b.appendChild(el("span", "lec-level-num", String(i + 1)));
      const bars = el("span", "lec-level-bars");
      for (let k = 0; k < LEVELS.length; k++) {
        const bar = el("i");
        bar.style.height = ((k + 1) * 100) / LEVELS.length + "%";
        if (k <= i) bar.classList.add("on");
        bars.appendChild(bar);
      }
      b.appendChild(bars);
      b.appendChild(el("span", "lec-level-sample")).appendChild(renderWord(lv.sample));
      b.appendChild(el("span", "lec-level-tag", lv.tag));
      b.appendChild(el("span", "lec-level-stars", starsText(stars[i] || 0)));
      b.addEventListener("click", () => { say("Niveau " + (i + 1) + ". " + lv.say); startGame(i); });
      menuEl.appendChild(b);
    });
  }

  function updateDots() {
    for (let i = 0; i < dotsEl.children.length; i++) {
      dotsEl.children[i].classList.toggle("done", i < doneCount);
    }
  }

  function startGame(idx) {
    clearLater();
    levelIndex = idx;
    session = pickSession(idx);
    queue = KA.shuffle(session.slice()).map((it) => newQ(it, false));
    doneCount = 0; requeues = 0; asked = 0; errors = 0;
    introA = false; introB = false;
    busy = true;
    dotsEl.textContent = "";
    for (let i = 0; i < QUESTIONS; i++) dotsEl.appendChild(el("span", "lec-dot"));
    if (LEVELS[idx].type === "son") startLearn();
    else { show("game"); later(present, 1400); }
  }

  // Phase « J'écoute » : toucher les 6 cartes avant le quiz des sons
  function startLearn() {
    show("learn");
    cardsEl.textContent = "";
    goBtn.hidden = true;
    goBtn.classList.remove("hint");
    session.forEach((it) => {
      const c = el("button", "lec-card");
      c.appendChild(renderWord(it.word));
      c.setAttribute("aria-label", sayOf(it.word));
      c.addEventListener("click", () => {
        say(sayOf(it.word));
        if (c.classList.contains("seen")) return;
        c.classList.add("seen");
        if (cardsEl.querySelectorAll(".lec-card:not(.seen)").length) return;
        goBtn.hidden = false;
        goBtn.classList.add("hint");
        later(() => say("Maintenant, on joue !"), 900);
      });
      cardsEl.appendChild(c);
    });
    later(() => say("Touche chaque carte pour écouter."), 1400);
  }

  function present() {
    busy = false;
    const q = queue[0];
    promptEl.textContent = "";
    choicesEl.textContent = "";
    choicesEl.className = "lec-choices";
    const type = LEVELS[levelIndex].type;
    if (type === "son") buildSon(q);
    else if (type === "phrase") buildPhrase(q);
    else if (asked % 2 === 0 || syllables(q.word).length === 1) buildA(q);
    else buildB(q);
    asked++;
  }

  // Niveaux « son » : écoute et trouve
  function buildSon(q) {
    const consigne = "Où est " + sayOf(q.word) + " ?";
    const listen = el("button", "lec-listen", "🔊");
    listen.setAttribute("aria-label", "Réécouter");
    listen.addEventListener("click", () => say(consigne));
    promptEl.appendChild(listen);
    say(consigne);

    const all = KA.shuffle([q].concat(sonDistractors(q, session)));
    let tgt = null;
    all.forEach((it) => {
      const b = el("button", "lec-choice");
      b.appendChild(renderWord(it.word));
      b.setAttribute("aria-label", sayOf(it.word));
      if (it === q) tgt = b;
      b.addEventListener("click", () => {
        if (it === q) right(b, q, "Bravo ! " + sayOf(q.word), 1400);
        else miss(b, q, "Ça, c'est " + sayOf(it.word) + ". Cherche " + sayOf(q.word) + ".", () => tgt, true);
      });
      choicesEl.appendChild(b);
    });
  }

  // Petits mots, exercice A : lire le mot et toucher la bonne image
  function buildA(q) {
    const read = el("div", "lec-read");
    read.appendChild(renderWord(q.word));
    // Toucher une syllabe la dit : c'est l'aide
    read.addEventListener("click", (e) => {
      const s = e.target.closest(".lec-syl");
      if (s) say(s.dataset.say);
    });
    const help = el("button", "lec-help", "🔊");
    help.setAttribute("aria-label", "Écouter les syllabes");
    help.addEventListener("click", () => say(syllables(q.word).map((_, i, a) => sayAt(a, i)).join(", ")));
    const row = el("div", "row");
    row.append(read, help);
    promptEl.appendChild(row);

    if (!introA) { introA = true; say("Lis le mot, et touche la bonne image."); }

    const picks = KA.shuffle(itemsOf(LEVELS[levelIndex]).filter((it) => it.word !== q.word && it.ico !== q.ico)).slice(0, 2);
    const all = KA.shuffle([q].concat(picks));
    let tgt = null;
    all.forEach((it) => {
      const b = el("button", "lec-choice pic", it.ico);
      b.setAttribute("aria-label", plain(it.word));
      if (it === q) tgt = b;
      b.addEventListener("click", () => {
        if (it === q) right(b, q, "Bravo ! " + syllables(q.word).map((_, i, a) => sayAt(a, i)).join(", ") + ". " + plain(q.word) + ".", 2600);
        else miss(b, q, "Non, ça c'est " + plain(it.word) + ". Écoute : " + syllables(q.word).map((_, i, a) => sayAt(a, i)).join(", "), () => tgt, true);
      });
      choicesEl.appendChild(b);
    });
  }

  // Petits mots, exercice B : remettre les syllabes dans l'ordre
  function buildB(q) {
    const syls = syllables(q.word);
    // Un morceau de la bonne liste se dit selon sa place dans le mot (mai-zon), une intruse seule
    const sayPiece = (s) => (syls.includes(s) ? sayAt(syls, syls.indexOf(s)) : sayOf(s));
    choicesEl.className = "lec-choices syls";
    const pic = el("button", "lec-listen pic", q.ico);
    pic.setAttribute("aria-label", "Réécouter");
    pic.addEventListener("click", () => say(plain(q.word)));
    const slots = el("div", "lec-slots");
    syls.forEach(() => slots.appendChild(el("div", "lec-slot")));
    promptEl.append(pic, slots);

    if (!introB) { introB = true; say(plain(q.word) + ". Mets les morceaux dans l'ordre."); }
    else say(plain(q.word));

    // Une intruse (ou deux si le mot n'a qu'une syllabe), prise dans les autres mots du niveau
    const seen = new Set();
    itemsOf(LEVELS[levelIndex]).forEach((it) => syllables(it.word).forEach((s) => seen.add(s)));
    const pool = KA.shuffle([...seen].filter((s) => !syls.includes(s)));
    const intruders = pool.slice(0, syls.length === 1 ? 2 : 1);
    const choices = KA.shuffle(syls.concat(intruders));

    const btns = [];
    const getHint = () => {
      const f = btns.find((x) => !x.b.disabled && x.s === syls[q.placed]);
      return f ? f.b : null;
    };
    const pick = (b, s) => {
      if (busy || b.disabled || b.classList.contains("bad")) return;
      if (s !== syls[q.placed]) {
        miss(b, q, sayPiece(s) + ". Écoute : " + plain(q.word), getHint, false);
        return;
      }
      const slot = slots.children[q.placed];
      slot.className = "lec-slot filled";
      slot.appendChild(renderWord(s, q.placed % 2));
      q.placed++;
      b.classList.add("out");
      b.disabled = true;
      if (q.placed < syls.length) say(sayAt(syls, q.placed - 1));
      else right(b, q, sayAt(syls, syls.length - 1) + ". Bravo ! " + plain(q.word), 3000);
    };
    choices.forEach((s) => {
      const b = el("button", "lec-choice syl");
      b.appendChild(renderWord(s));
      b.setAttribute("aria-label", sayPiece(s));
      btns.push({ b, s });
      b.addEventListener("click", () => pick(b, s));
      choicesEl.appendChild(b);
    });
  }

  // Niveau « phrase » : lire la phrase (écrite, non lue) et toucher la bonne image.
  // Les images fausses n'ont pas leur mot dans la phrase, et deux images ne se répètent pas.
  function buildPhrase(q) {
    const low = q.word.toLowerCase();
    const ok = itemsOf(LEVELS[levelIndex]).filter((o) => o.word !== q.word && o.ico !== q.ico && !low.includes(o.key));
    const picks = [];
    KA.shuffle(ok).forEach((o) => { if (picks.length < 2 && !picks.some((p) => p.ico === o.ico)) picks.push(o); });

    const sentence = el("span", "lec-word lec-sentence", q.word);
    promptEl.appendChild(sentence);
    say("Lis la phrase et touche la bonne image.");

    let tgt = null;
    KA.shuffle([q].concat(picks)).forEach((it) => {
      const b = el("button", "lec-choice pic", it.ico);
      b.setAttribute("aria-label", it.key);
      if (it === q) tgt = b;
      b.addEventListener("click", () => {
        if (it === q) right(b, q, "Bravo ! " + q.word, 2600);
        else miss(b, q, "Non. Écoute la phrase : " + q.word, () => tgt, true);
      });
      choicesEl.appendChild(b);
    });
  }

  // Mauvaise réponse : secousse et explication ; grey = le bouton est grisé ; après 2 erreurs, la bonne réponse brille
  function miss(btn, q, text, getHint, grey) {
    if (busy || btn.disabled || btn.classList.contains("bad")) return;
    q.misses++;
    errors++;
    btn.classList.add("bad");
    say(text);
    later(() => {
      btn.classList.remove("bad");
      if (grey) { btn.classList.add("out"); btn.disabled = true; }
    }, 450);
    if (q.misses >= 2) {
      const h = getHint();
      if (h) h.classList.add("hint");
    }
  }

  // Bonne réponse : « Bravo », étoile si du premier coup, puis question suivante (ou fin)
  function right(btn, q, text, delay) {
    if (busy) return; // deuxième appui pendant la pause : la question ne doit pas avancer deux fois
    busy = true;
    btn.classList.add("ok");
    say(text);
    if (q.misses === 0 && KA.stars) KA.stars.add(1);
    advance(q, delay);
  }

  function advance(q, delay) {
    queue.shift();
    if (!q.copy) { doneCount++; updateMissList(q.word, q.misses > 0); }
    // Une question ratée revient une fois à la fin de la file (révision)
    if (q.misses > 0 && !q.copy && requeues < MAX_REQUEUE) {
      requeues++;
      queue.push(newQ(q, true));
    }
    updateDots();
    later(() => (queue.length ? present() : endGame()), delay);
  }

  function endGame() {
    const score = errors === 0 ? 3 : errors <= 2 ? 2 : 1;
    const all = KA.ls.get(STORE, {});
    all[levelIndex] = Math.max(all[levelIndex] || 0, score);
    KA.ls.set(STORE, all);
    endStarsEl.textContent = starsText(score);
    nextBtn.hidden = levelIndex >= LEVELS.length - 1;
    show("end");
    say("Bravo ! Tu as gagné " + score + (score > 1 ? " étoiles" : " étoile") + " !");
    [523, 659, 784].forEach((f, i) => later(() => KA.tone(f, 0.2), i * 150));
  }

  function quit() {
    clearLater();
    busy = true;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    buildMenu();
    show("menu");
  }

  function applyCase(mode) {
    caseMode = CASES.includes(mode) ? mode : "script";
    rootEl.dataset.case = caseMode;
    caseBtn.textContent = CASE_LABEL[caseMode];
  }

  KA.panels.lecture = {
    init(root) {
      rootEl = root;
      menuEl = root.querySelector("#lec-menu");
      learnEl = root.querySelector("#lec-learn");
      cardsEl = root.querySelector("#lec-cards");
      goBtn = root.querySelector("#lec-go");
      learnQuitBtn = root.querySelector("#lec-learn-quit");
      gameEl = root.querySelector("#lec-game");
      endEl = root.querySelector("#lec-end");
      promptEl = root.querySelector("#lec-prompt");
      choicesEl = root.querySelector("#lec-choices");
      dotsEl = root.querySelector("#lec-dots");
      endStarsEl = root.querySelector("#lec-end-stars");
      quitBtn = root.querySelector("#lec-quit");
      replayBtn = root.querySelector("#lec-replay");
      nextBtn = root.querySelector("#lec-next");
      caseBtn = root.querySelector("#lec-case");
      quitBtn.addEventListener("click", quit);
      learnQuitBtn.addEventListener("click", quit);
      goBtn.addEventListener("click", () => {
        clearLater();
        busy = true;
        show("game");
        later(present, 600);
      });
      replayBtn.addEventListener("click", () => startGame(levelIndex));
      nextBtn.addEventListener("click", () => startGame(Math.min(levelIndex + 1, LEVELS.length - 1)));
      caseBtn.addEventListener("click", () => {
        const next = CASES[(CASES.indexOf(caseMode) + 1) % CASES.length];
        applyCase(next);
        KA.ls.set(CASE_KEY, next);
        say(CASE_SAY[next]);
      });
      applyCase(KA.ls.get(CASE_KEY, "script"));
      buildMenu();
      show("menu");
    },
    enter() {
      buildMenu();
      show("menu");
      say("Choisis un niveau");
    },
    leave() {
      clearLater();
      busy = true;
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    },
  };
})();

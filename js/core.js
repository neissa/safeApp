/* Noyau commun : espace de noms, configuration, stockage local, voix, confirmation par double appui */
(function () {
  "use strict";

  const KA = (window.KA = window.KA || {});
  KA.panels = {};

  // Données chargées par <script> (fetch est bloqué quand l'appli est ouverte en file://)
  KA.data = KA.data || {};
  const dataLoads = {};
  KA.loadData = function (name) {
    if (!dataLoads[name]) {
      dataLoads[name] = new Promise((ok, ko) => {
        const s = document.createElement("script");
        s.src = "data/" + name + ".js";
        s.onload = () => (KA.data[name] ? ok(KA.data[name]) : ko(new Error(name)));
        s.onerror = () => ko(new Error(name));
        document.head.appendChild(s);
      }).catch((e) => {
        delete dataLoads[name]; // permet de réessayer plus tard
        throw e;
      });
    }
    return dataLoads[name];
  };

  KA.config = {
    // Identifiant de la playlist Spotify affichée (dans l'URL open.spotify.com/playlist/<ID>)
    // Aucune playlist par défaut : elle se choisit avec 5 appuis rapides sur l'onglet Spotify
    spotifyPlaylistId: "",
    // Identifiant client de l'appli Spotify (public, pas de secret). L'adresse de retour
    // (http://127.0.0.1:5500/index.html par exemple) doit être enregistrée sur le tableau de bord Spotify.
    spotifyClientId: "c8d31a70661e4f679d9eef30b1aa91c3",
    // Position utilisée si la localisation est refusée (Paris)
    fallbackLocation: { lat: 48.8566, lon: 2.3522 },
  };

  // ---------- Mode invité : les données de l'enfant sont mises de côté ----------
  // Les fichiers vont dans une autre base et les petites valeurs prennent le préfixe « invite. ».
  // Les réglages du parent (code, thème, voix, tuiles cachées…) restent communs.
  const GUEST_FLAG = "mcm.guest";
  const GUEST_DB = "mon-coin-magique-invite";
  const GUEST_PREFIX = "invite.";
  const SHARED = /^mcm\.(parentPin|homeTitle|homeIcon|weather|ciel\.geo|spotify\w*|set\.(theme|font|voice|voiceName|sounds|hiddenTiles|homeFamilies|snow|lieux))$/;
  KA.guest = false;
  try {
    KA.guest = localStorage.getItem(GUEST_FLAG) === "1";
  } catch (e) {
    /* stockage bloqué : pas de mode invité */
  }
  if (KA.guest) document.documentElement.dataset.guest = "1";
  const lsKey = (key) => (KA.guest && !SHARED.test(key) ? GUEST_PREFIX + key : key);

  // ---------- Stockage des fichiers (photos, sons, dessin) : IndexedDB ----------
  const DB_NAME = KA.guest ? GUEST_DB : "mon-coin-magique";
  const DB_VERSION = 1;
  const STORE = "items";
  let dbPromise = null;

  function openDb() {
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE)) {
            const store = db.createObjectStore(STORE, { keyPath: "id" });
            store.createIndex("kind", "kind", { unique: false });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    return dbPromise;
  }

  function run(mode, makeRequest) {
    return openDb().then(
      (db) =>
        new Promise((resolve, reject) => {
          const tx = db.transaction(STORE, mode);
          const req = makeRequest(tx.objectStore(STORE));
          let result;
          req.onsuccess = () => {
            result = req.result;
          };
          tx.oncomplete = () => resolve(result);
          tx.onerror = () => reject(tx.error);
          tx.onabort = () => reject(tx.error);
        })
    );
  }

  KA.db = {
    newId(kind) {
      return kind + "-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7);
    },
    put(item) {
      return run("readwrite", (s) => s.put(item));
    },
    get(id) {
      return run("readonly", (s) => s.get(id));
    },
    del(id) {
      return run("readwrite", (s) => s.delete(id));
    },
    all() {
      return run("readonly", (s) => s.getAll());
    },
    async list(kind) {
      const items = await run("readonly", (s) => s.index("kind").getAll(kind));
      return (items || []).sort((a, b) => a.createdAt - b.createdAt);
    },
  };

  // ---------- Petites valeurs : localStorage (échoue en silence si bloqué) ----------
  KA.ls = {
    get(key, fallback) {
      try {
        const v = localStorage.getItem(lsKey(key));
        return v === null ? fallback : JSON.parse(v);
      } catch (e) {
        return fallback;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(lsKey(key), JSON.stringify(value));
      } catch (e) {
        /* stockage plein ou bloqué : on ignore */
      }
    },
  };

  // Entre ou sort du mode invité. On recharge pour que tous les écrans relisent leurs données.
  KA.setGuest = function (on) {
    try {
      if (on) {
        localStorage.setItem(GUEST_FLAG, "1");
        location.reload();
        return;
      }
      Object.keys(localStorage)
        .filter((k) => k.indexOf(GUEST_PREFIX) === 0)
        .forEach((k) => localStorage.removeItem(k));
      localStorage.removeItem(GUEST_FLAG);
      const reload = () => location.reload();
      const closing = dbPromise ? dbPromise.then((db) => db.close(), () => {}) : Promise.resolve();
      closing
        .then(() => {
          const req = indexedDB.deleteDatabase(GUEST_DB);
          req.onsuccess = reload;
          req.onerror = reload;
          req.onblocked = reload;
        })
        .catch(reload);
    } catch (e) {
      location.reload();
    }
  };

  // ---------- Voix : lit un texte à voix haute (pour les enfants qui ne lisent pas) ----------
  // Voix françaises disponibles sur l'appareil
  KA.voices = function () {
    if (!("speechSynthesis" in window)) return [];
    return window.speechSynthesis.getVoices().filter((v) => /^fr/i.test(v.lang));
  };

  // Voix choisie dans le menu parent (ou null = voix par défaut)
  function chosenVoice() {
    const name = KA.settings.get("voiceName", "");
    if (!name) return null;
    return KA.voices().find((v) => v.name === name) || null;
  }

  KA.speak = function (text, opts) {
    try {
      if (!("speechSynthesis" in window) || !text || KA.quiet) return;
      if (!KA.settings.get("voice", true) && !(opts && opts.force)) return;
      window.speechSynthesis.cancel();
      // Certaines voix (Android) butent sur les ligatures : « œufs » → « oeufs », « cœur » → « coeur »
      const u = new SpeechSynthesisUtterance(String(text).replace(/œ/g, "oe").replace(/Œ/g, "Oe").replace(/æ/g, "ae"));
      // Langue demandée (français par défaut, anglais pour « Snake ») ; la voix choisie ne sert que pour le français
      const lang = (opts && opts.lang) || "fr-FR";
      u.lang = lang;
      u.rate = 0.9;
      const v = lang.indexOf("fr") === 0 ? chosenVoice() : null;
      if (v) u.voice = v;
      window.speechSynthesis.speak(u);
    } catch (e) {
      /* synthèse vocale indisponible */
    }
  };

  // ---------- Nombres en lettres, pour les annonces vocales ----------
  const UNITS = [
    "zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix",
    "onze", "douze", "treize", "quatorze", "quinze", "seize",
  ];
  const TENS = { 2: "vingt", 3: "trente", 4: "quarante", 5: "cinquante", 6: "soixante" };

  // De 0 à 99
  function under100(n) {
    if (n <= 16) return UNITS[n];
    if (n <= 19) return "dix-" + UNITS[n - 10];
    if (n < 70) {
      const t = Math.floor(n / 10);
      const u = n % 10;
      if (u === 0) return TENS[t];
      if (u === 1) return TENS[t] + " et un";
      return TENS[t] + "-" + UNITS[u];
    }
    if (n < 80) return n === 71 ? "soixante et onze" : "soixante-" + under100(n - 60);
    return "quatre-vingt" + (n === 80 ? "s" : "-" + under100(n - 80));
  }

  // De 0 à 999. « cents » ne prend un s que s'il finit le nombre (deux cents, mais deux cent mille)
  function under1000(n, plural) {
    if (n < 100) return under100(n);
    const h = Math.floor(n / 100);
    const r = n % 100;
    const head = h === 1 ? "cent" : UNITS[h] + (r === 0 && plural ? " cents" : " cent");
    return r === 0 ? head : head + " " + under100(r);
  }

  // De 0 à 999 999
  function under1000000(n) {
    if (n < 1000) return under1000(n, true);
    const k = Math.floor(n / 1000);
    const r = n % 1000;
    const head = k === 1 ? "mille" : under1000(k, false) + " mille";
    return r === 0 ? head : head + " " + under1000(r, true);
  }

  // Nombre entier en lettres, jusqu'à 999 millions
  KA.frNumber = function frNumber(n) {
    if (n < 0) return "moins " + frNumber(-n);
    if (n >= 1e9) return String(n);
    if (n >= 1e6) {
      const m = Math.floor(n / 1e6);
      const r = n % 1e6;
      const head = m === 1 ? "un million" : under1000(m, false) + " millions";
      return r === 0 ? head : head + " " + under1000000(r);
    }
    return under1000000(n);
  };

  // ---------- Réglages parent (bruitages, voix), mémorisés sur l'appareil ----------
  KA.settings = {
    get(name, fallback) {
      return KA.ls.get("mcm.set." + name, fallback);
    },
    set(name, value) {
      KA.ls.set("mcm.set." + name, value);
    },
  };

  // ---------- Thème : clair, sombre, ou suit le thème de l'appareil ----------
  const darkQuery = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  KA.applyTheme = function () {
    const pref = KA.settings.get("theme", "auto");
    const dark = pref === "dark" || (pref === "auto" && !!(darkQuery && darkQuery.matches));
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  };
  if (darkQuery && darkQuery.addEventListener) darkQuery.addEventListener("change", () => KA.applyTheme());
  KA.applyTheme();

  // ---------- Police choisie dans le menu parent (voir html[data-font] dans style.css) ----------
  KA.applyFont = function () {
    document.documentElement.dataset.font = KA.settings.get("font", "marelle");
  };
  KA.applyFont();

  // Voix coupée : les boutons 🔊 des jeux disparaissent (le bloc-notes garde le sien)
  KA.applyVoiceUI = function () {
    document.documentElement.dataset.voice = KA.settings.get("voice", true) ? "on" : "off";
  };
  KA.applyVoiceUI();

  // Vrai pendant un enregistrement : ni bruitage ni voix, le micro les capterait
  KA.quiet = false;

  // ---------- Bruitage bref à chaque appui sur un bouton ----------
  let tickCtx = null;
  KA.tick = function () {
    try {
      if (KA.quiet || !KA.settings.get("sounds", true)) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      tickCtx = tickCtx || new AC();
      const o = tickCtx.createOscillator();
      const g = tickCtx.createGain();
      o.type = "sine";
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.08, tickCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, tickCtx.currentTime + 0.08);
      o.connect(g);
      g.connect(tickCtx.destination);
      o.start();
      o.stop(tickCtx.currentTime + 0.08);
    } catch (e) {
      /* audio indisponible */
    }
  };

  document.addEventListener(
    "click",
    (e) => {
      const b = e.target && e.target.closest ? e.target.closest("button") : null;
      if (b && !b.hasAttribute("data-silent")) KA.tick();
    },
    true
  );

  // Demande au navigateur de ne pas effacer le stockage de l'appli (photos, dessins, enregistrements)
  document.addEventListener("DOMContentLoaded", () => {
    try {
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
    } catch (e) {
      /* non disponible */
    }
  });

  // ---------- Utilitaires communs ----------
  // Mélange un tableau sur place (Fisher-Yates) et le retourne.
  // Pour garder le tableau d'origine, passer une copie : shuffle(liste.slice()).
  KA.shuffle = function (arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };

  // Vrai s'il y a une caméra. Si on ne peut pas le savoir, on répond vrai (comportement d'avant). Un seul appel.
  let cameraCheck = null;
  KA.hasCamera = function () {
    if (!cameraCheck) {
      cameraCheck = Promise.resolve()
        .then(() => navigator.mediaDevices.enumerateDevices())
        .then((devices) => devices.some((d) => d.kind === "videoinput"), () => true);
    }
    return cameraCheck;
  };

  // Nombre sur deux chiffres (7 devient "07"), pour les heures, minutes et dates
  KA.pad2 = function (n) {
    return String(n).padStart(2, "0");
  };

  // ---------- Double appui de sécurité : évite d'effacer quelque chose par erreur ----------
  KA.armed = function (btn, onConfirm) {
    if (btn.classList.contains("armed")) {
      clearTimeout(btn._armTimer);
      btn.classList.remove("armed");
      onConfirm();
      return;
    }
    btn.classList.add("armed");
    KA.speak("Appuie encore pour confirmer");
    btn._armTimer = setTimeout(() => btn.classList.remove("armed"), 2500);
  };
})();

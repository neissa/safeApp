/* Panneau Bestiaire : des photos d'animaux, rangées par catégorie (gros onglets à icône).
   Toucher une carte ouvre la fiche : la voix dit le nom puis une phrase simple ; 🔉 joue le cri s'il existe.
   Glisser le doigt, ou ◀ ▶, passe à l'animal suivant de la catégorie.
   « 🎯 Devine » : quatre photos, la voix demande « Où est … ? ». Une série = SERIE bonnes réponses (ronds 🟢⚪,
   une seule étoile à la fin de la série) ; une erreur ne fait rien perdre.
   Photos dans images/bestiaire/ (licences dans LICENCES.txt). Sans photo libre, on montre l'emoji. */
(function () {
  "use strict";

  const KA = window.KA;

  const CATS = [
    { key: "ferme", ico: "🐄", nom: "La ferme" },
    { key: "dinos", ico: "🦖", nom: "Les dinosaures" },
    { key: "maison", ico: "🏠", nom: "Les animaux de la maison" },
    { key: "mer", ico: "🐠", nom: "Les animaux de la mer" },
    { key: "savane", ico: "🦒", nom: "Les animaux de la savane" },
    { key: "etranges", ico: "🦔", nom: "Les animaux étranges" },
    { key: "fantastiques", ico: "🦄", nom: "Les créatures fantastiques" },
  ];

  // art : « le », « la » ou « l' » (collé) ; say : phrase lue à l'ouverture de la fiche
  const ANIMAUX = [
    // Ferme
    { id: "vache", cat: "ferme", art: "la ", nom: "vache", ico: "🐮", img: "images/bestiaire/vache.jpg", say: "La vache donne du lait. Elle fait meuh !", son: "sounds/animaux/vache.ogg" },
    { id: "cochon", cat: "ferme", art: "le ", nom: "cochon", ico: "🐷", img: "images/bestiaire/cochon.jpg", say: "Le cochon aime se rouler dans la boue. Il fait groin groin !", son: "sounds/animaux/cochon.ogg" },
    { id: "mouton", cat: "ferme", art: "le ", nom: "mouton", ico: "🐑", img: "images/bestiaire/mouton.jpg", say: "Le mouton a une laine toute douce. Il fait bêê !", son: "sounds/animaux/mouton.ogg" },
    { id: "chevre", cat: "ferme", art: "la ", nom: "chèvre", ico: "🐐", img: "images/bestiaire/chevre.jpg", say: "La chèvre grimpe partout, même sur les rochers !" },
    { id: "poule", cat: "ferme", art: "la ", nom: "poule", ico: "🐔", img: "images/bestiaire/poule.jpg", say: "La poule pond des œufs. Elle picore des graines par terre." },
    { id: "coq", cat: "ferme", art: "le ", nom: "coq", ico: "🐓", img: "images/bestiaire/coq.jpg", say: "Le coq chante le matin : cocorico ! Il réveille toute la ferme.", son: "sounds/animaux/coq.ogg" },
    { id: "canard", cat: "ferme", art: "le ", nom: "canard", ico: "🦆", img: "images/bestiaire/canard.jpg", say: "Le canard nage sur l'eau et il fait coin coin !", son: "sounds/animaux/canard.mp3" },
    { id: "cheval", cat: "ferme", art: "le ", nom: "cheval", ico: "🐴", img: "images/bestiaire/cheval.jpg", say: "Le cheval galope très vite dans les prés. Il fait hihan !", son: "sounds/animaux/cheval.ogg" },
    { id: "ane", cat: "ferme", art: "l'", nom: "âne", ico: "🫏", img: "images/bestiaire/ane.jpg", say: "L'âne a de longues oreilles. Il porte les charges sur son dos." },
    { id: "lapin", cat: "ferme", art: "le ", nom: "lapin", ico: "🐰", img: "images/bestiaire/lapin.jpg", say: "Le lapin mange des carottes, et il saute très haut !" },
    { id: "oie", cat: "ferme", art: "l'", nom: "oie", ico: "🪿", img: "images/bestiaire/oie.jpg", say: "L'oie nage dans la mare et elle fait beaucoup de bruit !" },
    { id: "dindon", cat: "ferme", art: "le ", nom: "dindon", ico: "🦃", img: "images/bestiaire/dindon.jpg", say: "Le dindon fait la roue avec ses plumes. Il a une drôle de peau rouge sur le cou !" },

    // Dinosaures
    { id: "tyrannosaure", cat: "dinos", art: "le ", nom: "tyrannosaure", ico: "🦖", img: "images/bestiaire/tyrannosaure.jpg", say: "Le tyrannosaure avait de très grandes dents pointues. C'était un grand mangeur de viande !" },
    { id: "triceratops", cat: "dinos", art: "le ", nom: "tricératops", ico: "🦕", img: "images/bestiaire/triceratops.jpg", say: "Le tricératops avait trois cornes sur la tête. Il mangeait des plantes." },
    { id: "diplodocus", cat: "dinos", art: "le ", nom: "diplodocus", ico: "🦕", img: "images/bestiaire/diplodocus.jpg", say: "Le diplodocus avait un très long cou. Il mangeait des feuilles tout en haut des arbres." },
    { id: "stegosaure", cat: "dinos", art: "le ", nom: "stégosaure", ico: "🦕", img: "images/bestiaire/stegosaure.jpg", say: "Le stégosaure avait des plaques sur le dos et des pointes au bout de la queue." },
    { id: "velociraptor", cat: "dinos", art: "le ", nom: "vélociraptor", ico: "🦖", img: "images/bestiaire/velociraptor.jpg", say: "Le vélociraptor était rapide, et il avait de grosses griffes sur les pattes." },
    { id: "pterodactyle", cat: "dinos", art: "le ", nom: "ptérodactyle", ico: "🦅", img: "images/bestiaire/pterodactyle.jpg", say: "Le ptérodactyle est un reptile volant. Ce n'est pas un dinosaure, mais il vivait à la même époque !" },
    { id: "ankylosaure", cat: "dinos", art: "l'", nom: "ankylosaure", ico: "🦕", img: "images/bestiaire/ankylosaure.jpg", say: "L'ankylosaure était couvert d'une armure de bosses, comme une carapace." },
    { id: "spinosaure", cat: "dinos", art: "le ", nom: "spinosaure", ico: "🦖", img: "images/bestiaire/spinosaure.jpg", say: "Le spinosaure avait une grande voile sur le dos. Il aimait pêcher dans l'eau !" },
    { id: "parasaurolophus", cat: "dinos", art: "le ", nom: "parasaurolophus", ico: "🦕", img: "images/bestiaire/parasaurolophus.jpg", say: "Le parasaurolophus avait une longue crête sur la tête. On pense qu'il faisait des sons avec !" },
    { id: "mosasaure", cat: "dinos", art: "le ", nom: "mosasaure", ico: "🦎", img: "images/bestiaire/mosasaure.jpg", say: "Le mosasaure est un reptile marin. Il nageait dans la mer, et il n'était pas un dinosaure !" },

    // Animaux de la maison
    { id: "chat", cat: "maison", art: "le ", nom: "chat", ico: "🐱", img: "images/bestiaire/chat.jpg", say: "Le chat ronronne quand il est content. Il fait miaou !", son: "sounds/animaux/chat.ogg" },
    { id: "chat-bengal", cat: "maison", art: "le ", nom: "chat bengal", ico: "🐈", img: "images/bestiaire/chat-bengal.jpg", say: "Le chat bengal a un pelage tacheté comme un petit léopard. Il adore jouer avec l'eau !" },
    { id: "chien", cat: "maison", art: "le ", nom: "chien", ico: "🐶", img: "images/bestiaire/chien.jpg", say: "Le chien remue la queue quand il est content. Il fait ouaf !", son: "sounds/animaux/chien.ogg" },
    { id: "hamster", cat: "maison", art: "le ", nom: "hamster", ico: "🐹", img: "images/bestiaire/hamster.jpg", say: "Le hamster met de la nourriture dans ses joues pour la garder." },
    { id: "cochon-d-inde", cat: "maison", art: "le ", nom: "cochon d'Inde", ico: "🐭", img: "images/bestiaire/cochon-d-inde.jpg", say: "Le cochon d'Inde ne vient pas d'Inde, et ce n'est pas un cochon ! Il fait des petits cris." },
    { id: "lapin-nain", cat: "maison", art: "le ", nom: "lapin nain", ico: "🐰", img: "images/bestiaire/lapin-nain.jpg", say: "Le lapin nain est tout petit et tout mignon." },
    { id: "poisson-rouge", cat: "maison", art: "le ", nom: "poisson rouge", ico: "🐠", img: "images/bestiaire/poisson-rouge.jpg", say: "Le poisson rouge nage dans son aquarium avec ses nageoires." },
    { id: "perruche", cat: "maison", art: "la ", nom: "perruche", ico: "🦜", img: "images/bestiaire/perruche.jpg", say: "La perruche peut apprendre quelques mots. Elle a des plumes très colorées !" },
    { id: "tortue", cat: "maison", art: "la ", nom: "tortue", ico: "🐢", img: "images/bestiaire/tortue.jpg", say: "La tortue porte sa maison sur son dos. Elle avance tout doucement !" },
    { id: "furet", cat: "maison", art: "le ", nom: "furet", ico: "🐾", img: "images/bestiaire/furet.jpg", say: "Le furet aime se glisser dans les petits trous. Il est très curieux !" },
    { id: "chinchilla", cat: "maison", art: "le ", nom: "chinchilla", ico: "🐿️", img: "images/bestiaire/chinchilla.jpg", say: "Le chinchilla a une fourrure très, très douce. Il aime se rouler dans la poussière !" },

    // Animaux de la mer
    { id: "dauphin", cat: "mer", art: "le ", nom: "dauphin", ico: "🐬", img: "images/bestiaire/dauphin.jpg", say: "Le dauphin saute hors de l'eau, et il sait très bien jouer !" },
    { id: "baleine-bleue", cat: "mer", art: "la ", nom: "baleine bleue", ico: "🐋", img: "images/bestiaire/baleine-bleue.jpg", say: "La baleine bleue est le plus grand animal du monde, plus grand que les dinosaures !" },
    { id: "requin-blanc", cat: "mer", art: "le ", nom: "grand requin blanc", ico: "🦈", img: "images/bestiaire/requin-blanc.jpg", say: "Le requin blanc a beaucoup de dents pointues. Il vit dans la mer." },
    { id: "pieuvre", cat: "mer", art: "la ", nom: "pieuvre", ico: "🐙", img: "images/bestiaire/pieuvre.jpg", say: "La pieuvre a huit bras, et elle change de couleur !" },
    { id: "tortue-marine", cat: "mer", art: "la ", nom: "tortue de mer", ico: "🐢", img: "images/bestiaire/tortue-marine.jpg", say: "La tortue de mer nage très loin dans l'océan, puis elle revient pondre sur la plage." },
    { id: "meduse", cat: "mer", art: "la ", nom: "méduse", ico: "🪼", img: "images/bestiaire/meduse.jpg", say: "La méduse n'a ni tête ni cerveau, mais elle flotte très bien dans l'eau." },
    { id: "hippocampe", cat: "mer", art: "l'", nom: "hippocampe", ico: "🌊", img: "images/bestiaire/hippocampe.jpg", say: "L'hippocampe ressemble à un petit cheval. C'est le papa qui porte les bébés dans sa poche !" },
    { id: "poisson-clown", cat: "mer", art: "le ", nom: "poisson-clown", ico: "🐠", img: "images/bestiaire/poisson-clown.jpg", say: "Le poisson-clown vit au milieu d'une anémone, qui le protège des piqûres." },
    { id: "orque", cat: "mer", art: "l'", nom: "orque", ico: "🐳", img: "images/bestiaire/orque.jpg", say: "L'orque est un grand dauphin noir et blanc. C'est un très bon nageur !" },
    { id: "phoque", cat: "mer", art: "le ", nom: "phoque", ico: "🦭", img: "images/bestiaire/phoque.jpg", say: "Le phoque aime se reposer sur les rochers, puis nager dans la mer." },
    { id: "etoile-de-mer", cat: "mer", art: "l'", nom: "étoile de mer", ico: "⭐", img: "images/bestiaire/etoile-de-mer.jpg", say: "L'étoile de mer a cinq bras. Si elle en perd un, elle peut le faire repousser !" },
    { id: "raie-manta", cat: "mer", art: "la ", nom: "raie manta", ico: "🐟", img: "images/bestiaire/raie-manta.jpg", say: "La raie manta ressemble à une grande cape qui nage dans l'eau. Elle est très douce !" },

    // Animaux de la savane
    { id: "lion", cat: "savane", art: "le ", nom: "lion", ico: "🦁", img: "images/bestiaire/lion.jpg", say: "Le lion est le roi de la savane. Il a une grande crinière !" },
    { id: "elephant", cat: "savane", art: "l'", nom: "éléphant", ico: "🐘", img: "images/bestiaire/elephant.jpg", say: "L'éléphant a une très longue trompe pour attraper les feuilles." },
    { id: "girafe", cat: "savane", art: "la ", nom: "girafe", ico: "🦒", img: "images/bestiaire/girafe.jpg", say: "La girafe a le cou le plus long de tous les animaux !" },
    { id: "zebre", cat: "savane", art: "le ", nom: "zèbre", ico: "🦓", img: "images/bestiaire/zebre.jpg", say: "Le zèbre a des rayures noires et blanches. Chaque zèbre a des rayures qui sont à lui !" },
    { id: "hippopotame", cat: "savane", art: "l'", nom: "hippopotame", ico: "🦛", img: "images/bestiaire/hippopotame.jpg", say: "L'hippopotame passe ses journées dans l'eau pour se rafraîchir." },
    { id: "rhinoceros", cat: "savane", art: "le ", nom: "rhinocéros", ico: "🦏", img: "images/bestiaire/rhinoceros.jpg", say: "Le rhinocéros a une grosse corne sur le nez. Il est très gros, mais il court vite !" },
    { id: "guepard", cat: "savane", art: "le ", nom: "guépard", ico: "🐆", img: "images/bestiaire/guepard.jpg", say: "Le guépard est l'animal terrestre le plus rapide du monde !" },
    { id: "gnou", cat: "savane", art: "le ", nom: "gnou", ico: "🦬", img: "images/bestiaire/gnou.jpg", say: "Le gnou court en troupe avec ses copains dans la savane." },
    { id: "autruche", cat: "savane", art: "l'", nom: "autruche", ico: "🐦", img: "images/bestiaire/autruche.jpg", say: "L'autruche ne vole pas, mais elle court très, très vite !" },
    { id: "suricate", cat: "savane", art: "le ", nom: "suricate", ico: "🐾", img: "images/bestiaire/suricate.jpg", say: "Le suricate se tient debout pour regarder si un danger arrive !" },
    { id: "phacochere", cat: "savane", art: "le ", nom: "phacochère", ico: "🐗", img: "images/bestiaire/phacochere.jpg", say: "Le phacochère a de grosses défenses. Quand il court, il tient sa queue en l'air !" },
    { id: "hyene", cat: "savane", art: "l'", nom: "hyène", ico: "🐺", img: "images/bestiaire/hyene.jpg", say: "La hyène a de très fortes mâchoires pour manger les os." },

    // Animaux étranges
    { id: "ornithorynque", cat: "etranges", art: "l'", nom: "ornithorynque", ico: "🦆", img: "images/bestiaire/ornithorynque.jpg", say: "L'ornithorynque a un bec de canard, une queue de castor, et il pond des œufs !" },
    { id: "axolotl", cat: "etranges", art: "l'", nom: "axolotl", ico: "🦎", img: "images/bestiaire/axolotl.png", say: "L'axolotl peut faire repousser une patte qu'il a perdue !" },
    { id: "pangolin", cat: "etranges", art: "le ", nom: "pangolin", ico: "🐾", img: "images/bestiaire/pangolin.jpg", say: "Le pangolin est couvert d'écailles. Il se roule en boule pour se protéger !" },
    { id: "tatou", cat: "etranges", art: "le ", nom: "tatou", ico: "🐾", img: "images/bestiaire/tatou.jpg", say: "Le tatou a une carapace dure, comme une armure." },
    { id: "okapi", cat: "etranges", art: "l'", nom: "okapi", ico: "🦓", img: "images/bestiaire/okapi.jpg", say: "L'okapi ressemble à un mélange de zèbre et de girafe ! Il vit dans la forêt." },
    { id: "aye-aye", cat: "etranges", art: "l'", nom: "aye-aye", ico: "🐒", img: "images/bestiaire/aye-aye.jpg", say: "L'aye-aye a un doigt très long pour attraper les insectes dans les trous des arbres." },
    { id: "narval", cat: "etranges", art: "le ", nom: "narval", ico: "🐳", img: "images/bestiaire/narval.jpg", say: "Le narval a une longue dent toute droite. On dirait une licorne de la mer !" },
    { id: "tardigrade", cat: "etranges", art: "le ", nom: "tardigrade", ico: "🔬", img: "images/bestiaire/tardigrade.jpg", say: "Le tardigrade est minuscule, mais il peut survivre même dans l'espace !" },
    { id: "paresseux", cat: "etranges", art: "le ", nom: "paresseux", ico: "🦥", img: "images/bestiaire/paresseux.jpg", say: "Le paresseux dort presque toute la journée, accroché aux branches !" },
    { id: "nasique", cat: "etranges", art: "le ", nom: "nasique", ico: "🐵", img: "images/bestiaire/nasique.jpg", say: "Le nasique a un grand nez. Chez les papas, il est le plus gros de tous !" },
    { id: "poisson-lune", cat: "etranges", art: "le ", nom: "poisson-lune", ico: "🐡", img: "images/bestiaire/poisson-lune.jpg", say: "Le poisson-lune est aplati comme une crêpe, et il pond des millions d'œufs !" },
    { id: "dragon-de-komodo", cat: "etranges", art: "le ", nom: "dragon de Komodo", ico: "🦎", img: "images/bestiaire/dragon-de-komodo.jpg", say: "Le dragon de Komodo est un très grand lézard. Il vit sur des îles, très loin d'ici !" },
    { id: "fourmilier", cat: "etranges", art: "le ", nom: "fourmilier", ico: "🐜", img: "images/bestiaire/fourmilier.jpg", say: "Le fourmilier a une très longue langue collante pour attraper les fourmis." },
    { id: "poulpe-dumbo", cat: "etranges", art: "le ", nom: "poulpe dumbo", ico: "🐙", img: "images/bestiaire/poulpe-dumbo.jpg", say: "Le poulpe dumbo a de grandes nageoires qui ressemblent à des oreilles d'éléphant !" },

    // Créatures fantastiques (légendes)
    { id: "licorne", cat: "fantastiques", art: "la ", nom: "licorne", ico: "🦄", img: "images/bestiaire/licorne.jpg", say: "La licorne est un cheval magique avec une corne sur la tête. Elle est très belle !" },
    { id: "dragon", cat: "fantastiques", art: "le ", nom: "dragon", ico: "🐉", img: "images/bestiaire/dragon.jpg", say: "Le dragon est gentil avec les enfants. Il peut voler très haut !" },
    { id: "phenix", cat: "fantastiques", art: "le ", nom: "phénix", ico: "🐦‍🔥", img: "images/bestiaire/phenix.jpg", say: "Le phénix renaît de ses cendres. Il est beau, tout doré !" },
    { id: "sirene", cat: "fantastiques", art: "la ", nom: "sirène", ico: "🧜‍♀️", img: "images/bestiaire/sirene.jpg", say: "La sirène vit dans la mer, et elle chante de très belles chansons." },
    { id: "pegase", cat: "fantastiques", art: "le ", nom: "pégase", ico: "🪽", img: "images/bestiaire/pegase.jpg", say: "Le pégase est un cheval blanc avec de grandes ailes. Il vole dans le ciel !" },
    { id: "griffon", cat: "fantastiques", art: "le ", nom: "griffon", ico: "🦁", img: "images/bestiaire/griffon.jpg", say: "Le griffon a le corps d'un lion et la tête d'un aigle. C'est un animal de légende !" },
    { id: "yeti", cat: "fantastiques", art: "le ", nom: "yéti", ico: "❄️", img: "images/bestiaire/yeti.jpg", say: "Le yéti est un gentil géant tout poilu qui vit dans la neige, dit la légende." },
    { id: "kraken", cat: "fantastiques", art: "le ", nom: "kraken", ico: "🦑", img: "images/bestiaire/kraken.jpg", say: "Le kraken est une très grande pieuvre qui vit au fond de la mer, dit la légende." },
    { id: "hippogriffe", cat: "fantastiques", art: "l'", nom: "hippogriffe", ico: "🐎", img: "images/bestiaire/hippogriffe.jpg", say: "L'hippogriffe est moitié cheval, moitié aigle. Il vole très haut !" },
    { id: "fee", cat: "fantastiques", art: "la ", nom: "fée", ico: "🧚", img: "images/bestiaire/fee.jpg", say: "La fée est une petite créature magique avec des ailes qui brillent !" },
    { id: "loch-ness", cat: "fantastiques", art: "le ", nom: "monstre du Loch Ness", ico: "🌊", img: "images/bestiaire/loch-ness.jpg", say: "Le monstre du Loch Ness vit, dit-on, dans un grand lac d'Écosse. Personne ne l'a jamais vraiment vu !" },
  ];

  const CHOIX = 4; // nombre de photos au jeu « Devine »
  const PAUSE_BRAVO = 2500;
  const PAUSE_RATE = 3500;
  const PAUSE_FIN = 2000; // après une série finie : les ronds repartent à zéro
  const SERIE = 5; // bonnes réponses pour finir une série au « Devine »

  let grille = null;
  let onglets = null;
  let fiche = null;
  let ficheCarte = null;
  let ficheImage = null;
  let ficheNom = null;
  let ficheCri = null;
  let devineBtn = null;
  let starsEl = null;

  let cat = "ferme";
  let liste = [];
  let index = 0;
  let devine = false;
  let question = null; // { cible, choix, fini }
  let serie = 0; // bonnes réponses de suite au « Devine » (remise à zéro à chaque entrée dans le jeu)
  let timer = null;
  let audio = null;
  let debutX = null;

  const majuscule = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const dit = (a) => majuscule(a.art + a.nom); // « La vache », « L'âne »

  function arreterSon() {
    if (audio) {
      audio.pause();
      audio = null;
    }
  }

  function jouerCri(a) {
    if (!a.son || KA.quiet) return;
    arreterSon();
    audio = new Audio(a.son);
    audio.play().catch(() => {});
  }

  // Photo du bestiaire, ou emoji si l'image ne se charge pas
  function visuel(a, classe) {
    const emoji = () => {
      const s = document.createElement("span");
      s.className = classe + " best-emo";
      s.setAttribute("aria-hidden", "true");
      s.textContent = a.ico;
      return s;
    };
    if (!a.img) return emoji();
    const img = document.createElement("img");
    img.className = classe;
    img.src = a.img;
    img.alt = "";
    img.loading = "lazy";
    img.addEventListener("error", () => img.replaceWith(emoji()));
    return img;
  }

  // Carte d'une grille : touchée, elle ouvre la fiche (ou donne la réponse au jeu « Devine »)
  function carteAnimal(a, i, quizCard) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = quizCard ? "best-card best-quiz-card" : "best-card";
    b.dataset.id = a.id;
    b.setAttribute("aria-label", majuscule(a.nom));
    b.appendChild(visuel(a, "best-photo"));
    const n = document.createElement("span");
    n.className = "best-name";
    n.textContent = majuscule(a.nom);
    b.appendChild(n);
    b.addEventListener("click", () => (quizCard ? repondre(a, b) : ouvrirFiche(i)));
    return b;
  }

  function rendreOnglets() {
    onglets.innerHTML = "";
    CATS.forEach((c) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "best-tab" + (c.key === cat ? " active" : "");
      b.dataset.say = c.nom;
      b.setAttribute("aria-label", c.nom);
      b.textContent = c.ico;
      b.addEventListener("click", () => {
        KA.speak(c.nom);
        devine = false;
        choisirCat(c.key);
      });
      onglets.appendChild(b);
    });
    devineBtn.textContent = devine ? "👀" : "🎯";
    devineBtn.setAttribute("aria-label", devine ? "Voir les animaux" : "Devine");
    devineBtn.classList.toggle("active", devine);
  }

  function choisirCat(key) {
    cat = key;
    liste = ANIMAUX.filter((a) => a.cat === key);
    rendre();
  }

  // Ronds de la série : visibles seulement pendant le jeu « Devine » (pas en liste)
  function afficheSerie() {
    starsEl.hidden = !devine;
    starsEl.textContent = "🟢".repeat(serie) + "⚪".repeat(SERIE - serie);
  }

  function rendre() {
    rendreOnglets();
    clearTimeout(timer);
    grille.innerHTML = "";
    grille.classList.toggle("quiz", devine);
    // En jeu, la zone prend la place libre de l'écran (sans défilement) ; en liste, elle défile
    grille.parentElement.classList.toggle("fit", devine);
    // Entrer dans le jeu (ou changer de catégorie) recommence la série à zéro
    serie = 0;
    afficheSerie();
    if (devine) {
      nouvelleQuestion();
      return;
    }
    liste.forEach((a, i) => grille.appendChild(carteAnimal(a, i, false)));
  }

  // Devine : on prend une bête de la catégorie et trois autres
  function nouvelleQuestion() {
    clearTimeout(timer);
    const melange = KA.shuffle(liste.slice());
    const cible = melange[0];
    const autres = melange.slice(1, CHOIX);
    const choix = KA.shuffle([cible, ...autres]);
    question = { cible, choix, fini: false };
    grille.innerHTML = "";
    choix.forEach((a) => grille.appendChild(carteAnimal(a, 0, true)));
    KA.speak("Où est " + cible.art + cible.nom + " ?");
  }

  function repondre(a, bouton) {
    if (!question || question.fini) return;
    question.fini = true;
    const cible = question.cible;
    if (a === cible) {
      bouton.classList.add("ok");
      serie += 1;
      afficheSerie();
      if (serie === SERIE) {
        // Série finie : une étoile, puis une nouvelle série à zéro (pas d'étoile à chaque bonne réponse)
        KA.speak("Bravo, tu as fini !");
        if (KA.stars && KA.stars.add) KA.stars.add(1);
        timer = setTimeout(() => {
          if (!devine) return;
          serie = 0;
          afficheSerie();
          nouvelleQuestion();
        }, PAUSE_FIN);
      } else {
        KA.speak("Bravo !");
        timer = setTimeout(() => devine && nouvelleQuestion(), PAUSE_BRAVO);
      }
    } else {
      // pas de mauvaise note : on montre la bonne réponse
      grille.querySelectorAll(".best-quiz-card").forEach((b) => {
        if (b.dataset.id === cible.id) b.classList.add("ok");
      });
      KA.speak("Ça, c'est " + cible.art + cible.nom + ".");
      timer = setTimeout(() => devine && nouvelleQuestion(), PAUSE_RATE);
    }
  }

  function majFiche() {
    const a = liste[index];
    ficheImage.innerHTML = "";
    ficheImage.appendChild(visuel(a, "best-fiche-img"));
    ficheNom.textContent = majuscule(a.nom);
    ficheCri.hidden = !a.son;
  }

  function lire(a) {
    KA.speak(dit(a) + ". " + a.say);
  }

  function ouvrirFiche(i) {
    index = i;
    majFiche();
    fiche.hidden = false;
    lire(liste[index]);
  }

  function allerA(i) {
    const n = liste.length;
    index = (i + n) % n;
    arreterSon();
    majFiche();
    lire(liste[index]);
  }

  function fermerFiche() {
    fiche.hidden = true;
    arreterSon();
  }

  KA.panels.bestiaire = {
    init(root) {
      grille = root.querySelector("#best-grid");
      onglets = root.querySelector("#best-tabs");
      devineBtn = root.querySelector("#best-devine");
      starsEl = root.querySelector("#bestiaire-stars");
      fiche = root.querySelector("#best-fiche");
      ficheCarte = fiche.querySelector(".best-fiche-carte");
      ficheImage = fiche.querySelector(".best-fiche-photo");
      ficheNom = fiche.querySelector(".best-fiche-nom");
      ficheCri = fiche.querySelector(".best-cri");

      devineBtn.addEventListener("click", () => {
        devine = !devine;
        rendre();
      });
      fiche.querySelector(".best-close").addEventListener("click", fermerFiche);
      fiche.querySelector(".best-say").addEventListener("click", () => lire(liste[index]));
      ficheCri.addEventListener("click", () => jouerCri(liste[index]));
      fiche.querySelectorAll(".best-nav").forEach((b) =>
        b.addEventListener("click", () => allerA(index + Number(b.dataset.dir)))
      );
      // glisser le doigt (ou la souris) gauche / droite
      ficheCarte.addEventListener("pointerdown", (e) => {
        debutX = e.clientX;
      });
      ficheCarte.addEventListener("pointerup", (e) => {
        if (debutX === null) return;
        const dx = e.clientX - debutX;
        debutX = null;
        if (Math.abs(dx) > 60) allerA(index + (dx < 0 ? 1 : -1));
      });

      choisirCat(cat);
    },
    enter() {
      rendre();
    },
    leave() {
      clearTimeout(timer);
      arreterSon();
      fiche.hidden = true;
      devine = false;
    },
  };
})();

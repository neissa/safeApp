# Cartographie du dépôt « Mon coin magique »

Pour qui modifie le code (humain ou agent) : ce document dit **où** est le code. Le fonctionnement pour un parent est dans [README.md](README.md), la procédure de mise à jour (cache, version, commit) est dans [CLAUDE.md](CLAUDE.md). Les chemins sont relatifs à la racine du dépôt.

## Vue d'ensemble

1. **Démarrage** : `index.html` charge 51 balises `<script>` classiques (lignes 1160 à 1210) dans un ordre fixe. `js/core.js` est chargé en premier (espace `window.KA`), `js/main.js` en dernier. Une petite balise inline enregistre `sw.js`.
2. **Enregistrement des écrans** : chaque module fait `KA.panels.<nom> = { init, enter?, leave? }`. Il y en a 37 (voir « Écrans »).
3. **Initialisation** : au `DOMContentLoaded`, `js/main.js` appelle `init(#screen-<nom>)` pour chaque panneau, puis lie chaque `[data-open]` à un clic.
4. **Ouverture d'un écran** : la tuile `data-open="<nom>"` joue `KA.speak(data-say)` puis appelle `show(<nom>)` (`js/main.js`). `show` compte le lancement (`KA.stats.count`), ajoute une entrée d'historique, active `#screen-<nom>`, appelle `leave()` du panneau précédent puis `enter()` du nouveau.
5. **Retour** : le bouton `data-back` et la touche Retour (`popstate`, `KA.handleBack`) reviennent à l'accueil sans quitter l'appli.
6. **Accueil** : `js/home.js` range les tuiles par familles (`FAMILIES`), applique les tuiles cachées et les favoris.
7. **Hors ligne** : `sw.js` met en cache `CACHE` et la liste `SHELL` (réseau d'abord, cache en secours). Ces trois éléments (`CACHE`, `SHELL`, `version.json`, les `?v=` et les balises `app-version`/`app-built` de `index.html`) sont générés par `tools/update-cache.js`, à relancer après chaque modification (CLAUDE.md).
8. **Données** : les gros fichiers (pays, constellations) sont chargés par `<script>` (`KA.loadData`), car `fetch` est bloqué en `file://`. Les fichiers de l'enfant (dessins, photos, sons) vont dans IndexedDB (`KA.db`). Les petites valeurs vont dans `localStorage` (`KA.ls`, `KA.settings`).

## Arborescence

Racine :

| Élément | Rôle |
| --- | --- |
| `index.html` (≈60 Ko) | Toutes les sections `#screen-*`, la barre d'accueil, `nav.tiles` (36 tuiles), les overlays `#challenge`, `#pin`, `#parent`, et les 51 `<script>`. |
| `css/style.css` (5 361 lignes) | Toute la mise en forme, y compris la couleur de chaque tuile `.t-<nom>`. |
| `js/` | 51 fichiers JS (voir « Socle commun » et « Écrans »). `js/vendor/` : une bibliothèque tierce. |
| `data/` | `pays.js` (contours des pays, généré), `constellations.js` (tracés, généré), `constellations-LICENCE.txt`. |
| `sounds/` | `raptor-sound.mp3/.ogg` et licence ; `animaux/` (8 cris + `LICENCES.txt`) ; `farts/` (9 fichiers). |
| `images/` | `bestiaire/` (82 photos ou dessins + `LICENCES.txt`), `fusees/` (21 WebP), `spacex.svg`. |
| `coloriages/` | 120 dessins PNG en noir et blanc pour le panneau Coloriage. |
| `css/fonts/` | 15 fichiers : polices (Marelle, Dancing Script, Pacifico, Andika, Comic Neue, Nunito) et leurs licences. |
| `icons/` | `icon-192.png`, `icon-512.png` (manifest). |
| `apk/` | `Mon coin.apk`, `Mon coin.aab` (TWA PWABuilder), `Mon coin launcher.apk` (écran d'accueil). Fichiers binaires générés. |
| `tools/` | Scripts de génération (voir « Outils et fichiers générés »). |
| `sw.js` (≈12 Ko) | Service worker. `CACHE` et `SHELL` sont générés. |
| `version.json` | `{ version, built }`, lu par l'appli pour proposer une mise à jour. Généré. |
| `manifest.json` | Manifest PWA (nom, icônes, orientation libre : la tablette tourne, le petit écran est remis en portrait par `js/main.js`). |
| `README.md`, `CLAUDE.md`, `LICENSE` (GPL-3.0), `.gitattributes` | Documentation, consignes, licence. |

Dossiers de `tools/` : `apk-launcher/` (2 fichiers Java : `HomeActivity.java`, `ChoixAccueilActivity.java`), `fusees-brut/` (21 JPG sources), `tracer-src/` (8 fichiers JSON sources des lettres), `voiture-nrf52/` (programme et câblage de la carte de la voiture).

## Socle commun

Fichiers JS qui ne sont pas des écrans.

| Fichier | Rôle | Exposé sur `KA` (ou effet) |
| --- | --- | --- |
| `js/core.js` | Espace de noms, données, stockage, mode invité, voix, thème, confirmation. | `KA.panels`, `KA.data`, `KA.loadData`, `KA.config`, `KA.db` (IndexedDB), `KA.ls`, `KA.settings`, `KA.guest`, `KA.setGuest`, `KA.voices`, `KA.speak`, `KA.frNumber`, `KA.shuffle`, `KA.hasCamera`, `KA.pad2`, `KA.armed`, `KA.tick`, `KA.quiet`, `KA.applyTheme`, `KA.applyFont`, `KA.applyVoiceUI` |
| `js/ui.js` | Outils d'interface communs. | `KA.tap` (appuis rapides), `KA.challenge`, `KA.chip`, `KA.cover`, `KA.listItem`, `KA.tone` (bip), `KA.blobToDataUrl` |
| `js/main.js` | Navigation entre accueil et panneaux, historique, retour. | `KA.showPanel`, `KA.handleBack` |
| `js/home.js` | Accueil : tuiles, familles, favoris, prénom, icône, neige. | `KA.applyTiles`, `KA.applyHomeLayout`, `KA.homeFamilies`, `KA.renderFavorites`, `KA.child`, `KA.applyChild`, `KA.inSnowSeason`, `KA.applySnow` |
| `js/pad.js` | Croix de direction (boutons, clavier, glissement). | `KA.pad(root, onDir, opts)` |
| `js/stars.js` | Étoiles partagées, autocollants, écran 🏆 Mes trophées (`CARDS`). Définit aussi le panneau `fame`. | `KA.stars` = `{ add, total, unlocked, GOLD, refresh }` |
| `js/stats.js` | Compteur de lancements par activité et par jour. | `KA.stats` = `{ count, total, … }` |
| `js/parent.js` | Menu parent (overlay `#parent`) : titre, sons, voix, thème, police, Spotify, sauvegarde, mise à jour, sécurité. | `KA.parent` = `{ open, close }` |
| `js/pin.js` | Code à 4 chiffres (overlay `#pin`) et question de secours. | `KA.askPin` |
| `js/noel.js` | Surprise de Noël (élément créé par le script, pas dans `index.html`). Redéfinit `KA.handleBack`. | `KA.noel` = `{ show, close, refreshList, isDue }` |
| `js/spotify.js` | Connexion Spotify sans serveur (PKCE) et lecteur. | `KA.spotify` |
| `js/raptor.js` | Dinosaure qui traverse l'écran (15 appuis sur l'icône). | `KA.raptorize` |
| `js/voice-worklet.js` | AudioWorklet : changement de hauteur de voix en direct, utilisé par le mégaphone. | (pas d'export `KA`) |
| `js/coloriage-images.js` | Liste des 120 coloriages (chemins dans `coloriages/`). | `KA.coloriages` |
| `js/coloriage-photo.js` | Photo transformée en dessin au trait noir. | `KA.lineArt(source, opts)` |
| `js/tracer-data.js` | Chemins des lettres pour le panneau Tracer. Généré, ne pas modifier à la main. | Données du panneau `tracer` |
| `js/vendor/photo-to-coloring-page.js` | Bibliothèque tierce (MIT), tracé des contours. Licence dans l'en-tête. | Utilisé par `coloriage-photo.js` |

Autres exports `KA.*` trouvés dans les panneaux : `KA.draw` (`js/draw.js`), `KA.COINS` (`js/globe.js`).

## Écrans

Les 38 panneaux `KA.panels.*` correspondent aux 38 sections `#screen-*` (hors `#screen-home`) et aux 37 tuiles `data-open`. Seul `fame` n'a pas de tuile : il s'ouvre par le compteur ⭐ (`#home-stars`, `KA.showPanel("fame")` dans `js/stars.js`).

Légende des objectifs : **LIRE** (lire, compter, rester curieuse), **FINIR** (niveaux, série, étoile à la fin), **ENSEMBLE** (jeu à deux, chacun son tour), **MAINS** (hors écran), **—** (aucun objectif clair). « Caméra / micro » : **caméra bonus** = la caméra est optionnelle et masquée sans caméra (`KA.hasCamera`).

Les familles viennent de `js/home.js` (`FAMILIES`) ; l'attribut `data-family` de `index.html` ne vaut que pour les tuiles qui le portent (Lecture, Tracer, Décore, Rythmes, Étoiles, Globe, Fusées, Bestiaire, Défis, Voiture). Sans attribut, la tuile est rangée par son nom dans `FAMILIES`, sinon dans « Jouer ».

### Créer (7 panneaux)

| Panneau | Tuile | Fichier(s) JS | Écran | Clés de stockage | Objectifs | Caméra / micro |
| --- | --- | --- | --- | --- | --- | --- |
| `draw` | 🎨 Dessin | `js/draw.js` | `screen-draw` | IndexedDB `drawing`, `photo` (✅) ; `mcm.draw.done` | FINIR (✅ « J'ai fini » : image dans la Galerie, une étoile une seule fois par dessin) | — (photos de la Galerie) |
| `coloriage` | 🖍️ Coloriage | `js/coloriage.js`, `coloriage-images.js`, `coloriage-photo.js`, `vendor/` | `screen-coloriage` | `mcm.colo.done` ; `colo-tool`, `colo-brush` (sans préfixe) ; IDB `coloriage-work`, `coloriage-photo` | FINIR (« J'ai fini » : une étoile, une seule fois) | caméra bonus (`js/coloriage.js` l. 655) |
| `notes` | 📝 Bloc notes | `js/notes.js` | `screen-notes` | `mcm.note` ; réglage `noteCaps` | LIRE (écrire, lire à voix haute) | — |
| `gallery` | 🖼️ Galerie | `js/gallery.js` | `screen-gallery` | IDB `photo` | — | caméra bonus (bouton masqué l. 188) |
| `recorder` | 🎙️ Enregistrement | `js/recorder.js` | `screen-recorder` | IDB `recording` ; `rec-speed` (sans préfixe) | — | **micro** |
| `scene` | 🎄 Décore | `js/scene.js` | `screen-scene` | `mcm.scene.<clé>`, `mcm.scene.last`, `mcm.scene.done` ; IDB `drawing`, `photo` (✅) | FINIR (✅ « J'ai fini » : image dans la Galerie, une étoile une seule fois par décor) | — |
| `defis` | 🙌 Défis | `js/defis.js` | `screen-defis` | `mcm.defis` (`{count, done}`) ; IDB `photo` | MAINS, ENSEMBLE, FINIR (une étoile par défi fini) | caméra bonus (l. 191) |

### Jouer (9 panneaux)

| Panneau | Tuile | Fichier(s) JS | Écran | Clés de stockage | Objectifs | Caméra / micro |
| --- | --- | --- | --- | --- | --- | --- |
| `memory` | 🃏 Memory | `js/memory.js` | `screen-memory` | `mcm.memory` (`{done, sel}`) ; `mcm.memory.players` | FINIR (6 niveaux), ENSEMBLE (🔴 🔵) | — |
| `snake` | 🐍 Snake | `js/snake.js` (+ `pad.js`) | `screen-snake` | `mcm.snake` (`{done, sel}`) ; réglages `snakeSpeed`, `snakeBest` | FINIR (6 niveaux, puis ♾️) | — |
| `morpion` | ❌ Morpion | `js/morpion.js` | `screen-morpion` | aucune | ENSEMBLE (à deux, ou contre l'ordinateur) | — |
| `puissance4` | 🔴 Puissance 4 | `js/puissance4.js` | `screen-puissance4` | aucune | ENSEMBLE (à deux, ou contre l'ordinateur) | — |
| `pacman` | 🟡 Pac-Man | `js/pacman.js` (+ `pad.js`) | `screen-pacman` | `mcm.pacman` (`{done, sel}`) | FINIR (6 niveaux) | — |
| `cheval` | 🐴 Cheval | `js/cheval.js` | `screen-cheval` | `mcm.cheval` (`{done, sel, best}`) | FINIR (6 niveaux, puis ♾️) | — |
| `puzzle` | 🧩 Puzzle | `js/puzzle.js` | `screen-puzzle` | `mcm.puzzle.done`, `mcm.puzzle.sel` | FINIR (4 niveaux, étoile par puzzle) | — |
| `labyrinthe` | 🗺️ Labyrinthe | `js/labyrinthe.js` (+ `pad.js`) | `screen-labyrinthe` | `mcm.labyrinthe` (`{done, sel}`) | FINIR (6 niveaux) | — |
| `voiture` | 🚗 Voiture | `js/voiture.js` (Web Bluetooth) | `screen-voiture` | `mcm.voiture.sticks` | MAINS (piloter une vraie voiture, hors écran ; sans étoile) | — |

### Apprendre (9 panneaux)

| Panneau | Tuile | Fichier(s) JS | Écran | Clés de stockage | Objectifs | Caméra / micro |
| --- | --- | --- | --- | --- | --- | --- |
| `calc` | 🧮 Nombre | `js/calc.js` | `screen-calc` | `mcm.calc.level`, `mcm.calc.players` | LIRE (compter), FINIR (série de 5), ENSEMBLE (🔴 🔵) | — |
| `shapes` | 🔶 Formes | `js/games.js` (partagé avec `intrus`) | `screen-shapes` | `mcm.shapes`, `mcm.shapes.players` | FINIR (6 niveaux, série de 5), ENSEMBLE (🔴 🔵) | — |
| `intrus` | 🔍 L'intrus | `js/games.js` (partagé avec `shapes`) | `screen-intrus` | `mcm.intrus`, `mcm.intrus.players` | FINIR (6 niveaux, série de 5), ENSEMBLE (🔴 🔵) | — |
| `alphabet` | 🔤 Alphabet | `js/alphabet.js` | `screen-alphabet` | aucune | LIRE (lettres, mots) | — |
| `couleurs` | 🔴 Couleurs | `js/couleurs.js` | `screen-couleurs` | `mcm.couleurs.players` | LIRE, FINIR (série de 5), ENSEMBLE (🔴 🔵) | — |
| `ombres` | 🌘 Ombres | `js/ombres.js` | `screen-ombres` | `mcm.ombres.players` | FINIR (série de 5), ENSEMBLE (🔴 🔵) | — |
| `timer` | ⏱️ Minuteur | `js/timer.js` | `screen-timer` | aucune | MAINS, FINIR (missions en images : ranger, s'habiller… ; sans étoile) | — |
| `lecture` | 📖 Lecture | `js/lecture.js` | `screen-lecture` | `mcm.lecture` (`{niveau: étoiles 0-3}`), `mcm.lecture.case`, `mcm.lecture.miss` | LIRE, FINIR (7 niveaux, 1 à 3 étoiles) | — |
| `tracer` | ✍️ Tracer | `js/tracer.js`, `js/tracer-data.js` | `screen-tracer` | `mcm.tracer` (`{mode, pos, caps}`), `mcm.tracer.done` | LIRE, FINIR (une étoile par lettre réussie) | — |

### Découvrir (6 panneaux)

| Panneau | Tuile | Fichier(s) JS | Écran | Clés de stockage | Objectifs | Caméra / micro |
| --- | --- | --- | --- | --- | --- | --- |
| `animaux` | 🐶 Animaux | `js/animaux.js`, `sounds/animaux/` | `screen-animaux` | aucune | — (écoute, devinette sans étoile) | — |
| `clock` | 🕐 Date et heure | `js/clock.js` | `screen-clock` | `mcm.weather` (cache météo) | LIRE (lire l'heure et la date) | — |
| `ciel` | 🌌 Étoiles | `js/ciel.js`, `data/constellations.js` | `screen-ciel` | `mcm.ciel.geo`, `mcm.ciel.mode` | LIRE (curiosité ; étoile à « Où est … ? ») | — |
| `globe` | 🌍 Globe | `js/globe.js`, `data/pays.js` | `screen-globe` | réglage `lieux` | LIRE (pays), FINIR (série de 5 au quiz 🎯) | — |
| `fusees` | 🚀 Fusées | `js/fusees.js`, `images/fusees/`, `images/spacex.svg` | `screen-fusees` | réglage `sounds` | LIRE (curiosité, sans étoile) | — |
| `bestiaire` | 🦁 Bestiaire | `js/bestiaire.js`, `images/bestiaire/`, `sounds/animaux/` | `screen-bestiaire` | aucune | LIRE (curiosité), FINIR (série de 5 au « Devine ») | — |

### Musique (6 panneaux)

| Panneau | Tuile | Fichier(s) JS | Écran | Clés de stockage | Objectifs | Caméra / micro |
| --- | --- | --- | --- | --- | --- | --- |
| `music` | 🎵 Musique | `js/music.js` (+ `spotify.js`) | `screen-music` | `mcm.spotifyPlaylist`, `mcm.spotifyPlaylistName` ; IDB `song` | — | — |
| `piano` | 🎹 Piano | `js/piano.js` | `screen-piano` | réglages `simonSpeed`, `simonBest` (+ vitesse) ; `mcm.piano.players` | ENSEMBLE (Simon à deux 🔴 🔵, sans étoile ; record en solo seulement) | — |
| `bruits` | 🌧️ Bruits doux | `js/bruits.js` | `screen-bruits` | réglage `bruitsVol` | — | — |
| `farts` | 💨 Bruits de pet | `js/farts.js`, `sounds/farts/` | `screen-farts` | aucune | — | — |
| `megaphone` | 📢 Mégaphone | `js/megaphone.js`, `js/voice-worklet.js` | `screen-megaphone` | réglage `megaVoice` | — | **micro** |
| `rythmes` | 🥁 Rythmes | `js/rythmes.js` | `screen-rythmes` | aucune (réglage `sounds` lu) | — | — |

### Hors famille : trophées

| Panneau | Tuile | Fichier(s) JS | Écran | Clés de stockage | Objectifs | Caméra / micro |
| --- | --- | --- | --- | --- | --- | --- |
| `fame` | ⭐ compteur, puis 🏆 Mes trophées (pas de tuile) | `js/stars.js` | `screen-fame` | `mcm.stars` (nombre) ; lit `mcm.cheval`, `mcm.pacman`, `mcm.labyrinthe`, `mcm.memory`, `mcm.shapes`, `mcm.intrus`, `mcm.puzzle.done`, `mcm.colo.done`, `mcm.tracer.done`, `mcm.defis`, `mcm.lecture`, réglage `snakeBest` ; IDB `photo` | FINIR (affiche les fins) | — |

### Contrôle des écarts

- Panneaux `KA.panels.*` trouvés : **37**. Sections `#screen-*` hors accueil : **37**. Tuiles `data-open` : **36**. Écart attendu : `fame` (pas de tuile).
- Tous les panneaux sont dans les tableaux (37 lignes). Les 51 fichiers de `js/` (hors `vendor/`) sont tous cités : 16 dans « Socle commun » (`core`, `ui`, `main`, `home`, `pad`, `stars`, `stats`, `parent`, `pin`, `noel`, `spotify`, `raptor`, `voice-worklet`, `coloriage-images`, `coloriage-photo`, `tracer-data`) et 35 dans les tableaux d'écrans. `games.js` sert deux panneaux (`shapes`, `intrus`). `vendor/photo-to-coloring-page.js` est cité dans le socle et dans `coloriage`.

## Stockage

### localStorage : clés `mcm.*`

| Clé | Fichier | Forme de la valeur |
| --- | --- | --- |
| `mcm.guest` | `js/core.js` | « 1 » si le mode invité est actif (absent sinon) |
| `mcm.stars` | `js/stars.js` | nombre (total des ⭐) |
| `mcm.stats` | `js/stats.js` | `{ total: {panneau: n}, days: {jour: {panneau: n}} }` |
| `mcm.homeTitle`, `mcm.homeIcon` | `js/home.js`, `js/parent.js` | texte (titre, icône) |
| `mcm.childName`, `mcm.childAvatar` | `js/home.js`, `js/parent.js` | texte (prénom, avatar) |
| `mcm.parentPin` | `js/pin.js` | code parent (valeur non détaillée ici) |
| `mcm.noelDate`, `mcm.noelRec`, `mcm.noelSeen` | `js/noel.js` | date, enregistrement choisi, vu ou non |
| `mcm.weather` | `js/clock.js` | cache de la météo |
| `mcm.ciel.geo`, `mcm.ciel.mode` | `js/ciel.js` | position, mode de la carte |
| `mcm.spotifyTokens`, `mcm.spotifyVerifier`, `mcm.spotifyState` | `js/spotify.js` | jetons et états de connexion Spotify |
| `mcm.spotifyPlaylist`, `mcm.spotifyPlaylistName` | `js/parent.js`, `js/music.js` | identifiant et nom de la playlist |
| `mcm.note` | `js/notes.js` | texte du bloc-notes |
| `mcm.colo.done` | `js/coloriage.js` | liste d'identifiants de dessins finis |
| `mcm.scene.<clé>`, `mcm.scene.last`, `mcm.scene.done` | `js/scene.js` | scènes décorées, dernière scène, décors déjà finis (✅) |
| `mcm.draw.done` | `js/draw.js` | identifiants des dessins déjà finis (✅) |
| `mcm.defis` | `js/defis.js` | `{ count, done: [index] }` |
| `mcm.memory`, `mcm.snake`, `mcm.pacman`, `mcm.labyrinthe`, `mcm.cheval` | leurs panneaux | `{ done, sel }` (+ `best` pour Cheval) |
| `mcm.memory.players`, `mcm.calc.players`, `mcm.shapes.players`, `mcm.intrus.players`, `mcm.couleurs.players`, `mcm.ombres.players`, `mcm.piano.players` | leurs panneaux | 1 ou 2 joueurs |
| `mcm.calc.level` | `js/calc.js` | niveau de Nombre (5, 10 ou 20) |
| `mcm.shapes`, `mcm.intrus` | `js/games.js` | progression des niveaux |
| `mcm.puzzle.done`, `mcm.puzzle.sel` | `js/puzzle.js` | liste « taille:index » réussie ; niveau choisi |
| `mcm.lecture` | `js/lecture.js` | `{ niveau: étoiles 0-3 }` |
| `mcm.lecture.case`, `mcm.lecture.miss` | `js/lecture.js` | casse choisie ; mots ratés par niveau |
| `mcm.tracer`, `mcm.tracer.done` | `js/tracer.js` | `{ mode, pos, caps }` ; lettres réussies |
| `mcm.voiture.sticks` | `js/voiture.js` | 1 ou 2 joysticks |
| `mcm.set.<nom>` | `js/core.js` (`KA.settings`) | réglages parent (voir ci-dessous) |

En mode invité, les clés non communes prennent le préfixe `invite.` et les fichiers vont dans la base `mon-coin-magique-invite`. Tout est effacé en quittant le mode invité.

Réglages `KA.settings` (stockés sous `mcm.set.<nom>`) : `theme`, `font`, `voice`, `voiceName`, `sounds`, `hiddenTiles`, `favorites` (`js/home.js`), `homeFamilies`, `snow`, `lieux` (`js/globe.js`, `js/parent.js`), `noteCaps`, `megaVoice`, `bruitsVol`, `simonSpeed`, `simonBest` (+ suffixe de vitesse, `js/piano.js`), `snakeSpeed`, `snakeBest`.

Clés **sans préfixe `mcm.`** : `colo-tool`, `colo-brush` (`js/coloriage.js`), `rec-speed` (`js/recorder.js`). À savoir si on nettoie le stockage.

### IndexedDB (`KA.db`)

Base `mon-coin-magique`, store `items`, index `kind` (`js/core.js`). Types d'objets (`kind`) :

| `kind` | Écrit par | Contenu |
| --- | --- | --- |
| `drawing` | `js/draw.js`, `js/scene.js` | dessin (blob) |
| `photo` | `js/gallery.js`, `js/defis.js`, `js/draw.js` (lu, et écrit par ✅), `js/scene.js` (✅), `js/stars.js` (lu) | photo (blob) ; `defi` si photo de défi |
| `coloriage-work` | `js/coloriage.js` | dessin colorié (blob, vignette) |
| `coloriage-photo` | `js/coloriage.js` | photo transformée en coloriage |
| `recording` | `js/recorder.js`, lu par `js/noel.js` | enregistrement de voix |
| `song` | `js/music.js` | chanson importée |

Note : `js/fusees.js` contient des chaînes `kind` (`child`, `rocket`…) qui sont des types d'éléments de scène, pas des objets IndexedDB.

## Modèles à réutiliser

| Modèle | Fichier de référence | À savoir |
| --- | --- | --- |
| Niveaux à débloquer (rangée `.seg`, `{done, sel}`) | `js/games.js` (`readLevels`, `saveLevels`, `renderLevelRow`, communs à Formes et L'intrus) ; même schéma dans `js/memory.js`, `js/snake.js`, `js/pacman.js`, `js/labyrinthe.js`, `js/cheval.js` | `done` borné à `LEVELS.length`. `.seg` : `css/style.css`. |
| Série de cinq bonnes réponses, ronds 🟢⚪ | `js/games.js` (`SERIES`, `startSeries`, `answerGame`, `finishGame`) ; aussi `js/calc.js`, `js/couleurs.js`, `js/ombres.js`, `js/globe.js`, `js/bestiaire.js` | Une série finie = une étoile, jamais une étoile par réponse. |
| Deux joueurs 🔴 / 🔵, chacun son tour | `js/calc.js` (`game.turn`, `game.players`) ; `js/memory.js` ; `js/games.js` ; `js/couleurs.js`, `js/ombres.js` ; `js/piano.js` (Simon : celui qui se trompe perd) | Quiz (Nombre, Formes, L'intrus, Couleurs, Ombres) : une bonne réponse donne un point et passe la main, une erreur passe la main sans point, le premier à 5 points gagne, le perdant recommence. Memory : une paire trouvée fait rejouer. Classes CSS `turn-red` / `turn-blue`, `.memory-score`. |
| Croix de direction | `js/pad.js` (`KA.pad`) ; utilisé par `snake.js`, `pacman.js`, `labyrinthe.js` | Le composant gère clavier et glissement. Le jeu n'ajoute que `onDir`. |
| Plateau qui tient à l'écran | `css/style.css` (`.fit`, l. 557) ; exemple dans `js/bestiaire.js` | `min(100cqw, 100cqh)`. |
| Bouton photo si caméra présente | `js/gallery.js` (l. 188), `js/defis.js` (l. 191), `js/coloriage.js` (l. 655) | `await KA.hasCamera()`. Sans caméra, le bouton reste caché. |
| Carte dans les trophées | `js/stars.js` (`CARDS`, l. 88 ; calcul l. 189) | `{ ico, value(), say(n) }`. |
| Menu déroulant | `index.html` (`.dropdown`, l. 135 et 150) ; fermeture au clic dehors dans `js/draw.js`, `js/snake.js`, `js/ciel.js` | Ce code n'est pas partagé : copier le motif. |

## Outils et fichiers générés

| Fichier | Rôle | Sorties |
| --- | --- | --- |
| `tools/update-cache.js` (71 l.) | Calcule le numéro de version à partir du contenu, puis met à jour les fichiers générés. | `version.json`, balises `app-version` / `app-built` de `index.html`, `?v=` sur les `<script>` et `<link>`, `CACHE` et `SHELL` de `sw.js`. Liste des extensions : `EXT` (l. 15). À lancer avec `bun`. |
| `tools/build-bestiaire.js` (296 l.) | Télécharge les photos libres du bestiaire (Wikimedia Commons). | `images/bestiaire/*`, `images/bestiaire/LICENCES.txt`. |
| `tools/build-constellations.js` (194 l.) | Convertit les tracés d3-celestial. | `data/constellations.js`. |
| `tools/build-pays.js` (155 l.) | Convertit les contours Natural Earth 1:110m. | `data/pays.js`. |
| `tools/build-tracer.py` (523 l.) | Fabrique les chemins des lettres (Python). | `js/tracer-data.js`, à partir de `tools/tracer-src/*.json`. |
| `tools/fusees-webp.py` (67 l.) | Détoure les fusées et convertit en WebP (Python + Pillow). | `images/fusees/*.webp`, à partir de `tools/fusees-brut/*.jpg`. |
| `tools/apk-launcher.sh` (180 l.) | Transforme l'APK PWABuilder en écran d'accueil Android (Git Bash). | `apk/Mon coin launcher.apk`, avec `tools/apk-launcher/*.java`. |
| `tools/voiture-nrf52/voiture-nrf52.ino` (+ `cablage.svg`) | Programme Arduino de la carte nice!nano v2 branchée sur la télécommande. Mêmes identifiants Bluetooth que `js/voiture.js` : les changer des deux côtés. | Téléversé sur la carte par l'IDE Arduino (réglages en tête du fichier). |

Fichiers à ne **jamais** modifier à la main : `version.json`, les `?v=` et les balises `app-*` de `index.html`, `CACHE` et `SHELL` de `sw.js` (tous via `tools/update-cache.js`), `js/tracer-data.js` (via `tools/build-tracer.py`), `data/pays.js` et `data/constellations.js` (via leurs scripts), `images/fusees/*.webp`, `images/bestiaire/LICENCES.txt`. Chaque commit doit contenir `index.html`, `sw.js` et `version.json` à jour (CLAUDE.md).

## Où toucher pour…

- **Ajouter un panneau** : fichier `js/<nom>.js` (IIFE, `KA.panels.<nom>`), balise `<script>` avant `js/main.js`, section `#screen-<nom>`, tuile `data-open`, couleur `.t-<nom>` dans `css/style.css`, et le nom dans `FAMILIES` de `js/home.js`. Procédure complète : CLAUDE.md.
- **Changer la famille d'une tuile** : `FAMILIES` dans `js/home.js` (ou `data-family` dans `index.html`).
- **Ajouter un niveau** : tableau `LEVELS` du panneau (ex. `js/snake.js` l. 25) et les textes de niveau dans le même fichier.
- **Ajouter un son** : fichier dans `sounds/` (licence dans le dossier), chemin dans le code ; ajouter l'extension à `EXT` si elle est nouvelle.
- **Changer la couleur d'une tuile** : règle `.t-<nom>` dans `css/style.css` (une par tuile, toutes présentes).
- **Ajouter une carte aux trophées** : entrée dans `CARDS` de `js/stars.js`, avec la clé de stockage lue.
- **Ajouter un type de fichier au cache** : `EXT` dans `tools/update-cache.js`, puis relancer le script.
- **Ajouter une étoile à une activité** : `KA.stars.add(1)` au bon moment (une seule fois par réussite).

Carte vérifiée le 2026-12-29 ; à mettre à jour quand un écran est ajouté ou retiré.

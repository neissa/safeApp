# Mon coin magique

Une application pour les petits : un écran d'accueil avec de grosses tuiles colorées, des activités simples à utiliser sans savoir lire, et un menu parent protégé par un code.

L'application est une page web statique en français. Elle est prévue pour un baladeur Android de 4 pouces sans caméra (micro et haut-parleur) et pour une tablette avec caméra : la caméra n'est jamais nécessaire. Elle s'installe comme une application (PWA) ou sur Android avec l'APK (TWA générée avec PWABuilder, dans `apk/`). Le script `tools/apk-launcher.sh` en fait une copie, `apk/Mon coin launcher.apk`, qui peut servir d'écran d'accueil du téléphone (launcher). Le menu parent a un bouton « Choisir Mon coin comme écran d'accueil » (demande système d'Android, ou réglage « Appli d'accueil » sinon). Elle est signée avec la même clé, donc l'installer met à jour l'appli sans perdre les données. Elle fonctionne hors ligne grâce au service worker. Sur une tablette, l'appli tourne en paysage et en portrait ; sur le petit écran de 4 pouces, elle reste en portrait. Pour l'APK, il faut refaire `apk/Mon coin launcher.apk` avec `tools/apk-launcher.sh`, puis le réinstaller. Tout ce que l'enfant crée (dessins, photos, enregistrements…) reste sur l'appareil.

## Accueil

- Grandes tuiles avec une icône et un nom. Chaque tuile est annoncée à voix haute quand on la touche.
- Les tuiles sont rangées en familles : 🎨 Créer, 🎲 Jouer, 📚 Apprendre, 🎵 Musique et 🔭 Découvrir (réglable dans le menu parent).
- Les tuiles s'adaptent à l'écran : au moins 2 colonnes sur téléphone, davantage sur tablette ou ordinateur.
- Favoris : un appui long sur une tuile la met en favori. Elle apparaît alors en double en tête de l'accueil, dans « Mes favoris ». Un appui long sur la copie l'enlève.
- Le prénom et l'avatar de l'enfant s'affichent en haut de l'accueil ; un appui dit bonjour.
- Compteur ⭐ des étoiles gagnées dans les jeux (Nombre, Formes, L'intrus, Memory, Couleurs, Ombres, Tracer, Lecture, Puzzle, Labyrinthe, Coloriage, Défis…). Un autocollant trophée est débloqué tous les 10 ⭐.
- 🏆 Mes trophées : un appui sur le compteur ⭐ ouvre l'écran des meilleurs résultats : le total d'étoiles, les autocollants gagnés et le prochain à gagner, puis une carte par activité (puzzles, coloriages et défis finis, lettres tracées, étoiles de lecture, parcours de Cheval, niveaux de Pac-Man, de Labyrinthe, de Memory, de Formes et de L'intrus finis, records de Snake et de Simon), et les six dernières photos de défis réussis (🙌, à toucher pour les voir en grand). Chaque carte est lue à voix haute.
- Neige qui tombe du 1er décembre au 6 janvier.
- 🎄 Surprise de Noël : à la date choisie par le parent (25 décembre par défaut), un cadeau géant à toucher s'ouvre au lancement, avec « Joyeux Noël <prénom> ! » puis le message vocal enregistré par le parent.
- Chaque activité utilise toute la place de l'écran (téléphone vertical ou horizontal, tablette, ordinateur).
- Un appui sur l'icône du titre la change (les icônes défilent).
- Surprise : quinze appuis rapides sur cette icône font traverser l'écran à un dinosaure qui rugit.
- Bouton « 🔄 Mise à jour » quand une nouvelle version est disponible.
- Bouton 🔧 pour ouvrir le menu parent.

## Activités

| Tuile | Ce qu'on peut faire |
| --- | --- |
| 🎨 **Dessin** | Plusieurs dessins enregistrés automatiquement, avec vignettes. Crayon, gomme, pot de peinture, tampons (⭐ ❤️ ☀️ 🌸 🐶 🚗 🌈 🎈), choix de la couleur, de la forme et de la taille du pinceau, bouton pour annuler. Planche d'autocollants à onglets : Noël, princesses, dinosaures et espace, musique, rigolos, classiques, et 🏆 trophées gagnés avec les étoiles. Bouton 🖼️ pour mettre une photo de la galerie en fond. Bouton ✅ « J'ai fini » : le dessin va dans la Galerie, avec une étoile la première fois. |
| 🖍️ **Coloriage** | 120 dessins à colorier : contes (princesse, château, sirène, fée, licorne), animaux de la ferme et sauvages, mer, véhicules, espace, dinosaures, chevaliers et pirates, fêtes et saisons, gourmandises, jouets, métiers, jardin et petites bêtes : on choisit une couleur et on touche une zone pour la remplir 🪣, ou on peint librement au pinceau 🖌️ (trois tailles) sans jamais recouvrir les traits noirs. On pince à deux doigts pour zoomer sur le dessin (ou molette de la souris) et colorier les petits coins. Bouton pour annuler, coloriages gardés automatiquement. Bouton ✅ « J'ai fini » : une étoile, et une coche sur la vignette. Avec l'appareil photo (ou une photo de la Galerie), la photo devient un coloriage en noir et blanc. |
| 📝 **Bloc notes** | Écriture libre sauvegardée automatiquement, lecture à voix haute, bouton **AA** pour passer de l'écriture cursive aux capitales. En cursive, tout s'écrit en minuscules (pas de majuscules cursives). |
| 🧮 **Nombre** | Calculatrice avec lecture du résultat à voix haute, et un mode jeu : **compter** des objets ou **calculer** avec des objets. Cinq bonnes réponses finissent une série et donnent une étoile (ronds 🟢⚪). Bouton 👤 / 👥 pour jouer à deux, chacun son tour (🔴 contre 🔵) : une erreur passe la main, le premier à 5 points gagne. Trois niveaux : jusqu'à 5 🐣, 10 🐥 ou 20 🐔. Les objets sont rangés par cinq ; une addition montre deux tas dans deux cadres de couleur, une soustraction un seul tas dont les objets enlevés sont barrés d'une croix rouge ; le calcul est aussi écrit en chiffres. |
| 🖼️ **Galerie** | Prendre des photos avec la caméra (bouton caché sur un appareil sans caméra) ou en ajouter depuis le téléphone. Les plus récentes sont en premier ; on glisse le doigt ou on utilise les flèches pour passer d'une photo à l'autre. ▶️ lance un diaporama. ✏️ Décorer ouvre la photo dans Dessin pour y coller des autocollants (l'original est gardé). Supprimer une photo. Deux dossiers : 📷 mes photos et 🙌 les photos des défis, montrées dans un cadre doré (le choix des dossiers n'apparaît que s'il y a des photos de défi). |
| 🎵 **Musique** | Écouter les chansons du téléphone (liste, chanson précédente et suivante, mini-lecteur en bas de l'écran). Onglet **Spotify** : playlist choisie par le parent, avec lecture complète si un compte Premium est connecté. |
| 🎙️ **Enregistrement** | Enregistrer sa voix en voyant le niveau du son en direct, puis réécouter avec la forme d'onde qui suit la lecture. |
| 🎹 **Piano** | Un piano libre d'une octave, et un piano de couleurs pour jouer à **Simon** : répéter la suite de notes, qui s'allonge à chaque réussite. Trois vitesses (🐢 🐇 🐎), avec un record gardé pour chacune. À deux (👥) : 🔴 et 🔵 répètent la suite chacun leur tour, celui qui se trompe perd. |
| 🃏 **Memory** | Trouver les paires de cartes. Six niveaux à débloquer (2×2, 3×2, 4×3, 4×4, 5×4 et 6×6) : toutes les paires trouvées donnent une étoile et ouvrent le niveau suivant (🔒 tant qu'il est fermé). Compteur de coups. Bouton 👤 / 👥 pour jouer à deux, chacun son tour (🔴 contre 🔵) : une paire trouvée donne un point et on rejoue. |
| ⏱️ **Minuteur** | Compte à rebours avec durées rapides (1 min, 5 min, 10 min, 30 min, 1 h) et anneau qui se vide. Continue si l'on change d'activité. À la fin : alarme et annonce vocale. Cinq missions en images (🧸 ranger les jouets, 🦷 se brosser les dents, 👕 s'habiller, 📚 ranger les livres, 🍽️ mettre la table) lancent le minuteur avec la bonne durée. |
| 🔶 **Formes** | Toucher la forme demandée à voix haute. Six niveaux à débloquer : cinq bonnes réponses finissent le niveau, donnent une étoile et ouvrent le suivant. De 2 choix parmi cercle, carré et triangle jusqu'à 6 choix parmi dix formes, d'abord toutes de la même couleur, puis forme et couleur ensemble (« Touche le carré rouge »). Bouton 👤 / 👥 pour jouer à deux, chacun son tour, comme dans Nombre. |
| 🔍 **L'intrus** | Trouver l'image qui n'a rien à faire avec les autres. Consigne dite à voix haute. Six niveaux à débloquer : cinq bonnes réponses finissent le niveau, donnent une étoile et ouvrent le suivant. De 3 à 9 images, d'abord avec des familles très différentes (animaux, fruits, véhicules…), puis avec des familles proches (ferme / sauvage, fruit / légume, sucré / salé, musique / sport…). Bouton 👤 / 👥 pour jouer à deux, chacun son tour. |
| 🐍 **Snake** | Guider le serpent vers les pommes avec les flèches ou en glissant le doigt. Trois vitesses (lent, moyen, rapide). Le serpent traverse les bords ; on ne perd qu'en se mordant la queue. Six niveaux à finir (manger 3, 5, 8, 10, 12 puis 15 pommes) : un niveau fini donne une étoile, affiche un 🏁 et ouvre le suivant (🔒 tant qu'il est fermé). Mode ♾️ : la partie sans fin, avec le meilleur score gardé. |
| 🕐 **Date et heure** | Heure en chiffres et horloge à aiguilles, date du jour, saison et météo (Open-Meteo, selon la position ou Paris par défaut). Chaque élément est lu à voix haute quand on le touche. |
| 💨 **Bruits de pet** | Une case par bruit, et un bouton « 🎲 Au hasard ». |
| 📢 **Mégaphone** | Parler au micro et entendre sa voix changée en direct : normale, aiguë, grave, robot, écho ou mégaphone. Un casque évite les sifflements. |
| ❌ **Morpion** | Aligner trois symboles, à deux sur le même écran. |
| 🔴 **Puissance 4** | Aligner quatre jetons, à deux sur le même écran. |
| 🔤 **Alphabet** | Chaque case montre la majuscule en écriture bâton et la minuscule en cursive. Toucher une lettre : on entend la lettre, puis un mot qui commence par elle (« A comme avion »), et on voit son image. |
| 📖 **Lecture** | Apprendre à lire pas à pas : un parcours de 7 niveaux numérotés du plus facile au plus difficile (1 à 3 pour la GS, 4 à 7 pour le CP), chacun avec un aperçu de ce qu'on y lit : les voyelles, puis les syllabes, puis des mots simples, puis des mots avec « ou », « on », « ch »…, puis avec « ai », « eu », « gn », « ph »…, et enfin de petites phrases que la voix ne lit pas : il faut lire « Papa a un vélo. » pour toucher la bonne image. Pour les sons, l'enfant écoute d'abord six cartes (par exemple ma, mi, mo, la, li, lo), puis joue avec. La voix dit un son et l'enfant touche la bonne écriture, lit un mot et choisit son image, ou remet les syllabes dans l'ordre. Les syllabes sont en couleurs, les lettres muettes en gris. Une erreur est expliquée par la voix et la question revient plus tard, y compris aux parties suivantes. Chaque niveau donne de 1 à 3 ⭐. Le bouton « abc » change l'écriture : minuscules, MAJUSCULES ou cursive. |
| ✍️ **Tracer** | Suivre les lettres et les chiffres avec le doigt, capitales ou cursive. La lettre est lue à voix haute. Le chemin à suivre est montré trait par trait : rond vert numéroté au départ, flèches dans le sens du tracé, et une boule jaune qui parcourt le trait (bouton 👀 pour la revoir). Si le doigt part du mauvais endroit ou quitte le chemin, le trait devient rouge, s'efface, et le chemin est remontré. Quand la lettre est réussie, l'enfant passe lui-même à la lettre suivante. Les lettres déjà réussies gardent une coche verte. Les chemins sont dans `js/tracer-data.js`, généré par `tools/build-tracer.py` à partir de `tools/tracer-src/*.json` (les cursives sont calées sur la police Marelle). |
| 🧩 **Puzzle** | Remettre l'image en place : on touche deux morceaux pour les échanger. Quatre niveaux à débloquer : 2 × 2, 3 × 3, 4 × 4 puis 5 × 5 (réussir un puzzle d'un niveau ouvre le suivant, 🔒 tant qu'il est fermé). Huit images au choix ; une étoile par puzzle fini, et une coche ✅ sur les images déjà réussies dans le niveau. Le fond est un dégradé, pour que tous les morceaux soient différents. |
| 🗺️ **Labyrinthe** | Guider le poussin 🐣 jusqu'au drapeau 🏁. Six niveaux de plus en plus grands (4 × 4, 5 × 5, 6 × 6, 7 × 7, 9 × 9, 11 × 11), avec les flèches à l'écran, au clavier ou en glissant le doigt. Une sortie trouvée donne une étoile et ouvre le niveau suivant (🔒 tant qu'il est fermé). |
| 🌘 **Ombres** | Retrouver l'ombre noire qui correspond à l'image en couleur. Cinq bonnes réponses finissent une série et donnent une étoile (ronds 🟢⚪). À deux (👥) : chacun son tour, le premier à 5 points gagne. |
| 🐶 **Animaux** | Écouter le cri de chaque animal, ou deviner l'animal au cri. Sons libres de droits (voir `sounds/animaux/LICENCES.txt`). |
| 🟡 **Pac-Man** | Manger les étoiles du labyrinthe en évitant le fantôme, avec les flèches à l'écran, au clavier ou en glissant le doigt. Trois vies, version douce pour les petits. Six niveaux : de plus en plus de fantômes (un à trois), de plus en plus rapides ; un niveau fini donne une étoile et ouvre le suivant (🔒 tant qu'il est fermé). |
| 🐴 **Cheval** | Jeu de plateforme qui défile : le cheval mange carottes et foin, et saute les obstacles de CSO. Garder le doigt sur le bouton fait sauter plus loin. Six niveaux de plus en plus longs et rapides, chacun avec une ligne d'arrivée 🏁 : finir un niveau donne une étoile et ouvre le suivant (🔒 tant qu'il est fermé). Les obstacles sont très espacés au premier niveau, puis de plus en plus rapprochés. Mode ♾️ : la course sans fin, avec un record gardé. |
| 🔴 **Couleurs** | La voix demande une couleur : on touche la bonne case parmi quatre. Cinq bonnes réponses finissent une série et donnent une étoile (ronds 🟢⚪). À deux (👥) : chacun son tour, le premier à 5 points gagne. |
| 🌧️ **Bruits doux** | Bruit blanc, pluie, orage, vagues, vent ou feu de bois, fabriqués par l'appareil. Un seul son à la fois, avec un minuteur de sommeil de 15 min, 30 min ou 1 h. |
| 🎄 **Décore** | Une scène de Noël, de princesse, de l'espace, de la jungle ou de spectacle : on pose des autocollants, on les déplace, on les agrandit ou on les jette à la poubelle. 📷 Garder en dessin enregistre la scène dans Dessin. Bouton ✅ « J'ai fini » : la scène va dans la Galerie, avec une étoile la première fois pour chaque décor. |
| 🥁 **Rythmes** | Une boîte à rythmes avec huit gros boutons (grosse caisse, caisse claire, clochettes, clap, notes et cloche magique). Bouton 🪩 Danse pour faire danser l'écran au rythme de la musique, 🐢 🐇 🐎 pour changer la vitesse. |
| 🌌 **Étoiles** | Une carte du ciel à faire tourner du doigt, avec six modes au choix (menu en haut à droite) : 🌙 le ciel de ce soir (par défaut), 🌸 ☀️ 🍂 ❄️ le ciel du soir de chaque saison, ou 🌌 tout le ciel et ses 88 constellations. Dans les cinq premiers modes, seules les constellations connues et visibles à 22 h depuis l'endroit où l'on est sont montrées (une quinzaine), d'après la position de l'appareil (Paris sinon). La casserole de la Grande Ourse en doré et l'Étoile polaire (les pointillés montrent comment la trouver) : on touche une constellation pour l'entendre et la voir s'allumer, 🎲 pour en visiter une au hasard, 🎯 pour la chasse aux constellations (« Où est … ? », deux erreurs permises). On pince à deux doigts ou on utilise ➕ ➖ pour zoomer. |
| 🌍 **Globe** | La Terre vue de l'espace : on la fait tourner du doigt (et on pince pour zoomer). Les 177 pays sont nommés à l'appui : son nom est dit, son drapeau et son continent s'affichent. Bouton 🎯 « trouve le pays » : la voix demande un pays (France, Chine, Brésil, Égypte…), on le touche ; cinq bonnes réponses finissent une série et donnent une étoile (ronds 🟢⚪). Bouton 📍 pour revenir sur la France. On peut zoomer très près ; la Laponie 🎅 et la Corse 🏝️ ont leur repère. Bouton 🧳 : les endroits connus saisis dans le menu parent (Voyages) apparaissent sur le globe. |
| 🚀 **Le jardin des fusées** | Les 21 fusées célèbres (SpaceX, Ariane, navette, Saturn V, Starship…) debout côte à côte, à l'échelle, sur une pelouse, avec un enfant de 1,10 m, une voiture et une maison pour comparer. Toucher une fusée pour la voir de plus près, puis « Décollage ! ». Filtres par pays. |
| 🙌 **Défis** | Cinquante défis à faire sans écran, dits à voix haute : construire une tour, plier un avion, mettre la table, prêter un jouet, compter les chaises… Un seul bouton pour réussir, et la voix dit quoi faire. Avec une caméra : on fait le défi puis on touche 📷 pour prendre une photo du résultat ; elle s'affiche dans un cadre doré avec une étoile et va dans le dossier 🙌 Défis de la Galerie. Sans caméra : un sablier ⏳ et une barre qui se remplit pendant 30 secondes, puis le bouton vert ✅. L'appli ne change pas de défi toute seule : on touche ➡️ pour un autre défi. |
| 🦁 **Bestiaire** | 82 animaux en 7 familles (ferme, dinosaures, maison avec un chat bengal, mer, savane, étranges, créatures fantastiques), avec des photos ou des dessins. Toucher une photo pour l'entendre (et son cri, quand il existe) ; 🎯 Devine : retrouver l'animal demandé ; cinq bonnes réponses finissent une série et donnent une étoile (ronds 🟢⚪). |
| 🚗 **Voiture** | Pilotage d'une voiture télécommandée en Bluetooth : un gros bouton 🔌 pour la connecter (🟢 quand c'est fait), puis deux joysticks ronds (gaz à gauche, direction à droite), ou un seul joystick, au choix avec le bouton 🕹️. Plan B : 🛜 pour piloter en Wi-Fi. Sans Bluetooth sur l'appareil, seul le lien Wi-Fi reste. Le programme de la carte (nice!nano v2) et le schéma de câblage sont dans `tools/voiture-nrf52/`. |

## Menu parent

Ouvert avec le bouton 🔧, protégé par un **code à 4 chiffres** (créé au premier usage, jamais gardé en clair). En cas d'oubli, une question de calcul permet de le recréer.

- **Mode invité** : pour qu'un autre enfant joue. Il cache les dessins, photos, enregistrements, étoiles et niveaux de l'enfant, et la sauvegarde. Quand on quitte le mode invité, ce que l'invité a fait est effacé.
- **Accueil** : changer le titre de l'accueil, le prénom et l'avatar de l'enfant, la neige de décembre.
- **Tuiles** : cacher ou afficher chaque tuile, et ranger les tuiles par familles (🗂️ Ranger par familles).
- **Surprise de Noël** : la date de la surprise (25 décembre par défaut), le message vocal choisi parmi les enregistrements, le bouton voir maintenant pour la tester, et remettre la surprise.
- **Voyages** : ajouter les endroits connus (pays, régions, villes), déjà visités ou à visiter ; ils apparaissent sur le globe (bouton 🧳).
- **Statistiques** : nombre de lancements de chaque activité (depuis toujours et par jour sur 60 jours), camembert de la journée, remise à zéro.
- **Sons** : couper ou remettre les bruitages et la voix, choisir la voix des annonces.
- **Thème** : clair, sombre ou comme l'appareil.
- **Police** : trois cursives (Marelle, Dancing Script, Pacifico) ou trois normales (Andika, Comic Neue, Nunito). L'alphabet, le bloc-notes et le tracer gardent toujours la cursive Marelle.
- **Spotify** : se connecter ou se déconnecter, choisir la playlist.
- **Sauvegarde** : place utilisée, sauvegarder toutes les données dans un fichier et les restaurer.
- **Application** : version et date de construction, vérifier et installer une mise à jour, télécharger l'APK Android normal ou l'APK écran d'accueil (launcher), et choisir Mon coin comme écran d'accueil (bouton « Choisir Mon coin comme écran d'accueil »).
- **Sécurité** : changer le code.

## Données et vie privée

- Les dessins, photos, chansons et enregistrements sont gardés dans le navigateur de l'appareil (IndexedDB), les réglages dans le stockage local.
- Rien n'est envoyé sur un serveur, sauf la position approximative pour la météo (Open-Meteo ; la carte du ciel utilise aussi la position, mais le calcul reste sur l'appareil) et, si le parent la connecte, l'utilisation de Spotify.

## Lancer l'application

Aucune compilation : il suffit de servir le dossier avec un serveur web statique, par exemple :

```sh
bunx serve .
```

puis d'ouvrir `index.html` dans le navigateur. Pour les règles de développement (mise à jour du cache, ajout d'une tuile, etc.), voir [CLAUDE.md](CLAUDE.md).

## Projets et ressources open source

- **Raptorize** (licence MIT) : le cri du dinosaure. Voir `sounds/RAPTORIZE-LICENSE.txt`.
- **Marelle** (licence OFL 1.1) : la police d'écriture cursive, créée par le ministère de l'Éducation nationale (DNE) et publiée sur la [forge des communs numériques éducatifs](https://marelle.forge.apps.education.fr/) (présentation sur [Eduscol](https://eduscol.education.gouv.fr/6690/marelle-une-police-cursive-libre)). Voir `css/fonts/Marelle-LICENCE.txt`.
- **Dancing Script, Pacifico, Andika, Comic Neue, Nunito** (Google Fonts, licence OFL 1.1) : les polices au choix du menu parent. Licences dans `css/fonts/*-LICENCE.txt`.
- **Cris d'animaux** (Wikimedia Commons, licences CC BY-SA, CC BY, GFDL ou domaine public) : le chat, le chien, la vache, le canard, le cochon, le mouton, le cheval et le coq. Voir `sounds/animaux/LICENCES.txt`.
- **Constellations** (d3-celestial, Copyright (c) 2015 Olaf Frohn, licence BSD-3-Clause) : les tracés des 88 constellations, dans `data/constellations.js` (généré par `tools/build-constellations.js`). Licence dans `data/constellations-LICENCE.txt`.
- **Frontières des pays** (Natural Earth, domaine public) : `data/pays.js`, généré par `tools/build-pays.js`.
- **Photos et dessins d'animaux** (Wikimedia Commons et Pixabay, licences libres ; dessins des dinosaures et des créatures fantastiques générés avec Google Gemini) : le bestiaire. Auteurs et licences dans `images/bestiaire/LICENCES.txt`.
- **Coloriages** : les 120 dessins de `coloriages/` ont été créés avec ChatGPT (OpenAI) et Gemini (Google), puis nettoyés (noir et blanc, contours fermés pour le remplissage).
- **Fusées** : les 21 illustrations du jardin des fusées ont été créées avec Gemini (Google). Originaux dans `tools/fusees-brut/`, détourés et convertis en WebP (`images/fusees/`) par `tools/fusees-webp.py` (Python + Pillow).
- **photo-to-coloring-page** (licence MIT, Jack Ships) : trace les contours d'une photo pour en faire un coloriage. Copie dans `js/vendor/photo-to-coloring-page.js`, licence en tête du fichier.
- **Bruit blanc** : aucun fichier, les bruits d'ambiance (pluie, orage, vagues, vent, feu) sont fabriqués par le navigateur.
- **Bun** : outil de développement pour le script de mise à jour du cache (`tools/update-cache.js`). Il n'est pas nécessaire pour utiliser l'application.

## Licence

GPL-3.0 (voir [LICENSE](LICENSE)).

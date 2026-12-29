# Mon coin magique — consignes pour Claude

Appli web statique en français pour enfants (PWA + APK TWA via PWABuilder). Pas de build : des `<script>` classiques dans `index.html`, un espace global `window.KA`, et un service worker `sw.js` qui garde l'appli hors ligne.

## Public visé

- L'utilisateur de base est un enfant de 3 à 10 ans qui ne sait pas forcément lire.
- Boutons gros et très visuels : l'icône (emoji, image) porte le sens, le texte n'est qu'un complément.
- Éviter toute action qui demande de lire pour être comprise ; préférer les images, les couleurs et la voix (`data-say`).

## Appareils visés (prérequis)

L'appli doit marcher sur ces deux appareils :

- un baladeur MP3 Android : écran de 4 pouces, micro et haut-parleur, **pas de caméra** ;
- une tablette Android avec caméra.

Donc :

- Aucune fonction ne doit dépendre de la caméra. Un bouton photo n'est affiché que si `await KA.hasCamera()` est vrai (voir `js/core.js`) ; la photo reste un bonus.
- Chaque écran doit tenir sur 4 pouces (environ 320 × 530 px CSS en vertical) sans que les boutons utiles sortent de l'écran.
- Un message d'erreur est toujours dit à voix haute (`KA.speak`), jamais seulement écrit.

## Objectifs éducatifs (prérequis à chaque action)

Les quatre objectifs :

- **LIRE** : lire, compter, rester curieuse ;
- **FINIR** : finir ce qu'elle commence (récompenser la fin d'une activité plutôt que chaque clic) ;
- **ENSEMBLE** : bien vivre avec les autres (jeux à deux, chacun son tour) ;
- **MAINS** : fabriquer des choses de ses mains (défis hors écran).

Avant chaque action sur l'appli (ajout, modification, retrait, réglage), et pas seulement avant un ajout :

1. Dire quel objectif l'action sert. Si elle n'en sert aucun (simple correction, entretien), le dire aussi.
2. Vérifier qu'elle n'en abîme aucun : pas d'étoile à chaque clic, pas de fonction qui pousse à rester seule devant l'écran, pas de texte à lire pour comprendre.
3. Si l'action va contre un objectif, s'arrêter et le signaler à l'utilisateur avant de coder.
4. Dans la consigne donnée à un sous-agent, rappeler l'objectif servi.
5. Dans la réponse à l'utilisateur, nommer l'objectif servi par ce qui a été livré.

## Carte du dépôt

`CARTOGRAPHIE.md` décrit où est le code : arborescence, socle commun, un tableau des écrans (fichiers, stockage, objectifs servis), les modèles à réutiliser. La lire avant de chercher dans le code, et la mettre à jour dans le même commit quand un écran est ajouté ou retiré, quand une clé de stockage change ou quand un écran sert un nouvel objectif.

## Travail avec des agents

- Pour chaque tâche demandée par l'utilisateur, déléguer le travail à des sous-agents (outil Agent) avec `model: "haiku"` et `effort: "medium"`.
- Donner à chaque agent une consigne complète et autonome (fichiers concernés, but, règles de ce fichier à respecter), puis vérifier son résultat avant de répondre à l'utilisateur.
- Les tâches indépendantes peuvent être confiées à plusieurs agents en parallèle.

## Mise à jour avant chaque commit

Le téléphone (APK) et les navigateurs gardent une copie en cache. Pour que les changements arrivent, chaque commit doit contenir les fichiers générés à jour. Procédure :

1. Faire toutes les modifications de code.
2. Vérifier la syntaxe des JS modifiés : `bun build --no-bundle js/<fichier>.js >/dev/null && echo ok`.
3. Lancer `bun tools/update-cache.js` **après la dernière modification** (Node n'est pas installé, utiliser bun). Ce script :
   - calcule un numéro de version à partir du contenu de tous les fichiers ;
   - écrit `version.json` ;
   - met à jour dans `index.html` les balises `app-version` et `app-built` (date et heure locales, « AAAA-MM-JJ HH:MM ») ;
   - ajoute un `?v=<hash>` à chaque `<script src>` et `<link href>` de `js/` et `css/` ;
   - met à jour `CACHE` et la liste `SHELL` dans `sw.js` (tous les fichiers de type `.html .js .css .json .ttf .woff2 .png .jpg .webp .mp3 .ogg .svg`).
4. Ne jamais modifier à la main `version.json`, les `?v=`, `CACHE` ou le bloc `SHELL` : le script s'en charge.
5. Commiter ensemble le code et les fichiers générés : `index.html`, `sw.js`, `version.json`.
6. Ne pas committer ni pousser sans demande explicite de l'utilisateur.
7. Avant chaque commit, décider si `README.md` doit être mis à jour (nouvelle fonctionnalité, jeu ajouté ou retiré, changement visible dans la liste des fonctions, procédure modifiée). Si oui, le mettre à jour dans le même commit. Si le changement est purement interne (correction, réglage, texte d'un mot), ne pas toucher au README.

## Branches Git

- Par défaut, on ne crée pas de branche : on commit directement sur `main`, sauf si l'utilisateur demande autre chose.

Si on modifie quelque chose après le script, relancer le script avant le commit, sinon le cache et `version.json` ne correspondent plus au code.

## Ajouter un fichier JS

- Créer `js/<nom>.js` avec un IIFE `(function () { "use strict"; const KA = window.KA; ... })();`.
- Ajouter la balise `<script src="js/<nom>.js"></script>` dans `index.html`, **avant** `js/main.js` et après les fichiers dont il dépend. Le `?v=` est ajouté par le script de mise à jour.
- Un panneau s'enregistre avec `KA.panels.<nom> = { init(root), enter?(), leave?() }`. `main.js` appelle `init` avec `#screen-<nom>`.

## Ajouter une tuile d'accueil

1. Dans `index.html`, une section `<section id="screen-<nom>" class="screen">` avec une barre `header.bar` et `data-back`.
2. Dans la `nav.tiles` : `<button class="tile t-<nom>" data-open="<nom>" data-say="..." aria-label="..."><span class="tile-ico">…</span><span class="tile-label">…</span></button>`.
3. Dans `css/style.css`, une couleur `.t-<nom> { background: #…; }`.
4. Les statistiques de lancement et la case du menu parent sont automatiques.

## Composants communs

- Croix de direction (jeux) : mettre une boîte vide `<div class="dpad"></div>` dans l'écran, puis appeler `KA.pad(root, onDir, { swipe: plateau })` (voir `js/pad.js`). `onDir` reçoit `"up"`, `"down"`, `"left"` ou `"right"`. Le composant gère les boutons, les flèches du clavier (seulement quand l'écran est affiché) et le glissement du doigt : ne pas refaire ces gestionnaires dans le jeu.
- Plateau qui doit tenir à l'écran : l'envelopper dans `<div class="fit">…</div>` et le dimensionner avec `min(100cqw, 100cqh)` (voir `.fit` dans `css/style.css`).

## Autres fichiers

- Un nouveau type de fichier (par exemple `.wav`) doit être ajouté à `EXT` dans `tools/update-cache.js`, sinon il n'est pas mis hors ligne.
- Les sons sont dans `sounds/` (`raptor-sound.*`, `farts/*.mp3`, `animaux/*`).

## Vérification

- Dans un navigateur, recharger la page et vérifier le comportement. Les tests se font avec un clic réel (événements souris), pas seulement `element.click()`.
- Sur l'APK, il faut pousser puis appuyer sur « Mettre à jour l'appli » (menu parent ou bouton « 🔄 Mise à jour » sur l'accueil).

## Langue et style

- Textes de l'appli, commentaires et messages à l'utilisateur en français.
- Les textes visibles par les enfants restent simples et courts.
- Les variables et fonctions du code sont en anglais ou en français selon le fichier existant ; suivre le fichier.

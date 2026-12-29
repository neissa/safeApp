/* Panneau galerie : photos du téléphone, prise de photo avec la caméra si l'appareil le permet.
   Les photos les plus récentes sont affichées en premier. Vue en grand : flèches, glisser du doigt,
   diaporama, et bouton ✏️ pour décorer la photo dans le dessin.
   Deux dossiers : « photos » (les photos normales) et « defis » (les photos des défis, dans un cadre doré).
   Le choix des dossiers n'apparaît que s'il existe au moins une photo de défi. */
(function () {
  "use strict";

  const KA = window.KA;
  const SLIDE_MS = 4000; // durée d'une photo dans le diaporama
  const SWIPE_PX = 50; // distance minimale du doigt pour changer de photo
  let root, grid, empty, fileInput, cameraInput, camBox, video, shotBtn;
  let viewer, viewerImg, viewerPrev, viewerNext, viewerDel, slideBtn, folders;
  let stream = null;
  let urls = []; // URLs des vignettes, à libérer au prochain affichage
  let folder = "photos"; // dossier affiché : "photos" ou "defis"
  let photos = []; // photos du dossier affiché, la plus récente en premier
  let index = -1; // position de la photo ouverte en grand (-1 : aucune)
  let viewerUrl = null; // URL de la photo ouverte en grand
  let slideTimer = null;
  let swipe = null; // geste du doigt en cours : { id, x }

  // Affiche le dossier choisi ; une photo de défi (champ defi) n'est que dans le dossier « defis »
  async function render() {
    const all = (await KA.db.list("photo")).slice().reverse(); // les plus récentes d'abord
    const defis = all.filter((p) => p.defi);
    folders.hidden = defis.length === 0;
    if (!defis.length) folder = "photos"; // plus de photo de défi : le dossier « defis » n'existe plus
    photos = folder === "defis" ? defis : all.filter((p) => !p.defi);
    folders.querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.folder === folder));
    urls.forEach((u) => URL.revokeObjectURL(u));
    urls = [];
    grid.innerHTML = "";
    empty.hidden = photos.length > 0;
    slideBtn.hidden = photos.length < 2;
    photos.forEach((p, i) => {
      const url = URL.createObjectURL(p.blob);
      urls.push(url);
      const img = document.createElement("img");
      img.src = url;
      img.alt = "";
      img.loading = "lazy";
      img.classList.toggle("photo-frame", folder === "defis");
      img.addEventListener("click", () => openViewer(i));
      grid.appendChild(img);
    });
  }

  function current() {
    return index >= 0 ? photos[index] : null;
  }

  // ---------- Vue en grand ----------
  // Affiche la photo n° i de la galerie, avec un fondu, et montre ou masque les flèches
  function showAt(i) {
    if (i < 0 || i >= photos.length) return;
    index = i;
    if (viewerUrl) URL.revokeObjectURL(viewerUrl);
    viewerUrl = URL.createObjectURL(photos[i].blob);
    viewerImg.classList.toggle("photo-frame", folder === "defis");
    viewerImg.classList.remove("fade");
    void viewerImg.offsetWidth; // relance le fondu
    viewerImg.classList.add("fade");
    viewerImg.src = viewerUrl;
    viewerPrev.hidden = i <= 0;
    viewerNext.hidden = i >= photos.length - 1;
  }

  function openViewer(i) {
    viewer.hidden = false;
    showAt(i);
  }

  function closeViewer() {
    stopSlideshow();
    viewer.hidden = true;
    viewerImg.removeAttribute("src");
    if (viewerUrl) URL.revokeObjectURL(viewerUrl);
    viewerUrl = null;
    index = -1;
  }

  // Photo précédente (-1) ou suivante (+1), sans boucler ; un geste manuel arrête le diaporama
  function go(delta) {
    stopSlideshow();
    if (index < 0) return;
    showAt(index + delta);
  }

  // ---------- Diaporama ----------
  function startSlideshow() {
    if (photos.length < 2) return;
    KA.speak("Diaporama");
    openViewer(0);
    stopSlideshow();
    slideTimer = setInterval(() => showAt((index + 1) % photos.length), SLIDE_MS);
  }

  function stopSlideshow() {
    clearInterval(slideTimer);
    slideTimer = null;
  }

  // ---------- Glisser du doigt dans la vue en grand ----------
  function onSwipeEnd(e) {
    if (!swipe || swipe.id !== e.pointerId) return;
    const dx = e.clientX - swipe.x;
    swipe = null;
    if (Math.abs(dx) < SWIPE_PX) return;
    go(dx < 0 ? 1 : -1); // glisser vers la gauche : photo suivante
  }

  async function deleteViewing() {
    const p = current();
    if (!p) return;
    await KA.db.del(p.id);
    closeViewer();
    KA.speak("Photo effacée");
    render();
  }

  // Ouvre un nouveau dessin avec la photo affichée (la photo d'origine ne change pas)
  function decorate() {
    const p = current();
    if (!p) return;
    stopSlideshow();
    KA.speak("Décorer");
    KA.draw.openImage(p.blob);
  }

  // ---------- Prise de photo ----------
  async function importFiles(files) {
    for (const f of Array.from(files)) {
      await KA.db.put({ id: KA.db.newId("photo"), kind: "photo", createdAt: Date.now(), name: f.name, blob: f });
    }
    fileInput.value = "";
    cameraInput.value = "";
    folder = "photos"; // les photos ajoutées vont dans « photos »
    render();
  }

  async function openCamera() {
    const canLive = navigator.mediaDevices && navigator.mediaDevices.getUserMedia;
    if (!canLive) {
      cameraInput.click(); // repli : appareil photo natif
      return;
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      video.srcObject = stream;
      camBox.hidden = false;
    } catch (err) {
      KA.speak("Je ne peux pas utiliser la caméra");
      cameraInput.click();
    }
  }

  function stopCamera() {
    if (stream) stream.getTracks().forEach((t) => t.stop());
    stream = null;
    video.srcObject = null;
    camBox.hidden = true;
  }

  async function takeShot() {
    if (!stream || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);
    const blob = await new Promise((res) => canvas.toBlob(res, "image/jpeg", 0.9));
    if (!blob) return;
    camBox.classList.remove("flash");
    void camBox.offsetWidth; // relance l'animation
    camBox.classList.add("flash");
    await KA.db.put({ id: KA.db.newId("photo"), kind: "photo", createdAt: Date.now(), name: "photo.jpg", blob });
    KA.speak("Clic !");
    folder = "photos"; // la photo prise va dans « photos »
    render();
  }

  KA.panels.gallery = {
    init(r) {
      root = r;
      grid = root.querySelector("#gallery-grid");
      empty = root.querySelector("#gallery-empty");
      fileInput = root.querySelector("#photo-file");
      cameraInput = root.querySelector("#camera-file");
      camBox = root.querySelector("#cam-box");
      video = root.querySelector("#cam-video");
      shotBtn = root.querySelector("#cam-shot");
      viewer = root.querySelector("#viewer");
      viewerImg = root.querySelector("#viewer-img");
      viewerPrev = root.querySelector("#viewer-prev");
      viewerNext = root.querySelector("#viewer-next");
      viewerDel = root.querySelector("#viewer-del");
      slideBtn = root.querySelector("#gallery-slideshow");
      folders = root.querySelector("#gallery-folders");

      folders.querySelectorAll(".seg-btn").forEach((b) => {
        b.addEventListener("click", () => {
          KA.speak(b.dataset.say); // pas de lecture automatique de data-say sur ces boutons
          folder = b.dataset.folder;
          render();
        });
      });
      const camOpen = root.querySelector("#cam-open");
      camOpen.addEventListener("click", openCamera);
      KA.hasCamera().then((ok) => (camOpen.hidden = !ok)); // pas de caméra : on cache le bouton
      root.querySelector("#photo-pick").addEventListener("click", () => fileInput.click());
      fileInput.addEventListener("change", () => importFiles(fileInput.files));
      cameraInput.addEventListener("change", () => importFiles(cameraInput.files));
      shotBtn.addEventListener("click", takeShot);
      root.querySelector("#cam-close").addEventListener("click", stopCamera);
      slideBtn.addEventListener("click", startSlideshow);
      root.querySelector("#viewer-close").addEventListener("click", closeViewer);
      root.querySelector("#viewer-decorate").addEventListener("click", decorate);
      viewerDel.addEventListener("click", () => KA.armed(viewerDel, deleteViewing));
      viewerPrev.addEventListener("click", () => go(-1));
      viewerNext.addEventListener("click", () => go(1));
      // Un appui sur la photo arrête le diaporama
      viewerImg.addEventListener("click", stopSlideshow);
      viewer.addEventListener("pointerdown", (e) => {
        swipe = { id: e.pointerId, x: e.clientX };
      });
      viewer.addEventListener("pointerup", onSwipeEnd);
      viewer.addEventListener("pointercancel", () => {
        swipe = null;
      });
    },
    enter() {
      folder = "photos"; // à l'entrée, toujours le dossier « photos »
      render();
    },
    leave() {
      stopCamera();
      stopSlideshow();
      closeViewer();
    },
  };
})();

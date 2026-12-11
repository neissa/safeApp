// Télécharge les photos du bestiaire (Wikimedia Commons, via Wikipédia en français)
// et écrit images/bestiaire/LICENCES.txt. Usage : bun tools/build-bestiaire.js
// Un animal sans photo libre utilisable est signalé « ICO » : js/bestiaire.js affiche alors son emoji.
// Les titres d'articles sont essayés dans l'ordre ; la première photo sous licence libre est gardée.
import { mkdir, writeFile, stat } from "node:fs/promises";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..");
const OUT = join(ROOT, "images", "bestiaire");
const UA = "MonCoinMagique/1.0 (application éducative hors ligne)";
// Wikimedia ne fait des vignettes qu'à des largeurs « standard » (500, 330, 250…) ; on descend si la photo dépasse 60 Ko
const WIDTHS = [500, 330, 250];
const MAX_BYTES = 60 * 1024;
const MIN_BYTES = 5 * 1024;
const DELAY = 1000; // Wikimedia limite le débit : une requête par seconde

// id -> titres d'articles fr.wikipedia à essayer (ordre de préférence)
// Champ optionnel `file` : nom exact d'un fichier Commons (sans « File: ») pris à la place des titres
const ANIMALS = [
  // Ferme
  { id: "vache", titles: ["Vache"] },
  { id: "cochon", titles: ["Cochon"] },
  { id: "mouton", titles: ["Mouton (animal)", "Mouton"] },
  { id: "chevre", titles: ["Chèvre (animal)", "Chèvre"] },
  { id: "poule", file: "Hen 0001.jpg", titles: ["Poule domestique", "Poule"] },
  { id: "coq", file: "Gallus gallus domesticus (male).jpg", titles: ["Coq domestique", "Coq"] },
  { id: "canard", titles: ["Canard domestique", "Canard colvert"] }, // photo Pixabay ajoutée à la main (ligne déjà dans LICENCES.txt)
  { id: "cheval", titles: ["Cheval"] },
  { id: "ane", titles: ["Âne", "Âne domestique"] },
  { id: "lapin", titles: ["Lapin domestique", "Lapin"] },
  { id: "oie", titles: ["Oie domestique", "Oie"] },
  { id: "dindon", file: "Meleagris gallopavo domesticus.001 - Avon Valley.jpg", titles: ["Dindon", "Dinde"] },
  // Dinosaures (reconstitutions libres ; sinon emoji)
  { id: "tyrannosaure", titles: ["Tyrannosaurus"] },
  { id: "triceratops", titles: ["Tricératops", "Triceratops"] },
  { id: "diplodocus", titles: ["Diplodocus"] },
  { id: "stegosaure", titles: ["Stégosaurus", "Stegosaurus"] },
  { id: "velociraptor", titles: ["Vélociraptor", "Velociraptor"] },
  { id: "pterodactyle", titles: ["Ptérodactyle", "Pterodactylus"] },
  { id: "ankylosaure", titles: ["Ankylosaurus"] },
  { id: "spinosaure", titles: ["Spinosaurus", "Spinosaure"] },
  { id: "parasaurolophus", titles: ["Parasaurolophus"] },
  { id: "mosasaure", titles: ["Mosasaurus", "Mosasaure"] },
  // Animaux de la maison
  { id: "chat", titles: ["Chat"] }, // photo Pixabay ajoutée à la main (ligne déjà dans LICENCES.txt)
  { id: "chat-bengal", titles: ["Bengal (chat)"] },
  { id: "chien", file: "Golden Retriever Hund Dog.JPG", titles: ["Chien"] },
  { id: "hamster", file: "European hamster in Vienna.jpg", titles: ["Hamster"] },
  { id: "cochon-d-inde", titles: ["Cochon d'Inde", "Cavia"] },
  { id: "lapin-nain", file: "Netherlandwarf.jpg", titles: ["Lapin nain", "Lapin"] },
  { id: "poisson-rouge", titles: ["Poisson rouge", "Carassius auratus"] },
  { id: "perruche", titles: ["Perruche ondulée", "Perruche"] },
  { id: "tortue", titles: ["Tortue d'eau douce", "Tortue"] },
  { id: "furet", titles: ["Furet"] }, // photo Pixabay ajoutée à la main (ligne déjà dans LICENCES.txt)
  { id: "chinchilla", titles: ["Chinchilla"] },
  // Mer
  { id: "dauphin", titles: ["Dauphin"] },
  { id: "baleine-bleue", titles: ["Baleine bleue"] },
  { id: "requin-blanc", titles: ["Grand requin blanc", "Requin blanc"] },
  { id: "pieuvre", titles: ["Pieuvre commune", "Pieuvre"] }, // photo Pixabay ajoutée à la main (ligne déjà dans LICENCES.txt)
  { id: "tortue-marine", titles: ["Tortue marine"] },
  { id: "meduse", titles: ["Méduse"] }, // photo Pixabay ajoutée à la main (ligne déjà dans LICENCES.txt)
  { id: "hippocampe", titles: ["Hippocampe"] }, // photo Pixabay ajoutée à la main (ligne déjà dans LICENCES.txt)
  { id: "poisson-clown", file: "Amphiprion ocellaris (Clown anemonefish) by Nick Hobgood.jpg", titles: ["Poisson-clown"] },
  { id: "orque", titles: ["Épaulard", "Orque"] },
  { id: "phoque", titles: ["Phoque"] },
  { id: "etoile-de-mer", titles: ["Étoile de mer"] }, // photo Pixabay ajoutée à la main (ligne déjà dans LICENCES.txt)
  { id: "raie-manta", titles: ["Raie manta", "Raie mante"] }, // photo Pixabay ajoutée à la main (ligne déjà dans LICENCES.txt)
  // Savane
  { id: "lion", titles: ["Lion"] },
  { id: "elephant", titles: ["Éléphant d'Afrique", "Éléphant"] },
  { id: "girafe", titles: ["Girafe"] },
  { id: "zebre", titles: ["Zèbre"] },
  { id: "hippopotame", titles: ["Hippopotame"] },
  { id: "rhinoceros", titles: ["Rhinocéros"] },
  { id: "guepard", titles: ["Guépard"] },
  { id: "gnou", titles: ["Gnou"] },
  { id: "autruche", file: "Afrikanischer Strauss Portrait.jpg", titles: ["Autruche"] },
  { id: "suricate", titles: ["Suricate"] },
  { id: "phacochere", titles: ["Phacochère"] },
  { id: "hyene", titles: ["Hyène rayée", "Hyène"] },
  // Animaux étranges
  { id: "ornithorynque", titles: ["Ornithorynque"] },
  { id: "axolotl", titles: ["Axolotl"] },
  { id: "pangolin", file: "Tree pangolin (Phataginus tricuspis) Nyamebe Bepo 5.jpg", titles: ["Pangolin"] },
  { id: "tatou", titles: ["Tatou"] },
  { id: "okapi", titles: ["Okapi"] }, // photo Pixabay ajoutée à la main (ligne déjà dans LICENCES.txt)
  { id: "aye-aye", titles: ["Aye-aye"] },
  { id: "narval", file: "Pod Monodon monoceros.jpg", titles: ["Narval"] },
  { id: "tardigrade", titles: ["Tardigrade"] },
  { id: "paresseux", titles: ["Paresseux"] },
  { id: "nasique", titles: ["Nasique"] }, // photo Pixabay ajoutée à la main (ligne déjà dans LICENCES.txt)
  { id: "poisson-lune", titles: ["Môle (poisson)", "Poisson-lune"] },
  { id: "dragon-de-komodo", titles: ["Varan de Komodo", "Dragon de Komodo"] }, // photo Pixabay ajoutée à la main (ligne déjà dans LICENCES.txt)
  { id: "fourmilier", titles: ["Tamanoir", "Fourmilier"] },
  { id: "poulpe-dumbo", titles: ["Grimpoteuthis", "Poulpe dumbo"] },
  // Créatures fantastiques (légendes)
  { id: "licorne", titles: ["Licorne"] },
  { id: "dragon", titles: ["Dragon"] },
  { id: "phenix", titles: ["Phénix (mythologie)", "Phénix"] },
  { id: "sirene", titles: ["Sirène (mythologie)", "Sirène"] },
  { id: "pegase", titles: ["Pégase"] },
  { id: "griffon", titles: ["Griffon (animal fabuleux)", "Griffon"] },
  { id: "yeti", titles: ["Yéti"] },
  { id: "kraken", titles: ["Kraken"] },
  { id: "hippogriffe", titles: ["Hippogriffe"] },
  { id: "fee", titles: ["Fée"] },
  { id: "loch-ness", titles: ["Monstre du Loch Ness"] },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url) {
  for (let essai = 0; essai < 4; essai++) {
    const res = await fetch(url, { signal: AbortSignal.timeout(30000), headers: { "User-Agent": UA, Accept: "application/json" } }).catch(() => null);
    if (!res) {
      await sleep(3000); // délai dépassé ou coupure réseau : on réessaie
      continue;
    }
    if (res.status === 429) {
      await sleep(8000 * (essai + 1)); // trop de requêtes : on attend plus longtemps
      continue;
    }
    if (!res.ok) return null;
    return res.json();
  }
  return null;
}

async function getBytes(url) {
  for (let essai = 0; essai < 4; essai++) {
    const res = await fetch(url, { signal: AbortSignal.timeout(30000), headers: { "User-Agent": UA } }).catch(() => null);
    if (!res) {
      await sleep(3000); // délai dépassé ou coupure réseau : on réessaie
      continue;
    }
    if (res.status === 429) {
      await sleep(8000 * (essai + 1)); // trop de requêtes : on attend plus longtemps
      continue;
    }
    if (!res.ok) return null;
    return new Uint8Array(await res.arrayBuffer());
  }
  return null;
}

const stripHtml = (s) =>
  String(s || "")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();

// Nom de fichier Commons à partir de l'URL de l'image (les URL « thumb » ont le nom en avant-dernier segment)
function fileNameOf(url) {
  const clean = url.split("?")[0];
  const parts = clean.split("/");
  const name = clean.includes("/thumb/") ? parts[parts.length - 2] : parts[parts.length - 1];
  return decodeURIComponent(name);
}

// Licence libre : CC0, domaine public, GFDL, CC BY ou CC BY-SA (pas NC, pas ND)
function licenceLibre(lic) {
  if (/NC|ND/.test(lic)) return false;
  return /CC0|Public domain|PD-|GFDL|GNU Free|CC BY/i.test(lic);
}

// Images qui ne montrent pas l'animal (cartes, logos, blasons…)
const EXCLUES = /map|carte|range|logo|flag|blason|coat|drapeau|signature|stamp|timbre|icon|symbol|svg/i;

async function licence(fileName) {
  const titre = "File:" + fileName;
  const q = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(titre)}&prop=imageinfo&iiprop=extmetadata&format=json`;
  const j = await getJson(q);
  const page = j && j.query && j.query.pages && Object.values(j.query.pages)[0];
  const info = page && page.imageinfo && page.imageinfo[0];
  if (!info) return null;
  const m = info.extmetadata || {};
  return {
    artiste: stripHtml(m.Artist && m.Artist.value).slice(0, 120) || "auteur inconnu",
    licence: (m.LicenseShortName && m.LicenseShortName.value) || "",
    page: "https://commons.wikimedia.org/wiki/" + encodeURIComponent(titre).replace(/%20/g, "_"),
  };
}

// URL d'une vignette de largeur w (les URL « thumb » de Wikimedia sont construites à partir du fichier d'origine)
function vignette(src, w) {
  const u = src.split("?")[0];
  if (u.includes("/thumb/")) return u.replace(/\/\d+px-([^/]+)$/, `/${w}px-$1`);
  const m = u.match(/^(.*\/wikipedia\/[^/]+)\/([0-9a-f])\/([0-9a-f]{2})\/(.+)$/);
  if (!m) return null;
  return `${m[1]}/thumb/${m[2]}/${m[3]}/${m[4]}/${w}px-${m[4]}`;
}

// Essaie les tailles une à une (la plus grande d'abord) ; renvoie les octets si la photo tient dans 60 Ko
async function telecharger(src, largeurOriginale) {
  for (const w of WIDTHS) {
    if (largeurOriginale && largeurOriginale <= w && w !== WIDTHS[0]) continue;
    const url = largeurOriginale && largeurOriginale <= WIDTHS[0] ? src.split("?")[0] : vignette(src, w);
    if (!url) return null;
    const bytes = await getBytes(url);
    await sleep(DELAY);
    if (!bytes || bytes.length < MIN_BYTES) return null;
    if (bytes.length <= MAX_BYTES) return bytes;
    // trop lourd : on essaie une taille plus petite
  }
  return null;
}

// Fichier Commons désigné (champ `file`) : même contrôle de licence et même téléchargement que pour un article
async function chercherFichier(nom) {
  const j = await getJson(`https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent("File:" + nom)}&prop=imageinfo&iiprop=url|size&format=json`);
  await sleep(DELAY);
  const info = j && j.query && j.query.pages && Object.values(j.query.pages)[0].imageinfo && Object.values(j.query.pages)[0].imageinfo[0];
  if (!info) return null;
  const ext = info.url.split("?")[0].split(".").pop().toLowerCase();
  if (!["jpg", "jpeg", "png"].includes(ext)) return null;
  const lic = await licence(nom);
  await sleep(DELAY);
  if (!lic || !licenceLibre(lic.licence)) return null;
  const bytes = await telecharger(info.url, info.width || 0);
  if (!bytes) return null;
  return { bytes, ext: ext === "png" ? "png" : "jpg", lic, titre: nom, nom };
}

async function chercher(animal) {
  if (animal.file) return chercherFichier(animal.file);
  for (const titre of animal.titles || []) {
    const s = await getJson(`https://fr.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(titre.replace(/ /g, "_"))}`);
    await sleep(DELAY);
    const img = s && s.originalimage;
    if (!img || !img.source) continue;
    const ext = img.source.split("?")[0].split(".").pop().toLowerCase();
    if (!["jpg", "jpeg", "png"].includes(ext)) continue;
    const nom = fileNameOf(img.source);
    if (EXCLUES.test(nom)) continue;
    const lic = await licence(nom);
    await sleep(DELAY);
    if (!lic || !licenceLibre(lic.licence)) continue;
    const bytes = await telecharger(img.source, img.width || 0);
    if (!bytes) continue;
    const extFinal = ext === "png" ? "png" : "jpg";
    return { bytes, ext: extFinal, lic, titre, nom };
  }
  return null;
}

const EN_TETE = [
  "Photos du bestiaire (dossier images/bestiaire/)",
  "Source : Wikimedia Commons (https://commons.wikimedia.org), via les articles de Wikipédia en français.",
  "Chaque photo garde la licence indiquée ci-dessous. Les licences CC BY et CC BY-SA demandent",
  "d'indiquer l'auteur et la source, ce que fait ce fichier. Une ligne par photo :",
  "fichier — auteur — licence — URL de la page du fichier",
  "",
];

// Relance possible : une photo déjà téléchargée (et sa ligne de licence) n'est pas refaite
async function main() {
  await mkdir(OUT, { recursive: true });
  const lignesDeja = new Map();
  const ancien = Bun.file(join(OUT, "LICENCES.txt"));
  if (await ancien.exists()) {
    for (const l of (await ancien.text()).split("\n")) {
      const m = l.match(/^([^ ]+\.(?:jpg|png)) — /);
      if (m) lignesDeja.set(m[1], l);
    }
  }
  const resume = [];
  for (const animal of ANIMALS) {
    const existant = ["jpg", "png"].map((e) => `${animal.id}.${e}`).find((f) => lignesDeja.has(f));
    if (existant) {
      resume.push(`${animal.id} OK (déjà là)`);
      continue;
    }
    const r = await chercher(animal);
    if (!r) {
      resume.push(`${animal.id} ICO`);
      console.log(`${animal.id} : pas de photo libre, emoji de secours`);
    } else {
      const fichier = `${animal.id}.${r.ext}`;
      await writeFile(join(OUT, fichier), r.bytes);
      lignesDeja.set(fichier, `${fichier} — ${r.lic.artiste} — ${r.lic.licence} — ${r.lic.page}`);
      resume.push(`${animal.id} OK ${Math.round(r.bytes.length / 1024)}K`);
      console.log(`${animal.id} : ${fichier} (${Math.round(r.bytes.length / 1024)} Ko, ${r.lic.licence})`);
    }
    // on écrit à chaque animal : si le script s'arrête, on repart de là
    const lignes = [...EN_TETE, ...[...lignesDeja.values()].sort()];
    await writeFile(join(OUT, "LICENCES.txt"), lignes.join("\n") + "\n");
  }
  console.log("\nRésumé :");
  console.log(resume.join("\n"));
}

main();

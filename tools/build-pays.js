// Produit data/pays.js (contours des pays pour le globe, script qui remplit KA.data.pays ; fetch est bloqué en file://)
// à partir de Natural Earth
// (domaine public), échelle 1:110m. Pour chaque pays : nom en français, code ISO alpha-2,
// continent en français, et polygones (anneaux de [lon, lat] arrondis à 0,1°).
// Usage : bun tools/build-pays.js [fichier.geojson local]
//   sans argument, le fichier est téléchargé depuis le dépôt Natural Earth.
const fs = require("fs");
const path = require("path");

const SOURCE_URL =
  "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson";
const OUT = path.join(__dirname, "..", "data", "pays.js");

const CONTINENT = {
  Europe: "Europe",
  Africa: "Afrique",
  Asia: "Asie",
  "North America": "Amérique du Nord",
  "South America": "Amérique du Sud",
  Oceania: "Océanie",
  Antarctica: "Antarctique",
  "Seven seas (open ocean)": "Océans",
};

// Noms plus courts pour les enfants, quand le nom français Natural Earth est trop long.
const NOM = {
  "République populaire de Chine": "Chine",
};

const r1 = (v) => Math.round(v * 10) / 10;

// Un anneau arrondi, sans doublons consécutifs, fermé implicitement (le dernier point n'est pas répété).
function ring(coords) {
  const out = [];
  for (const [lon, lat] of coords) {
    const p = [r1(lon), r1(lat)];
    const last = out[out.length - 1];
    if (!last || last[0] !== p[0] || last[1] !== p[1]) out.push(p);
  }
  if (out.length > 1) {
    const a = out[0], b = out[out.length - 1];
    if (a[0] === b[0] && a[1] === b[1]) out.pop();
  }
  return out.length >= 3 ? out : null;
}

// Vrai si les segments p1-p2 et p3-p4 se coupent strictement (une extrémité sur l'autre segment ne compte pas).
function croise(p1, p2, p3, p4) {
  const orient = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  return orient(p3, p4, p1) * orient(p3, p4, p2) < 0 && orient(p1, p2, p3) * orient(p1, p2, p4) < 0;
}

// Point d'intersection de deux droites p1-p2 et p3-p4 (à appeler seulement si elles se croisent).
function pointCroisement(p1, p2, p3, p4) {
  const rx = p2[0] - p1[0], ry = p2[1] - p1[1], sx = p4[0] - p3[0], sy = p4[1] - p3[1];
  const t = ((p3[0] - p1[0]) * sy - (p3[1] - p1[1]) * sx) / (rx * sy - ry * sx);
  return [p1[0] + t * rx, p1[1] + t * ry];
}

// Un arrondi à 0,1° peut créer une petite boucle en 8 : l'anneau se recoupe et le sens du contour
// s'inverse localement (le remplissage du globe part alors du mauvais côté).
// Tant que deux arêtes non voisines se coupent, on retire, dans la plus courte des deux boucles
// formées par le croisement, le sommet le plus proche du point d'intersection. On garde au moins 4 points.
// Un anneau sans croisement est renvoyé tel quel.
function untangle(ring) {
  let r = ring;
  for (;;) {
    const n = r.length;
    if (n <= 4) return r;
    let trouve = null;
    // Arête i : r[i]-r[i+1] ; arête j : r[j]-r[j+1] (la dernière arête ferme l'anneau).
    // Les paires voisines (j = i+1, ou i = 0 et j = n-1 via la fermeture) sont exclues.
    search: for (let i = 0; i < n; i++) {
      for (let j = i + 2; j < n; j++) {
        if (i === 0 && j === n - 1) continue;
        const a = r[i], b = r[(i + 1) % n], c = r[j], d = r[(j + 1) % n];
        if (croise(a, b, c, d)) {
          trouve = { i, j, X: pointCroisement(a, b, c, d) };
          break search;
        }
      }
    }
    if (!trouve) return r;
    const { i, j, X } = trouve;
    // Boucle A : sommets i+1..j ; boucle B : sommets j+1..i (en passant par la fin de l'anneau)
    const A = [], B = [];
    for (let k = i + 1; k <= j; k++) A.push(k);
    for (let k = j + 1; k <= i + n; k++) B.push(k % n);
    const boucle = A.length <= B.length ? A : B;
    let retire = boucle[0], meilleur = Infinity;
    for (const k of boucle) {
      const d = (r[k][0] - X[0]) ** 2 + (r[k][1] - X[1]) ** 2;
      if (d < meilleur) {
        meilleur = d;
        retire = k;
      }
    }
    r = r.filter((_, k) => k !== retire);
  }
}

function polygons(geom) {
  const list = geom.type === "Polygon" ? [geom.coordinates] : geom.type === "MultiPolygon" ? geom.coordinates : [];
  const res = [];
  for (const poly of list) {
    const rings = poly.map(ring).filter(Boolean).map(untangle);
    if (rings.length) res.push(rings);
  }
  return res;
}

async function load() {
  const local = process.argv[2];
  if (local) return JSON.parse(fs.readFileSync(local, "utf8"));
  const resp = await fetch(SOURCE_URL);
  if (!resp.ok) throw new Error("Téléchargement impossible : " + resp.status);
  return resp.json();
}

// Code ISO alpha-2 : ISO_A2 vaut "-99" pour certains pays (France, Norvège…) ; ISO_A2_EH est alors utilisé.
function iso(props) {
  for (const k of ["ISO_A2_EH", "ISO_A2"]) {
    const v = props[k];
    if (v && /^[A-Z]{2}$/.test(v)) return v;
  }
  return null;
}

async function main() {
  const src = await load();
  const countries = [];
  for (const f of src.features) {
    const p = f.properties;
    const p2 = polygons(f.geometry);
    if (!p2.length) continue;
    const name = p.NAME_FR || p.NAME || p.ADMIN;
    countries.push({
      n: NOM[name] || name,
      iso: iso(p),
      ct: CONTINENT[p.CONTINENT] || p.CONTINENT,
      p: p2,
    });
  }
  countries.sort((a, b) => a.n.localeCompare(b.n, "fr"));
  const json = JSON.stringify(countries);
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, "KA.data.pays = " + json + ";\n", "utf8");
  const pts = countries.reduce((s, c) => s + c.p.reduce((t, poly) => t + poly.reduce((u, r) => u + r.length, 0), 0), 0);
  console.log(`pays : ${countries.length}, points : ${pts}, taille : ${(Buffer.byteLength(json) / 1024).toFixed(1)} Ko -> ${OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

// Génère data/constellations.js (un script qui remplit KA.data.constellations ; fetch est bloqué en file://)
// à partir des fichiers de d3-celestial
// (Olaf Frohn, BSD-3-Clause, https://github.com/ofrohn/d3-celestial).
// Usage : bun tools/build-constellations.js [dossier-source]
// Le dossier source contient constellations.json, constellations.lines.json.
// Par défaut : <dossier temporaire du système>/d3-celestial. S'il manque, les fichiers sont téléchargés depuis GitHub.

const path = require("path");
const fs = require("fs");

const RAW = "https://raw.githubusercontent.com/ofrohn/d3-celestial/master/data/";
const SRC = path.resolve(process.argv[2] || path.join(require("os").tmpdir(), "d3-celestial"));
const OUT = path.resolve(__dirname, "..", "data", "constellations.js");

// Astérismes mis en avant (traits dorés plus épais) : la « casserole » de la Grande Ourse
// Dubhe, Merak, Phecda, Megrez, Alioth, Mizar, Alkaid (coordonnées d3-celestial)
const DUBHE = [165.932, 61.751], MERAK = [165.4603, 56.3824], PHECDA = [178.4577, 53.6948],
  MEGREZ = [-176.1435, 57.0326], ALIOTH = [-166.4927, 55.9598], MIZAR = [-159.0186, 54.9254], ALKAID = [-153.1148, 49.3133];
const ASTERISMS = {
  UMa: [[DUBHE, MERAK, PHECDA, MEGREZ, DUBHE], [MEGREZ, ALIOTH, MIZAR, ALKAID]],
};

// Noms français, emoji, phrase vocale et nom avec article par désignation IAU (88 constellations).
// say = phrase lue à l'enfant ; vide = on lit seulement le nom.
// de = nom avec son article défini (« la Grande Ourse », « Orion ») : sert dans les phrases « Où est … ? ».
const FR = {
  And: ["Andromède", "👸", "", "Andromède"],
  Ant: ["Machine pneumatique", "⭐", "", "la Machine pneumatique"],
  Aps: ["Oiseau de paradis", "🐦", "", "l'Oiseau de paradis"],
  Aqr: ["Verseau", "🏺", "", "le Verseau"],
  Aql: ["Aigle", "🦅", "", "l'Aigle"],
  Ara: ["Autel", "⭐", "", "l'Autel"],
  Ari: ["Bélier", "🐏", "", "le Bélier"],
  Aur: ["Cocher", "⭐", "", "le Cocher"],
  Boo: ["Bouvier", "⭐", "", "le Bouvier"],
  Cae: ["Burin", "⭐", "", "le Burin"],
  Cam: ["Girafe", "🦒", "", "la Girafe"],
  Cnc: ["Cancer", "🦀", "", "le Cancer"],
  CVn: ["Chiens de chasse", "🐕", "", "les Chiens de chasse"],
  CMa: ["Grand Chien", "🐶", "Le Grand Chien suit Orion dans le ciel.", "le Grand Chien"],
  CMi: ["Petit Chien", "🐶", "", "le Petit Chien"],
  Cap: ["Capricorne", "🐐", "", "le Capricorne"],
  Car: ["Carène", "⭐", "", "la Carène"],
  Cas: ["Cassiopée", "👑", "Cassiopée ressemble à la lettre W.", "Cassiopée"],
  Cen: ["Centaure", "🐴", "", "le Centaure"],
  Cep: ["Céphée", "👑", "", "Céphée"],
  Cet: ["Baleine", "🐋", "", "la Baleine"],
  Cha: ["Caméléon", "🦎", "", "le Caméléon"],
  Cir: ["Compas", "⭐", "", "le Compas"],
  Col: ["Colombe", "🕊️", "", "la Colombe"],
  Com: ["Chevelure de Bérénice", "⭐", "", "la Chevelure de Bérénice"],
  CrA: ["Couronne australe", "👑", "", "la Couronne australe"],
  CrB: ["Couronne boréale", "👑", "La Couronne boréale ressemble à une couronne de petites étoiles.", "la Couronne boréale"],
  Crv: ["Corbeau", "🐦", "", "le Corbeau"],
  Crt: ["Coupe", "🏆", "", "la Coupe"],
  Cru: ["Croix du Sud", "✝️", "La Croix du Sud est la plus petite constellation du ciel.", "la Croix du Sud"],
  Cyg: ["Cygne", "🦢", "Le Cygne vole dans la Voie lactée.", "le Cygne"],
  Del: ["Dauphin", "🐬", "", "le Dauphin"],
  Dor: ["Dorade", "🐠", "", "la Dorade"],
  Dra: ["Dragon", "🐉", "", "le Dragon"],
  Equ: ["Petit Cheval", "🐴", "", "le Petit Cheval"],
  Eri: ["Éridan", "🌊", "", "l'Éridan"],
  For: ["Fourneau", "🔥", "", "le Fourneau"],
  Gem: ["Gémeaux", "👬", "Les Gémeaux sont deux frères, côte à côte.", "les Gémeaux"],
  Gru: ["Grue", "🐦", "", "la Grue"],
  Her: ["Hercule", "💪", "", "Hercule"],
  Hor: ["Horloge", "⏰", "", "l'Horloge"],
  Hya: ["Hydre", "🐍", "", "l'Hydre"],
  Hyi: ["Hydre mâle", "🐍", "", "l'Hydre mâle"],
  Ind: ["Indien", "⭐", "", "l'Indien"],
  Lac: ["Lézard", "🦎", "", "le Lézard"],
  Leo: ["Lion", "🦁", "Le Lion a une crinière en forme de faucille.", "le Lion"],
  LMi: ["Petit Lion", "🦁", "", "le Petit Lion"],
  Lep: ["Lièvre", "🐇", "", "le Lièvre"],
  Lib: ["Balance", "⚖️", "La Balance est la seule constellation qui n'est pas un animal ni une personne.", "la Balance"],
  Lup: ["Loup", "🐺", "", "le Loup"],
  Lyn: ["Lynx", "🐱", "", "le Lynx"],
  Lyr: ["Lyre", "🎵", "La Lyre a une étoile très brillante, Véga.", "la Lyre"],
  Men: ["Table", "⭐", "", "la Table"],
  Mic: ["Microscope", "🔬", "", "le Microscope"],
  Mon: ["Licorne", "🦄", "", "la Licorne"],
  Mus: ["Mouche", "⭐", "", "la Mouche"],
  Nor: ["Règle", "⭐", "", "la Règle"],
  Oct: ["Octant", "⭐", "", "l'Octant"],
  Oph: ["Serpentaire", "🐍", "", "le Serpentaire"],
  Ori: ["Orion", "🏹", "Orion est un chasseur avec une ceinture de trois étoiles.", "Orion"],
  Pav: ["Paon", "🦚", "", "le Paon"],
  Peg: ["Pégase", "🐴", "Pégase est un cheval ailé.", "Pégase"],
  Per: ["Persée", "🦸", "", "Persée"],
  Phe: ["Phénix", "🐦", "", "le Phénix"],
  Pic: ["Peintre", "🎨", "", "le Peintre"],
  Psc: ["Poissons", "🐟", "", "les Poissons"],
  PsA: ["Poisson austral", "🐟", "", "le Poisson austral"],
  Pup: ["Poupe", "⭐", "", "la Poupe"],
  Pyx: ["Boussole", "🧭", "", "la Boussole"],
  Ret: ["Réticule", "⭐", "", "le Réticule"],
  Sge: ["Flèche", "🏹", "", "la Flèche"],
  Sgr: ["Sagittaire", "🏹", "Le Sagittaire tire une flèche.", "le Sagittaire"],
  Sco: ["Scorpion", "🦂", "Le Scorpion a une queue recourbée pleine d'étoiles.", "le Scorpion"],
  Scl: ["Sculpteur", "⭐", "", "le Sculpteur"],
  Sct: ["Écu de Sobieski", "⭐", "", "l'Écu de Sobieski"],
  Ser: ["Serpent", "🐍", "", "le Serpent"],
  Sex: ["Sextant", "⭐", "", "le Sextant"],
  Tau: ["Taureau", "🐂", "Le Taureau a deux belles cornes.", "le Taureau"],
  Tel: ["Télescope", "🔭", "", "le Télescope"],
  Tri: ["Triangle", "🔺", "", "le Triangle"],
  TrA: ["Triangle austral", "🔺", "", "le Triangle austral"],
  Tuc: ["Toucan", "🦜", "", "le Toucan"],
  UMa: ["Grande Ourse", "🐻", "La Grande Ourse. Ses sept étoiles les plus brillantes forment une grande casserole.", "la Grande Ourse"],
  UMi: ["Petite Ourse", "🐻", "La Petite Ourse contient l'Étoile polaire.", "la Petite Ourse"],
  Vel: ["Voiles", "⛵", "", "les Voiles"],
  Vir: ["Vierge", "🌾", "", "la Vierge"],
  Vol: ["Poisson volant", "🐟", "", "le Poisson volant"],
  Vul: ["Petit Renard", "🦊", "", "le Petit Renard"],
};

async function load(name) {
  const file = path.join(SRC, name);
  if (!fs.existsSync(file)) {
    fs.mkdirSync(SRC, { recursive: true });
    const res = await fetch(RAW + name);
    if (!res.ok) throw new Error("Téléchargement impossible : " + name);
    fs.writeFileSync(file, await res.text());
  }
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

// RA ramenée dans [-180, 180[, arrondie à 0,1°.
function ra(x) {
  let v = ((((x + 180) % 360) + 360) % 360) - 180;
  v = Math.round(v * 10) / 10;
  return v >= 180 ? -180 : v;
}
function dec(x) {
  return Math.round(x * 10) / 10;
}

async function main() {
  const meta = await load("constellations.json");
  const lines = await load("constellations.lines.json");

  // Centres : un point par désignation (Ser est présent deux fois : tête et queue).
  const centre = {};
  for (const f of meta.features) {
    if (!centre[f.id]) centre[f.id] = [ra(f.geometry.coordinates[0]), dec(f.geometry.coordinates[1])];
  }

  // Lignes : chaque segment source donne un segment de sortie, sans coupure.
  // Un segment qui passe par ±180° garde ses points : js/ciel.js projette chaque
  // point sur la sphère, donc le trait s'affiche correctement.
  const traits = {};
  for (const f of lines.features) {
    const id = f.id;
    traits[id] = traits[id] || [];
    for (const seg of f.geometry.coordinates) {
      traits[id].push(seg.map((p) => [ra(p[0]), dec(p[1])]));
    }
  }

  const ids = Object.keys(centre).sort();
  const missingFr = ids.filter((id) => !FR[id]);
  const extraFr = Object.keys(FR).filter((id) => !centre[id]);
  if (missingFr.length || extraFr.length || ids.length !== 88) {
    throw new Error(`Désignations : ${ids.length} trouvées, sans nom : ${missingFr}, nom sans donnée : ${extraFr}`);
  }

  const out = ids.map((id) => {
    const [fr, ico, say, de] = FR[id];
    const o = {
      id,
      fr,
      de: de || fr,
      ico,
      c: centre[id],
      l: traits[id] || [],
    };
    // Astérisme : même conversion que les lignes (champ présent seulement pour ASTERISMS)
    if (ASTERISMS[id]) o.a = ASTERISMS[id].map((seg) => seg.map((p) => [ra(p[0]), dec(p[1])]));
    o.say = say || de || fr;
    return o;
  });

  // Une constellation par ligne pour que le fichier reste lisible.
  const json = "[\n" + out.map((o) => "  " + JSON.stringify(o)).join(",\n") + "\n]";
  const text = "KA.data.constellations = " + json + ";\n";
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, text);
  console.log(`ok : ${out.length} constellations, ${text.length} octets -> ${OUT}`);
}

main().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});

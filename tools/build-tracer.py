#!/usr/bin/env python3
"""
Fabrique js/tracer-data.js : les chemins à suivre pour tracer les lettres et les chiffres
du panneau Tracer.

Entrées : tools/tracer-src/*.json (ordre alphabétique, caractères fusionnés).
  Format : {"kind": "print" | "cursive", "glyphs": {"A": [trait, trait, ...]}}
  - print : capitales bâton et chiffres, décrits par des points et des arcs.
  - cursive : minuscules, décrites par des points de passage posés sur le squelette
    de la police css/fonts/Marelle-Regular.woff2.

Dépendances : Pillow, numpy, scipy, fontTools et le décodeur brotli
(à installer avec `pip install brotli`) pour lire le .woff2.

Usage :
  python tools/build-tracer.py                          écrit js/tracer-data.js
  python tools/build-tracer.py --check DOSSIER [c...]   idem + images de contrôle et planche.png
  python tools/build-tracer.py --grid DOSSIER [c...]    images grille (minuscules a-z par défaut)
"""

import argparse
import functools
import glob
import heapq
import io
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage
from scipy.interpolate import splprep, splev

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(RACINE, "tools", "tracer-src")
SORTIE = os.path.join(RACINE, "js", "tracer-data.js")
POLICE = os.path.join(RACINE, "css", "fonts", "Marelle-Regular.woff2")

ORDRE = ([chr(c) for c in range(ord("A"), ord("Z") + 1)]
         + [chr(c) for c in range(ord("a"), ord("z") + 1)]
         + [str(d) for d in range(10)])

DIRECTIONS = [(dy, dx) for dy in (-1, 0, 1) for dx in (-1, 0, 1) if (dy, dx) != (0, 0)]

# Couleurs des images de contrôle
GRIS_MODELE = (220, 220, 220)
BLEU = (20, 90, 230)
VERT = (0, 150, 0)
ROUGE = (220, 0, 0)
ROSE = (255, 190, 215)
K = 6  # 1 unité de la grille de 100 = 6 px dans les images de contrôle
TOL_LISSAGE = 3.0  # écart moyen toléré (px) entre le squelette et la courbe lissée


def avertir(msg):
    print("avertissement : " + msg, file=sys.stderr)


def police_texte(taille):
    for nom in ("C:/Windows/Fonts/arialbd.ttf", "C:/Windows/Fonts/arial.ttf"):
        try:
            return ImageFont.truetype(nom, taille)
        except OSError:
            pass
    return ImageFont.load_default()


@functools.lru_cache(maxsize=None)
def charger_police():
    """Police Marelle à 300 px, convertie du .woff2 en .ttf en mémoire."""
    try:
        import brotli  # noqa: F401  (indispensable pour décoder le woff2)
    except ImportError:
        sys.exit("Le module brotli manque : pip install brotli")
    from fontTools.ttLib import TTFont
    font = TTFont(POLICE)
    font.flavor = None
    buf = io.BytesIO()
    font.save(buf)
    font.close()
    return ImageFont.truetype(io.BytesIO(buf.getvalue()), 300)


def nom_fichier(car):
    if car.isdigit():
        return "chiffre-" + car
    if car.isupper():
        return "maj-" + car
    return "min-" + car


# ---------------------------------------------------------------- sources

def charger_sources():
    """Lit tous les .json de tools/tracer-src et fusionne leurs caractères."""
    fusion = {}
    for chemin in sorted(glob.glob(os.path.join(SRC, "*.json"))):
        nom = os.path.basename(chemin)
        with open(chemin, encoding="utf-8") as f:
            donnees = json.load(f)
        genre = donnees.get("kind")
        if genre not in ("print", "cursive"):
            sys.exit(f"{nom} : kind doit valoir « print » ou « cursive »")
        for car, traits in donnees.get("glyphs", {}).items():
            if car not in ORDRE:
                avertir(f"{nom} : caractère « {car} » ignoré (hors A-Z, a-z, 0-9)")
                continue
            if car in fusion:
                avertir(f"« {car} » défini deux fois, la version de {nom} remplace l'ancienne")
            fusion[car] = (genre, traits, nom)
    return fusion


def echantillonner_print(trait):
    """Points d'un trait print : les points bruts et les arcs échantillonnés tous les 3° au plus."""
    pts = []
    for el in trait:
        if el[0] == "arc":
            _, cx, cy, rx, ry, a0, a1 = el
            n = max(1, math.ceil(abs(a1 - a0) / 3))
            for i in range(n + 1):
                a = math.radians(a0 + (a1 - a0) * i / n)
                pts.append((cx + rx * math.cos(a), cy + ry * math.sin(a)))
        else:
            pts.append((float(el[0]), float(el[1])))
    return np.array(pts, dtype=float)


# ---------------------------------------------------------------- cursive

def rendre_grille(car, police):
    """Caractère en noir sur blanc dans l'image grille 600 x 900 ; renvoie le masque des pixels noirs."""
    img = Image.new("L", (600, 900), 255)
    ImageDraw.Draw(img).text((150, 560), car, font=police, fill=0, anchor="ls")
    return np.array(img) < 128


def squelette(masque):
    """Amincissement de Zhang-Suen, vectorisé avec numpy."""
    img = np.pad(masque.astype(np.int16), 1)
    while True:
        modif = False
        for etape in (1, 2):
            c = img[1:-1, 1:-1]
            p2 = img[:-2, 1:-1]
            p3 = img[:-2, 2:]
            p4 = img[1:-1, 2:]
            p5 = img[2:, 2:]
            p6 = img[2:, 1:-1]
            p7 = img[2:, :-2]
            p8 = img[1:-1, :-2]
            p9 = img[:-2, :-2]
            seq = [p2, p3, p4, p5, p6, p7, p8, p9, p2]
            nb = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9
            transitions = sum(((seq[i] == 0) & (seq[i + 1] == 1)).astype(np.int16) for i in range(8))
            if etape == 1:
                cond = (p2 * p4 * p6 == 0) & (p4 * p6 * p8 == 0)
            else:
                cond = (p2 * p4 * p8 == 0) & (p2 * p6 * p8 == 0)
            supp = (c == 1) & (nb >= 2) & (nb <= 6) & (transitions == 1) & cond
            if supp.any():
                c[supp] = 0
                modif = True
        if not modif:
            break
    sk = img[1:-1, 1:-1] == 1
    # Zhang-Suen efface entièrement les petites taches (le point du i) : on remet leur centre
    etiquettes, n = ndimage.label(masque)
    for k in range(1, n + 1):
        comp = etiquettes == k
        if not (sk & comp).any():
            ys, xs = np.nonzero(comp)
            i = int(np.argmin((ys - ys.mean()) ** 2 + (xs - xs.mean()) ** 2))
            sk[ys[i], xs[i]] = True
    return sk


def plus_court_chemin(sq_set, depart, arrivee):
    """Dijkstra sur les pixels du squelette (8-voisinage, diagonale √2). Points en (ligne, colonne)."""
    dist = {depart: 0.0}
    prec = {}
    tas = [(0.0, depart)]
    while tas:
        d, u = heapq.heappop(tas)
        if u == arrivee:
            break
        if d > dist[u]:
            continue
        y, x = u
        for dy, dx in DIRECTIONS:
            v = (y + dy, x + dx)
            if v in sq_set:
                nd = d + (math.sqrt(2) if dy and dx else 1.0)
                if nd < dist.get(v, math.inf):
                    dist[v] = nd
                    prec[v] = u
                    heapq.heappush(tas, (nd, v))
    if arrivee not in dist:
        return None
    chemin = [arrivee]
    while chemin[-1] != depart:
        chemin.append(prec[chemin[-1]])
    return chemin[::-1]


def lisser(pts):
    """Rééchantillonne tous les 2 px, puis ajuste une spline cubique lissante (TOL_LISSAGE), extrémités fixes."""
    if len(pts) < 2:
        return pts
    seg = np.hypot(*np.diff(pts, axis=0).T)
    pts = pts[np.concatenate([[True], seg > 0])]
    if len(pts) < 2:
        return pts[:1]
    seg = np.hypot(*np.diff(pts, axis=0).T)
    cum = np.concatenate([[0.0], np.cumsum(seg)])
    longueur = cum[-1]
    t = np.linspace(0, longueur, int(math.ceil(longueur / 2.0)) + 1)
    rs = np.stack([np.interp(t, cum, pts[:, 0]), np.interp(t, cum, pts[:, 1])], axis=1)
    if len(rs) < 5:
        return rs
    w = np.ones(len(rs))
    w[0] = w[-1] = 100.0  # les extrémités ne bougent presque pas
    tck, _ = splprep([rs[:, 0], rs[:, 1]], u=t, w=w, k=3, s=len(rs) * TOL_LISSAGE ** 2)
    lis = np.stack(splev(t, tck), axis=1)
    lis[0] = rs[0]
    lis[-1] = rs[-1]
    return lis


def tracer_trait(trait, sq_pts, sq_set, car):
    """Un trait cursif (points de passage) -> polyline lissée en pixels de l'image grille."""
    def accrocher(x, y):
        d2 = (sq_pts[:, 1] - x) ** 2 + (sq_pts[:, 0] - y) ** 2
        k = int(np.argmin(d2))
        if d2[k] > 25 ** 2:
            avertir(f"« {car} » : point ({x}, {y}) à {math.sqrt(d2[k]):.0f} px du squelette")
        return (int(sq_pts[k, 0]), int(sq_pts[k, 1]))

    # Coupure aux angles vifs : le point vif finit un morceau et commence le suivant
    morceaux = [[]]
    for k, p in enumerate(trait):
        morceaux[-1].append((float(p[0]), float(p[1])))
        if len(p) > 2 and p[2] == 1 and k < len(trait) - 1:
            morceaux.append([(float(p[0]), float(p[1]))])

    lisses = []
    for m in morceaux:
        acc = [accrocher(x, y) for x, y in m]
        chemin = [acc[0]]
        for a, b in zip(acc, acc[1:]):
            sub = plus_court_chemin(sq_set, a, b)
            if sub is None:
                avertir(f"« {car} » : points {a} et {b} non reliés sur le squelette, segment droit")
                sub = [a, b]
            chemin.extend(sub[1:])
        pts = np.array([(c, r) for r, c in chemin], dtype=float)
        lisses.append(lisser(pts))

    tout = [lisses[0]] + [s[1:] for s in lisses[1:]]
    return np.vstack(tout)


def traiter(car, genre, traits):
    """Renvoie (traits normalisés, transformation (s, cx, cy), image grille ou None), ou None."""
    traits = [t for t in traits if t]
    if genre == "print":
        brut = [echantillonner_print(t) for t in traits]
        grille = None
    else:
        grille = rendre_grille(car, charger_police())
        sq = squelette(grille)
        if not sq.any():
            return None
        sq_pts = np.argwhere(sq)
        sq_set = set(map(tuple, sq_pts.tolist()))
        brut = [tracer_trait(t, sq_pts, sq_set, car) for t in traits]
    if not brut:
        return None
    norm, tr = normaliser(brut)
    return norm, tr, grille


def normaliser(traits):
    """Boîte englobante -> échelle (82 de haut, 68 de large) et centre (50, 50)."""
    tout = np.concatenate(traits)
    minx, miny = tout.min(axis=0)
    maxx, maxy = tout.max(axis=0)
    w, h = maxx - minx, maxy - miny
    candidats = []
    if w > 0:
        candidats.append(68.0 / w)
    if h > 0:
        candidats.append(82.0 / h)
    s = min(candidats) if candidats else 1.0
    cx, cy = (minx + maxx) / 2, (miny + maxy) / 2
    norm = [np.stack([50 + (t[:, 0] - cx) * s, 50 + (t[:, 1] - cy) * s], axis=1) for t in traits]
    return norm, (s, cx, cy)


def simplifier(pts, tol=0.2):
    """Ramer-Douglas-Peucker itératif (pas de limite de récursion)."""
    n = len(pts)
    if n < 3:
        return pts
    garde = np.zeros(n, dtype=bool)
    garde[0] = garde[-1] = True
    pile = [(0, n - 1)]
    while pile:
        i, j = pile.pop()
        if j <= i + 1:
            continue
        a, b = pts[i], pts[j]
        ab = b - a
        longueur = math.hypot(ab[0], ab[1])
        inter = pts[i + 1:j] - a
        if longueur == 0:
            d = np.hypot(inter[:, 0], inter[:, 1])
        else:
            d = np.abs(ab[0] * inter[:, 1] - ab[1] * inter[:, 0]) / longueur
        k = int(np.argmax(d))
        if d[k] > tol:
            m = i + 1 + k
            garde[m] = True
            pile.append((i, m))
            pile.append((m, j))
    return pts[garde]


def finaliser(norm):
    return [np.round(simplifier(t, 0.2), 1) for t in norm]


def traiter_tout():
    fusion = charger_sources()
    res = {}
    for car in ORDRE:
        if car not in fusion:
            continue
        genre, traits, fichier = fusion[car]
        r = traiter(car, genre, traits)
        if r is None:
            avertir(f"« {car} » ({fichier}) : aucun trait exploitable, caractère ignoré")
            continue
        res[car] = r
    return res


# ---------------------------------------------------------------- sorties

def fmt(v):
    t = f"{float(v):.1f}"
    return "0.0" if t == "-0.0" else t


def ecrire_js(resultats):
    lignes = []
    for car in ORDRE:
        if car not in resultats:
            continue
        traits = ["[" + ",".join(fmt(v) for pt in t for v in pt) + "]" for t in resultats[car]]
        lignes.append(f'    "{car}": [' + ",".join(traits) + "],")
    texte = (
        "/* Chemins du panneau Tracer. Fichier généré par tools/build-tracer.py "
        "à partir de tools/tracer-src/*.json : ne pas le modifier à la main. */\n"
        "(function () {\n"
        '  "use strict";\n'
        "  window.KA.tracerPaths = {\n"
        + "\n".join(lignes) + "\n"
        "  };\n"
        "})();\n"
    )
    with open(SORTIE, "w", encoding="utf-8", newline="\n") as f:
        f.write(texte)


def pts_liste(p):
    return [(float(x), float(y)) for x, y in p]


def rond(centre, r):
    return [centre[0] - r, centre[1] - r, centre[0] + r, centre[1] + r]


def fleches(draw, p):
    """Une tête de flèche tous les 12 unités (72 px) dans le sens du tracé."""
    seg = np.hypot(*np.diff(p, axis=0).T)
    cum = np.concatenate([[0.0], np.cumsum(seg)])
    longueur = cum[-1]

    def point(d):
        return float(np.interp(d, cum, p[:, 0])), float(np.interp(d, cum, p[:, 1]))

    for d in np.arange(36.0, longueur - 6, 72.0):
        x0, y0 = point(d - 6)
        x1, y1 = point(d + 6)
        ux, uy = x1 - x0, y1 - y0
        n = math.hypot(ux, uy)
        if n == 0:
            continue
        bx, by = -ux / n, -uy / n
        tx, ty = point(d)
        for ang in (math.radians(28), -math.radians(28)):
            wx = bx * math.cos(ang) - by * math.sin(ang)
            wy = bx * math.sin(ang) + by * math.cos(ang)
            draw.line([(tx, ty), (tx + 14 * wx, ty + 14 * wy)], fill=BLEU, width=2)


def image_controle(traits, tr, grille, car):
    """Image 600 x 600 : modèle gris, trait bleu fin avec flèches, départ vert numéroté, arrivée rouge."""
    img = Image.new("RGB", (600, 600), (255, 255, 255))
    if grille is not None:
        s, cx, cy = tr
        masque = Image.fromarray(np.where(grille, 255, 0).astype(np.uint8))
        a = 1 / (K * s)
        data = (a, 0, cx - 50 / s, 0, a, cy - 50 / s)
        m = masque.transform((600, 600), Image.Transform.AFFINE, data,
                             resample=Image.Resampling.BILINEAR)
        img.paste(Image.new("RGB", (600, 600), ROSE), (0, 0), m)

    draw = ImageDraw.Draw(img)
    px = [t * K for t in traits]
    for p in px:
        L = pts_liste(p)
        if len(L) > 1:
            draw.line(L, fill=GRIS_MODELE, width=45, joint="curve")
        draw.ellipse(rond(L[0], 22.5), fill=GRIS_MODELE)
        draw.ellipse(rond(L[-1], 22.5), fill=GRIS_MODELE)

    petite = police_texte(20)
    for i, p in enumerate(px, 1):
        L = pts_liste(p)
        if len(L) > 1:
            draw.line(L, fill=BLEU, width=2, joint="curve")
            fleches(draw, p)
            draw.ellipse(rond(L[-1], 5), fill=ROUGE)
        draw.ellipse(rond(L[0], 14), fill=VERT)
        draw.text(L[0], str(i), font=petite, fill=(255, 255, 255), anchor="mm")
    return img


def image_grille(grille, sq):
    """Image 600 x 900 : glyphe gris, squelette en rouge, repère tous les 25 px, coordonnées tous les 50 px."""
    img = Image.new("RGB", (600, 900), (255, 255, 255))
    draw = ImageDraw.Draw(img)
    for x in range(0, 600, 25):
        draw.line([(x, 0), (x, 899)], fill=(150, 150, 150) if x % 50 == 0 else (225, 225, 225))
    for y in range(0, 900, 25):
        draw.line([(0, y), (599, y)], fill=(150, 150, 150) if y % 50 == 0 else (225, 225, 225))
    arr = np.array(img)
    arr[grille] = (200, 200, 200)
    arr[sq] = (255, 0, 0)
    img = Image.fromarray(arr)
    draw = ImageDraw.Draw(img)
    petite = police_texte(14)
    for x in range(0, 600, 50):
        draw.text((x + 2, 2), str(x), fill=(60, 60, 60), font=petite)
    for y in range(0, 900, 50):
        draw.text((2, y + 2), str(y), fill=(60, 60, 60), font=petite)
    return img


def planche(vignettes, chemin):
    cols, t = 9, 200
    lignes = math.ceil(len(vignettes) / cols)
    fond = Image.new("RGB", (cols * t, lignes * t), (255, 255, 255))
    draw = ImageDraw.Draw(fond)
    etiq = police_texte(24)
    for k, (car, img) in enumerate(vignettes):
        x, y = (k % cols) * t, (k // cols) * t
        fond.paste(img.resize((t, t), Image.Resampling.LANCZOS), (x, y))
        draw.rectangle([x, y, x + t - 1, y + t - 1], outline=(180, 180, 180))
        draw.text((x + 6, y + 4), car, fill=(0, 0, 0), font=etiq, stroke_width=2, stroke_fill=(255, 255, 255))
    fond.save(chemin)


# ---------------------------------------------------------------- commandes

def main():
    ap = argparse.ArgumentParser(description="Fabrique js/tracer-data.js à partir de tools/tracer-src/*.json.")
    ap.add_argument("--check", metavar="DOSSIER", help="écrit aussi les images de contrôle et planche.png")
    ap.add_argument("--grid", metavar="DOSSIER", help="écrit seulement les images grille (minuscules)")
    ap.add_argument("caracteres", nargs="*", help="caractères concernés par --check ou --grid")
    args = ap.parse_args()
    if args.check and args.grid:
        ap.error("--check et --grid ne s'utilisent pas ensemble")

    if args.grid:
        os.makedirs(args.grid, exist_ok=True)
        police = charger_police()
        for car in args.caracteres or [chr(c) for c in range(ord("a"), ord("z") + 1)]:
            grille = rendre_grille(car, police)
            image_grille(grille, squelette(grille)).save(os.path.join(args.grid, nom_fichier(car) + ".png"))
        print(f"Images grille écrites dans {args.grid}")
        return

    complet = traiter_tout()
    resultats = {car: finaliser(v[0]) for car, v in complet.items()}
    ecrire_js(resultats)

    if args.check:
        os.makedirs(args.check, exist_ok=True)
        vignettes = []
        for car in args.caracteres or list(resultats):
            if car not in resultats:
                avertir(f"« {car} » : pas de chemin à contrôler")
                continue
            img = image_controle(resultats[car], complet[car][1], complet[car][2], car)
            img.save(os.path.join(args.check, nom_fichier(car) + ".png"))
            vignettes.append((car, img))
        if vignettes:
            planche(vignettes, os.path.join(args.check, "planche.png"))
        print(f"Images de contrôle écrites dans {args.check}")

    presents = [c for c in ORDRE if c in resultats]
    manquants = [c for c in ORDRE if c not in resultats]
    print(f"{len(presents)} caractères écrits dans {SORTIE}")
    print("Caractères manquants : " + (" ".join(manquants) if manquants else "aucun"))


if __name__ == "__main__":
    main()

"""Détoure les fusées (fond magenta) et produit images/fusees/<id>.webp.

Usage : python tools/fusees-webp.py   (entrée : tools/fusees-brut/*.jpg)
"""
import glob
import os
import sys

import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SRC = os.path.join(ROOT, "tools", "fusees-brut")
DST = os.path.join(ROOT, "images", "fusees")
HAUTEUR = 1024


def alpha_de(r, g, b):
    """Alpha selon m = min(R,B) - G : 0 pour le magenta, 255 pour le reste."""
    m = np.minimum(r, b) - g
    return np.clip(255 * (180 - m) / 120, 0, 255)


def traiter(chemin):
    rgb = np.asarray(Image.open(chemin).convert("RGB")).astype(np.float32)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    m = np.minimum(r, b) - g
    alpha = alpha_de(r, g, b)
    # Suppression du reflet magenta sur les bords
    spill = np.maximum(0, m)
    r = np.clip(r - spill, 0, 255)
    b = np.clip(b - spill, 0, 255)
    img = np.dstack([r, g, b, alpha]).round().astype(np.uint8)
    img = Image.fromarray(img, "RGBA")

    # Recadrage serré sur les pixels visibles, plus 4 px de marge
    ys, xs = np.nonzero(alpha > 16)
    if len(xs):
        w, h = img.size
        gauche = max(0, xs.min() - 4)
        haut = max(0, ys.min() - 4)
        droite = min(w, xs.max() + 1 + 4)
        bas = min(h, ys.max() + 1 + 4)
        img = img.crop((gauche, haut, droite, bas))

    # Hauteur ramenée à 1024 px, sans agrandir
    if img.height > HAUTEUR:
        l = round(img.width * HAUTEUR / img.height)
        img = img.resize((l, HAUTEUR), Image.LANCZOS)
    return img


def verifier_alpha():
    """Contrôle : magenta pur transparent, blanc opaque."""
    assert alpha_de(np.array(255.0), np.array(0.0), np.array(255.0)) == 0
    assert alpha_de(np.array(255.0), np.array(255.0), np.array(255.0)) == 255


if __name__ == "__main__":
    verifier_alpha()
    os.makedirs(DST, exist_ok=True)
    for src in sorted(glob.glob(os.path.join(SRC, "*.jpg"))):
        id_ = os.path.splitext(os.path.basename(src))[0]
        sortie = os.path.join(DST, id_ + ".webp")
        img = traiter(src)
        img.save(sortie, "WEBP", quality=85, method=6)
        print(f"{id_:10s} {img.width}x{img.height}  {os.path.getsize(sortie) / 1024:.1f} Ko")

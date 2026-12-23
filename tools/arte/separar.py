#!/usr/bin/env python3
"""Separa a imagem oficial de 23/12/2026 (Masmorra em cima, Arena embaixo) em dois arquivos.

Uso: python3 tools/arte/separar.py <imagem.png>

Só corta: nenhum pixel muda. As linhas 469 a 471 são a emenda, com as duas artes misturadas, e ficam de fora.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path("public/game/cenarios")
ROWS = {"masmorra": (0, 469), "arena": (472, 941)}

source = Image.open(sys.argv[1]).convert("RGB")
assert source.size == (1672, 941), source.size
OUT.mkdir(parents=True, exist_ok=True)
for name, (top, bottom) in ROWS.items():
    source.crop((0, top, 1672, bottom)).save(OUT / f"{name}.png")
    saved = np.asarray(Image.open(OUT / f"{name}.png"))
    assert (saved == np.asarray(source)[top:bottom]).all(), name
    print(name, saved.shape[1], "x", saved.shape[0])

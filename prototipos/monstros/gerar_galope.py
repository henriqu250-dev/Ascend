"""Ponto de controle da fase 2: só o ciclo de galope do lobo, para a vitrine (o lobo ainda não entra no app).

Gera prototipos/monstros/lobo-galope.png e lobo-galope.json (no formato dos dados do app) e roda a verificação de
identidade em todos os quadros (cores do oficial, sem semitransparência, rosto idêntico só deslocado) e confere que
a folha devolve exatamente cada quadro. Uso: python3 -I prototipos/monstros/gerar_galope.py
"""
import json
import os
import sys
import tempfile

import numpy as np
from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.abspath(os.path.join(AQUI, "..", ".."))
sys.path.insert(0, os.path.join(RAIZ, "tools", "animacao"))
import gerar  # noqa: E402
import rig  # noqa: E402
import verificar  # noqa: E402

mod = gerar.load_monster("lobo")
c = mod.make()
qs = mod.gallop(c)
atlas, rects = rig.pack([q.r.img for q in qs])
Image.fromarray(atlas).save(os.path.join(AQUI, "lobo-galope.png"))
l, t, _, _ = c.pad
frames = [[0, x, y, w, h, ox - l, oy - t] for (x, y, w, h, ox, oy) in rects]
ms = [q.ms for q in qs]
events = [{"frame": i, "name": q.event} for i, q in enumerate(qs) if q.event]
data = {"sprite": c.key, "size": {"w": c.w, "h": c.h}, "frames": frames, "galope": {"frames": list(range(len(qs))), "durations": ms, "events": events}}
with open(os.path.join(AQUI, "lobo-galope.json"), "w") as fh:
    json.dump(data, fh)

with tempfile.TemporaryDirectory() as tmp:
    rig.write_character(tmp, c.key, [rig.Frame(q.r.img, q.r.face_offset, q.r.cover) for q in qs], c.face, {})
    falhas = verificar.check_character(tmp)
for q, r in zip(qs, rects):
    if not np.array_equal(gerar.unpack(atlas, r, q.r.img.shape), q.r.img):
        falhas.append("a folha do galope não devolve o quadro")
print(f"galope: {len(qs)} quadros, folha {atlas.shape[1]}×{atlas.shape[0]}; verificação: {'ok' if not falhas else falhas}")
sys.exit(1 if falhas else 0)

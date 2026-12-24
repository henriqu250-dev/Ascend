#!/usr/bin/env python3
"""Recorta o herói, os monstros e os chefes da prancha oficial de 21/12/2026 (estilo cartoon) para public/game/combate/.

Uso: python3 tools/arte/combate.py <prancha.png> [saída]

Mesmo recorte dos moradores (tools/arte/npcs.py): só separa cada desenho do fundo claro; nada é redesenhado, recolorido
ou redimensionado, e o script confere que o recorte, posto de volta sobre o fundo, devolve a prancha.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

from npcs import cut

# caixa na prancha de 1536x1024 (x0, y0, x1, y1) e pontos do fundo cercados pelo desenho
CAST = {
    "heroi-frente": ((20, 60, 160, 293), []),
    "heroi-lado": ((156, 64, 256, 293), [(36, 99)]),
    "heroi-costas": ((250, 60, 374, 293), []),
    "slime-verde": ((10, 480, 116, 564), []),
    "slime-azul": ((114, 480, 220, 564), []),
    "slime-roxo": ((210, 480, 322, 564), []),
    "morcego-a": ((338, 476, 478, 566), []),
    "morcego-b": ((484, 474, 632, 556), []),
    "morcego-filhote": ((450, 522, 524, 572), []),
    "goblin-clava": ((646, 468, 752, 583), [(79, 82), (77, 75)]),
    "goblin-escudo": ((756, 464, 838, 583), []),
    "goblin-adaga": ((838, 470, 918, 583), []),
    "lobo-direita": ((938, 460, 1080, 583), []),
    "lobo-esquerda": ((1080, 464, 1236, 583), []),
    "esqueleto-espada": ((1258, 468, 1366, 584), []),
    "esqueleto-a": ((1378, 464, 1450, 584), [(48, 81), (24, 83)]),
    "esqueleto-b": ((1460, 472, 1522, 584), [(42, 74)]),
    # as outras duas aranhas da prancha se encostam: não dá para separar sem redesenhar as patas
    "aranha": ((10, 634, 128, 722), []),
    "javali-a": ((334, 618, 476, 728), []),
    "javali-b": ((464, 618, 618, 728), []),
    "diabrete-tridente": ((646, 622, 752, 737), [(72, 80), (72, 86)]),
    "diabrete-lanca": ((746, 622, 842, 737), []),
    "cogumelo": ((942, 628, 1050, 737), []),
    "chama-azul": ((1276, 616, 1360, 734), []),
    "golem": ((18, 788, 258, 992), [(161, 128), (68, 123)]),
    "dragao": ((504, 778, 842, 992), [(40, 143), (235, 122)]),
    "lich": ((1134, 798, 1292, 990), []),
}

# quem ficava com pontos do papel claro no contorno, visíveis na Masmorra (auditoria de 23/12/2026): a borda clara vira
# transparência. As cores, as medidas e os desenhos não mudam: o recorte continua devolvendo a prancha.
CLEAN = {"heroi-frente", "heroi-lado", "heroi-costas", "goblin-clava", "esqueleto-a", "esqueleto-b", "diabrete-tridente"}


def main() -> None:
    sheet = np.asarray(Image.open(sys.argv[1]).convert("RGB"))
    assert sheet.shape[:2] == (1024, 1536), sheet.shape
    out = Path(sys.argv[2] if len(sys.argv) > 2 else "public/game/combate")
    out.mkdir(parents=True, exist_ok=True)
    for name, (box, holes) in CAST.items():
        img, err, inner = cut(sheet, box, holes, name in CLEAN)
        Image.fromarray(img, "RGBA").save(out / f"{name}.png", optimize=True)
        lab, n = inner
        pockets = [(int((lab == k).sum()), *[int(v) for v in np.argwhere(lab == k).mean(0)[::-1]]) for k in range(1, n + 1) if (lab == k).sum() > 25]
        print(f"{name}: {img.shape[1]}x{img.shape[0]}, diferença {err:.1f}", pockets if "-v" in sys.argv else "")
        assert err <= 6, name


if __name__ == "__main__":
    main()

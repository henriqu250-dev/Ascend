"""Verificação do teste de estilo da Etapa 2 (identidade dos personagens e paleta do cenário).

Executar: python3 -I tools/estilo/verificar.py <pasta com a arte gerada>
Sai com código 1 se alguma regra falhar. Regras:
1. Cenário (praça, casa, fogo, vela): só cores da paleta oficial do ASCEND.
2. Quadros novos do herói: só cores que já existem nas artes oficiais do herói e da espada (nenhuma cor nova).
3. Cabeça/rosto: em todo quadro novo, cada pixel da cabeça é idêntico ao do quadro oficial (só deslocado), a não
   ser onde a espada ou o braço passam na frente; nos quadros de piscar, só a área do olho muda.
4. Os arquivos oficiais (herói, espada, lobo) estão idênticos aos do repositório.
"""
from __future__ import annotations

import glob
import hashlib
import json
import os
import subprocess
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import heroi as Hr  # noqa: E402
import pixel as P  # noqa: E402

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))


def colors(a: np.ndarray) -> set[tuple[int, int, int]]:
    m = a[..., 3] > 0
    return set(map(tuple, a[m][:, :3].tolist()))


def main(arte: str) -> int:
    falhas: list[str] = []
    # 1. cenário só com a paleta
    pal = set(map(tuple, P.PAL.tolist()))
    for n in ("praca-fundo", "praca-frente", "fogueira", "casa-fundo", "casa-fogo", "casa-vela"):
        a = np.array(Image.open(os.path.join(arte, f"{n}.png")).convert("RGBA"))
        extra = colors(a) - pal
        semi = int(((a[..., 3] > 0) & (a[..., 3] < 255)).sum())
        print(f"cenário {n}: {len(colors(a))} cores, fora da paleta {len(extra)}, pixels semitransparentes {semi}")
        if extra or semi:
            falhas.append(f"{n}: cores fora da paleta ou semitransparência")
    # 2. cores do herói ⊆ cores oficiais
    oficiais: set = set()
    for f in sorted(glob.glob(os.path.join(Hr.QUADROS, "*.png"))) + [Hr.ESPADA]:
        oficiais |= colors(np.array(Image.open(f).convert("RGBA")))
    for f in sorted(glob.glob(os.path.join(arte, "heroi-*.png"))):
        if f.endswith("folha.png"):
            continue
        a = np.array(Image.open(f).convert("RGBA"))
        extra = colors(a) - oficiais
        semi = int(((a[..., 3] > 0) & (a[..., 3] < 255)).sum())
        if extra or semi:
            falhas.append(f"{os.path.basename(f)}: {len(extra)} cores novas, {semi} semitransparentes")
    print(f"herói: {len(glob.glob(os.path.join(arte, 'heroi-*.png'))) - 1} quadros, todos só com cores oficiais" if not any("heroi" in x for x in falhas) else "herói: COR NOVA")
    # 3. cabeça idêntica
    p = Hr.Parts()
    base = Hr.load(Hr.BASE)
    head = base.copy()
    head[Hr.HEAD_ROWS:] = 0
    hy, hx = np.where(head[..., 3] > 0)
    for name, seq in Hr.SEQUENCES.items():
        for i, kw in enumerate(seq):
            img, info = Hr.pose(p, **kw)
            cover = Hr.COVER.pop(id(img))
            dx, dy = info["head"]
            same = covered = eye = diff = 0
            x0, x1, y0, y1 = Hr.EYE
            for y, x in zip(hy, hx):
                Y, X = y + dy, x + dx
                if np.array_equal(img[Y, X], base[y, x]):
                    same += 1
                elif cover[Y, X]:
                    covered += 1
                elif kw.get("closed_eye") and x0 <= x <= x1 and y0 <= y <= y1:
                    eye += 1
                else:
                    diff += 1
            print(f"cabeça {name}-{i}: {same} idênticos, {covered} atrás da espada/braço, {eye} do piscar, {diff} diferentes")
            if diff:
                falhas.append(f"cabeça {name}-{i}: {diff} pixels diferentes")
    fb = Hr.load(Hr.FRONT)
    fhead = fb.copy()
    fhead[40 + 20:] = 0  # cabeça do quadro de frente: linhas 0..59
    fy, fx = np.where(fhead[..., 3] > 0)
    feet = Hr.feet_of(fb)
    ox, oy = Hr.FRONT_FEET[0] - feet[0], Hr.FRONT_FEET[1] - feet[1]
    for name, img in Hr.front_frames():
        breathe = 1 if name == "casa-1" else 0
        same = eye = diff = 0
        for y, x in zip(fy, fx):
            if np.array_equal(img[y + oy + breathe, x + ox], fb[y, x]):
                same += 1
            elif name == "casa-piscar" and any(b[0] <= x <= b[1] and b[2] <= y <= b[3] for b, _ in Hr.FRONT_EYES):
                eye += 1
            else:
                diff += 1
        print(f"cabeça (frente) {name}: {same} idênticos, {eye} do piscar, {diff} diferentes")
        if diff:
            falhas.append(f"cabeça {name}: {diff} pixels diferentes")
    # 4. arquivos oficiais intactos (iguais ao último commit)
    r = subprocess.run(["git", "-C", RAIZ, "status", "--porcelain", "--", "public/game"], capture_output=True, text=True)
    print("arquivos oficiais em public/game: " + ("sem nenhuma mudança" if not r.stdout.strip() else "MUDARAM:\n" + r.stdout))
    if r.stdout.strip():
        falhas.append("public/game mudou")
    if falhas:
        print("FALHOU:\n- " + "\n- ".join(falhas))
        return 1
    print("OK: todas as regras de identidade e paleta passaram")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else os.path.join(RAIZ, "prototipos/etapa2-estilo/arte")))

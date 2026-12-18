"""Verificação de identidade dos quadros novos (docs/monstros-animacao.md, seção 9). Sai com 1 se algo falhar.

1. Só cores que já existem no sprite oficial daquele personagem, sem nenhum pixel semitransparente.
2. Rosto idêntico pixel a pixel ao oficial (só deslocado), a não ser onde uma peça passa na frente (máscara "cobre")
   ou nas caixas faciais declaradas daquele quadro (piscar, boca).
3. O sprite oficial é o mesmo de quando o personagem foi gerado (sha256).
4. Nenhum arquivo oficial em public/game/monstros ou public/game/bosses mudou (git status limpo).
5. As folhas publicadas (public/game/animacao/<id>/) devolvem exatamente os quadros verificados: o que o app
   desenha é o que passou pelas conferências acima.

Uso: python3 -I tools/animacao/verificar.py [pasta de personagem ...]   (sem argumentos: todas em art/animacao/)
"""
from __future__ import annotations

import glob
import json
import os
import subprocess
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rig  # noqa: E402

OFFICIAL_DIRS = ["public/game/monstros", "public/game/bosses"]


def _colors(a: np.ndarray) -> set:
    return set(map(tuple, a[a[..., 3] > 0][:, :3].tolist()))


def check_character(path: str, raiz: str = rig.RAIZ) -> list[str]:
    """Falhas de um personagem gerado (lista vazia = tudo certo)."""
    with open(os.path.join(path, "verificacao.json")) as fh:
        meta = json.load(fh)
    name = meta["key"]
    falhas: list[str] = []
    off_path = os.path.join(raiz, meta["official"])
    if rig.sha256(off_path) != meta["sha256"]:
        falhas.append(f"{name}: o sprite oficial ({meta['official']}) não é o mesmo de quando os quadros foram gerados")
    off = np.array(Image.open(off_path).convert("RGBA"))
    palette = _colors(off)
    face = rig.poly_mask(off.shape, [tuple(p) for p in meta["face"]]) & (off[..., 3] > 0)
    fy, fx = np.where(face)
    for i, fr in enumerate(meta["frames"]):
        img = np.array(Image.open(os.path.join(path, fr["file"])).convert("RGBA"))
        semi = int(((img[..., 3] > 0) & (img[..., 3] < 255)).sum())
        if semi:
            falhas.append(f"{name} quadro {i}: {semi} pixels semitransparentes")
        new = _colors(img) - palette
        if new:
            falhas.append(f"{name} quadro {i}: {len(new)} cor nova (fora do sprite oficial)")
        cover = np.array(Image.open(os.path.join(path, fr["cover"]))) > 0
        dx, dy = fr["face_offset"]
        Y, X = fy + dy, fx + dx
        inside = (Y >= 0) & (X >= 0) & (Y < img.shape[0]) & (X < img.shape[1])
        same = np.zeros(len(fy), bool)
        Yi, Xi = Y[inside], X[inside]
        same[inside] = (img[Yi, Xi] == off[fy[inside], fx[inside]]).all(axis=1) | cover[Yi, Xi]
        for x0, y0, x1, y1 in fr.get("facial", []):
            same |= (fx >= x0) & (fx <= x1) & (fy >= y0) & (fy <= y1)
        diff = int((~same).sum())
        if diff:
            falhas.append(f"{name} quadro {i}: {diff} pixels do rosto diferentes do oficial")
    falhas += check_sheets(path, meta, raiz)
    return falhas


def check_sheets(path: str, meta: dict, raiz: str) -> list[str]:
    """Cada quadro recortado das folhas publicadas tem de ser idêntico ao quadro verificado."""
    if "sheets" not in meta:
        return []
    name = meta["key"]
    l, t = meta["pad"][0], meta["pad"][1]
    sheets = []
    for s in meta["sheets"]:
        f = os.path.join(raiz, "public", s["file"])
        if not os.path.exists(f):
            return [f"{name}: a folha {s['file']} não existe"]
        sheets.append(np.array(Image.open(f).convert("RGBA")))
    falhas = []
    for i, (sh, x, y, w, h, ox, oy) in enumerate(meta["sheet_frames"]):
        want = np.array(Image.open(os.path.join(path, meta["frames"][i]["file"])).convert("RGBA"))
        got = np.zeros_like(want)
        got[oy + t:oy + t + h, ox + l:ox + l + w] = sheets[sh][y:y + h, x:x + w]
        if not np.array_equal(got, want):
            falhas.append(f"{name} quadro {i}: a folha publicada ({meta['sheets'][sh]['file']}) difere do quadro verificado")
    return falhas


def official_changes(porcelain: str) -> list[str]:
    """Falhas a partir da saída de `git status --porcelain` limitada às pastas oficiais."""
    lines = [ln for ln in porcelain.splitlines() if ln.strip()]
    return [f"arquivo oficial modificado: {ln[3:].strip()}" for ln in lines]


def check_official_untouched() -> list[str]:
    out = subprocess.run(["git", "-C", rig.RAIZ, "status", "--porcelain", "--", *OFFICIAL_DIRS], capture_output=True, text=True, check=True)
    return official_changes(out.stdout)


def main(argv: list[str]) -> int:
    dirs = argv or sorted(os.path.dirname(p) for p in glob.glob(os.path.join(rig.RAIZ, "art", "animacao", "*", "verificacao.json")))
    falhas = check_official_untouched()
    if not dirs:
        print("nenhum personagem com quadros novos ainda (fase 1)")
    for d in dirs:
        f = check_character(d)
        print(f"{os.path.basename(d.rstrip('/'))}: {'ok' if not f else 'FALHOU'}")
        falhas += f
    print("arquivos oficiais: " + ("intactos" if not check_official_untouched() else "MODIFICADOS"))
    if falhas:
        print("FALHOU:\n- " + "\n- ".join(falhas))
        return 1
    print("OK: identidade e paleta conferidas")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

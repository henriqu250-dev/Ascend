"""Motor dos quadros novos dos monstros e chefes (docs/monstros-animacao.md, seções 5, 6.1 e 9).

Regra: todo quadro novo é montado SÓ com partes do desenho oficial (public/game/<key>.png). Peças são recortadas
por polígono, reposicionadas e giradas com RotSprite (amplia 8x sem filtro, gira sem filtro, reduz pela cor mais
frequente): nenhuma cor nova, nenhum pixel semitransparente, nenhum borrão. O buraco que uma peça deixa é tapado
com as cores vizinhas do próprio personagem. Cada personagem gerado leva um verificacao.json para verificar.py.
"""
from __future__ import annotations

import hashlib
import json
import math
import os
from dataclasses import dataclass

import numpy as np
from PIL import Image, ImageDraw

RAIZ = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))


def official_path(key: str) -> str:
    return os.path.join(RAIZ, "public", "game", f"{key}.png")


def load_official(key: str) -> np.ndarray:
    return np.array(Image.open(official_path(key)).convert("RGBA"))


def sha256(path: str) -> str:
    with open(path, "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()


def poly_mask(shape: tuple[int, ...], poly: list[tuple[float, float]]) -> np.ndarray:
    m = Image.new("L", (shape[1], shape[0]), 0)
    ImageDraw.Draw(m).polygon([tuple(p) for p in poly], fill=255)
    return np.array(m) > 0


def cut(img: np.ndarray, poly: list[tuple[float, float]]) -> tuple[np.ndarray, np.ndarray]:
    """Recorta a peça dentro do polígono: devolve a peça (o resto transparente) e a máscara do buraco que ela deixa."""
    hole = poly_mask(img.shape, poly) & (img[..., 3] > 0)
    part = np.where(hole[..., None], img, 0).astype(np.uint8)
    return part, hole


def fill_hole(img: np.ndarray, hole: np.ndarray) -> np.ndarray:
    """Tapa o buraco com o pixel opaco mais próximo, fora do buraco, na mesma linha (as cores do próprio corpo)."""
    out = img.copy()
    w = img.shape[1]
    for y, x in zip(*np.where(hole)):
        best = None
        for d in range(1, w):
            for sx in (x + d, x - d):
                if 0 <= sx < w and not hole[y, sx] and img[y, sx, 3] > 0:
                    best = img[y, sx]
                    break
            if best is not None:
                break
        out[y, x] = best if best is not None else 0
    return out


def over(dst: np.ndarray, src: np.ndarray, ox: int, oy: int) -> None:
    """Cola src por cima de dst na posição (ox, oy): pixel opaco substitui, sem mistura."""
    h, w = src.shape[:2]
    H, W = dst.shape[:2]
    x0, y0, x1, y1 = max(0, ox), max(0, oy), min(W, ox + w), min(H, oy + h)
    if x1 <= x0 or y1 <= y0:
        return
    s = src[y0 - oy:y1 - oy, x0 - ox:x1 - ox]
    m = s[..., 3] > 0
    dst[y0:y1, x0:x1][m] = s[m]


def rotsprite(img: np.ndarray, angle: float, pivot: tuple[float, float], size: tuple[int, int], at: tuple[float, float]) -> np.ndarray:
    """Gira `img` em `angle` graus (horário na tela) em torno de `pivot` e põe o pivô em `at` num quadro `size` (w, h).
    Amplia 8x sem filtro, gira sem filtro (vizinho mais próximo) e reduz cada bloco 8x8 pela cor mais frequente entre
    os opacos (opaco se mais da metade do bloco for opaca). Só sai cor que já existia."""
    k = 8
    h, w = img.shape[:2]
    W, H = size
    yy, xx = np.mgrid[0:H * k, 0:W * k].astype(np.float32)
    a = math.radians(angle)
    ca, sa = math.cos(a), math.sin(a)
    dx, dy = xx + 0.5 - at[0] * k, yy + 0.5 - at[1] * k
    sx = np.floor((ca * dx + sa * dy) / k + pivot[0]).astype(int)
    sy = np.floor((-sa * dx + ca * dy) / k + pivot[1]).astype(int)
    ok = (sx >= 0) & (sy >= 0) & (sx < w) & (sy < h)
    keys_src = (img[..., 0].astype(np.int64) << 24) | (img[..., 1].astype(np.int64) << 16) | (img[..., 2].astype(np.int64) << 8) | img[..., 3]
    keys_src = np.where(img[..., 3] > 0, keys_src, -1)
    big = np.full((H * k, W * k), -1, np.int64)
    big[ok] = keys_src[sy[ok], sx[ok]]
    blocks = big.reshape(H, k, W, k).transpose(0, 2, 1, 3).reshape(H, W, k * k)
    s = np.sort(blocks, axis=2)
    idx = np.arange(k * k)
    change = np.ones_like(s, bool)
    change[..., 1:] = s[..., 1:] != s[..., :-1]
    start = np.maximum.accumulate(np.where(change, idx, 0), axis=2)
    run = np.where(s >= 0, idx - start + 1, 0)
    pick = np.take_along_axis(s, run.argmax(axis=2)[..., None], axis=2)[..., 0]
    opaque = (s >= 0).sum(axis=2) > (k * k) // 2
    out = np.zeros((H, W, 4), np.uint8)
    v = np.where(opaque, pick, 0)
    out[..., 0] = (v >> 24) & 255
    out[..., 1] = (v >> 16) & 255
    out[..., 2] = (v >> 8) & 255
    out[..., 3] = np.where(opaque, v & 255, 0)
    return out


def pack(frames: list[np.ndarray], max_w: int = 1024) -> tuple[np.ndarray, list[tuple[int, int, int, int, int, int]]]:
    """Folha justa: cada quadro recortado no que tem de opaco, em prateleiras. Devolve a folha e, para cada quadro,
    (x, y, w, h) na folha e (ox, oy), onde o recorte começava no quadro original."""
    trims = []
    for f in frames:
        ys, xs = np.where(f[..., 3] > 0)
        if len(xs) == 0:
            trims.append((f[:1, :1] * 0, 0, 0))
            continue
        x0, y0 = int(xs.min()), int(ys.min())
        trims.append((f[y0:int(ys.max()) + 1, x0:int(xs.max()) + 1], x0, y0))
    width = max([max_w] + [t[0].shape[1] for t in trims])
    order = sorted(range(len(trims)), key=lambda i: -trims[i][0].shape[0])
    rects: list = [None] * len(trims)
    x = y = shelf = 0
    for i in order:
        t = trims[i][0]
        h, w = t.shape[:2]
        if x + w > width:
            x, y, shelf = 0, y + shelf, 0
        rects[i] = (x, y, w, h, trims[i][1], trims[i][2])
        x += w
        shelf = max(shelf, h)
    atlas = np.zeros((max(1, y + shelf), width, 4), np.uint8)
    for (x, y, w, h, _, _), (t, _, _) in zip(rects, trims):
        atlas[y:y + h, x:x + w] = t
    return atlas, rects


@dataclass
class Frame:
    img: np.ndarray
    #: onde o sprite oficial (e o rosto) ficou neste quadro: deslocamento (dx, dy) em relação ao oficial
    face_offset: tuple[int, int]
    #: pixels do quadro cobertos por uma peça na frente do rosto (espada, pata): não contam como rosto mudado
    cover: np.ndarray


def write_character(out_dir: str, key: str, frames: list[Frame], face: list[tuple[float, float]], facial: dict[int, list[list[int]]], raiz: str = RAIZ) -> None:
    """Grava os quadros e o verificacao.json (o que verificar.py confere). `facial`: quadro → caixas [x0, y0, x1, y1]
    no sprite oficial onde o rosto pode mudar de propósito (piscar, boca abrindo), declaradas uma a uma. `raiz`: a
    pasta do projeto (os testes usam uma pasta temporária)."""
    os.makedirs(os.path.join(out_dir, "quadros"), exist_ok=True)
    os.makedirs(os.path.join(out_dir, "cobre"), exist_ok=True)
    off = os.path.join(raiz, "public", "game", f"{key}.png")
    meta = {
        "key": key,
        "official": os.path.relpath(off, raiz),
        "sha256": sha256(off),
        "face": [list(p) for p in face],
        "frames": [],
    }
    for i, fr in enumerate(frames):
        f = f"quadros/{i:03d}.png"
        c = f"cobre/{i:03d}.png"
        Image.fromarray(fr.img).save(os.path.join(out_dir, f))
        Image.fromarray((fr.cover.astype(np.uint8) * 255)).save(os.path.join(out_dir, c))
        meta["frames"].append({"file": f, "cover": c, "face_offset": list(fr.face_offset), "facial": facial.get(i, [])})
    with open(os.path.join(out_dir, "verificacao.json"), "w") as fh:
        json.dump(meta, fh, indent=1)

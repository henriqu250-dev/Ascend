"""Gerador dos quadros dos monstros vivos (plano da fase 2, seções 2, 6 e 11).

Cada personagem (tools/animacao/monstros/<id>.py) descreve as peças do desenho oficial (polígono e pivô), o rosto e
as poses de cada clipe. Aqui ficam:
- o recorte das peças e o tapa-buraco (o buraco que uma peça deixa no corpo é tapado com o pixel do corpo mais
  próximo — só cores do próprio personagem);
- a pose: cada peça deslocada em pixels inteiros e, se preciso, girada com RotSprite (rig.rotsprite); o rosto
  nunca gira, só se desloca;
- linhas inteiras do corpo repetidas ou tiradas (achatar e esticar o slime), nunca as do rosto;
- as curvas de suavização (entrada lenta, aceleração, desaceleração, passar do ponto);
- a saída: folhas justas (public/game/animacao/<id>/folha.png e entrada.png), os dados que o app lê
  (src/features/game/anim/monstros/dados/<id>.ts) e o material da verificação (art/animacao/<id>/).

Uso: python3 -I tools/animacao/gerar.py [slime esqueleto lobo]   (sem argumentos: todos)
"""
from __future__ import annotations

import hashlib
import importlib.util
import json
import math
import os
import sys
from dataclasses import dataclass, field
from typing import Callable, Sequence

import numpy as np
from PIL import Image
from scipy import ndimage

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rig  # noqa: E402

RAIZ = rig.RAIZ
Ease = Callable[[float], float]


# ---------- curvas de suavização ----------

def clamp01(u: float) -> float:
    return min(1.0, max(0.0, u))


def linear(u: float) -> float:
    return clamp01(u)


def ease_in(u: float) -> float:
    """Começa devagar e acelera (queda, antecipação indo)."""
    return clamp01(u) ** 2


def ease_out(u: float) -> float:
    """Sai rápido e desacelera (chegada, assentar)."""
    return 1 - (1 - clamp01(u)) ** 2


def ease_in_out(u: float) -> float:
    v = clamp01(u)
    return 2 * v * v if v < 0.5 else 1 - (-2 * v + 2) ** 2 / 2


def back_out(u: float, s: float = 1.9) -> float:
    """Desacelera, passa um pouco do ponto e volta (encaixe com peso)."""
    v = clamp01(u) - 1
    return 1 + (s + 1) * v ** 3 + s * v ** 2


def lerp(a: float, b: float, u: float) -> float:
    return a + (b - a) * u


class Track:
    """Valor ao longo do tempo a partir de chaves (t, valor[, curva]); a curva vale para o trecho que CHEGA na chave
    (padrão: ease_in_out). Antes da primeira e depois da última chave, o valor fica parado."""

    def __init__(self, keys: Sequence[tuple]):
        self.keys = [(float(k[0]), float(k[1]), k[2] if len(k) > 2 else ease_in_out) for k in keys]
        if any(b[0] < a[0] for a, b in zip(self.keys, self.keys[1:])):
            raise ValueError("chaves fora de ordem")

    def __call__(self, t: float) -> float:
        ks = self.keys
        if t <= ks[0][0]:
            return ks[0][1]
        for (t0, v0, _), (t1, v1, e) in zip(ks, ks[1:]):
            if t <= t1:
                return v1 if t1 == t0 else lerp(v0, v1, e((t - t0) / (t1 - t0)))
        return ks[-1][1]


# ---------- peças e poses ----------

@dataclass
class Piece:
    name: str
    #: polígono no sprite oficial ([] = o resto do corpo, depois de recortadas as outras peças)
    poly: list
    #: ponto em volta do qual a peça gira (pixels do oficial)
    pivot: tuple
    #: ordem de desenho (maior = na frente)
    z: int
    #: polígono da parte do buraco que fica ATRÁS (sobre o corpo) e é tapada com o corpo mais próximo
    fill: list | None = None
    #: de onde vêm as cores do tapa-buraco (padrão: todo o corpo que sobra)
    fill_from: list | None = None
    #: a peça tem o rosto (nunca gira)
    face: bool = False
    #: em que camada o buraco é tapado (padrão: o corpo); as cores vêm dessa mesma camada
    fill_into: str | None = None
    #: o tapa-buraco não usa os pixels de contorno (muito escuros): só o pelo/pele em volta
    fill_no_outline: bool = False


@dataclass
class Render:
    img: np.ndarray
    #: onde o canto do oficial ficaria (o rosto deslocado), no quadro
    face_offset: tuple
    #: pixels do quadro com o rosto coberto por uma peça na frente
    cover: np.ndarray


@dataclass
class Q:
    """Um quadro de um clipe: a imagem, quanto dura (ms), o evento que dispara quando começa, as caixas do rosto que
    mudam de propósito (mandíbula, piscar; em pixels do oficial) e se o rosto pode saltar a partir do anterior."""
    r: Render
    ms: int
    event: str | None = None
    facial: list = field(default_factory=list)
    jump: bool = False


class Character:
    def __init__(self, key: str, pad: tuple, pieces: list[Piece], body: Piece, face: list, raiz: str = RAIZ):
        self.key = key
        self.raiz = raiz
        self.official_file = os.path.join(raiz, "public", "game", f"{key}.png")
        self.official = np.array(Image.open(self.official_file).convert("RGBA"))
        self.h, self.w = self.official.shape[:2]
        #: margens (esquerda, cima, direita, baixo) do quadro em volta do oficial
        self.pad = pad
        self.face = face
        self.face_mask = rig.poly_mask(self.official.shape, face) & (self.official[..., 3] > 0)
        opaque = self.official[..., 3] > 0
        taken = np.zeros(opaque.shape, bool)
        self.layers: dict[str, tuple[np.ndarray, Piece]] = {}
        masks: dict[str, np.ndarray] = {}
        for p in pieces:
            m = rig.poly_mask(self.official.shape, p.poly) & opaque & ~taken
            taken |= m
            masks[p.name] = m
        masks[body.name] = opaque & ~taken
        imgs = {n: np.where(m[..., None], self.official, 0).astype(np.uint8) for n, m in masks.items()}
        for p in pieces:
            if p.fill:
                into = p.fill_into or body.name
                hole = masks[p.name] & rig.poly_mask(self.official.shape, p.fill)
                src = masks[into] & (rig.poly_mask(self.official.shape, p.fill_from) if p.fill_from else True)
                if p.fill_no_outline:
                    src &= self.official[..., :3].astype(int).sum(axis=2) >= 120
                imgs[into] = fill_nearest(imgs[into], self.official, hole, src)
        for p in pieces:
            self.layers[p.name] = (imgs[p.name], p)
        self.layers[body.name] = (imgs[body.name], body)
        faces = [n for n, (_, p) in self.layers.items() if p.face or (self.face_mask & masks[n]).sum() > self.face_mask.sum() // 2]
        self.face_piece = faces[0] if faces else body.name
        self.order = sorted(self.layers, key=lambda n: self.layers[n][1].z)
        self._rot: dict = {}

    @property
    def canvas(self) -> tuple[int, int]:
        l, t, r, b = self.pad
        return (self.w + l + r, self.h + t + b)

    def layer(self, name: str) -> np.ndarray:
        return self.layers[name][0]

    def rotated(self, name: str, ang: float) -> tuple[np.ndarray, int, int]:
        """A peça girada: imagem e canto (x, y) em pixels do oficial. Guardada por ângulo (passo de 0,25°)."""
        key = (name, round(ang * 4) / 4)
        if key in self._rot:
            return self._rot[key]
        img, p = self.layers[name]
        ys, xs = np.where(img[..., 3] > 0)
        x0, y0, x1, y1 = int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1
        crop = img[y0:y1, x0:x1]
        a = math.radians(key[1])
        px, py = p.pivot
        cs = [(x0, y0), (x1, y0), (x0, y1), (x1, y1)]
        rx = [px + (cx - px) * math.cos(a) - (cy - py) * math.sin(a) for cx, cy in cs]
        ry = [py + (cx - px) * math.sin(a) + (cy - py) * math.cos(a) for cx, cy in cs]
        ox, oy = math.floor(min(rx)) - 1, math.floor(min(ry)) - 1
        W, H = math.ceil(max(rx)) - ox + 2, math.ceil(max(ry)) - oy + 2
        out = rig.rotsprite(crop, key[1], (px - x0, py - y0), (W, H), (px - ox, py - oy))
        self._rot[key] = (out, ox, oy)
        return self._rot[key]

    def render(self, pose: dict, extra: Sequence[tuple[np.ndarray, int, int, int]] = ()) -> Render:
        """Monta um quadro. `pose`: peça → (dx, dy, ângulo[, linhas]) ou um dict com dx, dy, ang, rows (as linhas do
        oficial empilhadas a partir do topo da peça: achatar/esticar), clip ((x0, y0, x1, y1) em pixels do oficial:
        o que fica fora não aparece — atrás da poça, debaixo do chão) e img (a peça com o rosto de olhos fechados).
        `extra`: imagens a mais (img, x, y, z) em pixels do oficial (gotas de pixels do próprio personagem)."""
        l, t, _, _ = self.pad
        W, H = self.canvas
        out = np.zeros((H, W, 4), np.uint8)
        owner = np.full((H, W), -1, np.int16)
        face_off = None
        items = [(self.layers[n][1].z, i, n) for i, n in enumerate(self.order)]
        items += [(z, 1000 + i, (img, x, y)) for i, (img, x, y, z) in enumerate(extra)]
        for z, idx, what in sorted(items, key=lambda x: (x[0], x[1])):
            if isinstance(what, tuple):
                img, x, y = what
                _paste(out, owner, img, x + l, y + t, idx)
                continue
            name = what
            e = pose.get(name, (0, 0, 0))
            if not isinstance(e, dict):
                e = dict(zip(("dx", "dy", "ang", "rows"), e))
            dx, dy = int(round(e.get("dx", 0))), int(round(e.get("dy", 0)))
            ang, rows, clip, base = e.get("ang", 0), e.get("rows"), e.get("clip"), e.get("img")
            p = self.layers[name][1]
            if ang and (p.face or name == self.face_piece):
                raise ValueError(f"{self.key}: a peça com o rosto ({name}) não pode girar")
            fdy = 0
            if rows is not None:
                img, ox, oy, fdy = self.restack(name, rows, base)
            elif ang:
                img, ox, oy = self.rotated(name, ang)
            else:
                img, ox, oy = (self.layer(name) if base is None else base), 0, 0
            if clip is not None:
                img = _clipped(img, ox + dx, oy + dy, clip)
            _paste(out, owner, img, ox + dx + l, oy + dy + t, idx)
            if name == self.face_piece:
                face_off = (dx + l, dy + fdy + t)
        face_idx = self.order.index(self.face_piece)
        cover = np.zeros((H, W), bool)
        fy, fx = np.where(self.face_mask)
        Y, X = fy + face_off[1], fx + face_off[0]
        ok = (Y >= 0) & (X >= 0) & (Y < H) & (X < W)
        cover[Y[ok], X[ok]] = owner[Y[ok], X[ok]] != face_idx
        return Render(out, face_off, cover)

    def restack(self, name: str, rows: Sequence[int], base: np.ndarray | None = None) -> tuple[np.ndarray, int, int, int]:
        """A peça com as linhas `rows` (do oficial) empilhadas a partir do topo dela. Devolve a imagem, o canto e,
        se for a peça do rosto, quanto o rosto desceu (as linhas do rosto têm de vir inteiras e em ordem)."""
        img = self.layer(name) if base is None else base
        ys = np.where(img[..., 3].any(axis=1))[0]
        top = int(ys.min())
        out = np.zeros((max(img.shape[0], top + len(rows)),) + img.shape[1:], np.uint8)
        if len(rows):
            out[top:top + len(rows)] = img[list(rows)]
        fdy = 0
        if name == self.face_piece:
            frows = np.where(self.face_mask.any(axis=1))[0]
            f0, f1 = int(frows.min()), int(frows.max())
            idx = [i for i, r in enumerate(rows) if r == f0]
            if not idx or list(rows[idx[0]:idx[0] + f1 - f0 + 1]) != list(range(f0, f1 + 1)):
                raise ValueError(f"{self.key}: as linhas do rosto ({f0}–{f1}) têm de vir inteiras e em ordem")
            fdy = top + idx[0] - f0
        return out, 0, 0, fdy


def fill_nearest(layer: np.ndarray, official: np.ndarray, hole: np.ndarray, src: np.ndarray) -> np.ndarray:
    """Tapa `hole` com o pixel de `src` mais próximo (cores do próprio personagem)."""
    if not hole.any() or not src.any():
        return layer
    _, (iy, ix) = ndimage.distance_transform_edt(~src, return_indices=True)
    out = layer.copy()
    out[hole] = official[iy[hole], ix[hole]]
    return out


def _clipped(img: np.ndarray, ox: int, oy: int, clip: tuple) -> np.ndarray:
    """A imagem posta em (ox, oy) sem o que cai fora de `clip`: (x0, y0, x1, y1) em pixels do oficial (fim exclusivo)
    ou uma função (x, y) → manter (a poça se formando, em elipse)."""
    h, w = img.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    if callable(clip):
        keep = clip(xx + ox, yy + oy)
    else:
        x0, y0, x1, y1 = clip
        keep = (xx + ox >= x0) & (xx + ox < x1) & (yy + oy >= y0) & (yy + oy < y1)
    return np.where(keep[..., None], img, 0).astype(np.uint8)


def _paste(dst: np.ndarray, owner: np.ndarray, src: np.ndarray, ox: int, oy: int, idx: int) -> None:
    h, w = src.shape[:2]
    H, W = dst.shape[:2]
    x0, y0, x1, y1 = max(0, ox), max(0, oy), min(W, ox + w), min(H, oy + h)
    if x1 <= x0 or y1 <= y0:
        return
    s = src[y0 - oy:y1 - oy, x0 - ox:x1 - ox]
    m = s[..., 3] > 0
    dst[y0:y1, x0:x1][m] = s[m]
    owner[y0:y1, x0:x1][m] = idx


def pixels(c: Character, name: str, box: tuple[int, int, int, int]) -> np.ndarray:
    """Um pedaço retangular de uma peça (pixels do oficial), para gotas e lascas feitas do próprio personagem."""
    x0, y0, x1, y1 = box
    return c.layer(name)[y0:y1, x0:x1].copy()


# ---------- saída ----------

SHEET_OF = {"entrance": 1, "exit": 1}
CLIPS = ("entrance", "idle", "attack", "hit", "defeat", "exit")


def unpack(atlas: np.ndarray, rect: tuple, shape: tuple) -> np.ndarray:
    x, y, w, h, ox, oy = rect
    out = np.zeros(shape, np.uint8)
    out[oy:oy + h, ox:ox + w] = atlas[y:y + h, x:x + w]
    return out


def _hash(a: np.ndarray) -> str:
    return hashlib.sha1(a.tobytes() + str(a.shape).encode()).hexdigest()


def write_outputs(c: Character, cid: str, clips: dict[str, list[Q]], raiz: str = RAIZ, ts_name: str | None = None) -> dict:
    """Grava as folhas, os dados do app e o material da verificação. Devolve medidas (quadros, únicos, bytes)."""
    missing = [n for n in CLIPS if not clips.get(n)]
    if missing:
        raise ValueError(f"{cid}: faltam os clipes {missing}")
    l, t, _, _ = c.pad
    # quadros únicos por folha (o mesmo quadro em dois clipes da mesma folha vira um só)
    per_sheet: list[list[np.ndarray]] = [[], []]
    seen: list[dict[str, int]] = [{}, {}]
    frame_ids: dict[tuple[int, str], int] = {}
    uniq: list[tuple[int, int, Q]] = []  # (folha, índice na folha, quadro)
    for name in CLIPS:
        sh = SHEET_OF.get(name, 0)
        for q in clips[name]:
            h = _hash(q.r.img)
            if h not in seen[sh]:
                seen[sh][h] = len(per_sheet[sh])
                per_sheet[sh].append(q.r.img)
                frame_ids[(sh, h)] = len(uniq)
                uniq.append((sh, seen[sh][h], q))
    files = [f"game/animacao/{cid}/folha.png", f"game/animacao/{cid}/entrada.png"]
    rects: list[list] = []
    sizes = []
    for sh, imgs in enumerate(per_sheet):
        atlas, rs = rig.pack(imgs, max_w=1024)
        path = os.path.join(raiz, "public", files[sh])
        os.makedirs(os.path.dirname(path), exist_ok=True)
        Image.fromarray(atlas).save(path)
        rects.append(rs)
        sizes.append({"file": files[sh], "w": int(atlas.shape[1]), "h": int(atlas.shape[0]), "bytes": os.path.getsize(path)})
    frames = []
    for sh, i, _ in uniq:
        x, y, w, h, ox, oy = rects[sh][i]
        frames.append([sh, x, y, w, h, ox - l, oy - t])

    def clip_ts(name: str) -> str:
        sh = SHEET_OF.get(name, 0)
        ids = [frame_ids[(sh, _hash(q.r.img))] for q in clips[name]]
        ms = [int(q.ms) for q in clips[name]]
        ev = [f'{{ frame: {i}, name: "{q.event}" }}' for i, q in enumerate(clips[name]) if q.event]
        evs = f", events: [{', '.join(ev)}]" if ev else ""
        return f"    {name}: {{ frames: {json.dumps(ids)}, durations: {json.dumps(ms)}{evs} }},"

    const = ts_name or cid.upper()
    ts = "\n".join([
        f"// Gerado por tools/animacao/gerar.py a partir de public/game/{c.key}.png — não editar à mão.",
        f"// Quadros únicos: {len(frames)}. Folhas: " + ", ".join(f"{s['file']} ({s['w']}×{s['h']})" for s in sizes) + ".",
        'import type { FramedRigData } from "../registro.ts";',
        "",
        f"export const {const}: FramedRigData = {{",
        f'  sprite: "{c.key}",',
        f"  size: {{ w: {c.w}, h: {c.h} }},",
        f"  sheets: [{', '.join(json.dumps(f) for f in files)}],",
        "  frames: [",
        *[f"    {json.dumps(f).replace(',', ', ')}," for f in frames],
        "  ],",
        "  clips: {",
        *[clip_ts(n) for n in CLIPS],
        "  },",
        "};",
        "",
    ])
    ts_path = os.path.join(raiz, "src", "features", "game", "anim", "monstros", "dados", f"{cid}.ts")
    os.makedirs(os.path.dirname(ts_path), exist_ok=True)
    with open(ts_path, "w") as fh:
        fh.write(ts)

    # verificação: cada quadro único, o rosto deslocado, o que cobre o rosto e as caixas faciais declaradas
    art = os.path.join(raiz, "art", "animacao", cid)
    for sub in ("quadros", "cobre"):
        d = os.path.join(art, sub)
        if os.path.isdir(d):
            for f in os.listdir(d):
                os.remove(os.path.join(d, f))
    vframes = [rig.Frame(q.r.img, q.r.face_offset, q.r.cover) for _, _, q in uniq]
    facial = {i: q.facial for i, (_, _, q) in enumerate(uniq) if q.facial}
    rig.write_character(art, c.key, vframes, c.face, facial, raiz=raiz)
    meta_path = os.path.join(art, "verificacao.json")
    with open(meta_path) as fh:
        meta = json.load(fh)
    meta["pad"] = list(c.pad)
    meta["canvas"] = list(c.canvas)
    meta["sheets"] = sizes
    meta["sheet_frames"] = frames
    meta["clips"] = {
        n: [{"frame": frame_ids[(SHEET_OF.get(n, 0), _hash(q.r.img))], "ms": int(q.ms), "event": q.event, "jump": q.jump} for q in clips[n]]
        for n in CLIPS
    }
    with open(meta_path, "w") as fh:
        json.dump(meta, fh, indent=1)
    return {"quadros": sum(len(v) for v in clips.values()), "unicos": len(frames), "folhas": sizes}


def load_monster(cid: str):
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "monstros", f"{cid}.py")
    spec = importlib.util.spec_from_file_location(f"monstro_{cid}", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def main(argv: list[str]) -> int:
    ids = argv or ["slime", "esqueleto", "lobo"]
    for cid in ids:
        mod = load_monster(cid)
        c, clips = mod.build()
        out = write_outputs(c, cid, clips, ts_name=mod.TS_NAME)
        dims = ", ".join(f"{s['file'].split('/')[-1]} {s['w']}×{s['h']} ({s['bytes'] // 1024} KB)" for s in out["folhas"])
        print(f"{cid}: {out['quadros']} quadros nos clipes, {out['unicos']} únicos; {dims}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

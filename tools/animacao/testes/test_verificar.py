"""Testes da ferramenta de animação (fase 1 dos monstros vivos, docs/monstros-animacao.md, seção 9).

Monta um personagem de amostra a partir do slime oficial numa pasta temporária (nada vai para public/) e confere que
a verificação passa quando tudo está certo e FALHA quando alguém mexe: cor nova, pixel do rosto, semitransparência,
sprite oficial diferente do registrado, exceção facial fora do lugar e arquivos oficiais modificados.

Executar: python3 -I -m unittest discover -s tools/animacao/testes -v
"""
from __future__ import annotations

import json
import os
import shutil
import sys
import tempfile
import unittest

import numpy as np
from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(AQUI))

import rig  # noqa: E402
import verificar  # noqa: E402

KEY = "monstros/slime"
FACE = [(25, 20), (72, 20), (72, 52), (25, 52)]  # região do rosto no sprite oficial (olhos e boca)


def colors(a: np.ndarray) -> set:
    return set(map(tuple, a[a[..., 3] > 0][:, :3].tolist()))


class Amostra(unittest.TestCase):
    def setUp(self) -> None:
        self.dir = tempfile.mkdtemp(prefix="rig-")
        off = rig.load_official(KEY)
        self.off = off
        h, w = off.shape[:2]
        # quadro 0: a pose oficial deslocada (2, 1) num quadro maior
        f0 = np.zeros((h + 8, w + 8, 4), np.uint8)
        rig.over(f0, off, 2, 1)
        # quadro 1: a ponta de baixo à direita (bem longe do rosto) recortada, buraco tapado e girada 12° no lugar
        part, hole = rig.cut(off, [(76, 54), (96, 54), (96, 65), (76, 65)])
        body = rig.fill_hole(np.where(hole[..., None], 0, off).astype(np.uint8), hole)
        f1 = np.zeros((h + 8, w + 8, 4), np.uint8)
        rig.over(f1, body, 2, 1)
        turned = rig.rotsprite(part, 12, (76, 58), (w + 8, h + 8), (78, 59))
        rig.over(f1, turned, 0, 0)
        cover1 = turned[..., 3] > 0
        self.frames = [
            rig.Frame(f0, (2, 1), np.zeros(f0.shape[:2], bool)),
            rig.Frame(f1, (2, 1), cover1),
        ]
        rig.write_character(self.dir, KEY, self.frames, FACE, {})

    def tearDown(self) -> None:
        shutil.rmtree(self.dir, ignore_errors=True)

    def frame_path(self, i: int) -> str:
        meta = json.load(open(os.path.join(self.dir, "verificacao.json")))
        return os.path.join(self.dir, meta["frames"][i]["file"])

    def edit(self, i: int, fn) -> None:
        p = self.frame_path(i)
        a = np.array(Image.open(p).convert("RGBA"))
        fn(a)
        Image.fromarray(a).save(p)

    def face_pixel(self) -> tuple[int, int]:
        """Um pixel opaco do rosto no quadro 0 (coordenadas do quadro)."""
        mask = rig.poly_mask(self.off.shape[:2], FACE) & (self.off[..., 3] > 0)
        ys, xs = np.where(mask)
        return int(xs[len(xs) // 2]) + 2, int(ys[len(ys) // 2]) + 1

    def test_amostra_valida_passa(self) -> None:
        self.assertEqual(verificar.check_character(self.dir), [])

    def test_cor_nova_falha(self) -> None:
        self.edit(0, lambda a: a.__setitem__((60, 3), (1, 2, 3, 255)))
        falhas = verificar.check_character(self.dir)
        self.assertTrue(any("cor nova" in f for f in falhas), falhas)

    def test_pixel_do_rosto_mudado_falha(self) -> None:
        x, y = self.face_pixel()
        other = next(c for c in colors(self.off) if c != tuple(self.off[y - 1, x - 2][:3]))
        self.edit(0, lambda a: a.__setitem__((y, x), (*other, 255)))
        falhas = verificar.check_character(self.dir)
        self.assertTrue(any("rosto" in f for f in falhas), falhas)
        self.assertFalse(any("cor nova" in f for f in falhas), "a cor existe no oficial: a falha é só do rosto")

    def test_pixel_semitransparente_falha(self) -> None:
        def semi(a: np.ndarray) -> None:
            ys, xs = np.where(a[..., 3] == 255)
            a[ys[0], xs[0], 3] = 128

        self.edit(1, semi)
        falhas = verificar.check_character(self.dir)
        self.assertTrue(any("semitranspar" in f for f in falhas), falhas)

    def test_sprite_oficial_diferente_do_registrado_falha(self) -> None:
        p = os.path.join(self.dir, "verificacao.json")
        meta = json.load(open(p))
        meta["sha256"] = "0" * 64
        json.dump(meta, open(p, "w"))
        falhas = verificar.check_character(self.dir)
        self.assertTrue(any("sprite oficial" in f for f in falhas), falhas)

    def test_excecao_facial_declarada_passa_e_fora_dela_falha(self) -> None:
        x, y = self.face_pixel()
        other = next(c for c in colors(self.off) if c != tuple(self.off[y - 1, x - 2][:3]))
        self.edit(0, lambda a: a.__setitem__((y, x), (*other, 255)))
        p = os.path.join(self.dir, "verificacao.json")
        meta = json.load(open(p))
        ox, oy = x - 2, y - 1  # coordenadas no sprite oficial
        meta["frames"][0]["facial"] = [[ox - 1, oy - 1, ox + 1, oy + 1]]
        json.dump(meta, open(p, "w"))
        self.assertEqual(verificar.check_character(self.dir), [], "dentro da exceção declarada (piscar, boca) vale")
        meta["frames"][0]["facial"] = [[ox + 5, oy + 5, ox + 8, oy + 8]]
        json.dump(meta, open(p, "w"))
        self.assertTrue(any("rosto" in f for f in verificar.check_character(self.dir)))

    def test_o_que_a_peca_cobre_na_frente_do_rosto_nao_conta(self) -> None:
        x, y = self.face_pixel()
        other = next(c for c in colors(self.off) if c != tuple(self.off[y - 1, x - 2][:3]))
        self.edit(0, lambda a: a.__setitem__((y, x), (*other, 255)))
        cover = os.path.join(self.dir, json.load(open(os.path.join(self.dir, "verificacao.json")))["frames"][0]["cover"])
        m = np.array(Image.open(cover))
        m[y, x] = 255
        Image.fromarray(m).save(cover)
        self.assertEqual(verificar.check_character(self.dir), [])


class Motor(unittest.TestCase):
    def test_rotsprite_nao_cria_cor_nem_borrao(self) -> None:
        off = rig.load_official(KEY)
        for ang in (7, 33, 90, 145):
            out = rig.rotsprite(off, ang, (48, 32), (140, 140), (70, 70))
            self.assertTrue(colors(out) <= colors(off), ang)
            self.assertFalse(((out[..., 3] > 0) & (out[..., 3] < 255)).any(), ang)

    def test_pack_guarda_cada_quadro(self) -> None:
        off = rig.load_official(KEY)
        a = np.zeros((80, 110, 4), np.uint8)
        rig.over(a, off, 5, 3)
        b = rig.rotsprite(off, 20, (48, 32), (130, 120), (60, 60))
        atlas, rects = rig.pack([a, b])
        for img, (x, y, w, h, ox, oy) in zip([a, b], rects):
            ys, xs = np.where(img[..., 3] > 0)
            self.assertEqual((ox, oy, w, h), (xs.min(), ys.min(), xs.max() - xs.min() + 1, ys.max() - ys.min() + 1))
            np.testing.assert_array_equal(atlas[y:y + h, x:x + w], img[oy:oy + h, ox:ox + w])

    def test_arquivos_oficiais_modificados_falham(self) -> None:
        self.assertEqual(verificar.official_changes(""), [])
        falhas = verificar.official_changes(" M public/game/monstros/slime.png\n")
        self.assertTrue(falhas and "public/game/monstros/slime.png" in falhas[0], falhas)

    def test_repositorio_hoje_sem_mudanca_nos_oficiais(self) -> None:
        self.assertEqual(verificar.check_official_untouched(), [])


if __name__ == "__main__":
    unittest.main()

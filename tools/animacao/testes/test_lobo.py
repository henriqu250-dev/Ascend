"""Testes dos comportamentos do lobo (plano da fase 2, seção 3.2), nos quadros gerados de verdade
(art/animacao/lobo/) e nas poses que os produzem (tools/animacao/monstros/lobo.py):
- galope e trote são andaduras diferentes: no galope as traseiras e as dianteiras se alternam; no trote os pares
  diagonais pisam juntos, o corpo quica duas vezes por ciclo e as patas sobem mais;
- derrapagem: todas as patas no chão em todos os quadros; o peso vai para a frente e volta;
- espera: arranha o chão com a pata no chão; rosna com a boca (caixa declarada);
- ataque: a cabeça baixa na antecipação, a boca se fecha na mordida e o clipe termina na pose oficial;
- dano: a cabeça vai para trás; derrota: a cabeça termina bem mais baixa, caída no chão;
- saída: só quadros que já existem (os do galope da entrada); nenhuma pata passa do chão em nenhum quadro.
"""
from __future__ import annotations

import json
import math
import os
import sys
import unittest

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import gerar  # noqa: E402
import rig  # noqa: E402

ART = os.path.join(rig.RAIZ, "art", "animacao", "lobo")
lobo = gerar.load_monster("lobo")


def meta() -> dict:
    with open(os.path.join(ART, "verificacao.json")) as fh:
        return json.load(fh)


def frame_img(m: dict, i: int) -> np.ndarray:
    return np.array(Image.open(os.path.join(ART, m["frames"][i]["file"])).convert("RGBA"))


def face(m: dict, q: dict) -> tuple:
    return tuple(m["frames"][q["frame"]]["face_offset"])


def lowest_row(img: np.ndarray) -> int:
    return int(np.where(img[..., 3].any(axis=1))[0].max())


@unittest.skipUnless(os.path.exists(os.path.join(ART, "verificacao.json")), "lobo ainda não gerado")
class Lobo(unittest.TestCase):
    def test_galope_e_trote_sao_andaduras_diferentes(self):
        ps = [i / 12 for i in range(12)]
        g = [lobo.gallop_pose(p) for p in ps]
        t = [lobo.trot_pose(p) for p in ps]

        def ang(pose, leg):  # ângulo próprio da pata (sem a inclinação do corpo)
            return pose[leg][2] - pose["corpo"][2]

        # trote: pares diagonais juntos e os dois pares opostos
        for pose in t:
            a, b = ang(pose, "frente_perto"), ang(pose, "tras_longe")
            c, d = ang(pose, "frente_longe"), ang(pose, "tras_perto")
            if abs(a) > 2:
                self.assertEqual(math.copysign(1, a), math.copysign(1, b), "par diagonal fora de compasso")
                self.assertEqual(math.copysign(1, a), -math.copysign(1, c), "os dois pares deviam se opor")
                self.assertEqual(math.copysign(1, c), math.copysign(1, d))
        # galope: traseira e dianteira de perto se opõem (não é o trote mais lento)
        opp = sum(1 for pose in g if ang(pose, "tras_perto") * ang(pose, "frente_perto") < 0)
        self.assertGreaterEqual(opp, 9)
        # o corpo quica duas vezes por ciclo no trote e uma no galope
        def bobs(poses):
            ys = [p["corpo"][1] for p in poses]
            return sum(1 for i in range(len(ys)) if ys[i] < ys[i - 1] and ys[i] <= ys[(i + 1) % len(ys)])
        self.assertEqual(bobs(t), 2)
        self.assertEqual(bobs(g), 1)
        # no trote a pata sobe mais (levanta e põe) e o passo é mais curto
        self.assertGreater(min(p[l][1] - p["corpo"][1] for p in g for l in lobo.LEG_NAMES), min(p[l][1] - p["corpo"][1] for p in t for l in lobo.LEG_NAMES))
        self.assertLess(max(abs(ang(p, l)) for p in t for l in lobo.LEG_NAMES), max(abs(ang(p, l)) for p in g for l in lobo.LEG_NAMES))
        # e os quadros do trote não são quadros do galope
        m = meta()
        qs = m["clips"]["entrance"]
        i_trot = next(i for i, q in enumerate(qs) if q["event"] == "trota")
        i_skid = next(i for i, q in enumerate(qs) if q["event"] == "derrapa")
        gallop_ids = {q["frame"] for q in qs[:i_trot]}
        self.assertFalse({q["frame"] for q in qs[i_trot:i_skid]} & gallop_ids)

    def test_derrapagem_com_as_patas_no_chao_e_o_peso_indo_e_voltando(self):
        m = meta()
        qs = m["clips"]["entrance"]
        i0 = next(i for i, q in enumerate(qs) if q["event"] == "derrapa")
        i1 = next(i for i, q in enumerate(qs) if q["event"] == "rosna")
        ground = m["pad"][1] + lobo.GROUND
        for q in qs[i0:i1]:
            self.assertEqual(lowest_row(frame_img(m, q["frame"])), ground, "pata fora do chão na derrapagem")
        # todas as quatro patas tocam o chão (as poses plantam as quatro)
        c = lobo.make()
        for ms, pose in lobo.skid_keys():
            p = lobo.on_ground(c, pose, lobo.ALL)
            for leg in lobo.LEG_NAMES:
                self.assertEqual(lobo.leg_bottom(c, leg, p[leg][2]) + round(p[leg][1]), lobo.GROUND, leg)
        # o rosto (cabeça) vai para trás na freada, depois para a frente além do ponto de partida, e volta
        xs = [face(m, q)[0] for q in qs[i0:i1]]
        brake = xs[0]
        fwd = max(xs)
        self.assertGreaterEqual(fwd - brake, 5, "o peso não veio para a frente")
        self.assertLess(xs[-1], fwd, "o peso não voltou")

    def test_espera_arranha_e_rosna(self):
        m = meta()
        qs = m["clips"]["idle"]
        k = next(i for i, q in enumerate(qs) if q["event"] == "arranha")
        self.assertEqual(lowest_row(frame_img(m, qs[k]["frame"])), m["pad"][1] + lobo.GROUND, "arranha com a pata no chão")
        r = next(i for i, q in enumerate(qs) if q["event"] == "rosna")
        self.assertTrue(m["frames"][qs[r]["frame"]].get("facial"), "rosnado mexe a boca: caixa declarada")

    def test_ataque_antecipa_morde_e_volta_a_pose_oficial(self):
        m = meta()
        qs = m["clips"]["attack"]
        rest = face(m, m["clips"]["idle"][0])
        leap = next(i for i, q in enumerate(qs) if q["event"] == "salto")
        bite = next(i for i, q in enumerate(qs) if q["event"] == "golpe")
        pre = face(m, qs[leap - 1])
        self.assertGreaterEqual(pre[1] - rest[1], 6, "a cabeça não baixou na antecipação")
        self.assertLess(pre[0], rest[0], "a cabeça não recuou na antecipação")
        self.assertGreaterEqual(sum(q["ms"] for q in qs[:leap]), 250, "antecipação curta demais para ser lida")
        self.assertTrue(m["frames"][qs[bite]["frame"]].get("facial"), "a mordida fecha a boca (caixa declarada)")
        jump = face(m, qs[leap])
        self.assertLess(jump[1], rest[1], "no salto o corpo sobe")
        self.assertEqual(qs[-1]["frame"], m["clips"]["idle"][0]["frame"], "termina na pose oficial")

    def test_dano_leva_a_cabeca_para_tras(self):
        m = meta()
        rest = face(m, m["clips"]["idle"][0])
        first = face(m, m["clips"]["hit"][0])
        self.assertLessEqual(first[0] - rest[0], -8)
        self.assertEqual(m["clips"]["hit"][-1]["frame"], m["clips"]["idle"][0]["frame"])

    def test_derrota_termina_caido(self):
        m = meta()
        rest = face(m, m["clips"]["idle"][0])
        last = m["clips"]["defeat"][-1]
        self.assertGreaterEqual(face(m, last)[1] - rest[1], 15, "a cabeça não caiu")
        self.assertGreaterEqual(last["ms"], 300, "fica caído um instante antes de se desfazer")

    def test_saida_so_com_quadros_do_galope(self):
        m = meta()
        ent = m["clips"]["entrance"]
        i_trot = next(i for i, q in enumerate(ent) if q["event"] == "trota")
        gallop_ids = {q["frame"] for q in ent[:i_trot]}
        self.assertTrue({q["frame"] for q in m["clips"]["exit"]} <= gallop_ids)

    def test_nenhuma_pata_abaixo_do_chao(self):
        m = meta()
        ground = m["pad"][1] + lobo.GROUND
        for i in range(len(m["frames"])):
            self.assertLessEqual(lowest_row(frame_img(m, i)), ground, f"quadro {i}")


if __name__ == "__main__":
    unittest.main()

// GERADO por tools/arte/cenario.py — não editar à mão.
// Cenário montado das partes da arte aprovada (art/referencias/cenario-batalha.png); medidas em pixels do original.

export interface SceneLayerRect { x: number; y: number; w: number; h: number; pixels: number }
export interface SceneComposite {
  file: string;
  w: number;
  h: number;
  layers: { copa: SceneLayerRect; estandarte: SceneLayerRect; trepadeira: SceneLayerRect };
  /** Centro da chama do lampião, do sol e a base da copa (onde as folhas se prendem), no composto. */
  lampiao: [number, number];
  /** Canto do recorte da chama do lampião (LAMPIAO_CHAMA) no composto. */
  lampiaoTopo: [number, number];
  sol: [number, number];
  copaBase: [number, number];
}

export const SCENE_RETRATO: SceneComposite = {"file": "game/cenario/retrato/", "w": 640, "h": 1280, "layers": {"copa": {"x": 0, "y": 0, "w": 454, "h": 622, "pixels": 78269}, "estandarte": {"x": 109, "y": 686, "w": 81, "h": 166, "pixels": 9047}, "trepadeira": {"x": 414, "y": 567, "w": 226, "h": 395, "pixels": 6733}}, "lampiao": [331, 769], "lampiaoTopo": [303, 735], "sol": [320, 629], "copaBase": [0, 639]};
export const SCENE_PAISAGEM: SceneComposite = {"file": "game/cenario/paisagem/", "w": 1400, "h": 860, "layers": {"copa": {"x": 0, "y": 0, "w": 468, "h": 203, "pixels": 14991}, "estandarte": {"x": 123, "y": 266, "w": 81, "h": 166, "pixels": 9054}, "trepadeira": {"x": 1233, "y": 147, "w": 167, "h": 395, "pixels": 5912}}, "lampiao": [1150, 349], "lampiaoTopo": [1122, 315], "sol": [709, 209], "copaBase": [14, 219]};

/** Retrato: pixels lógicos do palco por pixel do composto (2 pixels do aparelho no celular de fator 5). */
export const SCENE_RETRATO_SCALE = 0.4;
/** Recorte da paisagem no original e do retrato: miolo, alas e céu acrescentado. */
export const SCENE_GEOMETRY = {"landscape": {"x": 136, "y": 81}, "portrait": {"ext": 339, "farX": 525, "dxl": -150, "dxr": -955}};

export const LAMPIAO_CHAMA = {"origX": 1258, "origY": 396, "w": 58, "h": 82, "frames": 6, "pixels": 1011};
export const FOGUEIRA_CHAMA = {"w": 99, "h": 146, "frames": 6, "pixels": 989};
export const NUVENS = [{"sx": 0, "w": 186, "h": 44, "origX": 628, "origY": 64}, {"sx": 186, "w": 172, "h": 50, "origX": 1012, "origY": 64}, {"sx": 358, "w": 158, "h": 36, "origX": 896, "origY": 116}, {"sx": 516, "w": 70, "h": 22, "origX": 1236, "origY": 86}];

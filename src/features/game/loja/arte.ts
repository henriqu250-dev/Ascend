// Que arquivo desenha cada item.
import { swordArt, type GearId, type Item } from "../../../domain/game/itens.ts";
import { isPetId } from "../../../domain/game/pets.ts";

/** O arquivo do desenho. Quem já tinha um companheiro que ainda não foi remodelado continua a vê-lo como era. */
export function artOf(item: Item): string {
  if (isPetId(item.id)) return item.drawn ? `game/companheiros/${item.id}.png` : `game/pets/${item.id}.png`;
  if (item.category === "arma") return `game/espadas/${swordArt(item.id as GearId)}.png`;
  return item.set ? `game/armaduras/${item.set}-${item.category === "armadura" ? "corpo" : item.category}.png` : "game/armaduras/heroi-corpo.png";
}

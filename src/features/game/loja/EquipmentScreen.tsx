// Equipamento (#/jogo/equipamento): o que o herói leva em cada espaço, quem anda com ele e o que isso muda.
import { useState } from "react";
import { gameHref } from "../../../app/router.ts";
import type { GameState } from "../../../domain/game/engine.ts";
import { gearOf, itemById, SLOT_NAMES, SLOTS, wornOn, type Item, type ItemId } from "../../../domain/game/itens.ts";
import { GAME, MATERIAL_NAMES } from "../../../domain/game/rules.ts";
import { plural } from "../../../domain/shared/format.ts";
import { GroupedList, ListRow, ProgressLine, Section, Surface } from "../../../ui/index.ts";
import { effectOf, fullName, ItemSheet } from "./ItemSheet.tsx";
import { GameShell, ItemArt } from "./Shell.tsx";

/** O que falta para o próximo material. */
function growth(item: Item, state: GameState): { text: string; value: number } | null {
  if (!item.starting) return null;
  const e = item.id === "espada" ? state.sword : state.armor;
  if (e.nextAt === null || e.nextMaterial === null) return { text: "Material mais alto alcançado", value: 1 };
  const next = MATERIAL_NAMES[e.nextMaterial];
  if (item.id === "espada") return { text: `${e.points} de ${e.nextAt} pontos de recorde para ${next}`, value: e.points / e.nextAt };
  const need = e.nextAt * GAME.cleanWavesPerArmor;
  return { text: `Faltam ${plural(need - state.cleanWaves, "onda limpa", "ondas limpas")} para ${next}`, value: state.cleanWaves / need };
}

export function EquipmentScreen() {
  const [picked, setPicked] = useState<Item | null>(null);
  return (
    <GameShell title="Equipamento" back={{ href: gameHref("onda"), label: "Jogo" }}>
      {(game, today, reload) => {
        const { state, record } = game;
        const worn = wornOn(gearOf(record).changes, today);
        const places: { name: string; id: ItemId | null; empty: string }[] = [
          ...SLOTS.map((s) => ({ name: SLOT_NAMES[s], id: worn[s], empty: s === "acessorio" ? "Nenhum acessório" : s === "arma" ? "Nenhuma arma equipada" : "Nenhuma armadura equipada" })),
          { name: "Companheiro", id: record.companion, empty: "Ninguém com você" },
        ];
        return (
          <>
            <ul className="slots" aria-label="Em uso">
              {places.map(({ name, id, empty }) => {
                const item = id ? itemById(id) : null;
                const grow = item ? growth(item, state) : null;
                const body = (
                  <>
                    {item ? <ItemArt item={item} /> : <span className="item-art item-art--none" aria-hidden="true" />}
                    <span className="slot__text">
                      <span className="slot__place">{name}</span>
                      <span className="slot__name">{item ? fullName(item, state) : empty}</span>
                      {item && effectOf(item, state) ? <span>{effectOf(item, state)}</span> : null}
                      {grow ? (
                        <>
                          <span className="slot__grow">{grow.text}</span>
                          <ProgressLine value={grow.value} label={`${item!.name}: ${grow.text}`} />
                        </>
                      ) : null}
                    </span>
                  </>
                );
                return (
                  <li key={name}>
                    {item ? (
                      <button type="button" className="slot" onClick={() => setPicked(item)}>
                        {body}
                      </button>
                    ) : (
                      <a className="slot slot--empty" href={gameHref(name === "Acessório" || (name === "Companheiro" && record.pets.length === 0) ? "loja" : "inventario")}>
                        {body}
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
            <Section title="O que isso muda" id="efeitos">
              <Surface>
                <dl className="item-sheet__facts">
                  <div>
                    <dt>Força de combate</dt>
                    <dd>{state.forca}</dd>
                  </div>
                  <div>
                    <dt>Perda máxima num dia ruim</dt>
                    <dd>
                      {state.lossCap} XP e {state.lossCap} de vida
                    </dd>
                  </div>
                </dl>
              </Surface>
            </Section>
            <GroupedList label="Atalhos">
              <ListRow title="Inventário" detail="Trocar o que está em uso" href={gameHref("inventario")} />
              <ListRow title="Lojinha" detail="Companheiros à venda" href={gameHref("loja")} />
            </GroupedList>
            <ItemSheet item={picked} game={game} today={today} onClose={() => setPicked(null)} onChanged={reload} />
          </>
        );
      }}
    </GameShell>
  );
}

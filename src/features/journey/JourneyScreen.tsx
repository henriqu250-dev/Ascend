// Jornada na Fase 0: apresenta Valcinza e as classes aprovadas. Personagem, missões e itens vêm na fase da Jornada.
import { CLASSES, PREMISE, WORLD_NAME } from "../../domain/lore/valcinza.ts";
import { EmptyState, GroupedList, ListRow, ScreenHeader, Section } from "../../ui/index.ts";
import { IconJourney } from "../../ui/icons.ts";
import "./Journey.css";

export function JourneyScreen() {
  return (
    <div className="screen-stack journey">
      <ScreenHeader title="Jornada" subtitle={WORLD_NAME} />
      <div className="journey__premise">
        {PREMISE.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>
      <EmptyState icon={<IconJourney />} title="Seu personagem ainda não despertou" status="Em construção">
        Personagem, missões, bestiário e inventário chegam quando a Jornada for aberta.
      </EmptyState>
      <Section title="Classes" description="A classe muda aparência e títulos, nunca o ganho de experiência.">
        <GroupedList label="Classes de Valcinza">
          {CLASSES.map((c) => (
            <ListRow key={c.id} title={c.name} detail={`${c.affinity[0]} e ${c.affinity[1]}`} />
          ))}
        </GroupedList>
      </Section>
    </div>
  );
}

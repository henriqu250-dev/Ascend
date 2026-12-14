import { useEffect, useState } from "react";
import { serviceWorkerContainer } from "../../app/browserApis.ts";
import { useServices } from "../../app/services.ts";
import { GroupedList, ListRow, Section } from "../../ui/index.ts";
import { IconClock, IconInfo, IconOffline, IconShield } from "../../ui/icons.ts";
import { DAY_ROLLOVER_HOUR } from "../../domain/time/dates.ts";
import { libraryExercises } from "../../data/exercises/library.ts";
import { assetHref } from "../../app/embedded.ts";

/** Autores do wger cujos registros entraram na biblioteca (crédito exigido pela CC BY-SA). */
function wgerAuthors(): string[] {
  const names = new Set<string>();
  for (const e of libraryExercises()) {
    for (const c of e.credits) {
      const m = /^wger, (.*) \(CC BY-SA 4\.0\)$/.exec(c);
      if (m) names.add(m[1]!);
    }
  }
  const anonymous = names.delete("colaboradores");
  const list = [...names].sort((a, b) => a.localeCompare(b, "pt-BR"));
  return anonymous ? [...list, "colaboradores sem nome no registro"] : list;
}

function useOfflineReady(): boolean | null {
  const container = serviceWorkerContainer();
  const [ready, setReady] = useState<boolean | null>(container ? Boolean(container.controller) : null);
  useEffect(() => {
    if (!container) return;
    const update = () => setReady(Boolean(container.controller));
    container.addEventListener("controllerchange", update);
    return () => container.removeEventListener("controllerchange", update);
  }, [container]);
  return ready;
}

export function AboutSection() {
  const { appVersion, buildId } = useServices();
  const offline = useOfflineReady();
  return (
    <Section title="Sobre" id="sobre">
      <GroupedList>
        <ListRow icon={<IconInfo />} title="Versão" detail={`Build ${buildId}`} trailing={appVersion} />
        <ListRow
          icon={<IconOffline />}
          title="Uso sem internet"
          detail={offline ? "O app está guardado neste aparelho." : "Disponível depois que o app terminar de carregar."}
          trailing={offline === null ? "Indisponível" : offline ? "Pronto" : "Preparando"}
        />
        <ListRow
          icon={<IconClock />}
          title="Virada do dia"
          detail={`Registros entre 00:00 e 0${DAY_ROLLOVER_HOUR - 1}:59 contam no dia anterior.`}
          trailing={`0${DAY_ROLLOVER_HOUR}:00`}
        />
        <ListRow icon={<IconShield />} title="Seus dados" detail="Ficam só neste aparelho. Nada é enviado para servidores." />
      </GroupedList>
      <p className="settings__credits">
        Biblioteca de exercícios: textos e classificação adaptados do{" "}
        <a href="https://github.com/yuhonas/free-exercise-db" target="_blank" rel="noopener">
          Free Exercise DB
        </a>{" "}
        (domínio público,{" "}
        <a href={assetHref("licenses/Unlicense-free-exercise-db.txt")} target="_blank" rel="noopener">
          Unlicense
        </a>
        ) e de registros do{" "}
        <a href="https://wger.de" target="_blank" rel="noopener">
          wger
        </a>{" "}
        (
        <a href={assetHref("licenses/CC-BY-SA-4.0.txt")} target="_blank" rel="noopener">
          CC BY-SA 4.0
        </a>
        ; autores: {wgerAuthors().join(", ")}). A tradução, a divisão em seções e a classificação feitas para o ASCEND estão sob a mesma CC BY-SA 4.0. Cada exercício mostra a sua fonte na página de ajuda.
      </p>
      <p className="settings__credits">
        Fonte Fira Sans sob a{" "}
        <a href={assetHref("licenses/FiraSans-OFL.txt")} target="_blank" rel="noopener">
          SIL Open Font License
        </a>
        . Ícones Lucide, licença ISC.
      </p>
    </Section>
  );
}

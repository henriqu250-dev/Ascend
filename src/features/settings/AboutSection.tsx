import { useEffect, useState } from "react";
import { serviceWorkerContainer } from "../../app/browserApis.ts";
import { useServices } from "../../app/services.ts";
import { GroupedList, ListRow, Section } from "../../ui/index.ts";
import { IconClock, IconInfo, IconOffline, IconShield } from "../../ui/icons.ts";
import { DAY_ROLLOVER_HOUR } from "../../domain/time/dates.ts";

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
        Fontes Cardo e Fira Sans sob a SIL Open Font License (
        <a href="./licenses/Cardo-OFL.txt" target="_blank" rel="noopener">
          Cardo
        </a>
        ,{" "}
        <a href="./licenses/FiraSans-OFL.txt" target="_blank" rel="noopener">
          Fira Sans
        </a>
        ). Ícones Lucide, licença ISC.
      </p>
    </Section>
  );
}

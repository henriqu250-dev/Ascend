import { useEffect, useState } from "react";
import { useServices } from "../../app/services.ts";
import { GroupedList, ListRow, Section } from "../../ui/index.ts";
import { IconInfo, IconOffline, IconShield } from "../../ui/icons.ts";

function useOfflineReady(): boolean | null {
  const supported = typeof navigator !== "undefined" && "serviceWorker" in navigator;
  const [ready, setReady] = useState<boolean | null>(supported ? Boolean(navigator.serviceWorker.controller) : null);
  useEffect(() => {
    if (!supported) return;
    const update = () => setReady(Boolean(navigator.serviceWorker.controller));
    navigator.serviceWorker.addEventListener("controllerchange", update);
    return () => navigator.serviceWorker.removeEventListener("controllerchange", update);
  }, [supported]);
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

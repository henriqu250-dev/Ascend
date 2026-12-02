import { useEffect, useState } from "react";
import { storageStore } from "../../app/state.ts";
import { readStorageStatus, requestPersistentStorage, type StorageStatus } from "../../data/storage/storageStatus.ts";
import { formatBytes } from "../../domain/shared/format.ts";
import { Button, GroupedList, ListRow, Section, showToast, useStore } from "../../ui/index.ts";
import { IconShield, IconStorage } from "../../ui/icons.ts";

function describe(status: StorageStatus | null): { label: string; detail: string } {
  if (!status) return { label: "Verificando", detail: "Consultando o navegador." };
  if (!status.supported) return { label: "Indisponível", detail: "Este navegador não oferece essa proteção. Mantenha backups em dia." };
  if (status.persisted) return { label: "Ativo", detail: "O navegador não apaga seus dados para liberar espaço." };
  return {
    label: "Não concedido",
    detail: "O navegador pode apagar os dados se o aparelho ficar sem espaço. Instalar o app na tela inicial costuma ativar a proteção.",
  };
}

export function StorageSection() {
  const status = useStore(storageStore);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    void readStorageStatus().then((s) => storageStore.set(s));
  }, []);

  async function ask() {
    setAsking(true);
    const granted = await requestPersistentStorage();
    storageStore.set(await readStorageStatus());
    setAsking(false);
    showToast(
      granted
        ? { tone: "success", message: "Armazenamento persistente ativado." }
        : { tone: "info", message: "O navegador não concedeu agora. Instalar o app na tela inicial costuma resolver." },
    );
  }

  const persistence = describe(status);
  const usage = status?.usage != null ? `${formatBytes(status.usage)}${status.quota ? ` de ${formatBytes(status.quota)}` : ""}` : "—";

  return (
    <Section title="Armazenamento" id="armazenamento">
      <GroupedList>
        <ListRow icon={<IconShield />} title="Armazenamento persistente" detail={persistence.detail} trailing={persistence.label} />
        <ListRow icon={<IconStorage />} title="Espaço usado" detail="Estimativa do navegador para o ASCEND." trailing={usage} />
      </GroupedList>
      {status?.supported && !status.persisted ? (
        <Button onClick={ask} loading={asking}>
          Pedir armazenamento persistente
        </Button>
      ) : null}
    </Section>
  );
}

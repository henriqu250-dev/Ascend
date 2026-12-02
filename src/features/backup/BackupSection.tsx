import { useRef, useState } from "react";
import { useNow } from "../../app/hooks.ts";
import { useServices } from "../../app/services.ts";
import { lastExportStore } from "../../app/state.ts";
import type { BackupProblem, ValidatedBackup } from "../../data/backup/format.ts";
import { plural } from "../../domain/shared/format.ts";
import { deviceTimeZone, formatDateTime, relativeDays } from "../../domain/time/dates.ts";
import { BottomSheet, Button, GroupedList, ListRow, Section, showToast, useStore } from "../../ui/index.ts";
import { IconDownload, IconFile, IconUpload } from "../../ui/icons.ts";
import { applyImport, currentCounts, exportCurrentData, readImportFile, storeLabel } from "./backupActions.ts";
import "./Backup.css";

type ImportState =
  | { step: "idle" }
  | { step: "reading" }
  | { step: "preview"; backup: ValidatedBackup; fileName: string; current: Record<string, number>; applying: boolean }
  | { step: "error"; problem: BackupProblem; fileName: string };

export function BackupSection() {
  const services = useServices();
  const lastExport = useStore(lastExportStore);
  const now = useNow();
  const tz = deviceTimeZone();
  const [exporting, setExporting] = useState(false);
  const [state, setState] = useState<ImportState>({ step: "idle" });
  const fileInput = useRef<HTMLInputElement | null>(null);

  async function onExport() {
    setExporting(true);
    try {
      const entry = await exportCurrentData(services);
      showToast({ tone: "success", message: `Backup exportado: ${entry.fileName}` });
    } catch {
      showToast({ tone: "error", message: "Não foi possível exportar o backup. Tente de novo." });
    } finally {
      setExporting(false);
    }
  }

  async function onFileChosen(file: File | undefined) {
    if (!file) return;
    setState({ step: "reading" });
    try {
      const result = await readImportFile(file);
      if (!result.ok) {
        setState({ step: "error", problem: result.problem, fileName: file.name });
        return;
      }
      setState({ step: "preview", backup: result.backup, fileName: file.name, current: await currentCounts(services), applying: false });
    } catch {
      setState({ step: "error", problem: { code: "not-json", message: "Não foi possível ler o arquivo." }, fileName: file.name });
    }
  }

  async function onConfirmImport() {
    if (state.step !== "preview") return;
    setState({ ...state, applying: true });
    try {
      await applyImport(services, state.backup, state.fileName);
      setState({ step: "idle" });
      showToast({ tone: "success", message: "Backup importado. Seus dados foram restaurados." });
    } catch {
      setState({ step: "idle" });
      showToast({ tone: "error", message: "A importação falhou e foi desfeita. Seus dados continuam como estavam." });
    }
  }

  const close = () => setState({ step: "idle" });
  const chooseFile = () => fileInput.current?.click();

  return (
    <Section title="Backup" id="backup" description="Um arquivo JSON com seus dados, para guardar fora do aparelho ou restaurar depois.">
      <GroupedList>
        <ListRow
          icon={<IconFile />}
          title="Último backup"
          detail={
            lastExport ? `${capitalize(relativeDays(new Date(lastExport.at), now, tz))}, ${formatDateTime(new Date(lastExport.at), tz)}` : "Nenhum backup exportado ainda."
          }
        />
      </GroupedList>
      <div className="backup__actions">
        <Button variant="primary" icon={<IconDownload />} loading={exporting} onClick={onExport}>
          Exportar backup
        </Button>
        <Button icon={<IconUpload />} loading={state.step === "reading"} onClick={chooseFile}>
          Importar backup
        </Button>
      </div>
      <input
        ref={fileInput}
        className="visually-hidden"
        type="file"
        accept="application/json,.json"
        tabIndex={-1}
        aria-hidden="true"
        data-testid="backup-file-input"
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          void onFileChosen(file);
        }}
      />

      <BottomSheet
        open={state.step === "preview"}
        onClose={close}
        dismissible={!(state.step === "preview" && state.applying)}
        title="Substituir dados por este backup?"
        description="Os dados atuais deste aparelho serão trocados pelos do arquivo. Isso não pode ser desfeito."
        actions={
          state.step === "preview" ? (
            <>
              <Button variant="danger" loading={state.applying} onClick={onConfirmImport}>
                Substituir dados
              </Button>
              <Button onClick={close} disabled={state.applying}>
                Cancelar
              </Button>
            </>
          ) : null
        }
      >
        {state.step === "preview" ? <BackupPreview state={state} timeZone={tz} /> : null}
      </BottomSheet>

      <BottomSheet
        open={state.step === "error"}
        onClose={close}
        title="Não foi possível importar"
        description={state.step === "error" ? state.problem.message : undefined}
        actions={
          <>
            <Button
              variant="primary"
              onClick={() => {
                close();
                chooseFile();
              }}
            >
              Escolher outro arquivo
            </Button>
            <Button onClick={close}>Fechar</Button>
          </>
        }
      >
        {state.step === "error" ? (
          <div className="backup__error">
            <p>Seus dados não foram alterados.</p>
            <p className="backup__file">
              Arquivo: <span>{state.fileName}</span>
            </p>
            {state.problem.detail ? <p className="backup__detail">Detalhe técnico: {state.problem.detail}</p> : null}
          </div>
        ) : null}
      </BottomSheet>
    </Section>
  );
}

function BackupPreview({ state, timeZone }: { state: Extract<ImportState, { step: "preview" }>; timeZone: string }) {
  const { backup, fileName, current } = state;
  const stores = Object.keys(backup.counts);
  return (
    <div className="backup__preview">
      <dl className="backup__facts">
        <div>
          <dt>Arquivo</dt>
          <dd className="backup__file-name">{fileName}</dd>
        </div>
        <div>
          <dt>Criado em</dt>
          <dd>{formatDateTime(new Date(backup.createdAt), timeZone)}</dd>
        </div>
        <div>
          <dt>Versão do app</dt>
          <dd>
            {backup.appVersion}
            {backup.sourceSchemaVersion < backup.schemaVersion ? ` (dados da versão ${backup.sourceSchemaVersion}, convertidos)` : ""}
          </dd>
        </div>
        <div>
          <dt>Integridade</dt>
          <dd>Verificada (SHA-256)</dd>
        </div>
      </dl>
      <table className="backup__table">
        <caption className="visually-hidden">Registros atuais e no arquivo</caption>
        <thead>
          <tr>
            <th scope="col">Dados</th>
            <th scope="col">Atual</th>
            <th scope="col">No arquivo</th>
          </tr>
        </thead>
        <tbody>
          {stores.map((store) => {
            const label = storeLabel(store);
            return (
              <tr key={store}>
                <th scope="row">{label.name}</th>
                <td className="num">{plural(current[store] ?? 0, label.one, label.many)}</td>
                <td className="num">{plural(backup.counts[store] ?? 0, label.one, label.many)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

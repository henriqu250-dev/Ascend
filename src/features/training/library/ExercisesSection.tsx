// Seção Exercícios (consulta) e a folha de seleção usada ao montar um dia da ficha.
import { useEffect, useState } from "react";
import type { CatalogEntry } from "../../../domain/training/library.ts";
import type { CustomExercise } from "../../../domain/training/types.ts";
import { BottomSheet, Button } from "../../../ui/index.ts";
import { useCatalog } from "../state.ts";
import { CustomExerciseSheet } from "./CustomExerciseSheet.tsx";
import { ExerciseBrowser } from "./ExerciseBrowser.tsx";
import { ExerciseHelpSheet } from "./ExerciseHelpSheet.tsx";

type Editor = { exercise: CustomExercise | null; initialName: string } | null;

export function ExercisesSection() {
  const [help, setHelp] = useState<CatalogEntry | null>(null);
  const [editor, setEditor] = useState<Editor>(null);
  return (
    <>
      <ExerciseBrowser mode="consulta" onOpen={setHelp} onCreate={(name) => setEditor({ exercise: null, initialName: name })} />
      <p className="section-note">
        Exercícios seus mostram só o que você cadastrou. A ajuda é conteúdo educativo e não substitui a orientação de um profissional.
      </p>
      <ExerciseHelpSheet entry={help} onClose={() => setHelp(null)} onEdit={(e) => setEditor({ exercise: e.custom, initialName: "" })} onOpenRelated={setHelp} />
      <CustomExerciseSheet open={editor !== null} exercise={editor?.exercise ?? null} initialName={editor?.initialName ?? ""} onClose={() => setEditor(null)} />
    </>
  );
}

interface PickerProps {
  open: boolean;
  dayName: string;
  /** Treino livre: título e botão próprios, no lugar de "Adicionar a (dia)" e "Adicionar". */
  free?: { title: string; action: string };
  /** Trocar um exercício do dia: seleciona só um, diferente do atual. */
  replace?: { name: string; currentId: string };
  onClose: () => void;
  onConfirm: (entries: CatalogEntry[]) => Promise<void> | void;
}

/** Selecionar vários exercícios e adicionar de uma vez (ou um só, para trocar); a ajuda abre antes. */
export function ExercisePickerSheet({ open, dayName, free, replace, onClose, onConfirm }: PickerProps) {
  const catalog = useCatalog();
  const [selected, setSelected] = useState<string[]>([]);
  const [help, setHelp] = useState<CatalogEntry | null>(null);
  const [editor, setEditor] = useState<Editor>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) setSelected([]);
  }, [open]);

  const toggle = (id: string) => {
    if (replace && id === replace.currentId) return;
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : replace ? [id] : [...s, id]));
  };
  const set = new Set(selected);

  async function confirm() {
    const entries = selected.map((id) => catalog.get(id)).filter((e): e is CatalogEntry => e !== undefined);
    if (entries.length === 0) return;
    setBusy(true);
    try {
      await onConfirm(entries);
    } finally {
      setBusy(false);
    }
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      dismissible={!busy}
      title={replace ? `Trocar ${replace.name}` : (free?.title ?? `Adicionar a ${dayName}`)}
      description={replace ? "Escolha o exercício novo. Séries, repetições e descanso continuam os mesmos." : "Toque para selecionar; a ajuda mostra o exercício antes de adicionar."}
      actions={
        <>
          <Button variant="primary" disabled={selected.length === 0} loading={busy} onClick={() => void confirm()}>
            {replace ? "Trocar" : `${free?.action ?? "Adicionar"}${selected.length > 0 ? ` (${selected.length})` : ""}`}
          </Button>
          <Button onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
        </>
      }
    >
      <ExerciseBrowser mode="selecao" selected={set} onToggle={(e) => toggle(e.id)} onOpen={setHelp} onCreate={(name) => setEditor({ exercise: null, initialName: name })} />
      <ExerciseHelpSheet
        entry={help}
        onClose={() => setHelp(null)}
        onEdit={(e) => setEditor({ exercise: e.custom, initialName: "" })}
        onOpenRelated={setHelp}
        pick={
          help
            ? {
                label: set.has(help.id) ? "Tirar da seleção" : "Selecionar",
                onClick: () => {
                  toggle(help.id);
                  setHelp(null);
                },
              }
            : undefined
        }
      />
      <CustomExerciseSheet
        open={editor !== null}
        exercise={editor?.exercise ?? null}
        initialName={editor?.initialName ?? ""}
        onClose={() => setEditor(null)}
        onSaved={(e) => {
          if (!editor?.exercise) setSelected((s) => (s.includes(e.id) ? s : [...s, e.id]));
        }}
      />
    </BottomSheet>
  );
}

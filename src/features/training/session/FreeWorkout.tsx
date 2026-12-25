// Treino livre (docs/treino-livre.md): escolher os exercícios e começar, fora da ficha. A execução é a tela de sempre.
import { useState } from "react";
import { useServices } from "../../../app/services.ts";
import { Button, Section } from "../../../ui/index.ts";
import { ExercisePickerSheet } from "../library/ExercisesSection.tsx";
import { openSession } from "../programs/ProgramsSection.tsx";
import { startFreeWorkout } from "../state.ts";

/** Opção da aba Semana, abaixo do treino da ficha e com menos destaque que ele. */
export function FreeWorkout() {
  const services = useServices();
  const [picking, setPicking] = useState(false);
  return (
    <Section title="Treino livre">
      <div className="free-workout">
        <p>Fez um treino diferente do planejado? Registre aqui: vale como o treino do dia e sua ficha não muda.</p>
        <Button onClick={() => setPicking(true)}>Escolher exercícios</Button>
      </div>
      <ExercisePickerSheet
        open={picking}
        dayName="Treino livre"
        free={{ title: "Treino livre", action: "Começar" }}
        onClose={() => setPicking(false)}
        onConfirm={(entries) => openSession(() => startFreeWorkout(services, entries))}
      />
    </Section>
  );
}

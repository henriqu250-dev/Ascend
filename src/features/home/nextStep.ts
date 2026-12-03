// "Próximo passo" do Início na Fase 0: orientação baseada no estado real (sem dados inventados).

export interface NextStep {
  id: "name" | "meal" | "backup";
  title: string;
  detail: string;
  href: string;
}

export function nextStep(input: { displayName: string; hasPlan: boolean; hasExported: boolean }): NextStep | null {
  if (input.displayName.trim() === "") {
    return { id: "name", title: "Escolha como quer ser chamado", detail: "Seu nome aparece nesta saudação.", href: "#/ajustes" };
  }
  if (!input.hasPlan) {
    return { id: "meal", title: "Monte sua dieta", detail: "Crie as refeições com horários e alimentos.", href: "#/alimentacao/dietas?nova=1" };
  }
  if (!input.hasExported) {
    return { id: "backup", title: "Exporte seu primeiro backup", detail: "Guarde uma cópia dos seus dados fora do aparelho.", href: "#/ajustes" };
  }
  return null;
}

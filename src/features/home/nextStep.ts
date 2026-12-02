// "Próximo passo" do Início na Fase 0: orientação baseada no estado real (sem dados inventados).

export interface NextStep {
  id: "name" | "backup";
  title: string;
  detail: string;
  href: string;
}

export function nextStep(input: { displayName: string; hasExported: boolean }): NextStep | null {
  if (input.displayName.trim() === "") {
    return { id: "name", title: "Escolha como quer ser chamado", detail: "Seu nome aparece nesta saudação.", href: "#/ajustes" };
  }
  if (!input.hasExported) {
    return { id: "backup", title: "Exporte seu primeiro backup", detail: "Guarde uma cópia dos seus dados fora do aparelho.", href: "#/ajustes" };
  }
  return null;
}

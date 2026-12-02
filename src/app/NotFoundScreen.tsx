import { EmptyState, LinkButton, ScreenHeader } from "../ui/index.ts";
import { IconJourney } from "../ui/icons.ts";

export function NotFoundScreen() {
  return (
    <div className="screen-stack">
      <ScreenHeader title="Página não encontrada" />
      <EmptyState icon={<IconJourney />} title="Este caminho não existe" action={<LinkButton href="#/inicio">Voltar ao início</LinkButton>}>
        O endereço aberto não corresponde a nenhuma tela do ASCEND.
      </EmptyState>
    </div>
  );
}

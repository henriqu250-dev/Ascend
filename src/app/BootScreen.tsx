// Telas exibidas antes do app estar pronto: carregamento e falhas de inicialização.
import { describeDbError } from "../data/db/errors.ts";
import { Button, LoadingRegion, Skeleton } from "../ui/index.ts";
import { IconWarning } from "../ui/icons.ts";
import type { BootState } from "./state.ts";
import "./BootScreen.css";

function Message({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="boot boot--message" role="alert">
      <div className="boot__seal" aria-hidden="true">
        <IconWarning />
      </div>
      <h1 className="boot__title">{title}</h1>
      <p className="boot__detail">{detail}</p>
      <Button variant="primary" onClick={() => window.location.reload()}>
        Recarregar
      </Button>
    </div>
  );
}

export function BootScreen({ state }: { state: Exclude<BootState, { status: "ready" }> }) {
  switch (state.status) {
    case "loading":
      return (
        <div className="boot">
          <LoadingRegion label="Carregando seus dados">
            <Skeleton width="45%" />
            <Skeleton width="70%" height="2rem" />
            <div className="boot__sigil">
              <Skeleton shape="circle" width="180px" />
            </div>
            <Skeleton shape="block" />
            <Skeleton shape="block" />
          </LoadingRegion>
        </div>
      );
    case "error": {
      const { title, detail } = describeDbError(state.error);
      return <Message title={title} detail={detail} />;
    }
    case "blocked":
      return <Message title="Atualização em espera" detail="Feche outras abas ou janelas do ASCEND para concluir a atualização dos seus dados." />;
    case "stale":
      return <Message title="O app foi atualizado em outra aba" detail="Recarregue para continuar com a versão mais recente dos seus dados." />;
  }
}

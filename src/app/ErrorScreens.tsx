// O que aparece quando uma tela (ou o app inteiro) falha ao desenhar.
import { Button } from "../ui/index.ts";
import { IconRefresh, IconWarning } from "../ui/icons.ts";
import "./ErrorScreens.css";

function readBuild(): string {
  return document.querySelector<HTMLMetaElement>('meta[name="ascend-build"]')?.content ?? "dev";
}

function Details({ message }: { message: string }) {
  return (
    <details className="crash__details">
      <summary>Detalhes técnicos</summary>
      <p className="crash__code">
        <code>{message}</code>
      </p>
      <p className="crash__code">
        <code>Build {readBuild()}</code>
      </p>
    </details>
  );
}

/** Falha em uma tela: o menu continua funcionando e a tela pode tentar de novo. */
export function ScreenError({ message, reset }: { message: string; reset: () => void }) {
  return (
    <div className="crash" role="alert">
      <div className="crash__seal" aria-hidden="true">
        <IconWarning />
      </div>
      <h1 className="crash__title" data-screen-title tabIndex={-1}>
        Esta tela encontrou um erro
      </h1>
      <p className="crash__text">Seus dados continuam salvos no aparelho. Tente abrir a tela de novo; se o erro voltar, recarregue o app.</p>
      <div className="crash__actions">
        <Button variant="primary" onClick={reset}>
          Tentar de novo
        </Button>
        <Button icon={<IconRefresh />} onClick={() => window.location.reload()}>
          Recarregar o app
        </Button>
      </div>
      <Details message={message} />
    </div>
  );
}

/** Falha fora das telas: só resta recarregar. */
export function AppError({ message }: { message: string }) {
  return (
    <div className="crash crash--full" role="alert">
      <div className="crash__seal" aria-hidden="true">
        <IconWarning />
      </div>
      <h1 className="crash__title">O ASCEND encontrou um erro</h1>
      <p className="crash__text">Seus dados continuam salvos no aparelho. Recarregue para continuar.</p>
      <div className="crash__actions">
        <Button variant="primary" icon={<IconRefresh />} onClick={() => window.location.reload()}>
          Recarregar o app
        </Button>
      </div>
      <Details message={message} />
    </div>
  );
}

export type DbErrorCode =
  | "unavailable"
  | "blocked"
  | "version-too-new"
  | "migration-failed"
  | "quota"
  | "open-failed"
  | "transaction-failed"
  | "closed";

export class DbError extends Error {
  readonly code: DbErrorCode;
  constructor(code: DbErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "DbError";
    this.code = code;
  }
}

function domName(e: unknown): string | undefined {
  return typeof e === "object" && e !== null && "name" in e && typeof (e as { name: unknown }).name === "string"
    ? (e as { name: string }).name
    : undefined;
}

/** Converte erros do IndexedDB (DOMException) em DbError com código estável. */
export function toDbError(error: unknown, fallback: DbErrorCode): DbError {
  if (error instanceof DbError) return error;
  const name = domName(error);
  const detail = error instanceof Error ? error.message : String(error);
  switch (name) {
    case "SecurityError":
      return new DbError("unavailable", "O navegador bloqueou o armazenamento local.", { cause: error });
    case "QuotaExceededError":
      return new DbError("quota", "Sem espaço de armazenamento no aparelho.", { cause: error });
    case "VersionError":
      return new DbError("version-too-new", "Os dados foram criados por uma versão mais nova do ASCEND.", { cause: error });
    case "InvalidStateError":
      return new DbError("closed", "A conexão com o banco foi fechada.", { cause: error });
    default:
      return new DbError(fallback, detail || "Falha no banco de dados local.", { cause: error });
  }
}

/** Mensagem para a interface, com o que fazer em seguida. */
export function describeDbError(error: DbError): { title: string; detail: string } {
  switch (error.code) {
    case "unavailable":
      return {
        title: "Armazenamento indisponível",
        detail: "Este navegador não permite salvar dados locais (comum em janelas anônimas). Abra o ASCEND em uma janela normal ou pelo app instalado.",
      };
    case "blocked":
      return { title: "Atualização em espera", detail: "Feche outras abas do ASCEND para concluir a atualização dos dados." };
    case "version-too-new":
      return {
        title: "Versão do app desatualizada",
        detail: "Seus dados foram gravados por uma versão mais nova do ASCEND. Recarregue para obter a versão mais recente.",
      };
    case "migration-failed":
      return {
        title: "Não foi possível atualizar os dados",
        detail: "A atualização foi desfeita e seus dados continuam como estavam. Recarregue o app; se o problema continuar, exporte um backup.",
      };
    case "quota":
      return { title: "Sem espaço no aparelho", detail: "Libere espaço de armazenamento e tente novamente." };
    case "closed":
      return { title: "Conexão encerrada", detail: "O banco foi fechado por outra aba. Recarregue o app." };
    default:
      return { title: "Falha no banco de dados local", detail: "Recarregue o app. Se continuar, exporte um backup em Ajustes." };
  }
}

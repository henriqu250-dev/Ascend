// Abertura do banco com migrações e execução de transações.
import { DbError, toDbError } from "./errors.ts";
import { requestToPromise, transactionDone } from "./idb.ts";
import { assertMigrationsValid, MIGRATIONS, type Migration } from "./migrations.ts";
import { DB_NAME, type StoreName } from "./schema.ts";

export interface SchemaInfo {
  key: "schema";
  version: number;
  history: Array<{ from: number; to: number; at: string }>;
}

export interface InstallInfo {
  key: "install";
  installId: string;
  createdAt: string;
}

export interface OpenOptions {
  name?: string;
  migrations?: readonly Migration[];
  /** Outra aba (ou versão) pediu para atualizar o banco: esta conexão foi fechada. */
  onVersionChange?: () => void;
  /** O upgrade está esperando outras abas fecharem a conexão antiga. */
  onBlocked?: () => void;
  now?: () => Date;
}

export interface Database {
  readonly name: string;
  readonly version: number;
  /** Executa `work` em uma transação; rejeita (e desfaz tudo) se qualquer passo falhar. */
  transaction<T>(stores: StoreName | StoreName[], mode: IDBTransactionMode, work: (tx: IDBTransaction) => Promise<T>): Promise<T>;
  close(): void;
}

export async function openDatabase(options: OpenOptions = {}): Promise<Database> {
  const name = options.name ?? DB_NAME;
  const migrations = options.migrations ?? MIGRATIONS;
  const now = options.now ?? (() => new Date());
  assertMigrationsValid(migrations);
  const target = migrations.length;

  let available = false;
  try {
    available = typeof indexedDB !== "undefined" && indexedDB !== null;
  } catch {
    available = false; // acesso bloqueado (ex.: frame isolado)
  }
  if (!available) throw new DbError("unavailable", "IndexedDB não está disponível neste navegador.");

  let migrationError: unknown = null;
  let upgradeStarted = false;
  const idb = await new Promise<IDBDatabase>((resolve, reject) => {
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(name, target);
    } catch (e) {
      reject(toDbError(e, "unavailable"));
      return;
    }

    request.onupgradeneeded = (event) => {
      const db = request.result;
      const tx = request.transaction;
      if (!tx) return;
      const from = event.oldVersion;
      upgradeStarted = true;
      try {
        for (const m of migrations) if (m.version > from && m.version <= target) m.upgrade(db, tx);
        const meta = tx.objectStore("meta");
        const at = now().toISOString();
        const previous = meta.get("schema");
        previous.onsuccess = () => {
          const old = previous.result as SchemaInfo | undefined;
          const info: SchemaInfo = { key: "schema", version: target, history: [...(old?.history ?? []), { from, to: target, at }] };
          meta.put(info);
        };
        if (from === 0) {
          const install: InstallInfo = { key: "install", installId: crypto.randomUUID(), createdAt: at };
          meta.put(install);
        }
      } catch (e) {
        migrationError = e;
        tx.abort();
      }
    };
    request.onblocked = () => options.onBlocked?.();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      if (upgradeStarted) {
        reject(new DbError("migration-failed", "A migração do banco falhou e foi desfeita.", { cause: migrationError ?? request.error }));
      }
      else reject(toDbError(request.error, "open-failed"));
    };
  });

  idb.onversionchange = () => {
    idb.close();
    options.onVersionChange?.();
  };

  let closed = false;
  return {
    name,
    version: idb.version,
    async transaction(stores, mode, work) {
      if (closed) throw new DbError("closed", "A conexão com o banco foi fechada.");
      let tx: IDBTransaction;
      try {
        tx = idb.transaction(stores, mode);
      } catch (e) {
        throw toDbError(e, "transaction-failed");
      }
      const done = transactionDone(tx);
      let result: Awaited<ReturnType<typeof work>>;
      try {
        result = await work(tx);
      } catch (e) {
        try {
          tx.abort();
        } catch {
          // a transação já terminou
        }
        await done.catch(() => undefined);
        throw toDbError(e, "transaction-failed");
      }
      try {
        await done;
      } catch (e) {
        throw toDbError(e, "transaction-failed");
      }
      return result;
    },
    close() {
      closed = true;
      idb.close();
    },
  };
}

export async function readSchemaInfo(db: Database): Promise<SchemaInfo | undefined> {
  return db.transaction("meta", "readonly", (tx) => requestToPromise(tx.objectStore("meta").get("schema")) as Promise<SchemaInfo | undefined>);
}

export async function readInstallInfo(db: Database): Promise<InstallInfo | undefined> {
  return db.transaction("meta", "readonly", (tx) => requestToPromise(tx.objectStore("meta").get("install")) as Promise<InstallInfo | undefined>);
}

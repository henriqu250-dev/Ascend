// Estado do armazenamento do navegador (persistência e espaço).
// Recebe o objeto StorageManager por parâmetro para ser testável fora do navegador.

export interface StorageLike {
  persisted?: () => Promise<boolean>;
  persist?: () => Promise<boolean>;
  estimate?: () => Promise<{ usage?: number; quota?: number }>;
}

export interface StorageStatus {
  /** O navegador oferece a API de armazenamento persistente. */
  supported: boolean;
  /** true = o navegador não apaga os dados sob pressão de espaço. null = desconhecido. */
  persisted: boolean | null;
  usage: number | null;
  quota: number | null;
}

export function browserStorage(): StorageLike | undefined {
  try {
    return typeof navigator !== "undefined" ? navigator.storage : undefined;
  } catch {
    return undefined; // acesso bloqueado pelo navegador
  }
}

export async function readStorageStatus(storage: StorageLike | undefined = browserStorage()): Promise<StorageStatus> {
  const supported = !!storage?.persisted && !!storage.persist;
  let persisted: boolean | null = null;
  let usage: number | null = null;
  let quota: number | null = null;
  try {
    if (storage?.persisted) persisted = await storage.persisted();
  } catch {
    persisted = null;
  }
  try {
    if (storage?.estimate) {
      const e = await storage.estimate();
      usage = typeof e.usage === "number" ? e.usage : null;
      quota = typeof e.quota === "number" ? e.quota : null;
    }
  } catch {
    usage = quota = null;
  }
  return { supported, persisted, usage, quota };
}

/**
 * Pede ao navegador armazenamento persistente. No Chrome a decisão é automática (sem diálogo):
 * costuma ser concedida para apps instalados ou muito usados.
 * Retorna null quando a API não existe.
 */
export async function requestPersistentStorage(storage: StorageLike | undefined = browserStorage()): Promise<boolean | null> {
  if (!storage?.persist) return null;
  try {
    if (storage.persisted && (await storage.persisted())) return true;
    return await storage.persist();
  } catch {
    return false;
  }
}

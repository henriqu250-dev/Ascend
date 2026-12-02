// Utilitários finos de Promise sobre a API do IndexedDB.

export function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Resolve quando a transação conclui; rejeita se ela falhar ou for abortada. */
export function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new DOMException("Transação falhou", "AbortError"));
    tx.onabort = () => reject(tx.error ?? new DOMException("Transação abortada", "AbortError"));
  });
}

// Só no arquivo único (tools/single-html.ts). Se o navegador deixa usar o IndexedDB, não faz nada.
// Se bloqueia (prévia de arquivo, moldura isolada), põe no lugar um banco na memória com a parte da API que o app usa
// e avisa na tela que os dados somem ao fechar.
(() => {
  // Página aberta por conteúdo (about:srcdoc, blob:…): os links "#/tela" precisam valer para a própria página.
  if (!/^(https?|file):$/.test(location.protocol)) {
    const base = document.createElement("base");
    base.href = location.href.split("#")[0];
    document.head.append(base);
  }
  if (!crypto.randomUUID) {
    crypto.randomUUID = () => {
      const b = crypto.getRandomValues(new Uint8Array(16));
      b[6] = (b[6] & 15) | 64;
      b[8] = (b[8] & 63) | 128;
      const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
      return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
    };
  }
  try {
    if (indexedDB) {
      indexedDB.open("ascend-teste").onsuccess = (e) => {
        e.target.result.close();
        indexedDB.deleteDatabase("ascend-teste");
      };
      return;
    }
  } catch {
    // bloqueado: segue com a memória
  }

  const cmp = (a, b) => (a === b ? 0 : typeof a === typeof b ? (a < b ? -1 : 1) : typeof a === "number" ? -1 : 1);
  const matches = (query, key) => query === undefined || query === null || (query instanceof IDBKeyRange ? query.includes(key) : cmp(query, key) === 0);
  const names = (list) => Object.assign([...list].sort(), { contains: (n) => list.has(n) });
  const databases = new Map();
  let queue = [];
  let active = null;

  const next = () => {
    if (active || queue.length === 0) return;
    active = queue.shift();
    active._start();
  };

  class Transaction {
    constructor(db, scope, mode) {
      Object.assign(this, { db, mode, error: null, _scope: scope, _requests: [], _done: false, _undo: null });
      queue.push(this);
      setTimeout(next);
    }
    _start() {
      this._undo = new Map([...this.db._data.stores].map(([n, s]) => [n, { ...s, rows: new Map(s.rows), indexes: new Map(s.indexes) }]));
      this._step();
    }
    _step() {
      if (this._done) return;
      const job = this._requests.shift();
      if (!job) return this._finish("oncomplete");
      const { request, work } = job;
      try {
        request.result = work();
        if (this._done) return;
        request.readyState = "done";
        request.onsuccess?.({ target: request });
      } catch (e) {
        request.error = e;
        request.onerror?.({ target: request });
        this.error = e;
        return this.abort();
      }
      // As promessas do app rodam antes da próxima tarefa; se nada novo for pedido, a transação conclui.
      setTimeout(() => this._step());
    }
    _finish(event) {
      this._done = true;
      this[event]?.({ target: this });
      this._after?.(event);
      if (active === this) active = null;
      else queue = queue.filter((t) => t !== this);
      setTimeout(next);
    }
    abort() {
      if (this._done) throw new DOMException("A transação já terminou.", "InvalidStateError");
      if (this._undo) this.db._data.stores = this._undo;
      this._finish("onabort");
    }
    _ask(work, request = { result: undefined, error: null, transaction: this }) {
      if (this._done) throw new DOMException("A transação já terminou.", "TransactionInactiveError");
      this._requests.push({ request, work });
      return request;
    }
    objectStore(name) {
      if (!this.db._data.stores.has(name) || (this._scope && !this._scope.includes(name))) throw new DOMException(`Store ${name} fora da transação.`, "NotFoundError");
      return new Store(this, name);
    }
  }

  /** Leitura comum à store e ao índice: `_entries()` dá [chave, chave primária, valor] em ordem. */
  class Source {
    _find(query, count) {
      const found = this._entries().filter(([key]) => matches(query, key));
      return count ? found.slice(0, count) : found;
    }
    get(query) {
      return this._tx._ask(() => structuredClone(this._find(query, 1)[0]?.[2]));
    }
    getAll(query, count) {
      return this._tx._ask(() => this._find(query, count).map((e) => structuredClone(e[2])));
    }
    getAllKeys(query, count) {
      return this._tx._ask(() => this._find(query, count).map((e) => e[1]));
    }
    count(query) {
      return this._tx._ask(() => this._find(query).length);
    }
    openCursor(query, direction = "next") {
      let list = null;
      let i = 0;
      const request = this._tx._ask(() => step());
      const step = () => {
        if (!list) {
          list = direction.startsWith("prev") ? this._find(query).reverse() : this._find(query);
          if (direction.endsWith("unique")) list = list.filter((e, n) => n === 0 || cmp(e[0], list[n - 1][0]) !== 0);
        }
        const entry = list[i];
        if (!entry) return null;
        const store = this._store ?? this;
        return {
          key: entry[0],
          primaryKey: entry[1],
          value: structuredClone(entry[2]),
          continue: () => {
            i += 1;
            this._tx._ask(step, request);
          },
          delete: () => store.delete(entry[1]),
          update: (value) => store.put(value),
        };
      };
      return request;
    }
    openKeyCursor(query, direction) {
      return this.openCursor(query, direction);
    }
  }

  class Store extends Source {
    constructor(tx, name) {
      super();
      Object.assign(this, { _tx: tx, name });
    }
    get _table() {
      return this._tx.db._data.stores.get(this.name);
    }
    get indexNames() {
      return names(new Set(this._table.indexes.keys()));
    }
    _entries() {
      return [...this._table.rows].sort((a, b) => cmp(a[0], b[0])).map(([key, value]) => [key, key, value]);
    }
    _write(value, key, fresh) {
      if (this._tx.mode === "readonly") throw new DOMException("Transação só de leitura.", "ReadOnlyError");
      const copy = structuredClone(value);
      return this._tx._ask(() => {
        const id = this._table.keyPath ? copy[this._table.keyPath] : key;
        if (id === undefined || id === null) throw new DOMException("Registro sem chave.", "DataError");
        if (fresh && this._table.rows.has(id)) throw new DOMException("A chave já existe.", "ConstraintError");
        this._table.rows.set(id, copy);
        return id;
      });
    }
    put(value, key) {
      return this._write(value, key, false);
    }
    add(value, key) {
      return this._write(value, key, true);
    }
    delete(query) {
      return this._tx._ask(() => {
        for (const key of [...this._table.rows.keys()]) if (matches(query, key)) this._table.rows.delete(key);
      });
    }
    clear() {
      return this._tx._ask(() => this._table.rows.clear());
    }
    createIndex(name, keyPath, options = {}) {
      this._table.indexes.set(name, { keyPath, multiEntry: options.multiEntry === true });
      return this.index(name);
    }
    deleteIndex(name) {
      this._table.indexes.delete(name);
    }
    index(name) {
      if (!this._table.indexes.has(name)) throw new DOMException(`Índice ${name} não existe.`, "NotFoundError");
      return new Index(this, name);
    }
  }

  class Index extends Source {
    constructor(store, name) {
      super();
      Object.assign(this, { _tx: store._tx, _store: store, name });
    }
    _entries() {
      const { keyPath, multiEntry } = this._store._table.indexes.get(this.name);
      const out = [];
      for (const [id, value] of this._store._table.rows) {
        const key = value[keyPath];
        if (multiEntry && Array.isArray(key)) for (const k of new Set(key)) out.push([k, id, value]);
        else if (key !== undefined && key !== null) out.push([key, id, value]);
      }
      return out.sort((a, b) => cmp(a[0], b[0]) || cmp(a[1], b[1]));
    }
  }

  class Connection {
    constructor(name, data) {
      Object.assign(this, { name, _data: data, version: data.version });
    }
    get objectStoreNames() {
      return names(new Set(this._data.stores.keys()));
    }
    createObjectStore(name, options = {}) {
      this._data.stores.set(name, { keyPath: options.keyPath ?? null, rows: new Map(), indexes: new Map() });
      return new Store(this._upgrade, name);
    }
    deleteObjectStore(name) {
      this._data.stores.delete(name);
    }
    transaction(scope, mode = "readonly") {
      const list = typeof scope === "string" ? [scope] : [...scope];
      for (const n of list) if (!this._data.stores.has(n)) throw new DOMException(`Store ${n} não existe.`, "NotFoundError");
      return new Transaction(this, list, mode);
    }
    close() {}
  }

  const memory = {
    open(name, version) {
      const request = { result: undefined, error: null, transaction: null };
      setTimeout(() => {
        const data = databases.get(name) ?? { version: 0, stores: new Map() };
        const from = data.version;
        const target = version ?? (from || 1);
        const db = new Connection(name, data);
        request.result = db;
        if (target < from) {
          request.error = new DOMException("Versão mais nova no banco.", "VersionError");
          request.onerror?.({ target: request });
          return;
        }
        if (target === from) return void request.onsuccess?.({ target: request });
        db.version = target;
        const tx = new Transaction(db, null, "versionchange");
        db._upgrade = tx;
        request.transaction = tx;
        tx._requests.push({
          request: {},
          work: () => request.onupgradeneeded?.({ target: request, oldVersion: from, newVersion: target }),
        });
        tx._after = (event) => {
          request.transaction = null;
          if (event === "oncomplete") {
            data.version = target;
            databases.set(name, data);
            request.onsuccess?.({ target: request });
          } else {
            request.error = tx.error ?? new DOMException("Atualização desfeita.", "AbortError");
            request.onerror?.({ target: request });
          }
        };
      });
      return request;
    },
    deleteDatabase(name) {
      const request = { result: undefined, error: null };
      setTimeout(() => {
        databases.delete(name);
        request.onsuccess?.({ target: request });
      });
      return request;
    },
  };
  Object.defineProperty(window, "indexedDB", { value: memory, configurable: true });
  document.documentElement.dataset.storage = "memoria";

  addEventListener("DOMContentLoaded", () => {
    const note = document.createElement("button");
    note.type = "button";
    note.textContent = "Aqui os dados somem ao fechar a página. Toque para fechar este aviso.";
    Object.assign(note.style, {
      position: "fixed", zIndex: "9999", top: "calc(env(safe-area-inset-top) + 8px)", left: "12px", right: "12px", minHeight: "44px", padding: "10px 14px",
      border: "0", borderRadius: "12px", background: "#f4f4f5", color: "#111113", font: "14px/1.35 'Fira Sans', sans-serif", textAlign: "left",
    });
    note.addEventListener("click", () => note.remove());
    document.body.append(note);
  });
})();

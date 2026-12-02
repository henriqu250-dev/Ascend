// Leitura do arquivo _headers (formato Netlify/Cloudflare Pages) para o servidor local e os testes.
// Suporta o que o ASCEND usa: caminhos exatos e curinga "*" (qualquer sequência), comentários com "#".

export interface HeaderRule {
  pattern: string;
  headers: Array<[name: string, value: string]>;
}

export function parseHeaders(text: string): HeaderRule[] {
  const rules: HeaderRule[] = [];
  let current: HeaderRule | null = null;
  for (const [index, raw] of text.split(/\r?\n/).entries()) {
    const line = raw.replace(/\s+$/, "");
    if (!line.trim() || line.trim().startsWith("#")) continue;
    if (!/^\s/.test(line)) {
      if (!line.startsWith("/")) throw new Error(`_headers, linha ${index + 1}: caminho deve começar com "/"`);
      current = { pattern: line.trim(), headers: [] };
      rules.push(current);
      continue;
    }
    if (!current) throw new Error(`_headers, linha ${index + 1}: cabeçalho fora de um caminho`);
    const sep = line.indexOf(":");
    if (sep <= 0) throw new Error(`_headers, linha ${index + 1}: esperado "Nome: valor"`);
    current.headers.push([line.slice(0, sep).trim(), line.slice(sep + 1).trim()]);
  }
  return rules;
}

function patternToRegExp(pattern: string): RegExp {
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
  return new RegExp(`^${escaped}$`);
}

/** Cabeçalhos aplicados a um caminho, na ordem das regras. */
export function headersFor(rules: readonly HeaderRule[], pathname: string): Array<[string, string]> {
  return rules.filter((r) => patternToRegExp(r.pattern).test(pathname)).flatMap((r) => r.headers);
}

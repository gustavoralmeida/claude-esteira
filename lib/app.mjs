// Lê o título do chat no arquivo de sessão do app desktop do Claude.
// O formato não é documentado: se mudar ou não existir (CLI), devolve null e o título é ignorado.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

function raizes() {
  if (process.env.ESTEIRA_APP_DADOS) return [process.env.ESTEIRA_APP_DADOS];
  const { LOCALAPPDATA: local, APPDATA: roaming } = process.env;
  return [
    local && path.join(local, 'Claude-Data'),
    local && path.join(local, 'Claude'),
    roaming && path.join(roaming, 'Claude'),
    path.join(os.homedir(), 'Library', 'Application Support', 'Claude'),
    path.join(os.homedir(), '.config', 'Claude'),
  ].filter(Boolean);
}
const pastas = (dir) => {
  try { return fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => path.join(dir, d.name)); } catch { return []; }
};

export function sessaoDoApp(cliSessionId) {
  if (!cliSessionId) return null;
  // <raiz>[/<instalação>]/claude-code-sessions/<conta>/<org>/local_<id>.json
  const bases = raizes().flatMap((r) => [r, ...pastas(r)]).map((d) => path.join(d, 'claude-code-sessions'));
  const arquivos = bases.flatMap(pastas).flatMap(pastas).flatMap((dir) => {
    try { return fs.readdirSync(dir).filter((n) => /^local_.*\.json$/.test(n)).map((n) => path.join(dir, n)); } catch { return []; }
  }).map((arq) => { try { return { arq, quando: fs.statSync(arq).mtimeMs }; } catch { return null; } })
    .filter(Boolean).sort((a, b) => b.quando - a.quando);
  for (const { arq } of arquivos) {
    try {
      const texto = fs.readFileSync(arq, 'utf8');
      if (!texto.includes(cliSessionId)) continue;
      const s = JSON.parse(texto);
      if (s.cliSessionId === cliSessionId && typeof s.title === 'string') return s;
    } catch { /* arquivo no meio de uma gravação */ }
  }
  return null;
}

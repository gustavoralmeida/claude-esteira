// UserPromptSubmit: lembra o modelo do título-base, do grupo da barra lateral e do achado do chat.
// Quem troca o título é o modelo, porque o app ignora título devolvido por hook.
import fs from 'node:fs';
import path from 'node:path';
import { sessaoDoApp } from '../lib/app.mjs';
import { configOuNada, gravarEstadoGrupo, lerEntrada, lerEstadoGrupos, pastaDados, responder, secoes, valeAqui } from '../lib/esteira.mjs';

const ESTADO = /🔎(?:🐞|💡)|⏳|🙋|👀|✅|❌|🏁|👍|⛔|⚠️?|▶️?/u;
const PREFIXO = /^(?:\s*(?:⏳|🙋|👀|✅|❌|🏁|👍|⛔|⚠|▶|🔎|🐞|💡)️?)+\s*/u;
const PROVISORIA = /^(nova demanda|novo chat|nova sess[aã]o|new (chat|session)|untitled)$/i;
// O hook não enxerga o grupo do chat, só a chamada que o move. O teto evita cobrar para sempre
// quando a pessoa arrasta o chat com a mão.
const TETO_AVISOS = 4;
const QUATRO_HORAS = 4 * 60 * 60 * 1000;

const entrada = lerEntrada();
const config = configOuNada();
const agendada = String(entrada?.prompt ?? '').includes('<scheduled-task');
if (!entrada || !config || agendada || !valeAqui(config, entrada.cwd)) process.exit(0);

const linhas = [];
const sessao = sessaoDoApp(entrada.session_id);
const titulo = sessao?.title ?? '';
const prefixo = titulo.match(PREFIXO)?.[0] ?? '';
const estado = prefixo.match(ESTADO)?.[0] ?? 'nenhum';
const base = titulo.slice(prefixo.length).trim();

if (base && PROVISORIA.test(base)) {
  linhas.push(`[titulo-status] base="${base}" PROVISORIA estado=${estado} | quando o nome da demanda for conhecido, renomear UMA vez para "<estado> <nome da demanda>"; depois a base nao muda mais.`);
} else if (base) {
  linhas.push(`[titulo-status] base="${base}" estado=${estado} | titulo = um emoji de estado + base (achado leva dois: 🔎🐞 ou 🔎💡). A base nunca muda.`);
}

const grupos = Object.entries(config.grupos);
const registro = lerEstadoGrupos()[entrada.session_id] ?? { ok: false, avisos: 0 };
// No terminal (entrypoint "cli") não existe barra lateral para organizar.
if (grupos.length && entrada.session_id && !registro.ok && registro.avisos < TETO_AVISOS && process.env.CLAUDE_CODE_ENTRYPOINT !== 'cli') {
  const abertura = registro.avisos ? `este chat ainda esta sem grupo (aviso ${registro.avisos + 1} de ${TETO_AVISOS}):` : 'chat novo:';
  linhas.push(`[etapa] ${abertura} na primeira leva de ferramentas, move_sessions com session_ids ["self"] e o group_id da etapa. Ids: ${grupos.map(([n, id]) => `${n}=${id}`).join('; ')}. Nao usar null nem section_id "sessions" (e "sem grupo").`);
  gravarEstadoGrupo(entrada.session_id, { ok: false, avisos: registro.avisos + 1 });
}

function achadoDoChat(id) {
  const dir = path.join(pastaDados(), '_achados');
  let nomes;
  try { nomes = fs.readdirSync(dir).filter((n) => n.endsWith('.md') && !n.startsWith('_')); } catch { return null; }
  for (const nome of nomes) {
    try {
      const texto = fs.readFileSync(path.join(dir, nome), 'utf8');
      if (texto.includes(id)) return { arq: path.join(dir, nome), s: secoes(texto) };
    } catch { /* ignora o arquivo ilegível */ }
  }
  return null;
}
if (prefixo.includes('🔎') && sessao.sessionId) {
  const achado = achadoDoChat(sessao.sessionId);
  const resumo = (achado?.s.resumo ?? []).join('\n').trim();
  if (resumo) {
    const parado = Date.now() - Number(new Date(sessao.lastActivityAt ?? 0)) > QUATRO_HORAS;
    const mostrar = !(Number(sessao.completedTurns) > 0) || parado;
    linhas.push(`[achado] ${achado.arq} | ${mostrar ? 'abrir a resposta com o resumo abaixo em citacao, sem reescrever' : 'resumo ja mostrado neste chat, nao repetir'}:\n${resumo}`);
  }
}
responder('UserPromptSubmit', linhas);

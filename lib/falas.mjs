// Extrai do transcript de um chat o que o documento de passagem nao pode perder:
// as falas literais do usuario, as perguntas que o Claude fez e o que veio depois delas,
// as compactacoes e os arquivos escritos. Serve para CONFERIR a continuacao (ou o .md da
// etapa da esteira) contra o que foi dito de fato, e nao contra a memoria do modelo,
// que depois de uma compactacao e so um resumo.
//
// Uso:
//   node bin/esteira.mjs falas [--sessao <id>] [--desde <ISO>] [--saida <arquivo.md>]
// Sem --sessao usa CLAUDE_CODE_SESSION_ID (o Bash do Claude Code recebe essa variavel).
// Sem --saida imprime tudo; com --saida grava o arquivo e imprime so o resumo.
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(3); // depois de "falas"
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const sessao = opt('--sessao') || process.env.CLAUDE_CODE_SESSION_ID;
const desde = opt('--desde') || '';
const saida = opt('--saida');
// Falas do usuario NUNCA sao cortadas: este arquivo existe
// para conferir o que ele pediu, e o brief longo e justamente o que mais importa.

if (!sessao) { console.error('Sem sessao: passe --sessao <id> ou rode de dentro do Claude Code.'); process.exit(2); }

const raiz = path.join(process.env.USERPROFILE || process.env.HOME || '.', '.claude', 'projects');
let arq;
for (const d of fs.readdirSync(raiz)) {
  const p = path.join(raiz, d, `${sessao}.jsonl`);
  if (fs.existsSync(p)) { arq = p; break; }
}
if (!arq) { console.error(`Transcript da sessao ${sessao} nao encontrado em ${raiz}`); process.exit(2); }

const segredo = [
  [/glpat-[\w-]{10,}/g, 'glpat-<oculto>'],
  [/\b(sk|pk|ghp|gho|xox[bp])[-_][\w-]{10,}/g, '<chave oculta>'],
  [/(Bearer\s+)[\w.\-]{12,}/gi, '$1<oculto>'],
  [/\b(token|senha|password|secret|api[_-]?key|chave)(\s*[:=]\s*)\S+/gi, '$1$2<oculto>'],
];
const limpar = (t) => segredo.reduce((s, [re, r]) => s.replace(re, r), t);
const hora = (ts) => (ts || '').slice(5, 16).replace('T', ' ');
const corta = (t, n) => (t.length > n ? t.slice(0, n) + ' […]' : t);
const umaLinha = (t) => t.replace(/\s+/g, ' ').trim();
// Fala inteira, com as quebras de linha, indentada para continuar o item da lista.
const falaInteira = (t) => t.replace(/\r/g, '').trim().split('\n').map((l, i) => (i ? '  ' + l : l)).join('\n');

function textoDoUsuario(o) {
  const c = o.message?.content;
  let t = typeof c === 'string' ? c : Array.isArray(c) ? c.filter((x) => x.type === 'text').map((x) => x.text).join('\n') : '';
  t = t.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '').trim();
  if (!t) return '';
  if (/^<(task-notification|local-command|command-name|command-message|side-sessions-event|ci-monitor-event)/.test(t)) return '';
  if (t.startsWith('[Request interrupted')) return '';
  if (t.startsWith('Caveat: The messages below')) return '';
  return t;
}

const falas = [];      // {ts, texto, antesDaCompactacao}
const perguntas = [];  // {ts, pergunta, botoes, resposta}
const compactacoes = [];
const escritos = new Map();
const commits = [];
let resumoDeCompactacao = false;
let ctxMax = 0;
let pendente = null; // pergunta do wrap_up esperando a proxima fala
const askIds = new Map(); // tool_use id do AskUserQuestion -> indice em perguntas

for (const l of fs.readFileSync(arq, 'utf8').split('\n')) {
  if (!l) continue;
  let o; try { o = JSON.parse(l); } catch { continue; }
  if (desde && o.timestamp && o.timestamp < desde) continue;
  if (o.isSidechain) continue;

  if (o.subtype === 'compact_boundary') {
    const m = o.compactMetadata || {};
    compactacoes.push({ ts: o.timestamp, pre: m.preTokens, gatilho: m.trigger });
    resumoDeCompactacao = true; // a proxima mensagem "user" e o resumo, nao uma fala
    continue;
  }

  if (o.type === 'assistant') {
    const u = o.message?.usage || {};
    ctxMax = Math.max(ctxMax, (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0));
    for (const c of o.message?.content || []) {
      if (c.type !== 'tool_use') continue;
      const inp = c.input || {};
      if (/wrap_up$/.test(c.name) && inp.ask) {
        pendente = { ts: o.timestamp, pergunta: inp.ask, botoes: (inp.actions || []).map((a) => a.label).filter(Boolean), resposta: null };
        perguntas.push(pendente);
      } else if (c.name === 'AskUserQuestion') {
        const q = (inp.questions || []).map((x) => x.question).join(' | ');
        perguntas.push({ ts: o.timestamp, pergunta: q, botoes: [], resposta: null, dialogo: true });
        askIds.set(c.id, perguntas.length - 1);
      } else if (['Write', 'Edit', 'NotebookEdit'].includes(c.name) && inp.file_path) {
        escritos.set(inp.file_path, o.timestamp);
      } else if (/Bash|PowerShell/.test(c.name) && /git\s+(-C\s+\S+\s+)?commit\b/.test(inp.command || '')) {
        commits.push({ ts: o.timestamp, cmd: umaLinha(inp.command).slice(0, 200) });
      }
    }
    continue;
  }

  if (o.type === 'user') {
    const c = o.message?.content;
    if (Array.isArray(c)) {
      for (const x of c) {
        if (x.type === 'tool_result' && askIds.has(x.tool_use_id)) {
          let txt = typeof x.content === 'string' ? x.content : (x.content || []).map((y) => y.text || '').join(' ');
          txt = limpar(txt.replace(/\s*Read the answers carefully[\s\S]*$/, '').trim());
          perguntas[askIds.get(x.tool_use_id)].resposta = umaLinha(txt);
          // Resposta de dialogo tambem e fala: texto digitado em "Outro" so existe aqui.
          falas.push({ ts: o.timestamp, texto: txt, dialogo: true });
        }
      }
    }
    if (o.isMeta) continue;
    if (resumoDeCompactacao) { resumoDeCompactacao = false; continue; }
    const t = textoDoUsuario(o);
    if (!t) continue;
    falas.push({ ts: o.timestamp, texto: limpar(t) });
    if (pendente) { pendente.resposta = corta(umaLinha(limpar(t)), 300); pendente = null; } // so o rotulo; a fala inteira esta na lista
  }
}

const ultimaComp = compactacoes.length ? compactacoes[compactacoes.length - 1].ts : '';
const L = [];
L.push(`# Falas do chat ${sessao.slice(0, 8)}`);
L.push('');
L.push(`> Gerado por \`esteira.mjs falas\` em ${new Date().toISOString().slice(0, 16)}.`);
L.push('> Fonte para conferir a passagem: o que está aqui foi dito de fato. Em dúvida sobre o que o');
L.push('> usuário pediu, vale este arquivo, não o resumo de quem escreveu a continuação.');
L.push('');
L.push(`- Falas do usuário: ${falas.length}`);
L.push(`- Contexto máximo por passo: ~${Math.round(ctxMax / 1000)} mil tokens`);
if (compactacoes.length) {
  L.push(`- **Compactações: ${compactacoes.length}** (${compactacoes.map((c) => `${hora(c.ts)} ${c.gatilho}, ${Math.round((c.pre || 0) / 1000)} mil`).join('; ')}).`);
  L.push('  As falas marcadas ⚠ vieram antes da última: o modelo só as conhecia pelo resumo. Conferir uma a uma.');
} else {
  L.push('- Compactações: nenhuma');
}
L.push('');
L.push('## Perguntas do Claude e o que veio depois');
L.push('');
const semResp = perguntas.filter((p) => !p.resposta);
const foraDosBotoes = perguntas.filter((p) => p.resposta && p.botoes.length && !p.botoes.some((b) => p.resposta.toLowerCase().startsWith(b.toLowerCase())));
if (!perguntas.length) L.push('—');
for (const p of perguntas) {
  let est;
  if (!p.resposta) est = '**SEM RESPOSTA: pendente, entra em "Perguntas em aberto"**';
  else if (p.botoes.length && foraDosBotoes.includes(p)) est = `resposta fora dos botões (${p.botoes.join(' / ')}), conferir se respondeu ou mudou de assunto: "${p.resposta}"`;
  else est = `respondida: "${p.resposta}"`;
  L.push(`- [${hora(p.ts)}] ${umaLinha(p.pergunta)} → ${est}`);
}
L.push('');
L.push('## Falas do usuário (literais)');
L.push('');
for (const f of falas) {
  const aviso = ultimaComp && f.ts < ultimaComp ? '⚠ ' : '';
  L.push(`- ${aviso}[${hora(f.ts)}]${f.dialogo ? ' (resposta no diálogo)' : ''} ${falaInteira(f.texto)}`);
}
L.push('');
L.push('## Arquivos escritos ou editados');
L.push('');
if (!escritos.size) L.push('—');
for (const [p, ts] of escritos) L.push(`- \`${p}\` (último: ${hora(ts)})`);
L.push('');
L.push('## Commits feitos no chat');
L.push('');
if (!commits.length) L.push('—');
for (const c of commits) L.push(`- [${hora(c.ts)}] \`${c.cmd}\``);
L.push('');

const md = L.join('\n');
const resumo = [
  `transcript: ${arq}`,
  `falas: ${falas.length} · perguntas: ${perguntas.length} (sem resposta: ${semResp.length}, fora dos botões: ${foraDosBotoes.length}) · compactações: ${compactacoes.length} · contexto máx: ~${Math.round(ctxMax / 1000)} mil`,
  ...semResp.map((p) => `PENDENTE [${hora(p.ts)}]: ${umaLinha(p.pergunta)}`),
  ...foraDosBotoes.map((p) => `CONFERIR [${hora(p.ts)}]: ${umaLinha(p.pergunta)} → "${p.resposta.slice(0, 120)}"`),
].join('\n');

if (saida) {
  fs.mkdirSync(path.dirname(saida), { recursive: true });
  fs.writeFileSync(saida, md, 'utf8');
  console.log(resumo + `\ngravado: ${saida}`);
} else {
  console.log(md);
}

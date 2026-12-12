// Núcleo da esteira: onde ficam os dados, a configuração e a leitura das fichas.
// Só depende do Node. Não acessa a rede: o estado de um PR vem da ficha, e quem confere
// o estado real é a skill `avancar`, na hora de passar de etapa.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PLUGIN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const pastaDados = () => path.resolve(process.env.ESTEIRA_DIR || path.join(os.homedir(), 'esteira'));
const arqConfig = () => path.join(pastaDados(), 'config.json');

const semBom = (t) => t.replace(/^﻿/, '');

export function lerConfig() {
  let texto;
  try { texto = fs.readFileSync(arqConfig(), 'utf8'); } catch { return null; }
  const c = JSON.parse(semBom(texto));
  if (!Array.isArray(c.etapas) || !c.etapas.length) throw new Error('config.json sem "etapas"');
  return { pastas: [], hospedagem: 'github', gruposExtras: [], grupos: {}, ...c };
}

// Para os hooks: configuração ausente ou quebrada nunca pode travar a sessão.
export function configOuNada() {
  try { return lerConfig(); } catch { return null; }
}

// `pastas` vazio = vale em qualquer lugar.
export function valeAqui(config, cwd) {
  if (!config.pastas.length) return true;
  const normal = (p) => {
    const r = path.resolve(p.replace(/^~(?=$|[\\/])/, os.homedir()));
    return process.platform === 'win32' ? r.toLowerCase() : r;
  };
  const aqui = normal(cwd || process.cwd());
  return config.pastas.some((p) => aqui === normal(p) || aqui.startsWith(normal(p) + path.sep));
}

export function gruposDaConfig(config) {
  return [...new Set([...config.etapas.map((e) => e.grupo), ...config.gruposExtras].filter(Boolean))];
}

// "## Título" -> linhas do corpo, sem os comentários <!-- -->.
export function secoes(texto) {
  const mapa = {};
  let atual = null;
  for (const l of semBom(texto).replace(/<!--[\s\S]*?-->/g, '').split(/\r?\n/)) {
    const h = l.match(/^##\s+(.+?)\s*$/);
    if (h) { atual = h[1].toLowerCase(); mapa[atual] = []; } else if (atual) mapa[atual].push(l);
  }
  return mapa;
}
const primeira = (ls = []) => ls.map((l) => l.trim()).find(Boolean) || '';
const tabela = (ls = []) => ls
  .filter((l) => /^\s*\|/.test(l) && !/^\s*\|[\s:|-]+\|\s*$/.test(l))
  .slice(1)
  .map((l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));

export function lerFicha(arq) {
  const texto = fs.readFileSync(arq, 'utf8');
  const s = secoes(texto);
  const slug = path.basename(path.dirname(arq));
  const prs = tabela(s['prs por etapa'])
    .map(([etapa = '', repo = '', pr = '', estado = '']) => ({ etapa, repo, pr, estado: estado.toLowerCase() }))
    .filter((p) => p.etapa && (p.repo || p.pr || p.estado));
  const evidencia = (s.entrega || []).map((l) => l.match(/^\s*-\s*Evid[eê]ncia:\s*(.+?)\s*$/i)?.[1]).find(Boolean) || '';
  return {
    slug, arq, nome: (semBom(texto).match(/^#\s+(.+)$/m)?.[1] || slug).trim(),
    etapa: primeira(s['etapa atual']), prs, evidencia,
  };
}

export function lerFichas() {
  const dir = pastaDados();
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !/^[._]/.test(d.name) && fs.existsSync(path.join(dir, d.name, 'ficha.md')))
    .map((d) => {
      try { return lerFicha(path.join(dir, d.name, 'ficha.md')); } catch (e) { return { slug: d.name, nome: d.name, erro: e.message }; }
    });
}

const dispensada = (f, etapa) => {
  const linhas = f.prs.filter((p) => p.etapa === etapa.id);
  return !!etapa.opcional && linhas.length > 0 && linhas.every((p) => /^n[aã]o se aplica/.test(p.estado));
};

export function proximaEtapa(config, f) {
  const i = config.etapas.findIndex((e) => e.id === f.etapa);
  if (i < 0) return null;
  return config.etapas.slice(i + 1).find((e) => !dispensada(f, e)) || { id: 'encerrada', rotulo: 'Encerrada' };
}

// Diz se a ficha sugere que a demanda já pode avançar. É triagem, não prova.
export function avaliar(config, f) {
  if (f.erro) return { pode: false, texto: `ficha ilegível: ${f.erro}` };
  if (f.etapa === 'encerrada') return { pode: false, texto: 'encerrada' };
  const etapa = config.etapas.find((e) => e.id === f.etapa);
  if (!etapa) return { pode: false, texto: `etapa "${f.etapa}" não existe no config.json` };
  const seguinte = `pode ir para ${proximaEtapa(config, f).rotulo}`;
  if (!etapa.destino) return { pode: false, texto: 'depende do seu ok (etapa sem PR)' };
  if (dispensada(f, etapa)) return { pode: true, texto: `etapa não se aplica: ${seguinte}` };
  // PR fechado foi substituído por outro; repo em que a etapa não se aplica não trava os demais.
  const prs = f.prs.filter((p) => p.etapa === etapa.id && !/^(fechado|n[aã]o se aplica)/.test(p.estado));
  if (!prs.length) return { pode: false, texto: `sem PR para ${etapa.destino} na ficha` };
  const faltam = prs.filter((p) => !/^mergeado/.test(p.estado));
  if (faltam.length) return { pode: false, texto: `PR para ${etapa.destino} não mergeado: ${faltam.map((p) => p.repo || p.pr).join(', ')}` };
  if (etapa.exigeEvidencia && !f.evidencia) return { pode: false, texto: 'mergeado; falta a evidência' };
  return { pode: true, texto: `PR mergeado: ${seguinte}` };
}

export const slugDe = (nome) => nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');

// Estado dos hooks: cache pequeno, limitado às últimas 300 sessões.
const arqGrupos = () => path.join(pastaDados(), '.estado', 'grupos.json');
export function lerEstadoGrupos() {
  try { return JSON.parse(fs.readFileSync(arqGrupos(), 'utf8')); } catch { return {}; }
}
export function gravarEstadoGrupo(id, valor) {
  const estado = lerEstadoGrupos();
  estado[id] = valor;
  const chaves = Object.keys(estado);
  for (const velha of chaves.slice(0, Math.max(0, chaves.length - 300))) delete estado[velha];
  try {
    fs.mkdirSync(path.dirname(arqGrupos()), { recursive: true });
    fs.writeFileSync(arqGrupos(), JSON.stringify(estado));
  } catch { /* cache: perder não quebra nada */ }
}

export function lerEntrada() {
  try { return JSON.parse(fs.readFileSync(0, 'utf8')); } catch { return null; }
}
export function responder(evento, linhas) {
  if (!linhas.length) return;
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: evento, additionalContext: linhas.join('\n') } }));
}

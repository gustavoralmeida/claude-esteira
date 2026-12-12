#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { PLUGIN, avaliar, gruposDaConfig, lerConfig, lerFichas, pastaDados, slugDe } from '../lib/esteira.mjs';

const AJUDA = `Uso: node esteira.mjs <comando>

  iniciar [simples|varios-ambientes]   cria a pasta da esteira e o config.json
  nova "<nome da demanda>"             cria a ficha de uma demanda
  status [--todas]                     uma linha por demanda e o que falta para avançar
  grupos [<nome>=<id> ...]             mostra ou grava os grupos da barra lateral
  falas [--saida <arquivo.md>]         extrai as falas literais do chat atual

Dados em ${pastaDados()} (mude com a variável ESTEIRA_DIR).`;

const falhar = (msg) => { console.error(msg); process.exit(1); };
const config = () => {
  try { return lerConfig() ?? falhar('Esteira não iniciada. Rode: node esteira.mjs iniciar'); } catch (e) { return falhar(`config.json inválido: ${e.message}`); }
};

const [comando, ...args] = process.argv.slice(2);
const dir = pastaDados();

switch (comando) {
  case 'iniciar': {
    const fluxo = args[0] || 'simples';
    const origem = path.join(PLUGIN, 'exemplos', `${fluxo}.json`);
    if (!/^[a-z-]+$/.test(fluxo) || !fs.existsSync(origem)) falhar(`Fluxo "${fluxo}" não existe. Use simples ou varios-ambientes.`);
    fs.mkdirSync(path.join(dir, '_achados'), { recursive: true });
    const destino = path.join(dir, 'config.json');
    if (fs.existsSync(destino)) { console.log(`Já existe, não alterei: ${destino}`); break; }
    fs.copyFileSync(origem, destino);
    console.log(`Criado: ${destino} (fluxo ${fluxo})`);
    break;
  }
  case 'nova': {
    const c = config();
    const nome = args.join(' ').trim();
    const slug = slugDe(nome);
    if (!slug) falhar('Diga o nome da demanda: node esteira.mjs nova "Login com Google"');
    const ficha = path.join(dir, slug, 'ficha.md');
    if (fs.existsSync(ficha)) falhar(`Já existe uma ficha: ${ficha}`);
    const comPr = c.etapas.filter((e) => e.destino);
    const texto = fs.readFileSync(path.join(PLUGIN, 'modelos', 'ficha.md'), 'utf8')
      .replaceAll('{{nome}}', () => nome)
      .replaceAll('{{etapa}}', c.etapas[0].id)
      .replaceAll('{{etapas}}', [...c.etapas.map((e) => e.id), 'encerrada'].join(' · '))
      .replaceAll('{{linhasPr}}', comPr.map((e) => `| ${e.id} |  |  |  |`).join('\n'))
      .replaceAll('{{hoje}}', new Date().toLocaleDateString('sv-SE'));
    fs.mkdirSync(path.dirname(ficha), { recursive: true });
    fs.writeFileSync(ficha, texto);
    console.log(`Criada: ${ficha}`);
    break;
  }
  case 'status': {
    const c = config();
    const fichas = lerFichas().filter((f) => args.includes('--todas') || f.etapa !== 'encerrada');
    if (!fichas.length) { console.log('Nenhuma demanda aberta na esteira.'); break; }
    for (const f of fichas) {
      const a = avaliar(c, f);
      const rotulo = c.etapas.find((e) => e.id === f.etapa)?.rotulo ?? f.etapa ?? '?';
      console.log(`${a.pode ? '>> PODE AVANÇAR' : '   aguardando  '} | ${f.nome} | ${rotulo} | ${a.texto}`);
    }
    console.log('(estados lidos da ficha; a skill avancar confere o PR de verdade)');
    break;
  }
  case 'grupos': {
    const c = config();
    const nomes = gruposDaConfig(c);
    if (args.length) {
      for (const par of args) {
        const i = par.lastIndexOf('=');
        const [nome, id] = [par.slice(0, i), par.slice(i + 1)];
        if (i < 1 || !id) falhar(`Use <nome>=<id>: ${par}`);
        if (!nomes.includes(nome)) falhar(`Grupo "${nome}" não está no config.json. Esperados: ${nomes.join(', ')}`);
        c.grupos[nome] = id;
      }
      fs.writeFileSync(path.join(dir, 'config.json'), `${JSON.stringify(c, null, 2)}\n`);
    }
    for (const n of nomes) console.log(`${n} = ${c.grupos[n] ?? '(sem id)'}`);
    break;
  }
  case 'falas':
    await import('../lib/falas.mjs');
    break;
  default:
    console.log(AJUDA);
    if (comando && !/^(ajuda|--help|-h)$/.test(comando)) process.exit(1);
}

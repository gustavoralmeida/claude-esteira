// SessionStart: entrega ao modelo as regras da esteira e os caminhos desta máquina.
import fs from 'node:fs';
import path from 'node:path';
import { PLUGIN, configOuNada, lerEntrada, pastaDados, responder, valeAqui } from '../lib/esteira.mjs';

const entrada = lerEntrada();
const config = configOuNada();
if (entrada && config && valeAqui(config, entrada.cwd)) {
  const etapas = config.etapas
    .map((e) => `${e.id} (grupo "${e.grupo}"${e.destino ? `, PR para ${e.destino}` : ''}${e.opcional ? ', opcional' : ''})`)
    .join(' -> ');
  responder('SessionStart', [
    fs.readFileSync(path.join(PLUGIN, 'modelos', 'regras.md'), 'utf8').trim(),
    '',
    `Pasta da esteira: ${pastaDados()}`,
    `Comando: node "${path.join(PLUGIN, 'bin', 'esteira.mjs')}" <status|nova|grupos|falas>`,
    `Hospedagem: ${config.hospedagem}`,
    `Etapas: ${etapas} -> encerrada`,
  ]);
}

// PostToolUse de move_sessions: anota que este chat já tem grupo, para o lembrete parar.
import { gravarEstadoGrupo, lerEntrada } from '../lib/esteira.mjs';

const entrada = lerEntrada();
const { session_ids: ids = [], group_id: grupo, section_id: secao } = entrada?.tool_input ?? {};
const destino = grupo ?? secao;
// Mover outro chat, ou mover este para "sem grupo", não resolve.
const moveuEste = Array.isArray(ids) && (ids.includes('self') || ids.includes(entrada?.session_id));
if (entrada?.session_id && moveuEste && typeof destino === 'string' && destino !== 'sessions') {
  gravarEstadoGrupo(entrada.session_id, { ok: true, avisos: 0 });
}

// Roda num mundo falso em pasta temporária: não toca na esteira, no ~/.claude nem no app reais.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const RAIZ = path.resolve(import.meta.dirname, '..');

function mundo(t, fluxo = 'simples') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'esteira-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const dados = path.join(dir, 'dados');
  const app = path.join(dir, 'app');
  const env = {
    ...process.env, ESTEIRA_DIR: dados, ESTEIRA_APP_DADOS: app, HOME: dir, USERPROFILE: dir,
    CLAUDE_CODE_ENTRYPOINT: 'claude-desktop', CLAUDE_CODE_SESSION_ID: '',
  };
  const m = {
    dir, dados, env,
    cli: (...a) => spawnSync(process.execPath, [path.join(RAIZ, 'bin', 'esteira.mjs'), ...a], { env, encoding: 'utf8' }),
    hook(nome, entrada, extra = {}) {
      const r = spawnSync(process.execPath, [path.join(RAIZ, 'hooks', `${nome}.mjs`)], {
        env: { ...env, ...extra }, encoding: 'utf8', input: typeof entrada === 'string' ? entrada : JSON.stringify(entrada),
      });
      assert.equal(r.status, 0, r.stderr);
      return r.stdout ? JSON.parse(r.stdout).hookSpecificOutput.additionalContext : '';
    },
    sessao(title, resto = {}) {
      const d = path.join(app, 'instalacao', 'claude-code-sessions', 'conta', 'org');
      fs.mkdirSync(d, { recursive: true });
      fs.writeFileSync(path.join(d, 'local_1.json'), JSON.stringify({ cliSessionId: 's1', sessionId: 'local_1', title, ...resto }));
    },
    ficha: (slug) => path.join(dados, slug, 'ficha.md'),
    trocar(slug, pares) {
      let x = fs.readFileSync(m.ficha(slug), 'utf8');
      for (const [de, para] of pares) { assert.ok(x.includes(de), `ficha sem "${de}"`); x = x.replace(de, para); }
      fs.writeFileSync(m.ficha(slug), x);
    },
  };
  if (fluxo) assert.equal(m.cli('iniciar', fluxo).status, 0);
  return m;
}

test('iniciar não sobrescreve a configuração', (t) => {
  const m = mundo(t);
  const arq = path.join(m.dados, 'config.json');
  const meu = fs.readFileSync(arq, 'utf8').replace('"main"', '"trunk"');
  fs.writeFileSync(arq, meu);
  assert.match(m.cli('iniciar', 'varios-ambientes').stdout, /não alterei/);
  assert.equal(fs.readFileSync(arq, 'utf8'), meu);
});

test('iniciar recusa fluxo desconhecido e caminho', (t) => {
  const m = mundo(t, null);
  assert.equal(m.cli('iniciar', 'nada').status, 1);
  assert.equal(m.cli('iniciar', '../package').status, 1);
});

test('nova cria a ficha completa e não sobrescreve', (t) => {
  const m = mundo(t);
  assert.equal(m.cli('nova', 'Login com Opção $& nova').status, 0);
  const texto = fs.readFileSync(m.ficha('login-com-opcao-nova'), 'utf8');
  assert.match(texto, /^# Login com Opção \$& nova$/m);
  assert.match(texto, /^\| review \|/m);
  assert.doesNotMatch(texto, /\{\{/);
  assert.equal(m.cli('nova', 'Login com Opção $& nova').status, 1);
  assert.equal(m.cli('nova', '???').status, 1);
});

test('status: só avança com PR mergeado', (t) => {
  const m = mundo(t);
  m.cli('nova', 'Demo');
  assert.match(m.cli('status').stdout, /aguardando.*Demo.*Análise/);
  m.trocar('demo', [['## Etapa atual\nanalise', '## Etapa atual\nreview'], ['| review |  |  |  |', '| review | api | #1 | aberto |']]);
  assert.match(m.cli('status').stdout, /aguardando.*não mergeado: api/);
  m.trocar('demo', [['aberto |', 'mergeado |']]);
  assert.match(m.cli('status').stdout, /PODE AVANÇAR.*Encerrada/);
});

test('status: exige evidência, espera todos os repos e pula etapa opcional', (t) => {
  const m = mundo(t, 'varios-ambientes');
  m.cli('nova', 'Demo');
  m.trocar('demo', [['## Etapa atual\nanalise', '## Etapa atual\nqa'], ['| qa |  |  |  |', '| qa | api | !1 | mergeado |\n| qa | web | !2 | aberto |']]);
  assert.match(m.cli('status').stdout, /não mergeado: web/);
  m.trocar('demo', [['!2 | aberto', '!2 | mergeado']]);
  assert.match(m.cli('status').stdout, /falta a evidência/);
  m.trocar('demo', [['- Evidência:', '- Evidência: teste.md']]);
  assert.match(m.cli('status').stdout, /PODE AVANÇAR.*Pré-produção/);
  m.trocar('demo', [['| pre-producao |  |  |  |', '| pre-producao | api |  | não se aplica |']]);
  assert.match(m.cli('status').stdout, /PODE AVANÇAR.*pode ir para Produção/);
});

test('hooks ficam calados sem configuração, com entrada inválida e fora das pastas', (t) => {
  const vazio = mundo(t, null);
  assert.equal(vazio.hook('inicio-sessao', { session_id: 's1' }), '');
  assert.equal(vazio.hook('titulo-status', { session_id: 's1' }), '');
  const m = mundo(t);
  for (const h of ['inicio-sessao', 'titulo-status', 'grupo-registra']) assert.equal(m.hook(h, 'nao e json'), '');
  const arq = path.join(m.dados, 'config.json');
  const c = JSON.parse(fs.readFileSync(arq, 'utf8'));
  c.pastas = [path.join(m.dir, 'trabalho')];
  fs.writeFileSync(arq, JSON.stringify(c));
  assert.equal(m.hook('inicio-sessao', { cwd: path.join(m.dir, 'trabalho-outro') }), '');
  assert.match(m.hook('inicio-sessao', { cwd: path.join(m.dir, 'trabalho', 'api') }), /Etapas: analise/);
  fs.writeFileSync(arq, '{quebrado');
  assert.equal(m.hook('inicio-sessao', {}), '');
});

test('título: separa emoji e base, e reconhece base provisória', (t) => {
  const m = mundo(t);
  const ler = (titulo) => { m.sessao(titulo); return m.hook('titulo-status', { session_id: 's1' }); };
  assert.match(ler('⏳ Login com Google'), /base="Login com Google" estado=⏳/);
  assert.match(ler('▶️ Login · Review'), /base="Login · Review" estado=▶️/);
  assert.match(ler('🔎🐞 Achado: x'), /base="Achado: x" estado=🔎🐞/);
  assert.match(ler('Sem emoji'), /base="Sem emoji" estado=nenhum/);
  assert.match(ler('⏳ Nova demanda'), /PROVISORIA/);
});

test('grupo: cobra até 4 vezes e para quando o próprio chat é movido', (t) => {
  const m = mundo(t);
  assert.equal(m.cli('grupos', 'Em análise=cg-1').status, 0);
  assert.equal(m.cli('grupos', 'Inexistente=cg-2').status, 1);
  const avisa = (id, extra) => /\[etapa\]/.test(m.hook('titulo-status', { session_id: id }, extra));
  assert.deepEqual([1, 2, 3, 4, 5].map(() => avisa('a')), [true, true, true, true, false]);
  assert.equal(avisa('b', { CLAUDE_CODE_ENTRYPOINT: 'cli' }), false);
  assert.equal(avisa('b'), true);
  m.hook('grupo-registra', { session_id: 'b', tool_input: { session_ids: ['outro'], group_id: 'cg-1' } });
  m.hook('grupo-registra', { session_id: 'b', tool_input: { session_ids: ['self'], group_id: null } });
  assert.equal(avisa('b'), true);
  m.hook('grupo-registra', { session_id: 'b', tool_input: { session_ids: ['self'], group_id: 'cg-1' } });
  assert.equal(avisa('b'), false);
});

test('achado: mostra o resumo no primeiro turno e não repete depois', (t) => {
  const m = mundo(t);
  fs.writeFileSync(path.join(m.dados, '_achados', '2026-01-01-x.md'), '# Achado\n\n## Resumo\nConsulta sem filtro.\n\n- Chat: local_1\n');
  m.sessao('🔎🐞 Achado: x', { completedTurns: 0 });
  assert.match(m.hook('titulo-status', { session_id: 's1' }), /em citacao[\s\S]*Consulta sem filtro/);
  m.sessao('🔎🐞 Achado: x', { completedTurns: 3, lastActivityAt: new Date().toISOString() });
  assert.match(m.hook('titulo-status', { session_id: 's1' }), /nao repetir/);
});

test('falas: extrai o que foi dito e esconde segredo', (t) => {
  const m = mundo(t);
  const d = path.join(m.dir, '.claude', 'projects', 'p');
  fs.mkdirSync(d, { recursive: true });
  const falso = ['ghp', 'x'.repeat(30)].join('_');
  fs.writeFileSync(path.join(d, 'abc.jsonl'), [
    { type: 'user', timestamp: '2026-01-01T10:00:00Z', message: { content: `faz o login, chave ${falso}` } },
  ].map((x) => JSON.stringify(x)).join('\n'));
  const r = m.cli('falas', '--sessao', 'abc');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /faz o login/);
  assert.doesNotMatch(r.stdout, new RegExp(falso));
});

test('plugin: manifesto, hooks e skills apontam para o que existe', () => {
  const json = (p) => JSON.parse(fs.readFileSync(path.join(RAIZ, p), 'utf8'));
  assert.equal(json('.claude-plugin/plugin.json').version, json('package.json').version);
  const comandos = Object.values(json('hooks/hooks.json').hooks).flat().flatMap((g) => g.hooks.map((h) => h.command));
  for (const c of comandos) assert.ok(fs.existsSync(path.join(RAIZ, c.match(/ROOT\}\/([^"]+)/)[1])), c);
  for (const s of fs.readdirSync(path.join(RAIZ, 'skills'))) {
    assert.match(fs.readFileSync(path.join(RAIZ, 'skills', s, 'SKILL.md'), 'utf8'), new RegExp(`^---\\nname: ${s}\\ndescription: .+\\n---`));
  }
});

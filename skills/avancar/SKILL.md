---
name: avancar
description: Cria a ficha de uma demanda e a passa para a próxima etapa da esteira - confere o critério de saída com prova, pergunta antes, prepara o plano da etapa seguinte, abre o chat dela esperando o "roda" e atualiza a ficha. Use quando o usuário disser "avança a demanda", "próxima etapa", "pode ir para o PR", "começa a esteira de X", ou quando uma etapa terminar (código pronto, PR mergeado).
---

# Avançar: passar a demanda de etapa, com freio

Cada etapa tem um chat. Esta skill fecha uma etapa e deixa a próxima pronta, sem rodar nada sozinha.

A pasta da esteira, as etapas e a hospedagem chegam no início da sessão. Se não chegaram, ler o
`config.json` da pasta da esteira (`~/esteira`, ou a variável `ESTEIRA_DIR`). O comando é
`node "${CLAUDE_PLUGIN_ROOT}/bin/esteira.mjs"`, abreviado aqui como `esteira`.

Regras de todo passo:
- Toda passagem pergunta antes. Sem "sim", para.
- Critério de saída se prova com dado lido agora, nunca de memória nem da ficha.
- Push direto em branch de destino: nunca. Merge: sempre do usuário. Abrir PR ou comentar nele: só com "sim".

## 1. Achar ou criar a ficha

Procurar pelo que o usuário disse, pelo título do chat ou pela branch em `<pasta>/*/ficha.md`.
Não existe: `esteira nova "<nome da demanda>"`, preencher o que a conversa já sabe, ajustar a etapa
atual e avisar em uma linha. No app, renomear o chat uma vez para `<estado> <nome da demanda>`.

Ler a ficha inteira. A etapa atual define a passagem: a próxima é a seguinte no `config.json`, e
depois da última vem `encerrada`.

## 2. Conferir a saída

| Etapa atual | Critério | Prova |
|---|---|---|
| sem `destino`, de análise | plano fechado e aprovado pelo usuário | o arquivo do plano existe e o ok está nesta conversa |
| sem `destino`, de código | código pronto na branch | testes e lint rodados nesta conversa, `git status` limpo, commits à frente da base |
| com `destino` | todos os PRs da etapa mergeados, com aprovação de uma pessoa | `gh pr view <n> --json state,reviews,baseRefName` ou `glab mr view <n> --output json` |
| com `exigeEvidencia` | também a evidência do teste | o arquivo ou link existe |

- Aprovação só de bot não conta. Se o time não usa review, perguntar uma vez e registrar em Decisões.
- Etapa `opcional` pode ser pulada quando nenhum repo da demanda tem a branch de `destino`
  (`git ls-remote --heads origin <destino>`). Marcar na ficha `não se aplica` no Estado.
- Sem cumprir o critério: atualizar a ficha, dizer em uma linha o que falta, com a prova, e parar.

## 3. Perguntar

Uma pergunta só: "Avanço para <próxima etapa>?". Antes dela, uma linha dizendo o que o "sim" faz.
Só oferecer encerrar a demanda quando a próxima etapa for `encerrada`.

## 4. Escrever o plano da próxima etapa

Antes, extrair as falas deste chat, para não escrever de memória:
`esteira falas --saida <pasta>/<slug>/<etapa-atual>.falas.md`.

Gravar `<pasta>/<slug>/<próxima>.md` com:
- **O que fazer**, pronto para executar sem reanalisar (passos, arquivos, comandos, testes);
- **Tudo o que o usuário pediu** nesta etapa, resumido, nenhum de fora, cada item com o destino;
- **Perguntas em aberto**, inclusive as que o extrator marcou PENDENTE ou CONFERIR;
- em etapa com `destino`: origem (a branch da demanda, ou `origem` do config), destino, título e
  descrição do PR. Se a origem for uma branch de ambiente, listar o que vai de carona com
  `git log --oneline origin/<destino>..origin/<origem>`.

Ideia sua que o usuário não aprovou entra marcada como "proposta", nunca como pedido.

## 5. Atualizar a ficha, antes de abrir o chat

Etapa atual, estado dos PRs, decisões e uma linha no Histórico
(`AAAA-MM-DD: <de> -> <para>, <prova>`). O chat novo lê a ficha no primeiro turno: se ela estiver
velha, ele parte do ponto errado. Se a próxima é `encerrada`, parar aqui e oferecer a skill `encerrar`.

## 6. Abrir o chat da próxima etapa

Prompt do chat novo:

```
Etapa <rótulo> da demanda <nome>.
1. Leia <pasta>/<slug>/ficha.md e <pasta>/<slug>/<próxima>.md.
2. Diga em até 5 linhas o que vai fazer, as decisões que pesam e as perguntas em aberto.
3. Pare e espere eu dizer "roda". Até lá, não altere nada.
Com o "roda", execute o plano e, no fim, atualize a ficha. Para trocar de etapa, use a skill avancar.
```

**No app desktop** (ferramentas `mcp__ccd_*`), nesta ordem:
1. `start_session`: título `▶️ <nome> · <rótulo>`, `context` "fresh", `cwd` do repo, `use_worktree` falso;
2. `detach_session` no id devolvido. Sem isso, o chat novo é arquivado junto com este;
3. `move_sessions` para o grupo da etapa;
4. registrar o chat na ficha;
5. mensagem final curta e, por último, `archive_session` neste chat, se o usuário concordou.

**No terminal**: entregar o prompt pronto para colar numa sessão nova.

## Etapa com PR: enquanto o review não sai

1. Com o PR aberto, entregar um texto curto pedindo o review, com o link.
2. Quando o usuário disser que revisaram, ler de novo aprovação, comentários não resolvidos e CI.
   O que não deu para ler é dito, nunca suposto verde.
3. Falta corrigir: corrigir na branch da demanda. Em PR entre ambientes, a correção entra pelo
   começo do fluxo, nunca direto na branch de ambiente.
4. Tudo certo: entregar o link para o usuário mergear. Depois, conferir a pipeline do destino e
   voltar ao passo 2 desta skill.

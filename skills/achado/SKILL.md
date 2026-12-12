---
name: achado
description: Registra um problema real encontrado de passagem, fora do escopo da demanda atual, e volta ao trabalho - escreve o achado com prova e abre um chat separado para ele. Use quando topar com um defeito ou melhoria comprovada que não faz parte do pedido, ou quando o usuário disser "registra esse achado" ou "isso é outra demanda".
---

# Achado de passagem: registra e sai do caminho

É achado quando as três coisas são verdade:
1. tem prova no código, no log ou no dado (não é suspeita);
2. está fora do escopo da demanda atual;
3. é um **erro** (🔎🐞, já está errado ou vai quebrar) ou uma **melhoria** (🔎💡, funciona, mas a
   prova mostra que custa caro). Na dúvida, erro.

Estilo e preferência não são achado. No máximo 2 por chat; do terceiro em diante, só listar no fim.

## No chat que achou

1. Conferir em `<pasta da esteira>/_achados/` se já não foi registrado.
2. Escrever `_achados/<AAAA-MM-DD>-<slug>.md` pelo modelo `${CLAUDE_PLUGIN_ROOT}/modelos/achado.md`.
   O `## Resumo` é obrigatório. Segredo encontrado nunca é copiado: só onde ele está.
3. No app desktop: `start_session` (`context` "fresh", título `🔎🐞 Achado: <problema>` ou
   `🔎💡 Achado: <problema>`, prompt apontando o arquivo), `detach_session`, `move_sessions` para o
   grupo Achados, e gravar `local_<id>` na linha "Chat deste achado". Se o app pedir confirmação ao
   usuário, esperar. No terminal, só o arquivo basta.
4. Avisar em **uma linha** e voltar à demanda no mesmo turno.

## No chat do achado

Primeiro turno: ler o arquivo e o código em volta, dizer em até 5 linhas o que parece ser, o impacto
suspeito e o que falta checar, e parar. Com "investiga", aprofundar e concluir. Nunca corrigir por
conta própria. A decisão do usuário (vira demanda, com link, ou descartado, com motivo) vai para
`## Decisão`.

---
name: continuacao
description: Passa um chat longo para um chat novo sem perder nada - extrai as falas literais, gera o documento de continuação, confere um contra o outro e abre o chat novo com ele. Use quando o usuário disser "passa para um chat novo", "a sessão está longa", "gera a continuação" ou "handoff". Para trocar de etapa de uma demanda, use a skill avancar.
---

# Continuação: passar o trabalho para um chat novo

O chat novo tem que conseguir continuar lendo só este documento. O comando é
`node "${CLAUDE_PLUGIN_ROOT}/bin/esteira.mjs"`, abreviado aqui como `esteira`.

## 1. Levantar o estado real

1. Pasta: `<pasta da esteira>/_continuacoes/<assunto>/`. Número: o maior existente + 1.
2. `esteira falas --saida <pasta>/continuacao-NN.falas.md` e ler o arquivo inteiro. Ele traz as
   falas literais do usuário e marca pergunta sem resposta (PENDENTE) ou respondida fora do
   esperado (CONFERIR). O extrator esconde os formatos comuns de segredo, não todos: conferir.
3. Conferir no disco: branch, `git status`, commits não enviados, o que está rodando.

## 2. Escrever `continuacao-NN.md`

```markdown
# Continuação N: <assunto>
> Data · chat de origem

## 1. Objetivo
Nas palavras do usuário.
### Tudo o que o usuário pediu
- <pedido> -> feito / próximo passo / pergunta / descartado por ele
## 2. Contexto essencial
## 3. O que já foi feito
- [x] item, com a prova
- [~] item feito e não verificado, com o que falta
## 4. Onde parou
## 5. Próximo passo
## 6. Decisões, e por quê
## 7. O que não fazer
## 8. Arquivos e links
## 9. Perguntas em aberto
```

## 3. Conferir contra as falas, item por item

- Todo pedido, regra ou restrição do usuário aparece na seção 1, com destino. Resumir pode, cortar não.
- Toda PENDENTE e CONFERIR foi respondida ou está na seção 9.
- "O usuário pediu" só com fala que prove. Ideia sua entra como "proposta".
- Comando, caminho, número e erro são exatos. Nenhum segredo no documento.

## 4. Abrir o chat novo

Prompt:

```
Leia <caminho>/continuacao-NN.md inteiro. As falas literais estão em continuacao-NN.falas.md.
Neste primeiro turno não altere nada: diga em até 6 linhas o objetivo, onde parou, as perguntas em
aberto e o primeiro passo, e pergunte "Entendi certo?". Só continue depois do meu ok.
```

No app desktop: `start_session`, `detach_session`, `move_sessions` para o mesmo grupo e, por último,
`archive_session` neste chat, se o usuário concordou. No terminal, entregar o prompt para colar.

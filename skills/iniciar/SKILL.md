---
name: iniciar
description: Configura a esteira de demandas nesta máquina - cria a pasta de dados, escolhe o fluxo de etapas e, no app desktop, cria os grupos da barra lateral. Use uma vez depois de instalar o plugin, ou quando o usuário disser "configura a esteira", "inicia a esteira" ou quiser mudar as etapas.
---

# Iniciar a esteira

O comando da esteira é `node "${CLAUDE_PLUGIN_ROOT}/bin/esteira.mjs"`, abreviado aqui como `esteira`.

1. Rodar `esteira status`. Se já estiver iniciada, mostrar as etapas do `config.json` e perguntar o
   que mudar. Não recriar nada.
2. Perguntar, numa pergunta só, qual é o fluxo:
   - **simples**: análise, desenvolvimento, review (PR para `main`);
   - **varios-ambientes**: análise, desenvolvimento e um PR por ambiente (`develop`, `release`,
     `staging`, `main`).
3. Rodar `esteira iniciar <fluxo>`.
4. Ajustar o `config.json` ao projeto: nomes das branches em `origem` e `destino`, `hospedagem`
   (`github` ou `gitlab`) e `pastas` (onde a esteira vale; vazio = em todo lugar). Conferir os nomes
   com `git branch -r`, sem supor.
5. **Só no app desktop** (existem as ferramentas `mcp__ccd_sidebar__*`): listar os grupos com
   `list_groups`, criar com `create_group` os que faltam entre os mostrados por `esteira grupos`, e
   gravar os ids com `esteira grupos "<nome>=<id>" ...`.
6. Dizer em até 4 linhas o que foi criado e onde. As regras entram a partir do próximo chat.

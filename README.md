# Esteira

Plugin do [Claude Code](https://claude.com/claude-code) que organiza o trabalho por **demanda**, e não
por chat. Cada demanda tem uma ficha, cada etapa tem um chat, e nada passa de etapa sem prova e sem o
seu "sim".

```mermaid
flowchart LR
    A[Análise] -->|plano aprovado| D[Desenvolvimento]
    D -->|testes passando| R[Review]
    R -->|PR mergeado por você| E([Encerrada])
    D -.->|problema fora do escopo| X[Achado]
    X -.->|você decide| A
```

## Que problema resolve

Trabalhando com vários chats ao mesmo tempo, é comum:

- o chat ficar longo, ser resumido sozinho e esquecer uma regra dita no começo;
- ninguém lembrar em que ponto a demanda parou, nem por que algo foi decidido;
- um problema encontrado no caminho desviar o trabalho ou se perder quando o chat fecha;
- "está pronto" ser dito sem que nada tenha sido conferido.

A esteira tira o estado da conversa e põe em arquivos Markdown simples, na sua máquina.

## O que faz

| Peça | O que faz |
|---|---|
| **Ficha** | Um `.md` por demanda: etapa, branches, PRs, decisões, perguntas em aberto e histórico. |
| `/esteira:avancar` | Confere a saída da etapa, pergunta, escreve o plano da próxima e abre o chat dela, parado até você dizer "roda". |
| `/esteira:achado` | Registra um problema de fora do escopo, com prova, e volta ao trabalho. |
| `/esteira:continuacao` | Passa um chat longo para um novo, conferindo o resumo contra o que você escreveu de fato. |
| `/esteira:encerrar` | Lista o que o chat criou e limpa só o que você marcar. |
| **Hooks** | Entregam as regras no início da sessão e lembram o Claude do título e do grupo de cada chat. |
| **Comando `status`** | Uma linha por demanda, com o que falta para avançar. |

## O que não faz

- **Não faz merge** nem push direto em branch de destino. O merge é sempre seu.
- **Não abre PR nem comenta** sem o seu "sim".
- **Não bloqueia nada.** As regras são instruções para o modelo, não uma trava técnica. Para impedir
  de verdade, use proteção de branch no GitHub ou GitLab.
- **Não consulta o PR no `status`.** Ele lê o que está na ficha. Quem confere o PR é a `avancar`.
- **Não manda dados para fora.** Hooks e comando não acessam a rede. O que o Claude lê segue as regras
  da sua conta.
- **Não substitui** o Jira, o GitHub Projects nem o quadro do time. É o seu controle local.

## Instalação

Precisa do Claude Code e do Node 20.11 ou mais novo. Para conferir PRs, também do
[`gh`](https://cli.github.com/) ou do [`glab`](https://gitlab.com/gitlab-org/cli), já com login.

Dentro do Claude Code:

```
/plugin marketplace add gustavoralmeida/claude-esteira
/plugin install esteira@claude-esteira
```

Abra uma sessão nova e rode, uma vez só:

```
/esteira:iniciar
```

Para remover: `/plugin uninstall esteira@claude-esteira`. As fichas continuam em `~/esteira`.

## Primeiro uso

1. Diga **"começa a esteira de Login com Google"**. A ficha é criada.
2. Analise normalmente. Com o plano aprovado, diga **"avança a demanda"**.
3. O Claude confere, pergunta e deixa o próximo chat pronto. Lá, diga **"roda"**.

Para ver tudo, pergunte **"como está a esteira?"**:

```
>> PODE AVANÇAR | Login com Google | Review | PR mergeado: pode ir para Encerrada
   aguardando   | Exportar relatório | Review | PR para main não mergeado: api
   aguardando   | Validade do cupom | Desenvolvimento | depende do seu ok (etapa sem PR)
```

## App desktop e terminal

| | App desktop | Terminal |
|---|---|---|
| Fichas, planos, achados e `status` | sim | sim |
| Passagem de etapa | cria o chat sozinho | entrega o texto para colar |
| Emoji de estado no título | sim | não |
| Grupos na barra lateral | sim | não |

**O que já foi testado (Windows 11):** instalação, hooks, comando e carga das skills. **Ainda não:** a
passagem de etapa do começo ao fim pelo plugin no app, e o uso em macOS e Linux.

O título vem de um arquivo interno do app, sem formato documentado: se uma atualização mudar esse
arquivo, o lembrete de título some e o resto continua.

## Configuração

Fica em `~/esteira/config.json`. Para usar outra pasta, defina a variável `ESTEIRA_DIR`.

Há dois fluxos prontos em [`exemplos/`](exemplos): `simples` (um PR para `main`) e
`varios-ambientes` (um PR por ambiente: `develop`, `release`, `staging`, `main`). Cada etapa é uma linha:

```json
{ "id": "qa", "rotulo": "QA", "grupo": "MR QA", "origem": "develop", "destino": "release", "exigeEvidencia": true }
```

| Campo | Para que serve |
|---|---|
| `destino` | Branch que recebe o PR. Sem ele, a etapa avança só com o seu ok. |
| `origem` | Branch de onde o PR sai. Sem ele, é a branch da demanda. |
| `exigeEvidencia` | Só avança com a evidência do teste na ficha. |
| `opcional` | Pode ser pulada em repositório que não tem a branch. |
| `pastas` (geral) | Onde a esteira vale. Lista vazia = em todo lugar. |

## Onde ficam os dados

```
~/esteira/
  config.json
  login-com-google/
    ficha.md                    estado da demanda
    desenvolvimento.md          plano da etapa
    desenvolvimento.falas.md    o que você escreveu no chat
  _achados/
  _continuacoes/
```

> **Não publique essa pasta.** Os arquivos `.falas.md` guardam o que você digitou, palavra por palavra.
> Os formatos mais comuns de token e senha são escondidos, mas não todos.

## Desenvolvimento

```
npm test                  # mundo falso em pasta temporária, sem dependências
claude --plugin-dir .     # abre o Claude com esta cópia do plugin
```

```
.claude-plugin/   manifesto do plugin e do marketplace
hooks/            início de sessão, título e grupo
skills/           iniciar, avancar, achado, continuacao, encerrar
modelos/          ficha, achado e as regras entregues ao modelo
lib/  bin/        leitura das fichas e linha de comando
exemplos/         fluxos prontos
teste/
```

## Licença

[MIT](LICENSE)

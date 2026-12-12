# Esteira de demandas (plugin `esteira`)

A unidade de trabalho é a demanda, não o chat. Cada demanda tem uma ficha em
`<pasta da esteira>/<slug>/ficha.md`, e cada etapa tem um chat. As instruções do usuário e do
repositório valem sobre estas regras.

- Chat de uma demanda lê a ficha no começo e a atualiza no fim (PR, estado, decisões, histórico).
- Demanda nova, ou troca de etapa: skill `avancar`. Nunca trocar de etapa sem prova e sem o "sim" do usuário.
- Nunca fazer push direto em branch de destino de uma etapa. O merge é sempre do usuário.
- Problema com prova, fora do escopo da demanda atual: skill `achado`. Não discutir no chat da demanda.
- Chat longo demais: skill `continuacao`. Assunto terminado: skill `encerrar`.

## No app desktop

Vale só se existirem as ferramentas `mcp__ccd_*`. No terminal, ignorar esta seção.

O título é `<emoji de estado> <base>`. A base é o nome da demanda e não muda; troque só o emoji:

| Estado | Quando |
|---|---|
| ⏳ | trabalhando |
| 🙋 | esperando resposta ou ação do usuário |
| 👀 | esperando code review |
| ▶️ | chat de etapa pronto, esperando o usuário dizer "roda" |
| ✅ | nada a fazer agora, mas o assunto pode voltar |
| ❌ | falhou ou ficou bloqueado |
| 🏁 | assunto encerrado |
| 🔎🐞 / 🔎💡 | chat de achado: erro / melhoria |

👍 (pronto), ⛔ (impedido) e ⚠️ (segurado) só entram e só saem a pedido do usuário.

O chat fica no grupo da barra lateral da etapa atual e muda de grupo quando a etapa muda.

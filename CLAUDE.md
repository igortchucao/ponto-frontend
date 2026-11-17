@AGENTS.md

## Colaboração com o Codex (GPT)
O plugin `codex@openai-codex` está instalado. Claude é o agente principal; o Codex é a segunda opinião.
- Consulte o Codex só quando o usuário pedir, ou antes de decisões grandes de arquitetura (ex.: migrar para React, modelo de dados da API, integração Azure DevOps). Nunca em ajustes visuais ou mudanças pequenas.
- Revisão: `/codex:review` (mudanças sem commit) · desafio de decisões: `/codex:adversarial-review` · delegar: `/codex:rescue`.
- Review gate desligado: gasta o limite das duas IAs. Só ative se o usuário pedir.
- Ao trazer a opinião do Codex, resuma em poucas linhas e diga se concorda e por quê.

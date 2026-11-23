# Ponto SaaS – regras do projeto

Lido pelo Codex (GPT) e pelo Claude (via CLAUDE.md). Fonte única das regras: mude aqui, vale para os dois.

## Produto
- SaaS B2B de controle de ponto, Brasil + exterior. Fase: MVP (protótipo navegável).
- Dono do produto: UX/Product Designer e PM. As IAs escrevem o código.
- Diferencial futuro (fora do MVP): integração com Azure DevOps (tarefas atribuídas ao colaborador).
- Discovery de concorrentes em `discovery/`.

## Como trabalhar
- **Usabilidade acima da estética** em todo o produto.
- Um passo por vez: faça só o que foi pedido e espere a próxima instrução.
- Respostas curtas e diretas, em português.
- Ao terminar uma tarefa, faça um commit descrevendo a mudança (uma IA de cada vez editando; nunca as duas ao mesmo tempo).
- Não mude o que não foi pedido. Se algo parecer errado, avise em vez de corrigir por conta própria.

## Rodar e ver
- Código em `app/` – HTML, CSS e JS puro, sem build nem dependências.
- Servidor local com recarga automática: `node app/servidor.js` → http://localhost:8125
- Telas: `index.html` (Início), `tarefas.html` (Minhas tarefas), `historico.html` (Minha jornada: registros diários com busca e filtro de status, e banco de horas), `solicitacoes.html` (Solicitações: pedidos de ajuste e resposta do gestor). `escala.html` só redireciona para `historico.html#banco`.

## Arquivos
- `styles.css` – todos os estilos e tokens (`:root`).
- `comum.js` – toggle CLT/PJ e botão "Zerar dia" (exploração, ver abaixo), largura dos filtros e `ajustarLinhas` (linhas por página conforme a altura da tela: 5 a 10 em tabelas secundárias; tabela principal da tela — Minhas tarefas e Registros diários — preenche até o fim da tela, sem limite). Carregado em todas as telas.
- `registro.js` – batidas do dia (salvas no localStorage por dia) e modal de registro com câmera.
- `tarefas.js` – tabela de tarefas com play/pause, cronômetro, busca, filtros e paginação (10 por página).
- `app.js` – só do Início: Status do ponto (2º card da 1ª linha), calendário, card Minhas horas.
- `dias.js` – gerador dos dias de ponto (status, batidas, ajustes pedidos), fonte única da Minha jornada e do card Status do ponto da home.
- `historico.js` – resumo e registros por dia de Minha jornada; `banco.js` – saldo, vencimentos e extrato do banco de horas na mesma tela.
- `ausencias.js` – aba Ausências e folgas do Banco de horas (Minha jornada): férias, justificativa com comprovante e folga com banco; pedidos em `ponto.ausencias`. O menu abre em `historico.html#ausencias`.
- `solicitacoes.js` – lista os pedidos de ajuste (de `AJUSTES`) com status; um aprovado e um recusado são exemplos fixos até existir a tela do gestor.
- Dados são de exemplo (PROTOTIPO nos comentários); no produto virão da API.

## Design system
- Fonte Open Sans. Tokens em `styles.css` – use os tokens, não valores soltos.
- Cor da marca `--primary #525f9f`. Regra 60-30-10: fundo claro/branco 60, neutros/lilás 30, marca só nos destaques 10.
- Tipografia: 12 / 14 (corpo, menu, botões) / 16 (título de card) / 18 (modal) / 22 (título de página) / 24 (número de indicador).
- Títulos: página 22/700 · modal 18/700 · card 16/700 + subtítulo 14 · seção interna 14/700.
- Padding de todo card: 20px (modais 24px). Controles com 40px de altura no desktop e 44px no celular.
- Ícones: Tabler (`@tabler/icons`) **em contorno**, SVG exato da biblioteca em `assets/`. Usar o componente `.ico` (`<span class="ico" style="--ico:url(assets/x.svg)">`), que herda a cor do texto. Tamanhos: 20 menu e topo (`.ico--20`) · 18 ícone de card (`.badge-icon`) · 16 em botões, links, campos e paginação (padrão). Exceção: o aceno da saudação é ilustração colorida.
- Responsivo: 1440, 1100 e 640px.

## Regras de negócio (já implementadas)
- 4 batidas por dia: entrada, saída almoço, volta almoço, saída. Registro sempre pelo modal (câmera).
- Tarefas: uma ativa por vez; play em outra pausa a atual. Play fora da jornada (entrada ou volta pendente) abre o registro de ponto; fechar sem registrar desfaz o play. Saída almoço e saída pausam a tarefa ativa. Após as 4 batidas o play fica bloqueado.
- Horas trabalhadas do dia = união do tempo com ponto aberto e do tempo com tarefa ativa (sem contar duas vezes).
- Banco de horas só recebe o que passar de 8h no dia.
- Tolerância CLT (art. 58 §1º): diferença de até 10 min no dia vale 0. Atraso = entrada após 08:10.
- Registros diários: hoje usa as batidas reais do Meu ponto (Não iniciado / Em curso). Dia passado: Concluído (fechou 8h), Incompleto (falta batida), Ajuste pendente (4 batidas, não fechou 8h), Ajuste solicitado (pedido enviado ao gestor). "Solicitar ajuste" fica no detalhe do dia.

## Exploração CLT/PJ (não vai para o produto final)
- Toggle no topo de todas as telas. PJ (ME/MEI) não tem ponto nem banco: some o card Meu ponto, as horas vêm só das tarefas e o play inicia direto.
- Marcado no código com `EXPLORACAO`. Elementos só de um modo usam os atributos `data-clt` / `data-pj`.

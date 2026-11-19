document.getElementById('ponto-data').textContent =
  new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

// Status do ponto (dentro do card Meu ponto): responde "meu ponto esta em ordem?". Nunca some, so muda de estado.
// Hoje: ultima batida enviada / aguardando envio / nenhuma batida. Dias anteriores (30 dias): ate 3 pendencias.
// Os dias vem de dias.js, a mesma fonte da Minha jornada.
(function () {
  const lista = document.getElementById('sp-lista');
  if (!lista) return;
  const MAX = 3;
  const sub = document.getElementById('sp-sub');
  const hojeEl = document.getElementById('sp-hoje'), mais = document.getElementById('sp-mais');
  const ico = (svg, cls = '') => `<span class="ico${cls}" style="--ico:url(assets/${svg}.svg)" aria-hidden="true"></span>`;
  const duracao = min => `${Math.floor(min / 60) ? Math.floor(min / 60) + 'h ' : ''}${String(min % 60).padStart(2, '0')}min`;
  const dataCurta = d => { const s = d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', ''); return s.charAt(0).toUpperCase() + s.slice(1); };

  function pendencias() {
    const out = [];
    for (let i = 1; i <= 30; i++) {
      const d = new Date(hoje); d.setDate(d.getDate() - i);
      const dia = gerarDia(d);
      if (['incompleto', 'pendente', 'solicitado'].includes(dia.status)) out.push(dia);
    }
    // primeiro o que depende do colaborador; o que aguarda o gestor vai para o fim
    return out.sort((a, b) => (a.status === 'solicitado') - (b.status === 'solicitado') || b.data - a.data);
  }

  function item(dia) {
    const iso = isoDia(dia.data), quando = dataCurta(dia.data);
    if (dia.status === 'solicitado') return `<li class="sp-item"><div class="sp-item__txt"><strong>Ajuste enviado</strong><span class="muted xs">${quando}</span></div><span class="tag-st tag-st--solicitado">Aguardando gestor</span></li>`;
    const oque = dia.status === 'incompleto' ? `Falta a batida de ${BATIDAS[dia.falta].toLowerCase()}` : `Faltam ${duracao(-dia.saldo)} para 8h`;
    return `<li class="sp-item sp-item--acao"><div class="sp-item__txt"><strong>${oque}</strong><span class="muted xs">${quando}</span></div><a class="sp-acao" href="historico.html#ajuste=${iso}">Solicitar ajuste ${ico('seta')}</a></li>`;
  }

  function render() {
    // hoje: a confirmacao de que a batida chegou (ou vai chegar) e o que da confianca no ponto
    const ts = window.ponto ? window.ponto.ts().filter(Boolean) : [];
    const aguardando = window.ponto ? window.ponto.aguardando() : 0;
    const prox = window.ponto ? window.ponto.proxima() : 0;
    if (aguardando) {
      hojeEl.className = 'sp-hoje sp-hoje--aviso';
      hojeEl.innerHTML = `${ico('relogio')}<span><strong>${aguardando} ${aguardando > 1 ? 'batidas aguardando' : 'batida aguardando'} envio</strong><span class="muted xs">Será enviada quando a conexão voltar</span></span>`;
    } else if (ts.length) {
      const u = new Date(Math.max(...ts)), h = `${String(u.getHours()).padStart(2, '0')}:${String(u.getMinutes()).padStart(2, '0')}`;
      hojeEl.className = 'sp-hoje sp-hoje--ok';
      hojeEl.innerHTML = `${ico('check')}<span><strong>Última batida enviada às ${h}</strong><span class="muted xs">${window.ponto.rotulo(ts.length - 1)} · registrada no servidor</span></span>`;
    } else {
      hojeEl.className = 'sp-hoje';
      hojeEl.innerHTML = `${ico('relogio')}<span><strong>Nenhuma batida hoje</strong><span class="muted xs">Entrada prevista às 08:00</span></span>`;
    }
    if (prox < 0 && !aguardando) hojeEl.querySelector('.xs').textContent = 'Todas as batidas de hoje registradas';

    const pend = pendencias(), acao = pend.filter(d => d.status !== 'solicitado').length;
    lista.innerHTML = pend.slice(0, MAX).map(item).join('');
    lista.hidden = !pend.length;
    mais.hidden = pend.length <= MAX;
    mais.innerHTML = `Ver todas (${pend.length}) ${ico('seta')}`;
    // resumo em tag: vermelho quando algo depende do colaborador, amarelo sem conexao, verde tudo certo
    sub.className = 'tag-st tag-st--' + (acao ? 'urgente' : aguardando ? 'atencao' : 'concluido');
    sub.textContent = acao ? `${acao} ${acao > 1 ? 'pendências' : 'pendência'}` : aguardando ? 'Aguardando conexão' : 'Tudo certo';
  }
  render();
  document.addEventListener('ponto:registrado', render);
  document.addEventListener('ponto:enviado', render);
})();

// Calendario do mes atual, com o dia de hoje destacado
(function () {
  const hoje = new Date();
  const ano = hoje.getFullYear(), mes = hoje.getMonth();
  document.getElementById('cal-ano').textContent = hoje.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  const cal = document.getElementById('cal');
  const inicio = new Date(ano, mes, 1).getDay();
  const dias = new Date(ano, mes + 1, 0).getDate();
  const diasAnt = new Date(ano, mes, 0).getDate();
  const add = (n, cls) => { const s = document.createElement('span'); s.textContent = n; if (cls) s.className = cls; cal.appendChild(s); };
  for (let i = inicio - 1; i >= 0; i--) add(diasAnt - i, 'out');
  for (let d = 1; d <= dias; d++) add(d, d === hoje.getDate() ? 'today' : '');
  const total = inicio + dias, resto = (7 - total % 7) % 7;
  for (let d = 1; d <= resto; d++) add(d, 'out');
})();

// Minhas horas: soma as batidas de hoje ao mes e manda para o banco so o que passar de 8h no dia.
// PROTOTIPO: as bases do mes (sem hoje) sao de exemplo; no produto vem da API.
(function () {
  const BASE_MES = 58 * 3600 + 45 * 60, PREVISTO = 200 * 3600, BASE_BANCO = 32 * 3600 + 12 * 60, JORNADA = 8 * 3600;
  const el = id => document.getElementById(id);
  if (!el("h-trab")) return;
  const pad = n => String(n).padStart(2, "0");
  const fmt = s => Math.floor(s / 3600) + "h " + pad(Math.floor(s / 60) % 60) + "min";
  const relogio = s => Math.floor(s / 3600) + ":" + pad(Math.floor(s / 60) % 60) + ":" + pad(s % 60);
  // Dia trabalhado = uniao do tempo com ponto aberto e do tempo com tarefa ativa.
  // Ponto: entrada->saida almoco e volta->saida; sem a saida, conta ate agora (seguiu trabalhando).
  // Tarefas entram somando, mas o trecho que coincide com o ponto nao conta duas vezes.
  function hoje() {
    const st = window.ponto.ts();
    const iv = [];
    for (const [a, b] of [[0, 1], [2, 3]]) if (st[a]) iv.push([st[a], st[b] || Date.now()]);
    if (window.tarefasHoras) iv.push(...window.tarefasHoras().sessoes);
    iv.sort((x, y) => x[0] - y[0]);
    let s = 0, fim = -Infinity;
    for (const [a, b] of iv) { const ini = Math.max(a, fim); if (b > ini) { s += b - ini; fim = b; } }
    return Math.floor(s / 1000);
  }
  function atualizar() {
    const h = hoje(), mes = BASE_MES + h, extra = Math.max(0, h - JORNADA);
    const pct = Math.min(100, Math.round(mes / PREVISTO * 100));
    el("h-trab").textContent = fmt(mes);
    el("h-prog").setAttribute("aria-valuenow", pct);
    el("h-prog").firstElementChild.style.width = pct + "%";
    el("h-trab-sub").textContent = `${pct}% das 200h previstas`;
    // hoje: quanto falta para fechar a jornada (o que passar de 8h vai para o banco)
    const pctDia = Math.min(100, Math.round(h / JORNADA * 100));
    el("h-dia").textContent = fmt(h);
    el("h-dia-prog").setAttribute("aria-valuenow", pctDia);
    el("h-dia-prog").firstElementChild.style.width = pctDia + "%";
    el("h-dia-sub").textContent = h >= JORNADA ? "Jornada de 8h completa" : `Faltam ${fmt(JORNADA - h)} para 8h`;
    el("h-banco").textContent = "+" + fmt(BASE_BANCO + extra);
    el("h-banco-sub").textContent = extra ? `Hoje +${fmt(extra)} além das 8h` : "Só conta o que passar de 8h no dia";
    const t = window.tarefasHoras ? window.tarefasHoras() : { total: 0, hoje: 0 };
    el("h-tarefas").textContent = fmt(t.total);
    el("h-tarefas-hoje").textContent = "Hoje " + fmt(t.hoje);
    // PJ
    el("pj-mes").textContent = fmt(t.total);
    el("pj-hoje").textContent = fmt(t.hoje);
    el("pj-ativa").textContent = t.atual ? relogio(t.atualSeg) : "—";
    el("pj-ativa-nome").textContent = t.atual ? "#" + t.atual.id + " · " + t.atual.nome : "Nenhuma tarefa em andamento";
    semanaHoje(h);
  }

  // Esta semana (seg a sex): horas por dia contra a jornada de 8h. Uma serie so (cor primaria);
  // dia com problema fica vermelho e sempre com o rotulo escrito (cor nunca sozinha).
  // Dias passados vem de dias.js (mesma fonte da Minha jornada); hoje e ao vivo.
  const ESCALA = 10 * 3600; // topo do grafico: 10h, para a linha de 8h ficar visivel
  const semanaEl = el("semana");
  let somaPassados = 0, previstoSemana = 0;
  function construirSemana() {
    if (!semanaEl) return;
    const seg = new Date(hoje0()); seg.setDate(seg.getDate() - ((seg.getDay() + 6) % 7));
    const ROT = { concluido: "Concluído", incompleto: "Incompleto", pendente: "Faltam horas", solicitado: "Aguardando gestor", feriado: "Feriado" };
    somaPassados = 0; previstoSemana = 0;
    semanaEl.innerHTML = [0, 1, 2, 3, 4].map(i => {
      const d = new Date(seg); d.setDate(seg.getDate() + i);
      const ehHoje = d.getTime() === hoje0().getTime(), futuro = d > hoje0();
      const dia = futuro || ehHoje ? null : gerarDia(d);
      const s = dia && dia.total ? dia.total * 60 : 0;
      somaPassados += s;
      const feriado = !!FERIADOS[`${d.getMonth() + 1}-${d.getDate()}`];
      if (!feriado) previstoSemana += JORNADA;
      const st = feriado ? "feriado" : ehHoje ? "hoje" : futuro ? "futuro" : dia.status;
      const problema = ["incompleto", "pendente"].includes(st);
      const rot = feriado ? "Feriado" : ehHoje ? "Hoje" : futuro ? "Previsto" : ROT[st] || "";
      const nome = d.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "");
      const pct = Math.min(100, s / ESCALA * 100);
      return `<li class="semana__dia semana__dia--${st}${problema ? " is-problema" : ""}"${ehHoje ? ' id="semana-hoje"' : ""}>
        <div class="semana__trilho"><span class="semana__barra" style="height:${pct}%"></span></div>
        <span class="semana__nome">${nome.charAt(0).toUpperCase() + nome.slice(1)} ${String(d.getDate()).padStart(2, "0")}</span>
        <strong class="semana__h">${futuro || st === "feriado" ? "—" : fmt(s)}</strong>
        <span class="semana__st">${rot}</span>
      </li>`;
    }).join("");
  }
  function hoje0() { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }
  function semanaHoje(h) {
    const li = document.getElementById("semana-hoje");
    if (li) {
      li.querySelector(".semana__barra").style.height = Math.min(100, h / ESCALA * 100) + "%";
      li.querySelector(".semana__h").textContent = fmt(h);
    }
    const tot = el("semana-total");
    if (tot) tot.textContent = `${fmt(somaPassados + h)} de ${previstoSemana / 3600}h previstas`;
  }
  construirSemana();
  atualizar();
  setInterval(atualizar, 1000);
})();

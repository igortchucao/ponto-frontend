document.getElementById('ponto-data').textContent =
  new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

// Pendencias: mostra no maximo 2 (mais graves e recentes), o resto vira contador.
// PROTOTIPO: lista de exemplo; no produto vem da API
(function () {
  const PEND = [
    { tipo: 'erro', titulo: 'Batida de saída faltando', data: '2026-11-06', det: '' },
    { tipo: 'aviso', titulo: 'Atraso a justificar', data: '2026-11-10', det: 'entrada 08:24' },
    { tipo: 'erro', titulo: 'Batida de entrada faltando', data: '2026-11-03', det: '' },
    { tipo: 'aviso', titulo: 'Saída antecipada a justificar', data: '2026-10-28', det: 'saída 16:10' },
  ];
  const MAX = 2, GRAV = { erro: 0, aviso: 1 };
  const lista = document.getElementById('pend-lista'), mais = document.getElementById('pend-mais');
  if (!lista) return; // box de pendencias fora da home por enquanto
  const link = document.getElementById('pend-link');
  const icone = document.getElementById('pend-icone'), sub = document.getElementById('pend-sub');

  if (!PEND.length) {
    icone.classList.replace('badge-icon--pend', 'badge-icon--ok');
    icone.innerHTML = '<span class="ico ico--18" style="--ico:url(assets/check.svg)" aria-hidden="true"></span>';
    sub.textContent = 'Nada a resolver';
    lista.outerHTML = '<p class="pend__vazio">Tudo certo! Nenhuma pendência no seu ponto.</p>';
    link.hidden = true;
    return;
  }
  const ord = PEND.slice().sort((a, b) => GRAV[a.tipo] - GRAV[b.tipo] || b.data.localeCompare(a.data));
  const fmt = iso => {
    const d = new Date(iso + 'T12:00');
    const s = d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', '').replace(',', ',');
    return s.charAt(0).toUpperCase() + s.slice(1);
  };
  lista.innerHTML = ord.slice(0, MAX).map(p => `<li><span class="pend__ponto pend__ponto--${p.tipo}"></span><span><strong>${p.titulo}</strong><span class="muted">${fmt(p.data)}${p.det ? ' · ' + p.det : ''}</span></span></li>`).join('');
  const resto = ord.length - MAX;
  if (resto > 0) { mais.hidden = false; mais.textContent = `+${resto} ${resto > 1 ? 'outras pendências' : 'outra pendência'}`; }
  link.firstChild.textContent = `Resolver pendências (${ord.length}) `;
  link.setAttribute('aria-label', `Resolver ${ord.length} pendências`);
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
    el("h-trab-sub").textContent = `${pct}% das 200h · hoje ${fmt(h)} de 8h`;
    el("h-banco").textContent = "+" + fmt(BASE_BANCO + extra);
    el("h-banco-sub").textContent = extra ? `Hoje +${fmt(extra)} além das 8h` : "Só conta o que passar de 8h no dia";
    const t = window.tarefasHoras ? window.tarefasHoras() : { total: 0, hoje: 0 };
    el("h-tarefas").textContent = fmt(t.total);
    el("h-tarefas-hoje").textContent = "· hoje " + fmt(t.hoje);
    // PJ
    el("pj-mes").textContent = fmt(t.total);
    el("pj-hoje").textContent = fmt(t.hoje);
    el("pj-ativa").textContent = t.atual ? relogio(t.atualSeg) : "—";
    el("pj-ativa-nome").textContent = t.atual ? "#" + t.atual.id + " · " + t.atual.nome : "Nenhuma tarefa em andamento";
  }
  atualizar();
  setInterval(atualizar, 1000);
})();

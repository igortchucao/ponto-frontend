// Banco de horas e abas Saldo/Extrato da tela Minha jornada (antes escala.js).
// Isolado em funcao para nao conflitar com historico.js (pad, dur).
(function () {
  // PROTOTIPO: dados de exemplo; no produto vem da API de escala e banco de horas
  const pad = n => String(n).padStart(2, '0');
  const dur = min => { const s = min < 0 ? '−' : '+'; min = Math.abs(min); return `${s}${Math.floor(min / 60)}h ${pad(min % 60)}min`; };
  const h = (hh, mm = 0) => hh * 60 + mm;

  // Extrato em ordem cronologica; o saldo e acumulado a partir do saldo anterior
  const LANCAMENTOS = [
    ['2026-09-01', 'Saldo anterior', 'saldo', h(24)],
    ['2026-09-05', 'Hora extra · entrega do projeto', 'credito', h(3, 30)],
    ['2026-09-12', 'Hora extra', 'credito', h(2)],
    ['2026-09-19', 'Atraso', 'debito', -h(0, 25)],
    ['2026-09-26', 'Folga compensada', 'compensacao', -h(8)],
    ['2026-10-03', 'Hora extra · fechamento do mês', 'credito', h(4, 15)],
    ['2026-10-10', 'Hora extra', 'credito', h(2, 40)],
    ['2026-10-17', 'Saída antecipada', 'debito', -h(1)],
    ['2026-10-24', 'Hora extra · sábado', 'credito', h(6)],
    ['2026-10-31', 'Hora extra', 'credito', h(1, 50)],
    ['2026-11-05', 'Hora extra', 'credito', h(0, 32)],
    ['2026-11-11', 'Consulta médica sem atestado', 'debito', -h(3, 10)],
  ];
  const VENCIMENTOS = [['2027-01-15', h(8)], ['2027-03-30', h(10, 30)], ['2027-05-31', h(13, 42)]];
  const TIPOS = { saldo: 'Saldo inicial', credito: 'Crédito', debito: 'Débito', compensacao: 'Débito' };

  const dataBR = iso => new Date(iso + 'T12:00').toLocaleDateString('pt-BR');

  // Saldo e vencimentos
  let acumulado = 0;
  const comSaldo = LANCAMENTOS.map(([data, desc, tipo, min]) => ({ data, desc, tipo, min, saldo: (acumulado += min) }));
  document.getElementById('saldo-total').textContent = dur(acumulado);
  document.getElementById('vencimentos').innerHTML = VENCIMENTOS.map(([d, m]) =>
    `<li><span class="muted">Vence em ${dataBR(d)}</span><span>${dur(m).slice(1)}</span></li>`).join('');

  // Extrato (mais recente primeiro)
  // 5 lancamentos por pagina; o filtro volta para a primeira pagina
  const POR_PAGINA = 5;
  let pagina = 1;
  const pag = document.getElementById("extrato-pag");
  function renderExtrato() {
    const f = document.getElementById("filtro-tipo").value;
    // o saldo inicial entra na conta do saldo, mas nao aparece como lancamento
    const itens = comSaldo.slice().reverse().filter(l => l.tipo !== "saldo" && (!f || l.tipo === f || (f === "debito" && l.tipo === "compensacao")));
    const total = Math.max(1, Math.ceil(itens.length / POR_PAGINA));
    pagina = Math.min(pagina, total);
    const ini = (pagina - 1) * POR_PAGINA, vis = itens.slice(ini, ini + POR_PAGINA);
    document.getElementById("extrato").innerHTML = vis.length ? vis.map(l => `
      <div class="extrato__linha">
        <span data-rotulo="Data">${dataBR(l.data)}</span>
        <span class="extrato__desc">${l.desc}</span>
        <span><span class="tag-st tag-st--${l.tipo === 'compensacao' ? 'debito' : l.tipo}"><i class="tag-st__dot" aria-hidden="true"></i>${TIPOS[l.tipo]}</span></span>
        <span data-rotulo="Horas" class="${l.min >= 0 ? 'positive' : 'negative'}">${l.tipo === 'saldo' ? dur(l.min).slice(1) : dur(l.min)}</span>
        <span data-rotulo="Saldo" class="extrato__saldo">${dur(l.saldo)}</span>
      </div>`).join("") + '<div class="extrato__linha extrato__linha--vazia" aria-hidden="true"></div>'.repeat(POR_PAGINA - vis.length) : '<p class="vazio muted">Nenhum lançamento deste tipo.</p>';
    // linhas vazias completam a pagina: a tabela nao muda de altura entre paginas
    pag.hidden = total < 2;
    pag.querySelector(".pag__info").textContent = `${pagina} de ${total}`;
    pag.querySelector(".pag__info").setAttribute("aria-label", `Página ${pagina} de ${total}`);
    pag.querySelector("[data-pag=ant]").disabled = pagina === 1;
    pag.querySelector("[data-pag=prox]").disabled = pagina === total;
  }
  pag.addEventListener("click", e => {
    const b = e.target.closest("[data-pag]");
    if (!b || b.disabled) return;
    pagina += b.dataset.pag === "prox" ? 1 : -1;
    renderExtrato();
  });
  document.getElementById("filtro-tipo").addEventListener("change", () => { pagina = 1; renderExtrato(); });
  renderExtrato();

  // Resumo do mes atual
  const mesAtual = new Date().toISOString().slice(0, 7);
  const doMes = comSaldo.filter(l => l.data.startsWith(mesAtual) && l.tipo !== 'saldo');
  const cred = doMes.filter(l => l.min > 0).reduce((s, l) => s + l.min, 0);
  const deb = doMes.filter(l => l.min < 0).reduce((s, l) => s + l.min, 0);
  document.getElementById('saldo-mes').innerHTML = `
    <li><span class="muted">Créditos</span><span class="positive">${dur(cred)}</span></li>
    <li><span class="muted">Débitos</span><span class="negative">${dur(deb)}</span></li>
    <li><span class="muted">Resultado do mês</span><span>${dur(cred + deb)}</span></li>`;

  // Abas (setas do teclado trocam de aba, padrao WAI-ARIA)
  const abas = [...document.querySelectorAll('.aba')];
  function ativar(aba) {
    abas.forEach(a => {
      const on = a === aba;
      a.classList.toggle('is-ativa', on);
      a.setAttribute('aria-selected', on);
      a.tabIndex = on ? 0 : -1;
      document.getElementById(a.getAttribute('aria-controls')).hidden = !on;
    });
  }
  abas.forEach((a, i) => {
    a.addEventListener('click', () => ativar(a));
    a.addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const prox = abas[(i + (e.key === 'ArrowRight' ? 1 : -1) + abas.length) % abas.length];
      ativar(prox); prox.focus();
    });
  });

  window.BANCO = { saldo: acumulado, proximoVenc: VENCIMENTOS[0] }; // usado no resumo do topo
})();

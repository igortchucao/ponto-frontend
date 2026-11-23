// Aba Ausencias e folgas do Banco de horas (Minha jornada): saldo de ferias, justificativa de ausencia
// com comprovante e folga com banco de horas. Os pedidos ficam no aparelho e vao para o gestor.
// PROTOTIPO: ferias e a consulta de 11/11 sao dados de exemplo; no produto vem da API.
(function () {
  const painel = document.getElementById('painel-ausencias');
  if (!painel) return;
  const pad = n => String(n).padStart(2, '0');
  const horas = min => `${Math.floor(min / 60)}h ${pad(min % 60)}min`;
  const sinal = min => (min < 0 ? '−' : '+') + horas(Math.abs(min));
  const aMin = hhmm => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const dataCurta = s => { const t = new Date(s + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', ''); return t.charAt(0).toUpperCase() + t.slice(1); };
  const tag = '<span class="tag-st tag-st--solicitado">Aguardando gestor</span>';

  // Ferias: mesmo numero do card Calendario da home (25 dias)
  const FERIAS = { disponivel: 25, periodo: '2025/2026', tiradas: 'Out/2026 · 5 dias', prazo: '31/03/2027' };
  // Dia com debito no extrato que ainda pode ser justificado (mesmo lancamento do extrato do banco)
  const SEM_COMPROVANTE = [{ dia: '2026-11-11', desc: 'Consulta médica sem atestado', min: 3 * 60 + 10, ini: '13:50', fim: '17:00' }];

  let PEDIDOS = [];
  try { PEDIDOS = JSON.parse(localStorage.getItem('ponto.ausencias')) || []; } catch (e) {}
  const salvar = () => { try { localStorage.setItem('ponto.ausencias', JSON.stringify(PEDIDOS)); } catch (e) {} };
  const saldoBanco = () => (window.BANCO ? window.BANCO.saldo : 0) - PEDIDOS.filter(p => p.tipo === 'folga').reduce((s, p) => s + p.min, 0);

  document.getElementById('ferias-dias').textContent = `${FERIAS.disponivel} dias`;
  document.getElementById('ferias-sub').textContent = `Disponíveis · período ${FERIAS.periodo}`;
  document.getElementById('ferias-lista').innerHTML = `
    <li><span class="muted">Já tiradas</span><span>${FERIAS.tiradas}</span></li>
    <li><span class="muted">Tire até</span><span>${FERIAS.prazo}</span></li>`;

  function render() {
    const just = PEDIDOS.filter(p => p.tipo === 'justificativa');
    const pend = SEM_COMPROVANTE.filter(s => !just.some(p => p.dia === s.dia));
    document.getElementById('aus-just').innerHTML =
      pend.map(s => `<li class="aus__item aus__item--acao"><span><strong>${dataCurta(s.dia)} · ${s.desc}</strong><span class="muted xs">${sinal(-s.min)} no banco</span></span><button class="sp-acao" type="button" data-justificar="${s.dia}">Enviar comprovante</button></li>`).join('')
      + just.slice(-3).reverse().map(p => `<li class="aus__item"><span><strong>${dataCurta(p.dia)} · ${p.motivo}</strong><span class="muted xs">${p.anexo ? 'Comprovante: ' + p.anexo : 'Sem comprovante'}</span></span>${tag}</li>`).join('');
    const folgas = PEDIDOS.filter(p => p.tipo === 'folga');
    document.getElementById('folga-saldo').innerHTML = `Saldo disponível: <strong class="positive">${sinal(saldoBanco())}</strong>${folgas.length ? ' (já descontadas as folgas pedidas)' : ''}`;
    document.getElementById('aus-folga').innerHTML = folgas.slice(-3).reverse().map(p =>
      `<li class="aus__item"><span><strong>${dataCurta(p.dia)} · ${p.periodo === 'dia' ? 'Dia inteiro' : p.ini + ' às ' + p.fim}</strong><span class="muted xs">Usa ${horas(p.min)} do banco</span></span>${tag}</li>`).join('');
  }

  // Modais
  const mJust = document.getElementById('modal-just'), mFolga = document.getElementById('modal-folga');
  [mJust, mFolga].forEach(m => {
    m.querySelector('[data-fechar]').addEventListener('click', () => m.close());
    m.addEventListener('click', e => {
      const r = m.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) m.close();
    });
  });
  const ligarPeriodo = (sel, box) => sel.addEventListener('change', () => { box.hidden = sel.value !== 'parte'; });
  ligarPeriodo(document.getElementById('just-periodo'), document.getElementById('just-horas'));
  ligarPeriodo(document.getElementById('folga-periodo'), document.getElementById('folga-horas'));

  // Justificativa: dia passado ou hoje
  const jDia = document.getElementById('just-dia');
  jDia.max = iso(hoje);
  function abrirJust(dia) {
    document.getElementById('just-form').reset();
    const s = SEM_COMPROVANTE.find(x => x.dia === dia);
    jDia.value = dia || iso(hoje);
    if (s) { document.getElementById('just-periodo').value = 'parte'; document.getElementById('just-ini').value = s.ini; document.getElementById('just-fim').value = s.fim; }
    document.getElementById('just-horas').hidden = !s;
    mJust.showModal();
  }
  document.getElementById('just-form').addEventListener('submit', e => {
    e.preventDefault();
    const parte = document.getElementById('just-periodo').value === 'parte', arq = document.getElementById('just-anexo').files[0];
    PEDIDOS.push({ tipo: 'justificativa', dia: jDia.value, motivo: document.getElementById('just-motivo').value,
      periodo: parte ? 'parte' : 'dia', ini: parte ? document.getElementById('just-ini').value : '', fim: parte ? document.getElementById('just-fim').value : '',
      anexo: arq ? arq.name : '', obs: document.getElementById('just-obs').value.trim(), enviado: Date.now() });
    salvar(); mJust.close(); render();
  });

  // Folga: a partir de amanha, em dia util, sem passar do saldo
  const fDia = document.getElementById('folga-dia'), conta = document.getElementById('folga-conta'), enviar = document.getElementById('folga-enviar');
  const amanha = new Date(hoje); amanha.setDate(amanha.getDate() + 1);
  fDia.min = iso(amanha);
  function minutosFolga() {
    if (document.getElementById('folga-periodo').value === 'dia') return JORNADA_MIN;
    return Math.max(0, aMin(document.getElementById('folga-fim').value || '0:0') - aMin(document.getElementById('folga-ini').value || '0:0'));
  }
  function calcular() {
    const min = minutosFolga(), saldo = saldoBanco();
    let erro = '';
    if (fDia.value) {
      const d = new Date(fDia.value + 'T12:00');
      if (d.getDay() === 0 || d.getDay() === 6) erro = 'Esse dia é fim de semana. Escolha um dia útil.';
      else if (FERIADOS[`${d.getMonth() + 1}-${d.getDate()}`]) erro = `Esse dia já é feriado (${FERIADOS[`${d.getMonth() + 1}-${d.getDate()}`]}).`;
    }
    if (!erro && !min) erro = 'O horário final precisa ser depois do inicial.';
    if (!erro && min > saldo) erro = `Seu saldo (${sinal(saldo)}) não cobre ${horas(min)}.`;
    conta.className = 'aus__conta' + (erro ? ' aus__conta--erro' : '');
    conta.innerHTML = erro || `Usa <strong>${horas(min)}</strong> do banco · o saldo fica em <strong>${sinal(saldo - min)}</strong>`;
    enviar.disabled = !!erro;
  }
  ['folga-dia', 'folga-periodo', 'folga-ini', 'folga-fim'].forEach(id => document.getElementById(id).addEventListener('input', calcular));
  function abrirFolga() {
    document.getElementById('folga-form').reset();
    document.getElementById('folga-horas').hidden = true;
    calcular();
    mFolga.showModal();
  }
  document.getElementById('folga-form').addEventListener('submit', e => {
    e.preventDefault();
    const parte = document.getElementById('folga-periodo').value === 'parte';
    PEDIDOS.push({ tipo: 'folga', dia: fDia.value, periodo: parte ? 'parte' : 'dia', ini: parte ? document.getElementById('folga-ini').value : '',
      fim: parte ? document.getElementById('folga-fim').value : '', min: minutosFolga(), enviado: Date.now() });
    salvar(); mFolga.close(); render();
  });

  document.addEventListener('click', e => {
    if (e.target.closest('[data-abrir-folga]')) abrirFolga();
    else if (e.target.closest('[data-abrir-just]')) abrirJust();
    else { const j = e.target.closest('[data-justificar]'); if (j) abrirJust(j.dataset.justificar); }
  });

  render();
  // menu "Ausencias e folgas" abre direto nesta aba
  const irParaAba = () => {
    if (location.hash !== '#ausencias') return;
    document.getElementById('aba-ausencias').click();
    document.getElementById('banco').scrollIntoView();
  };
  irParaAba();
  window.addEventListener('hashchange', irParaAba); // clique no menu estando na propria Minha jornada
})();

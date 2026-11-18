// PROTOTIPO: dados de exemplo gerados por dia; no produto viram chamada a API
const JORNADA_MIN = 8 * 60;
const BATIDAS = ['Entrada', 'Saída almoço', 'Volta almoço', 'Saída'];
const FERIADOS = { '1-1': 'Confraternização universal', '4-21': 'Tiradentes', '5-1': 'Dia do trabalho', '9-7': 'Independência', '10-12': 'Nossa Senhora Aparecida', '11-2': 'Finados', '11-15': 'Proclamação da república', '11-20': 'Consciência negra', '12-25': 'Natal' };
const STATUS = { ok: 'OK', andamento: 'Em andamento', atraso: 'Atraso', incompleto: 'Incompleto', feriado: 'Feriado', folga: 'Folga' };
const EMPRESA = { nome: 'Empresa Exemplo Ltda.', cnpj: '12.345.678/0001-90', local: 'Sede · Av. Paulista, 1000 · São Paulo/SP', colaborador: 'Filipe', cpf: '***.456.789-**' };

const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
let ano = hoje.getFullYear(), mes = hoje.getMonth();

const pad = n => String(n).padStart(2, '0');
const hm = min => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
const dur = min => { const s = min < 0 ? '−' : ''; min = Math.abs(min); return `${s}${Math.floor(min / 60)}h ${pad(min % 60)}min`; };
const saldoTxt = min => (min > 0 ? '+' : '') + dur(min);
// pseudoaleatorio estavel por data, para os horarios nao mudarem a cada recarga
const rnd = (seed) => { const x = Math.sin(seed) * 10000; return x - Math.floor(x); };

function gerarDia(d) {
  const dia = { data: d, batidas: [], obs: {} };
  const chave = `${d.getMonth() + 1}-${d.getDate()}`;
  const dow = d.getDay(), seed = d.getFullYear() * 1000 + d.getMonth() * 40 + d.getDate();
  if (FERIADOS[chave]) { dia.status = 'feriado'; dia.nota = FERIADOS[chave]; return dia; }
  if (dow === 0 || dow === 6) { dia.status = 'folga'; return dia; }

  const varia = (i, amp) => Math.round((rnd(seed + i) - 0.5) * amp);
  let b = [8 * 60 + varia(1, 14), 12 * 60 + varia(2, 8), 13 * 60 + varia(3, 8), 17 * 60 + varia(4, 30)];
  if (d.getDate() % 9 === 1) { b[0] = 8 * 60 + 24; dia.obs[0] = 'Trânsito intenso na marginal'; }       // atraso
  if (d.getDate() % 11 === 6) b = b.slice(0, 3);                                                          // esqueceu a saida

  if (d.getTime() === hoje.getTime()) { b = [8 * 60 + 2]; dia.status = 'andamento'; }
  else if (b.length < 4) dia.status = 'incompleto';
  else if (b[0] > 8 * 60 + 10) dia.status = 'atraso';
  else dia.status = 'ok';

  dia.batidas = b;
  if (b.length === 4) { dia.total = (b[1] - b[0]) + (b[3] - b[2]); dia.saldo = dia.total - JORNADA_MIN; }
  else if (b.length === 3) { dia.total = b[1] - b[0]; }
  return dia;
}

function diasDoMes() {
  const ultimo = new Date(ano, mes + 1, 0).getDate(), lista = [];
  for (let n = 1; n <= ultimo; n++) {
    const d = new Date(ano, mes, n);
    if (d > hoje) break; // dias futuros ainda nao tem registro
    lista.push(gerarDia(d));
  }
  return lista.reverse(); // mais recente primeiro
}

function renderResumo(dias) {
  const uteis = dias.filter(d => ['ok', 'atraso', 'incompleto'].includes(d.status));
  const trab = dias.reduce((s, d) => s + (d.total || 0), 0);
  const prev = uteis.length * JORNADA_MIN;
  const saldo = uteis.reduce((s, d) => s + (d.saldo || 0), 0);
  const atrasos = dias.filter(d => d.status === 'atraso').length;
  const pend = dias.filter(d => d.status === 'incompleto').length;
  const cards = [
    ['Horas trabalhadas', dur(trab), ''],
    ['Horas previstas', dur(prev), ''],
    ['Saldo do período', saldoTxt(saldo), saldo >= 0 ? 'positive' : 'negative'],
    // banco e acumulado de todos os meses: o mes selecionado nao altera
    window.BANCO ? ['Banco de horas', saldoTxt(window.BANCO.saldo), window.BANCO.saldo >= 0 ? 'positive' : 'negative',
      `${dur(window.BANCO.proximoVenc[1])} vencem em ${new Date(window.BANCO.proximoVenc[0] + 'T12:00').toLocaleDateString('pt-BR')}`, '#banco'] : null,
    ['Atrasos', String(atrasos), atrasos ? 'warn' : ''],
    ['Pendências', String(pend), pend ? 'negative' : ''],
  ];
  document.getElementById('resumo').innerHTML = cards.filter(Boolean).map(([t, v, c, sub, href]) => {
    const tag = href ? 'a' : 'div';
    return `<${tag} class="card resumo__item${href ? ' resumo__item--link' : ''}"${href ? ` href="${href}"` : ''}><span class="muted">${t}</span><strong class="resumo__valor ${c}">${v}</strong>${sub ? `<span class="muted xs">${sub}</span>` : ''}</${tag}>`;
  }).join('');
}

function renderDias(dias) {
  const soPend = document.getElementById('so-pendencias').checked;
  const alvo = document.getElementById('dias');
  const visiveis = soPend ? dias.filter(d => ['incompleto', 'atraso'].includes(d.status)) : dias;
  if (!visiveis.length) { alvo.innerHTML = '<p class="vazio muted">Nenhuma pendência neste período.</p>'; return; }

  alvo.innerHTML = visiveis.map((d, i) => {
    const data = d.data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
    const sem = d.data.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
    const semDados = d.status === 'feriado' || d.status === 'folga';
    const cel = BATIDAS.map((nome, k) => {
      const v = d.batidas[k];
      const cls = v == null ? (d.status === 'andamento' ? 'pendente' : (semDados ? '' : 'falta')) : (k === 0 && d.status === 'atraso' ? 'atraso' : '');
      return `<span class="dia__b ${cls}" data-rotulo="${nome}">${v != null ? hm(v) : (semDados ? '' : '--:--')}</span>`;
    }).join('');
    const total = d.total != null ? dur(d.total) : (semDados ? '' : '—');
    const saldo = d.saldo != null ? `<span class="${d.saldo >= 0 ? 'positive' : 'negative'}">${saldoTxt(d.saldo)}</span>` : (semDados ? '' : '—');
    const nota = d.nota ? `<span class="dia__nota">${d.nota}</span>` : '';
    const expande = d.batidas.length > 0;

    const detalhes = !expande ? '' : `<div class="dia__det" id="det-${i}" hidden>
      ${d.batidas.map((v, k) => `<div class="det">
        <div class="det__foto" aria-hidden="true"></div>
        <div class="det__info">
          <strong>${BATIDAS[k]} · ${hm(v)}</strong>
          <span class="muted xs">Reconhecimento facial · App web${k === 0 && d.status === 'atraso' ? ' · <span class="warn">fora da tolerância de 10 min</span>' : ''}</span>
          ${d.obs[k] ? `<span class="det__obs">“${d.obs[k]}”</span>` : ''}
        </div>
        <button class="link" data-comp="${d.data.toISOString()}|${k}">Ver comprovante</button>
      </div>`).join('')}
      ${d.status === 'incompleto' ? '<div class="det det--alerta"><span>Falta a batida de saída.</span><button class="btn btn--soft btn--auto" disabled title="Em breve">Solicitar ajuste</button></div>' : ''}
    </div>`;

    return `<div class="dia dia--${d.status}">
      <div class="dia__linha${expande ? ' is-clicavel' : ''}">
        <span class="dia__data"><strong>${data}</strong> <span class="muted">${sem}</span>${nota}</span>
        ${cel}
        <span class="dia__total" data-rotulo="Total">${total}</span>
        <span class="dia__saldo" data-rotulo="Saldo">${saldo}</span>
        <span class="dia__status"><i class="st st--${d.status}"></i>${STATUS[d.status]}</span>
        ${expande ? `<button class="dia__toggle" aria-expanded="false" aria-controls="det-${i}" aria-label="Ver detalhes do dia ${data}"><img src="assets/seta.svg" alt=""></button>` : '<span></span>'}
      </div>
      ${detalhes}
    </div>`;
  }).join('');
}

function render() {
  const nome = new Date(ano, mes, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  document.getElementById('mes-nome').textContent = nome.charAt(0).toUpperCase() + nome.slice(1);
  document.getElementById('mes-prox').disabled = ano === hoje.getFullYear() && mes === hoje.getMonth();
  const dias = diasDoMes();
  renderResumo(dias);
  renderDias(dias);
}

// Navegacao de meses
document.getElementById('mes-ant').addEventListener('click', () => { if (--mes < 0) { mes = 11; ano--; } render(); });
document.getElementById('mes-prox').addEventListener('click', () => { if (++mes > 11) { mes = 0; ano++; } render(); });
document.getElementById('so-pendencias').addEventListener('change', render);
document.getElementById('exportar').addEventListener('click', () => window.print());

// Expandir dia e abrir comprovante (delegacao: a lista e re-renderizada)
const modal = document.getElementById('modal-comprovante');
document.getElementById('dias').addEventListener('click', e => {
  // a linha inteira expande; o botao continua existindo para teclado e leitor de tela
  const linha = e.target.closest('.dia__linha.is-clicavel');
  const tog = linha && linha.querySelector('.dia__toggle');
  if (tog) {
    const det = document.getElementById(tog.getAttribute('aria-controls'));
    const aberto = tog.getAttribute('aria-expanded') === 'true';
    tog.setAttribute('aria-expanded', String(!aberto));
    det.hidden = aberto;
    return;
  }
  const comp = e.target.closest('[data-comp]');
  if (comp) abrirComprovante(...comp.dataset.comp.split('|'));
});

function abrirComprovante(iso, k) {
  const d = new Date(iso), dia = gerarDia(d), min = dia.batidas[k];
  const nsr = String(d.getDate() * 4 + Number(k) + 1520).padStart(9, '0');
  const campos = [
    ['Empregador', EMPRESA.nome], ['CNPJ', EMPRESA.cnpj], ['Local', EMPRESA.local],
    ['Trabalhador', EMPRESA.colaborador], ['CPF', EMPRESA.cpf],
    ['Data e hora', `${d.toLocaleDateString('pt-BR')} às ${hm(min)}:${pad(Math.floor(rnd(min) * 60))}`],
    ['Tipo', BATIDAS[k]], ['NSR', nsr], ['Código de autenticação', (nsr + 'A9F3C7').slice(-12).toUpperCase()],
  ];
  // PROTOTIPO: sem foto real armazenada, mostra a silhueta; no produto vem a URL da foto da batida
  document.getElementById('comp-foto-legenda').textContent = `Foto do registro · ${d.toLocaleDateString('pt-BR')} ${hm(min)}`;
  document.getElementById('comp-dados').innerHTML = campos.map(([t, v]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join('');
  modal.showModal();
}
document.getElementById('comp-fechar').addEventListener('click', () => modal.close());
document.getElementById('comp-baixar').addEventListener('click', () => {
  document.body.classList.add('print-comp');
  window.print(); // o usuario escolhe "Salvar como PDF" no dialogo de impressao
  document.body.classList.remove('print-comp');
});
modal.addEventListener('click', e => {
  const r = modal.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) modal.close();
});

// atalho "Resolver pendencias" da home ja abre filtrado
if (location.hash === '#pendencias') document.getElementById('so-pendencias').checked = true;
render();

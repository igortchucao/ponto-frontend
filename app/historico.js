// PROTOTIPO: dados de exemplo gerados por dia; no produto viram chamada a API
const JORNADA_MIN = 8 * 60;
const BATIDAS = ['Entrada', 'Saída almoço', 'Volta almoço', 'Saída'];
const FERIADOS = { '1-1': 'Confraternização universal', '4-21': 'Tiradentes', '5-1': 'Dia do trabalho', '9-7': 'Independência', '10-12': 'Nossa Senhora Aparecida', '11-2': 'Finados', '11-15': 'Proclamação da república', '11-20': 'Consciência negra', '12-25': 'Natal' };
// Status do dia: hoje = nao iniciado / em curso; dia passado = concluido (fechou 8h), incompleto (falta batida),
// ajuste pendente (4 batidas mas nao fechou 8h) ou ajuste solicitado (pedido enviado ao gestor)
const STATUS = { naoiniciado: 'Não iniciado', emcurso: 'Em curso', concluido: 'Concluído', incompleto: 'Incompleto', pendente: 'Ajuste pendente', solicitado: 'Ajuste solicitado' };
// feriado e folga nao tem status: a linha fica sem marcacao (o nome do feriado aparece sob a data)
const PEDE_AJUSTE = ['incompleto', 'pendente'];
// CLT art. 58 §1º: variacao de ate 10 min no dia nao conta como extra nem como desconto
const TOLERANCIA = 10;
const ENTRADA_PREV = 8 * 60, SAIDA_PREV = 17 * 60;
// PROTOTIPO: dias que tem lancamento no extrato do banco batem com o extrato (no produto e a mesma fonte)
const DIAS_EXTRATO = {
  '2026-11-05': { b: [8 * 60, 12 * 60, 13 * 60, 17 * 60 + 32] },
  '2026-11-11': { b: [8 * 60, 12 * 60, 13 * 60, 13 * 60 + 50], obs: { 3: 'Consulta médica sem atestado' } },
};
// Pedidos de ajuste do colaborador (no aparelho no prototipo; no produto vao para o gestor)
let AJUSTES = {};
try { AJUSTES = JSON.parse(localStorage.getItem('ponto.ajustes')) || {}; } catch (e) {}
const salvarAjustes = () => { try { localStorage.setItem('ponto.ajustes', JSON.stringify(AJUSTES)); } catch (e) {} };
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

  const iso = isoDia(d);
  if (DIAS_EXTRATO[iso]) { b = DIAS_EXTRATO[iso].b.slice(); Object.assign(dia.obs, DIAS_EXTRATO[iso].obs || {}); }
  const ehHoje = d.getTime() === hoje.getTime();
  // hoje: as batidas reais do card Meu ponto (registro.js), nao um exemplo fixo
  if (ehHoje) b = (window.ponto ? window.ponto.ts() : []).filter(Boolean).map(t => { const x = new Date(t); return x.getHours() * 60 + x.getMinutes(); });

  dia.batidas = b;
  if (b.length === 4) {
    dia.total = (b[1] - b[0]) + (b[3] - b[2]);
    const dif = dia.total - JORNADA_MIN;
    dia.saldo = Math.abs(dif) <= TOLERANCIA ? 0 : dif;
    dia.naTolerancia = dif !== 0 && dia.saldo === 0;
  } else if (b.length >= 2) dia.total = b[1] - b[0];

  if (b.length && b[0] > ENTRADA_PREV + TOLERANCIA) dia.atrasoMin = b[0] - ENTRADA_PREV;
  if (ehHoje && b.length < 4) dia.status = b.length ? 'emcurso' : 'naoiniciado';
  else if (b.length < 4) { dia.status = 'incompleto'; dia.falta = b.length; }
  else if (dia.saldo < 0) dia.status = 'pendente'; // nao fechou 8h (atraso, saida antecipada...)
  else dia.status = 'concluido';
  if (PEDE_AJUSTE.includes(dia.status) && AJUSTES[iso]) { dia.ajuste = AJUSTES[iso]; dia.status = 'solicitado'; }
  return dia;
}
const isoDia = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function diasDoMes() {
  const ultimo = new Date(ano, mes + 1, 0).getDate(), lista = [];
  for (let n = 1; n <= ultimo; n++) {
    const d = new Date(ano, mes, n);
    if (d > hoje) break; // dias futuros ainda nao tem registro
    lista.push(gerarDia(d));
  }
  return lista.reverse(); // mais recente primeiro
}

// 10 dias por pagina; trocar de mes ou de filtro volta para a primeira
let POR_PAGINA = 10; // ajustado pela altura da tela (comum.js)
let pagina = 1;
const pag = document.getElementById('dias-pag');

// Busca: sem acento e sem maiusculas; casa com data (13/11, 13/11/2026), dia da semana e nome do feriado
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function textoBusca(d) {
  const dt = d.data;
  return norm([dt.toLocaleDateString('pt-BR'), dt.toLocaleDateString('pt-BR', { weekday: 'long' }), d.nota || ''].join(' '));
}

function renderDias(dias) {
  const st = document.getElementById('filtro-status').value;
  const termo = norm(document.getElementById('busca-dias').value.trim());
  const alvo = document.getElementById('dias');
  const filtrados = dias.filter(d =>
    (!st || (st === 'pendencias' ? ['incompleto', 'pendente', 'solicitado'].includes(d.status) : d.status === st))
    && (!termo || textoBusca(d).includes(termo)));
  const total = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
  pagina = Math.min(pagina, total);
  pag.querySelector('.pag__info').textContent = `${pagina} de ${total}`;
  pag.querySelector('.pag__info').setAttribute('aria-label', `Página ${pagina} de ${total}`);
  pag.querySelector('[data-pag=ant]').disabled = pagina === 1;
  pag.querySelector('[data-pag=prox]').disabled = pagina === total;
  const visiveis = filtrados.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  if (!visiveis.length) { alvo.innerHTML = '<p class="vazio muted">Nenhum dia encontrado com esses filtros.</p>'; return; }

  alvo.innerHTML = visiveis.map((d, i) => {
    const data = d.data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
    const sem = d.data.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
    const semDados = d.status === 'feriado' || d.status === 'folga';
    const cel = BATIDAS.map((nome, k) => {
      const v = d.batidas[k];
      // horario pedido no ajuste aparece na batida corrigida, em italico, ate o gestor aprovar
      if (d.ajuste && d.ajuste.k === k) return `<span class="dia__b pedido" data-rotulo="${nome}" title="Ajuste aguardando aprovação do gestor${v != null ? ` (registrado ${hm(v)})` : ''}">${d.ajuste.hora}</span>`;
      const cls = v == null ? (['emcurso', 'naoiniciado'].includes(d.status) ? 'pendente' : (semDados ? '' : 'falta')) : (k === 0 && d.atrasoMin ? 'atraso' : '');
      return `<span class="dia__b ${cls}" data-rotulo="${nome}">${v != null ? hm(v) : (semDados ? '' : '--:--')}</span>`;
    }).join('');
    const total = d.total != null ? dur(d.total) : (semDados ? '' : '—');
    const saldo = d.saldo == null ? (semDados ? '' : '—')
      : d.saldo === 0 ? `<span class="muted"${d.naTolerancia ? ' title="Dentro da tolerância de 10 min (CLT art. 58)"' : ''}>0h 00min</span>`
      : `<span class="${d.saldo > 0 ? 'positive' : 'negative'}">${saldoTxt(d.saldo)}</span>`;
    const rotulo = STATUS[d.status];
    const nota = d.nota ? `<span class="dia__nota">${d.nota}</span>` : '';
    const expande = d.batidas.length > 0;

    // detalhe: comprovantes a esquerda; acao do dia a direita, na mesma altura e sob a seta de abrir
    const acaoDet = PEDE_AJUSTE.includes(d.status) ? `<button class="btn btn--soft btn--auto" data-ajuste="${isoDia(d.data)}">Solicitar ajuste</button>`
      : d.ajuste ? `<span class="dia__det-nota">Ajuste solicitado: ${BATIDAS[d.ajuste.k].toLowerCase()} às ${d.ajuste.hora} · aguardando o gestor</span>` : '';
    const detalhes = !expande ? '' : `<div class="dia__det" id="det-${i}" hidden>
      <div class="dia__det-cards">
      ${d.batidas.map((v, k) => `<div class="det">
        <div class="det__foto" aria-hidden="true">${fotoDe(d.data, k) ? `<img src="${fotoDe(d.data, k)}" alt="">` : ''}</div>
        <div class="det__info">
          <strong>${BATIDAS[k]} · ${hm(v)}</strong>
          <span class="muted xs">Reconhecimento facial · App web${k === 0 && d.atrasoMin ? ` · <span class="warn">${d.atrasoMin} min de atraso</span>` : ''}</span>
          ${d.obs[k] ? `<span class="det__obs">“${d.obs[k]}”</span>` : ''}
        </div>
        <button class="link" data-comp="${d.data.toISOString()}|${k}">Ver comprovante</button>
      </div>`).join('')}
      </div>
      ${acaoDet ? `<div class="dia__det-acao">${acaoDet}</div>` : ''}
    </div>`;

    return `<div class="dia dia--${d.status}">
      <div class="dia__linha${expande ? ' is-clicavel' : ''}">
        <span class="dia__data"><strong>${data}</strong> <span class="muted">${sem}</span>${nota}</span>
        ${cel}
        <span class="dia__total" data-rotulo="Total">${total}</span>
        <span class="dia__saldo" data-rotulo="Diferença">${saldo}</span>
        <span class="dia__status">${semDados ? '' : `<span class="tag-st tag-st--${d.status}">${rotulo}</span>`}</span>
        ${expande ? `<button class="dia__toggle" aria-expanded="false" aria-controls="det-${i}" aria-label="Ver detalhes do dia ${data}"><span class="ico" style="--ico:url(assets/seta.svg)" aria-hidden="true"></span></button>` : '<span></span>'}
      </div>
      ${detalhes}
    </div>`;
  }).join('')
    // linhas vazias completam a pagina: a tabela nao muda de altura entre paginas
    + '<div class="dia dia--vazia" aria-hidden="true"><div class="dia__linha"></div></div>'.repeat(POR_PAGINA - visiveis.length);
}

function render() {
  const nome = new Date(ano, mes, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  document.getElementById('mes-nome').textContent = nome.charAt(0).toUpperCase() + nome.slice(1);
  document.getElementById('mes-prox').disabled = ano === hoje.getFullYear() && mes === hoje.getMonth();
  const dias = diasDoMes();
  renderDias(dias);
}

// Navegacao de meses
document.getElementById('mes-ant').addEventListener('click', () => { if (--mes < 0) { mes = 11; ano--; } pagina = 1; render(); });
document.getElementById('mes-prox').addEventListener('click', () => { if (++mes > 11) { mes = 0; ano++; } pagina = 1; render(); });
document.getElementById('filtro-status').addEventListener('change', () => { pagina = 1; render(); });
document.getElementById('busca-dias').addEventListener('input', () => { pagina = 1; render(); });
pag.addEventListener('click', e => {
  const b = e.target.closest('[data-pag]');
  if (!b || b.disabled) return;
  pagina += b.dataset.pag === 'prox' ? 1 : -1;
  render();
});
document.getElementById('exportar').addEventListener('click', () => window.print());

// Expandir dia e abrir comprovante (delegacao: a lista e re-renderizada)
const modal = document.getElementById('modal-comprovante');
document.getElementById('dias').addEventListener('click', e => {
  const aj = e.target.closest('[data-ajuste]');
  if (aj) { abrirAjuste(aj.dataset.ajuste); return; }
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

// Foto da batida: hoje vem do Meu ponto; dias de exemplo usam a ultima foto registrada (PROTOTIPO)
function fotoDe(data, k) {
  if (data.getTime() === hoje.getTime()) return window.ponto ? window.ponto.fotos()[k] || null : null;
  try { return localStorage.getItem('ponto.fotoExemplo'); } catch (e) { return null; }
}
const fotoBox = document.getElementById('comp-foto'), silhueta = fotoBox.innerHTML;

function abrirComprovante(iso, k) {
  const d = new Date(iso), dia = gerarDia(d), min = dia.batidas[k];
  const nsr = String(d.getDate() * 4 + Number(k) + 1520).padStart(9, '0');
  const campos = [
    ['Empregador', EMPRESA.nome], ['CNPJ', EMPRESA.cnpj], ['Local', EMPRESA.local],
    ['Trabalhador', EMPRESA.colaborador], ['CPF', EMPRESA.cpf],
    ['Data e hora', `${d.toLocaleDateString('pt-BR')} às ${hm(min)}:${pad(Math.floor(rnd(min) * 60))}`],
    ['Tipo', BATIDAS[k]], ['NSR', nsr], ['Código de autenticação', (nsr + 'A9F3C7').slice(-12).toUpperCase()],
  ];
  // sem foto guardada (ainda nao houve registro com camera) mostra a silhueta
  const src = fotoDe(d, k);
  fotoBox.innerHTML = src ? `<img src="${src}" alt="">` : silhueta;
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
if (location.hash === '#pendencias') document.getElementById('filtro-status').value = 'pendencias';
render();
window.ajustarLinhas(document.getElementById("dias"), ".dia", n => { POR_PAGINA = n; render(); });

// Solicitar ajuste: o colaborador escolhe a batida, informa o horario correto e o motivo; o pedido vai para o gestor
const modalAj = document.getElementById('modal-ajuste');
let ajusteDia = null;
function abrirAjuste(iso) {
  const d = gerarDia(new Date(iso + 'T00:00'));
  ajusteDia = iso;
  const data = d.data.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' });
  // contexto do porque o dia precisa de ajuste
  const porque = d.status === 'incompleto' ? `falta a batida de ${BATIDAS[d.falta].toLowerCase()}` : `total de ${dur(d.total)}, faltam ${dur(-d.saldo)} para 8h`;
  document.getElementById('aj-sub').textContent = `${data} · ${porque}`;
  // batida sugerida: a que falta; sem falta, a entrada se houve atraso, senao a saida
  const sugerida = d.status === 'incompleto' ? d.falta : d.atrasoMin ? 0 : 3;
  document.getElementById('aj-batida').innerHTML = BATIDAS.map((n, k) =>
    `<option value="${k}"${k === sugerida ? ' selected' : ''}>${n}${d.batidas[k] != null ? ` (registrada ${hm(d.batidas[k])})` : ' (não registrada)'}</option>`).join('');
  document.getElementById('aj-hora').value = '';
  document.getElementById('aj-motivo').value = '';
  modalAj.showModal();
  document.getElementById('aj-hora').focus();
}
document.getElementById('aj-form').addEventListener('submit', e => {
  e.preventDefault();
  AJUSTES[ajusteDia] = { k: +document.getElementById('aj-batida').value, hora: document.getElementById('aj-hora').value, motivo: document.getElementById('aj-motivo').value.trim() };
  salvarAjustes();
  modalAj.close();
  render();
});
document.getElementById('aj-fechar').addEventListener('click', () => modalAj.close());

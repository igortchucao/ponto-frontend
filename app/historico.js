
const EMPRESA = { nome: 'Empresa Exemplo Ltda.', cnpj: '12.345.678/0001-90', local: 'Sede · Av. Paulista, 1000 · São Paulo/SP', colaborador: 'Filipe', cpf: '***.456.789-**' };

let ano = hoje.getFullYear(), mes = hoje.getMonth();

const hm = min => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
const dur = min => { const s = min < 0 ? '−' : ''; min = Math.abs(min); return `${s}${Math.floor(min / 60)}h ${pad(min % 60)}min`; };
const saldoTxt = min => (min > 0 ? '+' : '') + dur(min);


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

// dias abertos sobrevivem ao redesenho (ex.: a barra de rolagem que surge ao abrir muda a largura e recalcula as linhas)
const ABERTOS = new Set();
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
    // hoje sem batida tambem abre: explica o vazio e leva ao registro (a linha nao parece travada)
    const semBatidaHoje = d.status === 'naoiniciado';
    const expande = d.batidas.length > 0 || semBatidaHoje;
    const aberto = expande && ABERTOS.has(isoDia(d.data));

    // detalhe: comprovantes a esquerda; acao do dia a direita, na mesma altura e sob a seta de abrir
    const acaoDet = PEDE_AJUSTE.includes(d.status) ? `<button class="btn btn--soft btn--auto" data-ajuste="${isoDia(d.data)}">Solicitar ajuste</button>`
      : d.ajuste ? `<span class="dia__det-nota">Ajuste solicitado: ${BATIDAS[d.ajuste.k].toLowerCase()} às ${d.ajuste.hora} · aguardando o gestor</span>` : '';
    const detalhes = !expande ? '' : `<div class="dia__det" id="det-${i}"${aberto ? '' : ' hidden'}>
      ${semBatidaHoje ? `<p class="dia__det-vazio">Nenhuma batida registrada hoje. Entrada prevista às 08:00.</p>
      <div class="dia__det-acao"><a class="btn btn--primary btn--auto" href="index.html#registrar">Registrar ponto</a></div>` : `<div class="dia__det-cards">
      ${d.batidas.map((v, k) => `<div class="det">
        <div class="det__topo">
          <strong>${BATIDAS[k]} - ${hm(v)}</strong>
          <button class="link" data-comp="${d.data.toISOString()}|${k}">Ver comprovante</button>
        </div>
        <span class="det__meta">Reconhecimento facial · App web${k === 0 && d.atrasoMin ? ` · <span class="warn">${d.atrasoMin} min de atraso</span>` : ''}</span>
        ${d.obs[k] ? `<span class="det__obs" title="${d.obs[k]}">“${d.obs[k]}”</span>` : ''}
      </div>`).join('')}
      </div>
      ${acaoDet ? `<div class="dia__det-acao">${acaoDet}</div>` : ''}`}
    </div>`;

    return `<div class="dia dia--${d.status}" data-iso="${isoDia(d.data)}">
      <div class="dia__linha${expande ? ' is-clicavel' : ''}">
        <span class="dia__data"><strong>${data}</strong> <span class="muted">${sem}</span>${nota}</span>
        ${cel}
        <span class="dia__total" data-rotulo="Total">${total}</span>
        <span class="dia__saldo" data-rotulo="Diferença">${saldo}</span>
        <span class="dia__status">${semDados ? '' : `<span class="tag-st tag-st--${d.status}">${rotulo}</span>`}</span>
        ${expande ? `<button class="dia__toggle" aria-expanded="${aberto}" aria-controls="det-${i}" aria-label="Ver detalhes do dia ${data}"><span class="ico" style="--ico:url(assets/seta.svg)" aria-hidden="true"></span></button>` : '<span></span>'}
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
    const iso = linha.parentElement.dataset.iso;
    if (aberto) ABERTOS.delete(iso); else ABERTOS.add(iso);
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

// atalhos da home: "Ver todas" abre filtrado; "Solicitar ajuste" abre o mes do dia e o pedido daquele dia
const ajusteHash = (location.hash.match(/^#ajuste=(\d{4}-\d{2}-\d{2})$/) || [])[1];
if (location.hash === '#pendencias' || ajusteHash) document.getElementById('filtro-status').value = 'pendencias';
if (ajusteHash) { const d = new Date(ajusteHash + 'T00:00'); ano = d.getFullYear(); mes = d.getMonth(); }
render();
// tabela principal da tela: preenche a altura disponivel ate o fim da tela
window.ajustarLinhas(document.getElementById("dias"), ".dia", n => { POR_PAGINA = n; render(); }, true);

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
  AJUSTES[ajusteDia] = { enviado: Date.now(), k: +document.getElementById('aj-batida').value, hora: document.getElementById('aj-hora').value, motivo: document.getElementById('aj-motivo').value.trim() };
  salvarAjustes();
  modalAj.close();
  render();
});
document.getElementById('aj-fechar').addEventListener('click', () => modalAj.close());

if (ajusteHash) abrirAjuste(ajusteHash);

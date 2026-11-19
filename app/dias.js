// Dados dos dias de ponto: compartilhado entre Inicio (card de status) e Minha jornada.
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
const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
const pad = n => String(n).padStart(2, '0');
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

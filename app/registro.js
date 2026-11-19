// Ponto do dia: estado das 4 batidas + modal de registro (camera + relogio ao vivo).
// Compartilhado entre Inicio e Minhas tarefas. As batidas ficam salvas no aparelho por dia.
// PROTOTIPO: no produto as batidas vem da API.
(function () {
  const BATIDAS = ['Entrada', 'Saída almoço', 'Volta almoço', 'Saída'];
  const PREVISTO = ['08:00', '12:00', '13:00', '17:00'];
  const CHAVE = 'ponto.batidas';
  const pad = n => String(n).padStart(2, '0');
  const hm = ts => { const d = new Date(ts); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const hojeISO = (() => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); })();

  let est = { data: hojeISO, ts: [null, null, null, null], pend: [], obs: [], fotos: [] };
  try {
    const s = JSON.parse(localStorage.getItem(CHAVE));
    if (s && s.data === hojeISO) est = Object.assign(est, s); // dia novo comeca zerado
  } catch (e) {}
  const salvar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(est)); } catch (e) {} };
  const proxima = () => est.ts.findIndex(t => !t); // -1: as 4 batidas feitas

  // Linha do tempo do card Meu ponto (so existe no Inicio)
  function renderTimeline() {
    const steps = document.querySelectorAll('.timeline .step');
    const p = proxima();
    steps.forEach((li, i) => {
      const feito = !!est.ts[i];
      li.classList.toggle('is-done', feito);
      li.classList.toggle('is-next', i === p);
      li.classList.toggle('is-pendente', !!est.pend[i]);
      li.querySelector('.step__time').textContent = feito ? hm(est.ts[i]) : PREVISTO[i];
      // offline: a batida fica salva no aparelho e e enviada depois, mas o colaborador ve que ela existe
      li.querySelector('.step__meta').textContent = feito ? (est.pend[i] ? 'Aguardando envio' : 'Registrado') : i === p ? 'Próximo' : 'Previsto';
      if (est.obs[i]) li.title = 'Observação: ' + est.obs[i]; else li.removeAttribute('title');
    });
  }

  window.ponto = {
    proxima,
    rotulo: i => BATIDAS[i],
    ts: () => est.ts.slice(),
    fotos: () => (est.fotos || []).slice(), // miniatura 3:4 de cada batida
    aguardando: () => est.ts.filter((t, i) => t && est.pend[i]).length, // feitas sem internet, ainda nao enviadas
    zerar() { est = { data: hojeISO, ts: [null, null, null, null], pend: [], obs: [], fotos: [] }; salvar(); renderTimeline(); },
  };
  renderTimeline();

  const modal = document.getElementById('modal-registro');
  if (!modal) return;
  const video = document.getElementById('camera-video');
  const msg = document.getElementById('camera-msg');
  const hora = document.getElementById('relogio-hora');
  const data = document.getElementById('relogio-data');
  const confirmar = document.getElementById('confirmar-registro');
  const camera = document.getElementById('camera');
  const foto = document.getElementById('camera-foto');
  const tipo = document.getElementById('batida-tipo');
  const conexao = document.getElementById('conexao');
  const obs = document.getElementById('obs-texto');
  const contador = document.getElementById('obs-contador');
  const aviso = document.getElementById('modal-aviso');
  const rotuloBotao = confirmar.innerHTML;
  let stream, timer, ocupado = false;
  let aoFechar = null, registrou = false; // retorno para quem abriu o modal (ex.: play da tarefa)
  const espera = ms => new Promise(r => setTimeout(r, ms));

  function atualizarConexao() {
    const on = navigator.onLine;
    conexao.classList.toggle('tag-st--concluido', on);
    conexao.classList.toggle('tag-st--atencao', !on);
    conexao.textContent = on ? 'Online' : 'Sem internet · o registro será enviado quando a conexão voltar';
  }
  window.addEventListener('online', atualizarConexao);
  // voltou a internet: as batidas guardadas no aparelho sao enviadas (PROTOTIPO: envio simulado)
  window.addEventListener('online', () => {
    if (!est.pend.some(Boolean)) return;
    est.pend = []; salvar(); renderTimeline();
    document.dispatchEvent(new CustomEvent('ponto:enviado'));
  });
  window.addEventListener('offline', atualizarConexao);

  function atualizarTipo() {
    const p = proxima();
    if (p < 0) { tipo.textContent = 'Todas as batidas de hoje foram registradas'; confirmar.disabled = true; return; }
    tipo.innerHTML = `<strong>${BATIDAS[p]}</strong> · previsto ${PREVISTO[p]}`;
  }

  obs.addEventListener('input', () => { contador.textContent = `${obs.value.length}/200`; });

  function resetarCamera() {
    camera.classList.remove('is-ok', 'is-erro');
    foto.hidden = true; video.hidden = false;
    msg.classList.remove('is-badge');
    confirmar.innerHTML = rotuloBotao;
  }

  const tick = () => {
    const d = new Date();
    hora.textContent = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    data.textContent = d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  };

  async function abrir(motivo, cb) {
    aoFechar = typeof cb === 'function' ? cb : null; registrou = false;
    // aberto por outra acao (ex.: play numa tarefa): explica por que o registro apareceu
    if (aviso) { aviso.hidden = typeof motivo !== 'string'; aviso.textContent = aviso.hidden ? '' : motivo; }
    tick(); timer = setInterval(tick, 1000);
    resetarCamera(); atualizarConexao();
    obs.value = ''; contador.textContent = '0/200';
    confirmar.disabled = true; // so libera com a camera ativa: sem rosto nao ha registro
    msg.textContent = 'Ativando câmera…';
    modal.showModal();
    atualizarTipo();
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      video.srcObject = stream;
      msg.textContent = '';
      atualizarTipo();
      if (proxima() >= 0) confirmar.disabled = false;
    } catch (e) {
      // sem camera o registro facial nao e possivel; avisa o motivo em vez de falhar calado
      msg.textContent = e.name === 'NotAllowedError'
        ? 'Permita o acesso à câmera no navegador para registrar.'
        : 'Câmera não encontrada.';
    }
  }

  function fechar() {
    if (ocupado) return;
    clearInterval(timer);
    if (stream) stream.getTracks().forEach(t => t.stop());
    stream = null; video.srcObject = null;
    if (modal.open) modal.close();
    if (aoFechar) { const f = aoFechar; aoFechar = null; f(registrou); }
  }

  // congela o quadro atual da camera como foto da batida
  function capturar() {
    foto.width = video.videoWidth; foto.height = video.videoHeight;
    const ctx = foto.getContext('2d');
    ctx.translate(foto.width, 0); ctx.scale(-1, 1); // mesmo espelhamento do video
    ctx.drawImage(video, 0, 0);
    foto.hidden = false; video.hidden = true;
  }

  // miniatura 3:4 do quadro capturado, leve para guardar no aparelho
  // PROTOTIPO: no produto a foto vai para o servidor e o comprovante usa a URL dela
  function miniatura() {
    const W = 240, H = 320, c = document.createElement('canvas');
    c.width = W; c.height = H;
    const r = Math.min(foto.width / W, foto.height / H), cw = W * r, ch = H * r;
    try { c.getContext('2d').drawImage(foto, (foto.width - cw) / 2, (foto.height - ch) / 2, cw, ch, 0, 0, W, H); return c.toDataURL('image/jpeg', 0.7); }
    catch (e) { return null; }
  }

  // PROTOTIPO: a validacao facial e simulada; no produto real a foto vai para o servico de reconhecimento
  async function validarRosto() { await espera(1200); return true; }

  async function registrar() {
    const p = proxima();
    if (p < 0 || !stream) return;
    ocupado = true; confirmar.disabled = true;
    capturar();
    msg.classList.add('is-badge');
    msg.textContent = 'Verificando rosto…';
    confirmar.textContent = 'Verificando…';

    const ok = await validarRosto();
    if (!ok) {
      camera.classList.add('is-erro');
      msg.textContent = 'Rosto não reconhecido. Tente de novo.';
      await espera(1500);
      resetarCamera(); msg.textContent = '';
      ocupado = false; confirmar.disabled = false;
      return;
    }

    camera.classList.add('is-ok');
    msg.innerHTML = 'Rosto reconhecido <span class="ico" style="--ico:url(assets/check.svg)" aria-hidden="true"></span>';
    confirmar.textContent = 'Ponto registrado';
    registrou = true;
    est.ts[p] = Date.now(); // hora exata da batida: base do calculo de horas do dia
    est.pend[p] = !navigator.onLine;
    est.obs[p] = obs.value.trim();
    est.fotos = est.fotos || [];
    est.fotos[p] = miniatura();
    // PROTOTIPO: a ultima foto tambem ilustra os dias de exemplo da Minha jornada
    try { if (est.fotos[p]) localStorage.setItem('ponto.fotoExemplo', est.fotos[p]); } catch (e) {}
    salvar(); renderTimeline();
    // avisa o resto da tela (ex.: tabela de tarefas) qual batida foi feita
    document.dispatchEvent(new CustomEvent('ponto:registrado', { detail: { batida: BATIDAS[p] } }));

    await espera(1200);
    ocupado = false;
    fechar();
  }

  const btn = document.getElementById('abrir-registro');
  if (btn) btn.addEventListener('click', () => abrir());
  // atalho "Registrar ponto" da Minha jornada (dia de hoje sem batida)
  if (btn && location.hash === '#registrar') { history.replaceState(null, '', location.pathname); abrir(); }
  window.abrirRegistro = abrir; // usado pela tabela de tarefas
  document.getElementById('fechar-registro').addEventListener('click', fechar);
  confirmar.addEventListener('click', registrar);
  modal.addEventListener('close', fechar);
  modal.addEventListener('cancel', e => { if (ocupado) e.preventDefault(); }); // Esc nao interrompe a validacao
  // clique no fundo fecha; o padding do dialog tambem e o proprio dialog, por isso confere a area
  modal.addEventListener('click', e => {
    const r = modal.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) fechar();
  });
})();

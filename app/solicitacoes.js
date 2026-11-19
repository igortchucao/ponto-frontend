// Solicitacoes: os pedidos de ajuste enviados ao gestor e a resposta de cada um.
// Os pedidos aguardando vem de AJUSTES (dias.js), os mesmos da Minha jornada e do Status do ponto.
// PROTOTIPO: um aprovado e um recusado sao exemplos fixos, porque a tela do gestor ainda nao existe.
(function () {
  const lista = document.getElementById('sol-lista');
  const filtro = document.getElementById('filtro-sol');
  const hm = min => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
  const dataCurta = d => { const s = d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', ''); return s.charAt(0).toUpperCase() + s.slice(1); };
  const ddmm = d => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  const diaApos = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const ROTULO = { aguardando: 'Aguardando gestor', aprovado: 'Aprovado', recusado: 'Recusado' };
  const COR = { aguardando: 'solicitado', aprovado: 'concluido', recusado: 'incompleto' };
  const ORDEM = { recusado: 0, aguardando: 1, aprovado: 2 }; // primeiro o que precisa de voce

  // dias dos ultimos 30, do mais antigo para o mais recente
  const ultimos = [];
  for (let i = 30; i >= 1; i--) ultimos.push(gerarDia(diaApos(hoje, -i)));

  function exemplos() {
    const out = [];
    // recusado: um dia que ainda precisa de ajuste (continua pendente ate um novo pedido)
    const r = ultimos.find(d => PEDE_AJUSTE.includes(d.status) || d.status === 'solicitado'); // fica no mesmo dia depois do novo pedido
    if (r) out.push({
      dia: r.data, status: 'recusado', enviado: diaApos(r.data, 1), resposta: diaApos(r.data, 2),
      k: r.batidas.length < 4 ? r.batidas.length : 3, hora: r.batidas.length < 4 ? '18:30' : '17:40',
      motivo: 'Esqueci de registrar a saída',
      gestor: 'O horário não confere com a saída registrada na portaria. Envie de novo com o horário correto.',
    });
    // aprovado: um dia que ja fechou (o ajuste aprovado e o que fechou o dia)
    const a = ultimos.slice(8).find(d => d.status === 'concluido' && (!r || d.data > r.data));
    if (a) out.push({
      dia: a.data, status: 'aprovado', enviado: diaApos(a.data, 1), resposta: diaApos(a.data, 1),
      k: 2, hora: hm(a.batidas[2]), motivo: 'Esqueci de registrar a volta do almoço',
    });
    return out;
  }

  function pedidos() {
    const reais = Object.entries(AJUSTES).map(([iso, p]) => {
      const dia = new Date(iso + 'T00:00');
      return { dia, status: 'aguardando', enviado: p.enviado ? new Date(p.enviado) : diaApos(dia, 1), k: p.k, hora: p.hora, motivo: p.motivo };
    });
    return [...exemplos(), ...reais].sort((x, y) => ORDEM[x.status] - ORDEM[y.status] || y.dia - x.dia);
  }

  function item(p) {
    const iso = isoDia(p.dia);
    const reenviado = p.status === 'recusado' && AJUSTES[iso]; // ja mandou um novo pedido para o dia
    const acao = p.status !== 'recusado' ? '<span></span>'
      : reenviado ? '<span class="muted xs">Novo pedido enviado</span>'
      : `<a class="sp-acao" href="historico.html#ajuste=${iso}">Solicitar de novo <span class="ico" style="--ico:url(assets/seta.svg)" aria-hidden="true"></span></a>`;
    const resposta = p.gestor ? `<p class="sol__resposta"><strong>Motivo da recusa · ${ddmm(p.resposta)}</strong>${p.gestor}</p>`
      : p.resposta ? `<p class="sol__resposta sol__resposta--ok">Aprovado pelo gestor em ${ddmm(p.resposta)}. O dia foi corrigido na Minha jornada.</p>` : '';
    return `<li class="sol__item sol__item--${p.status}">
      <div class="sol__linha">
        <span class="sol__dia"><strong>${dataCurta(p.dia)}</strong></span>
        <span data-rotulo="Pedido">Incluir ${BATIDAS[p.k].toLowerCase()} às ${p.hora}</span>
        <span class="sol__motivo" data-rotulo="Seu motivo">${p.motivo || '—'}</span>
        <span data-rotulo="Enviado em">${ddmm(p.enviado)}</span>
        <span><span class="tag-st tag-st--${COR[p.status]}">${ROTULO[p.status]}</span></span>
        ${acao}
      </div>
      ${resposta}
    </li>`;
  }

  function render() {
    const todos = pedidos(), f = filtro.value;
    const vis = todos.filter(p => !f || p.status === f);
    lista.innerHTML = vis.length ? vis.map(item).join('')
      : `<li class="sol__vazio">${todos.length ? 'Nenhum pedido com esse status.' : 'Você ainda não enviou pedidos de ajuste.'}</li>`;
    const recusados = todos.filter(p => p.status === 'recusado' && !AJUSTES[isoDia(p.dia)]).length;
    document.getElementById('sol-sub').textContent = recusados
      ? `${recusados} ${recusados > 1 ? 'pedidos recusados precisam' : 'pedido recusado precisa'} de você`
      : 'Acompanhe a resposta do gestor a cada pedido';
  }
  filtro.addEventListener('change', render);
  render();
})();

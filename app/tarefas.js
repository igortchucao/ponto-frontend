// Minhas tarefas: cards do Azure DevOps atribuidos ao colaborador, com cronometro por tarefa.
// PROTOTIPO: lista de exemplo; no produto vem da integracao (work items atribuidos a ele).
// Regras: uma tarefa ativa por vez; play em outra pausa a atual; sem pause, o tempo segue contando
// como trabalhado; play fora da jornada (antes da entrada ou no almoco) abre o registro de ponto.
(function () {
  const lista = document.getElementById("tarefas");
  if (!lista) return;
  const TAREFAS = [
    { id: 4797, tipo: "Task", nome: "Refatorar serviço de notificações push", atrib: "2026-11-03", prazo: "2026-11-14", seg: 33600 },
    { id: 4835, tipo: "Bug", nome: "Corrigir cálculo de horas noturnas no banco de horas", atrib: "2026-11-12", prazo: "2026-11-17", seg: 11700 },
    { id: 4852, tipo: "Task", nome: "Revisar PR da tela de solicitações de ajuste", atrib: "2026-11-17", prazo: "2026-11-18", seg: 0 },
    { id: 4821, tipo: "User Story", nome: "Implementar login SSO com Azure AD", atrib: "2026-11-10", prazo: "2026-11-19", seg: 24000 },
    { id: 4840, tipo: "Task", nome: "Criar endpoint de exportação do arquivo AFD", atrib: "2026-11-13", prazo: "2026-11-21", seg: 3900 },
    { id: 4858, tipo: "Bug", nome: "Ajustar fuso horário nas batidas offline", atrib: "2026-11-16", prazo: "2026-11-20", seg: 1800 },
    { id: 4861, tipo: "Task", nome: "Documentar regras de tolerância CLT", atrib: "2026-11-14", prazo: "2026-11-24", seg: 0 },
    { id: 4863, tipo: "User Story", nome: "Exibir saldo do banco de horas no app mobile", atrib: "2026-11-11", prazo: "2026-11-26", seg: 7200 },
    { id: 4866, tipo: "Task", nome: "Criar testes do cálculo de horas extras", atrib: "2026-11-15", prazo: "2026-11-27", seg: 0 },
    { id: 4870, tipo: "Bug", nome: "Corrigir paginação do extrato no Safari", atrib: "2026-11-17", prazo: "2026-11-25", seg: 0 },
    { id: 4872, tipo: "Task", nome: "Revisar textos dos e-mails de notificação", atrib: "2026-11-18", prazo: "2026-12-01", seg: 0 },
    { id: 4875, tipo: "User Story", nome: "Permitir anexar atestado na solicitação de ajuste", atrib: "2026-11-12", prazo: "2026-12-03", seg: 5400 },
    { id: 4879, tipo: "Task", nome: "Atualizar dependências do backend", atrib: "2026-11-18", prazo: "2026-12-05", seg: 0 },
  ];
  const CHAVE = "ponto.tarefas";
  // estado no aparelho: so para o prototipo manter o cronometro entre recargas
  let est = { ativa: null, inicio: 0, extra: {}, hojeData: "", hojeSeg: 0, sessoes: [] };
  try { est = Object.assign(est, JSON.parse(localStorage.getItem(CHAVE)) || {}); } catch (e) {}
  const salvar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(est)); } catch (e) {} };

  const ICO_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>';
  const ICO_PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect fill="currentColor" x="6" y="5" width="4.5" height="14" rx="1.2"/><rect fill="currentColor" x="13.5" y="5" width="4.5" height="14" rx="1.2"/></svg>';
  const pad = n => String(n).padStart(2, "0");
  const dataBR = iso => new Date(iso + "T12:00").toLocaleDateString("pt-BR");
  const hojeISO = (() => { const d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); })();
  const total = t => t.seg + (est.extra[t.id] || 0) + (est.ativa === t.id ? Math.floor((Date.now() - est.inicio) / 1000) : 0);
  const relogio = s => Math.floor(s / 3600) + ":" + pad(Math.floor(s / 60) % 60) + ":" + pad(s % 60);
  // Prazo: vermelho a partir do dia da entrega (inclui atrasadas); amarelo ate 2 dias antes; sem cor fora disso
  const prazo = iso => {
    const dias = Math.round((new Date(iso + "T12:00") - new Date(hojeISO + "T12:00")) / 864e5);
    const txt = dias < 0 ? `Atrasada há ${-dias} ${-dias === 1 ? "dia" : "dias"}` : dias === 0 ? "Vence hoje" : `Vence em ${dias} ${dias === 1 ? "dia" : "dias"}`;
    return [dias <= 0 ? "tag-st--urgente" : dias <= 2 ? "tag-st--atencao" : "", txt];
  };

  // mais urgente primeiro; a ordem nao muda ao dar play para a linha nao "fugir" do clique
  TAREFAS.sort((a, b) => a.prazo.localeCompare(b.prazo));
  lista.innerHTML = TAREFAS.map(t => {
    const [cls, rot] = prazo(t.prazo);
    t.st = cls === "tag-st--urgente" ? "urgente" : cls ? "atencao" : "noprazo"; // usado pelo filtro de status
    return `<li class="tarefa" data-id="${t.id}">
      <span class="tarefa__cod">#${t.id}</span>
      <span class="tarefa__nome"><strong title="${t.nome}">${t.nome}</strong><span class="muted">${t.tipo}</span></span>
      <span class="tarefa__atrib">${dataBR(t.atrib)}</span>
      <span class="tarefa__prazo">${cls ? `<span class="tag-st ${cls}" title="${rot}" aria-label="${dataBR(t.prazo)}, ${rot.toLowerCase()}">${dataBR(t.prazo)}</span>` : dataBR(t.prazo)}</span>
      <span class="tarefa__acao"><button class="play" type="button"></button></span>
      <span class="tarefa__horas"></span>
    </li>`;
  }).join("");

  // Busca (nome ou codigo, sem acento e sem maiusculas) + filtros de status do prazo e tipo; so onde ha os campos
  const busca = document.getElementById("busca-tarefas");
  const fSt = document.getElementById("filtro-tarefa-status");
  const fTipo = document.getElementById("filtro-tarefa-tipo");
  // Paginacao: 10 linhas por pagina; linhas vazias completam a pagina (a tabela nao muda de altura)
  let POR_PAGINA = 10; // ajustado pela altura da tela (comum.js)
  let pagina = 1;
  const pag = document.getElementById("tarefas-pag");
  const vazio = document.getElementById("tarefas-vazio");
  const norm = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  // tipos vem dos dados (Bug, Task, User Story...), em ordem alfabetica
  if (fTipo) [...new Set(TAREFAS.map(t => t.tipo))].sort().forEach(tp => fTipo.add(new Option(tp, tp)));
  function aplicar() {
    const q = busca ? norm(busca.value.trim()).replace(/^#/, "") : "";
    const st = fSt ? fSt.value : "", tp = fTipo ? fTipo.value : "";
    const linhas = [...lista.querySelectorAll(".tarefa")];
    const ok = linhas.filter(li => {
      const t = TAREFAS.find(x => x.id === +li.dataset.id);
      return !((q && !norm(`${t.nome} ${t.id}`).includes(q)) || (st && t.st !== st) || (tp && t.tipo !== tp));
    });
    const total = Math.max(1, Math.ceil(ok.length / POR_PAGINA));
    pagina = Math.min(pagina, total);
    const ini = (pagina - 1) * POR_PAGINA, vis = ok.slice(ini, ini + POR_PAGINA);
    linhas.forEach(li => { li.hidden = !vis.includes(li); li.classList.toggle("is-ultima", vis.length === POR_PAGINA && li === vis[POR_PAGINA - 1]); });
    lista.querySelectorAll(".tarefa-vazia").forEach(li => li.remove());
    if (vis.length) lista.insertAdjacentHTML("beforeend", '<li class="tarefa-vazia" aria-hidden="true"></li>'.repeat(POR_PAGINA - vis.length));
    if (vazio) vazio.hidden = ok.length > 0;
    if (pag) {
      pag.querySelector(".pag__info").textContent = `${pagina} de ${total}`;
      pag.querySelector(".pag__info").setAttribute("aria-label", `Página ${pagina} de ${total}`);
      pag.querySelector("[data-pag=ant]").disabled = pagina === 1;
      pag.querySelector("[data-pag=prox]").disabled = pagina === total;
    }
  }
  const filtrar = () => { pagina = 1; aplicar(); };
  if (busca) busca.addEventListener("input", filtrar);
  [fSt, fTipo].forEach(f => f && f.addEventListener("change", filtrar));
  if (pag) pag.addEventListener("click", e => {
    const b = e.target.closest("[data-pag]");
    if (!b || b.disabled) return;
    pagina += b.dataset.pag === "prox" ? 1 : -1;
    aplicar();
  });
  aplicar();
  if (window.ajustarLinhas) window.ajustarLinhas(lista, ".tarefa:not([hidden]), .tarefa-vazia", n => { POR_PAGINA = n; aplicar(); });

  const status = document.getElementById("tarefa-ativa") || document.createElement("p");
  function render() {
    lista.querySelectorAll(".tarefa").forEach(li => {
      const t = TAREFAS.find(x => x.id === +li.dataset.id), on = est.ativa === t.id;
      li.classList.toggle("is-ativa", on);
      const b = li.querySelector(".play");
      if (b.getAttribute("aria-pressed") !== String(on)) {
        b.setAttribute("aria-pressed", on);
        b.innerHTML = on ? ICO_PAUSE : ICO_PLAY;
        b.setAttribute("aria-label", (on ? "Pausar " : "Iniciar ") + t.nome);
        b.title = on ? "Pausar" : "Iniciar";
      }
      li.querySelector(".tarefa__horas").textContent = relogio(total(t));
    });
    if (status.classList.contains("is-aviso")) return;
    const a = TAREFAS.find(x => x.id === est.ativa);
    status.innerHTML = a ? `<span class="pulso" aria-hidden="true"></span>Em andamento: <strong>#${a.id}</strong>` : "Nenhuma tarefa em andamento";
  }

  function pausar() {
    if (est.ativa == null) return;
    const s = Math.floor((Date.now() - est.inicio) / 1000);
    est.extra[est.ativa] = (est.extra[est.ativa] || 0) + s;
    if (est.hojeData !== hojeISO) { est.hojeData = hojeISO; est.hojeSeg = 0; est.sessoes = []; }
    est.hojeSeg += s;
    est.sessoes.push([est.inicio, Date.now()]); // intervalo da tarefa: entra nas horas trabalhadas do dia
    est.ativa = null;
  }
  // batida pendente agora; so ha jornada aberta quando a proxima batida e uma saida
  const proxBatida = () => { const p = window.ponto.proxima(); return p < 0 ? null : window.ponto.rotulo(p); };
  const emJornada = () => /^Saída/.test(proxBatida() || "");
  let avisoTimer;
  function avisar(txt) {
    clearTimeout(avisoTimer);
    status.textContent = txt; status.classList.add("is-aviso");
    avisoTimer = setTimeout(() => { status.classList.remove("is-aviso"); render(); }, 4000);
  }
  // usado pelo card Minhas horas
  window.tarefasHoras = () => {
    const corr = est.ativa != null ? Math.floor((Date.now() - est.inicio) / 1000) : 0;
    return {
      total: TAREFAS.reduce((s, t) => s + total(t), 0),
      hoje: (est.hojeData === hojeISO ? est.hojeSeg : 0) + corr,
      ativa: est.ativa != null,
      atual: TAREFAS.find(x => x.id === est.ativa) || null,
      atualSeg: (() => { const a = TAREFAS.find(x => x.id === est.ativa); return a ? total(a) : 0; })(),
      // intervalos de hoje (o em andamento vai ate agora)
      sessoes: (est.hojeData === hojeISO ? est.sessoes : []).concat(est.ativa != null ? [[est.inicio, Date.now()]] : []),
    };
  };

  lista.addEventListener("click", e => {
    const b = e.target.closest(".play");
    if (!b) return;
    const id = +b.closest(".tarefa").dataset.id;
    const era = est.ativa;
    const rot = proxBatida();
    // as 4 batidas do dia ja feitas: a jornada acabou, nao ha ponto para abrir
    if (era !== id && !rot && !modoPJ()) { avisar("Jornada de hoje encerrada. As tarefas voltam a contar na próxima entrada."); return; }
    pausar(); // play em outra tarefa pausa a atual
    if (era !== id) {
      est.ativa = id; est.inicio = Date.now();
      // fora da jornada (entrada ou volta do almoco pendente): pede o ponto junto com o play
      if (!modoPJ() && !emJornada() && window.abrirRegistro) {
        // sem a batida a tarefa nao comeca: fechar o modal sem registrar desfaz o play e descarta o tempo
        window.abrirRegistro(`Para iniciar a tarefa #${id}, registre sua ${rot === "Entrada" ? "entrada" : "volta do almoço"}.`, ok => {
          if (!ok && est.ativa === id) { est.ativa = null; salvar(); render(); }
        });
      }
    }
    salvar(); render();
  });

  // saida (almoco ou fim da jornada): a tarefa ativa para junto, o tempo ate a batida fica salvo
  document.addEventListener("ponto:registrado", e => {
    if ((e.detail.batida === "Saída" || e.detail.batida === "Saída almoço") && est.ativa != null) { pausar(); salvar(); render(); }
  });

  // ao abrir a tela fora da jornada, nenhuma tarefa fica contando
  if (est.ativa != null && !emJornada() && !modoPJ()) { pausar(); salvar(); }
  render();
  setInterval(() => { if (est.ativa != null) render(); }, 1000);
})();

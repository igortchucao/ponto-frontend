// EXPLORACAO CLT/PJ (sai do produto final): PJ nao tem ponto, as horas vem so das tarefas
const modoPJ = () => document.body.classList.contains("modo-pj");
(function () {
  const ops = document.querySelectorAll(".modo__op");
  function aplicar(m) {
    document.body.classList.toggle("modo-pj", m === "pj");
    ops.forEach(b => b.setAttribute("aria-pressed", b.dataset.modo === m));
    try { localStorage.setItem("ponto.modo", m); } catch (e) {}
  }
  let m = "clt"; try { m = localStorage.getItem("ponto.modo") || "clt"; } catch (e) {}
  aplicar(m);
  ops.forEach(b => b.addEventListener("click", () => aplicar(b.dataset.modo)));
})();

// EXPLORACAO: zera as batidas e o cronometro de hoje para testar o fluxo de novo
(function () {
  const modo = document.querySelector(".modo");
  if (!modo) return;
  const b = document.createElement("button");
  b.type = "button"; b.className = "modo__zerar"; b.textContent = "Zerar dia";
  b.title = "Apaga as batidas, o tempo das tarefas e os pedidos de ajuste deste aparelho (só exploração)";
  b.addEventListener("click", () => {
    try { localStorage.removeItem("ponto.batidas"); localStorage.removeItem("ponto.tarefas"); localStorage.removeItem("ponto.ajustes"); localStorage.removeItem("ponto.ausencias"); } catch (e) {}
    location.reload();
  });
  modo.after(b);
})();

// Filtros (select): largura fixa = maior opcao + padding, para a lista aberta ter a mesma largura do fechado
// sem quebrar texto. Roda no load porque algumas opcoes sao criadas pelos scripts da tela (ex.: tipos de tarefa).
window.addEventListener("load", () => {
  const ctx = document.createElement("canvas").getContext("2d");
  document.querySelectorAll(".filtro select").forEach(s => {
    const cs = getComputedStyle(s);
    ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const texto = Math.max(...[...s.options].map(o => ctx.measureText(o.text).width));
    // padding do select (12 + 34) + padding da opcao na lista (2 x 8 + 2 x 4 da lista) + bordas
    s.style.width = Math.ceil(texto + 46 + 2) + "px";
  });
});

// Linhas por pagina conforme a altura da tela: quantas linhas cabem com o card inteiro visivel
// (titulo, filtros, cabecalho e rodape), entre 5 e 10. Recalcula ao redimensionar a janela.
// lista = container das linhas; seletor = uma linha (mede a altura real, que muda no celular).
// preencher: pagina dedicada a tabela (ex.: Minhas tarefas). O card vai do seu topo ate o fim da tela
// (alinhado ao menu lateral) e cabem quantas linhas couberem, sem o limite de 10.
window.ajustarLinhas = function (lista, seletor, aoMudar, preencher) {
  let atual = 0, t;
  const calc = () => {
    const card = lista.closest(".card"), linha = lista.querySelector(seletor);
    if (!card || !linha) return;
    const h = linha.getBoundingClientRect().height;
    if (!h) return; // tabela escondida (ex.: modo PJ)
    const fixos = card.getBoundingClientRect().height - lista.getBoundingClientRect().height;
    let n;
    if (preencher) {
      const alvo = innerHeight - 12 - (card.getBoundingClientRect().top + scrollY); // 12: mesma margem do menu lateral
      card.style.minHeight = alvo + "px";
      card.classList.add("card--preenche"); lista.classList.add("card__preenche"); // lista estica, rodape no fim
      n = Math.max(5, Math.floor((alvo - fixos) / h));
    } else n = Math.max(5, Math.min(10, Math.floor((innerHeight - fixos - 32) / h))); // 32: respiro em volta do card
    if (n !== atual) { atual = n; aoMudar(n); }
  };
  addEventListener("resize", () => { clearTimeout(t); t = setTimeout(calc, 150); });
  // preencher: o topo do card muda se algo acima mudar de altura (ex.: aba Extrato do banco de horas)
  if (preencher && window.ResizeObserver) {
    const card = lista.closest(".card"), ro = new ResizeObserver(() => { clearTimeout(t); t = setTimeout(calc, 50); });
    for (let el = card && card.previousElementSibling; el; el = el.previousElementSibling) ro.observe(el);
  }
  calc();
};

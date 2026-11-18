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
    try { localStorage.removeItem("ponto.batidas"); localStorage.removeItem("ponto.tarefas"); localStorage.removeItem("ponto.ajustes"); } catch (e) {}
    location.reload();
  });
  modo.after(b);
})();

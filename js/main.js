/* Advance · interações da landing page */
(function () {
  "use strict";

  var WHATS_NUMERO = "5551986177265";
  var WHATS_MSG = "Olá, Advance! Quero fazer um orçamento de camisetas.";

  // ---------- Links do WhatsApp: cada botão abre com a sua mensagem ----------
  function urlWhats(msg) { return "https://wa.me/" + WHATS_NUMERO + "?text=" + encodeURIComponent(msg || WHATS_MSG); }
  window.AdvanceWhats = urlWhats;
  document.querySelectorAll("[data-whats]").forEach(function (a) {
    a.href = urlWhats(a.getAttribute("data-msg"));
    a.target = "_blank";
    a.rel = "noopener";
  });

  var ano = document.getElementById("ano");
  if (ano) ano.textContent = String(new Date().getFullYear());

  // ---------- Topo, botão flutuante e barra de chamada no celular ----------
  var topo = document.getElementById("topo");
  var flutuante = document.querySelector(".whats-flutuante");
  var barra = document.getElementById("barra-cta");
  var abertura = document.getElementById("inicio");
  var fechamento = document.querySelector(".fechamento");
  function aoRolar() {
    var y = window.scrollY;
    topo.classList.toggle("is-rolado", y > 8);
    var passou = abertura && abertura.getBoundingClientRect().bottom < window.innerHeight * .35;
    var noFim = fechamento && fechamento.getBoundingClientRect().top < window.innerHeight * .8;
    if (flutuante) flutuante.classList.toggle("is-visivel", passou && !noFim);
    // a vitrine já tem o seu próprio botão: a barra sai da frente
    var v = document.querySelector(".vitrine");
    var r = v && v.getBoundingClientRect();
    var naVitrine = r && r.top < window.innerHeight * .6 && r.bottom > window.innerHeight * .4;
    if (barra) barra.classList.toggle("is-visivel", passou && !noFim && !naVitrine);
  }
  window.addEventListener("scroll", aoRolar, { passive: true });
  aoRolar();

  // ---------- Botões magnéticos (só com mouse) ----------
  if (window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) {
    document.querySelectorAll(".botao").forEach(function (b) {
      b.addEventListener("pointermove", function (e) {
        var r = b.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        b.style.setProperty("--mx", x + "px");
        b.style.setProperty("--my", y + "px");
        b.style.translate = ((x - r.width / 2) * .14) + "px " + ((y - r.height / 2) * .28) + "px";
      });
      b.addEventListener("pointerleave", function () { b.style.translate = ""; });
    });
  }

  // ---------- Para quem: prévia que acompanha o cursor ----------
  var previa = document.querySelector(".publico__previa");
  var previaImg = previa && previa.querySelector("img");
  var secaoPublico = document.getElementById("para-quem");
  var podeHover = window.matchMedia("(hover: hover) and (min-width: 900px)");
  if (previa && secaoPublico) {
    var px = 0, py = 0, alvoX = 0, alvoY = 0, rodando = false;
    function animarPrevia() {
      px += (alvoX - px) * 0.18;
      py += (alvoY - py) * 0.18;
      previa.style.transform = "translate(" + px + "px," + py + "px) translate(-50%,-50%) rotate(" + ((alvoX - px) * 0.02) + "deg)";
      if (Math.abs(alvoX - px) > 0.5 || Math.abs(alvoY - py) > 0.5) requestAnimationFrame(animarPrevia);
      else rodando = false;
    }
    secaoPublico.querySelectorAll(".publico__item").forEach(function (item) {
      item.addEventListener("mouseenter", function () {
        if (!podeHover.matches) return;
        previaImg.src = item.getAttribute("data-img");
        previa.classList.add("is-visivel");
      });
      item.addEventListener("mouseleave", function () { previa.classList.remove("is-visivel"); });
    });
    secaoPublico.addEventListener("mousemove", function (e) {
      if (!podeHover.matches) return;
      var r = secaoPublico.getBoundingClientRect();
      alvoX = e.clientX - r.left + 180;
      alvoY = e.clientY - r.top;
      if (!rodando) { rodando = true; requestAnimationFrame(animarPrevia); }
    });
  }

  // ---------- Técnicas: abas acessíveis ----------
  var abas = Array.prototype.slice.call(document.querySelectorAll('.tecnicas__abas [role="tab"]'));
  function selecionarAba(aba, focar) {
    abas.forEach(function (a) {
      var ativa = a === aba;
      a.setAttribute("aria-selected", ativa ? "true" : "false");
      a.tabIndex = ativa ? 0 : -1;
      var painel = document.getElementById(a.getAttribute("aria-controls"));
      if (ativa) {
        painel.hidden = false;
        painel.classList.remove("is-entrando");
        void painel.offsetWidth;
        painel.classList.add("is-entrando");
      } else {
        painel.hidden = true;
      }
    });
    if (focar) aba.focus();
  }
  abas.forEach(function (aba, i) {
    aba.addEventListener("click", function () { selecionarAba(aba, false); });
    aba.addEventListener("keydown", function (e) {
      var proxima = null;
      if (e.key === "ArrowDown" || e.key === "ArrowRight") proxima = abas[(i + 1) % abas.length];
      if (e.key === "ArrowUp" || e.key === "ArrowLeft") proxima = abas[(i - 1 + abas.length) % abas.length];
      if (e.key === "Home") proxima = abas[0];
      if (e.key === "End") proxima = abas[abas.length - 1];
      if (proxima) { e.preventDefault(); selecionarAba(proxima, true); }
    });
  });
  document.querySelectorAll("[data-tecnica-link]").forEach(function (link) {
    link.addEventListener("click", function () {
      var aba = document.getElementById("aba-" + link.getAttribute("data-tecnica-link"));
      if (aba) selecionarAba(aba, false);
    });
  });

  // ---------- Portfólio: filtros da vitrine 3D ----------
  var filtros = Array.prototype.slice.call(document.querySelectorAll(".filtro"));
  var minis = Array.prototype.slice.call(document.querySelectorAll(".mini"));
  var CATS = ["marca", "igreja", "terceirao", "igreja", "empresa", "igreja", "terceirao", "igreja"];
  function filtrar(cat) {
    filtros.forEach(function (f) { f.setAttribute("aria-pressed", f.getAttribute("data-filtro") === cat ? "true" : "false"); });
    if (window.AdvanceVitrine) window.AdvanceVitrine.filtrar(cat);
    else minis.forEach(function (m, i) { m.parentNode.hidden = !(cat === "todos" || CATS[i] === cat); });
    if (window.ScrollTrigger) window.ScrollTrigger.refresh();
  }
  filtros.forEach(function (f) { f.addEventListener("click", function () { filtrar(f.getAttribute("data-filtro")); }); });
  document.querySelectorAll("[data-filtro-link]").forEach(function (link) {
    link.addEventListener("click", function () { filtrar(link.getAttribute("data-filtro-link")); });
  });
  // sem 3D, as miniaturas abrem a arte ampliada
  document.addEventListener("DOMContentLoaded", function () {
    if (!document.documentElement.classList.contains("sem-3d")) return;
    minis.forEach(function (m) {
      m.addEventListener("click", function () {
        var v = document.getElementById("visor");
        v.querySelector("img").src = m.getAttribute("data-ampliar-reserva");
        v.querySelector(".visor__legenda").textContent = m.getAttribute("aria-label");
        v.showModal();
      });
    });
  });

  // ---------- Visor de imagem ----------
  var visor = document.getElementById("visor");
  if (visor && typeof visor.showModal === "function") {
    var visorImg = visor.querySelector("img");
    var visorLegenda = visor.querySelector(".visor__legenda");
    document.querySelectorAll("[data-ampliar]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var img = btn.querySelector("img");
        visorImg.src = btn.getAttribute("data-ampliar");
        visorImg.alt = img ? img.alt : (btn.getAttribute("data-legenda") || "");
        visorLegenda.textContent = btn.getAttribute("data-legenda") || "";
        visor.showModal();
      });
    });
    visor.querySelector(".visor__fechar").addEventListener("click", function () { visor.close(); });
    visor.addEventListener("click", function (e) { if (e.target === visor) visor.close(); });
  }

  // ---------- Movimento (GSAP) ----------
  function iniciarMovimento() {
    if (!window.gsap || !window.ScrollTrigger) return;
    var gsap = window.gsap;
    gsap.registerPlugin(window.ScrollTrigger);

    var mm = gsap.matchMedia();
    // A rolagem monta a camiseta; a tela fica fixa até ela ficar completa
    function montar(st) {
      // os últimos 12% do percurso são para admirar a peça pronta
      if (window.AdvanceMontagem) window.AdvanceMontagem.definir(st.progress / 0.88);
    }
    mm.add("(min-width: 900px) and (prefers-reduced-motion: no-preference)", function () {
      document.documentElement.classList.add("js-registro");
      window.ScrollTrigger.create({ trigger: "#inicio", start: "top top", end: "+=180%", pin: true, anticipatePin: 1, onUpdate: montar, onRefresh: montar });
      return function () { document.documentElement.classList.remove("js-registro"); };
    });
    mm.add("(max-width: 899px) and (prefers-reduced-motion: no-preference)", function () {
      document.documentElement.classList.add("js-registro");
      window.ScrollTrigger.create({ trigger: "#palco", start: "center 55%", end: "+=150%", pin: true, onUpdate: montar, onRefresh: montar });
      return function () { document.documentElement.classList.remove("js-registro"); };
    });

    // Chamadas entre as áreas surgem ao entrar na tela
    mm.add("(prefers-reduced-motion: no-preference)", function () {
      document.querySelectorAll(".chamada").forEach(function (c) {
        gsap.fromTo(c, { clipPath: "inset(0% 50% 0% 50%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 1.2, ease: "expo.out", scrollTrigger: { trigger: c, start: "top 85%", once: true } });
      });
    });

    // Entrada do título: cada linha sobe por trás de uma máscara
    mm.add("(prefers-reduced-motion: no-preference)", function () {
      var linhas = gsap.from(".abertura__titulo .linha > span", { yPercent: 110, duration: 1.3, ease: "expo.out", stagger: 0.12, delay: 0.15, paused: true });
      var resto = gsap.from(".abertura__lead, .abertura__acoes", { opacity: 0, y: 18, duration: 1.1, ease: "expo.out", stagger: 0.1, delay: 0.55, paused: true });
      function entrar() { linhas.play(); resto.play(); }
      if (document.documentElement.classList.contains("intro-ativa")) document.addEventListener("advance:intro-fim", entrar, { once: true });
      else entrar();
    });

    // Faixa dourada: anda sozinha e acelera com a velocidade da rolagem
    mm.add("(prefers-reduced-motion: no-preference)", function () {
      var trilho = document.querySelector(".faixa__trilho");
      if (!trilho) return;
      document.documentElement.classList.add("js-faixa");
      var loop = gsap.to(trilho, { xPercent: -50, duration: 38, ease: "none", repeat: -1 });
      var st = window.ScrollTrigger.create({
        onUpdate: function (self) {
          var v = self.getVelocity() / 260;
          var dir = self.direction;
          gsap.to(loop, { timeScale: dir * Math.min(6, 1 + Math.abs(v)), duration: 0.25, overwrite: true });
          gsap.to(loop, { timeScale: dir, duration: 1.2, delay: 0.3, overwrite: false });
        }
      });
      return function () { loop.kill(); st.kill(); document.documentElement.classList.remove("js-faixa"); };
    });

    // Trilha do processo: a linha acompanha a leitura
    mm.add("(prefers-reduced-motion: no-preference)", function () {
      var trilha = document.querySelector(".processo__trilha");
      gsap.fromTo(trilha, { "--progresso": 0 }, {
        "--progresso": 1, ease: "none",
        scrollTrigger: { trigger: trilha, start: "top 75%", end: "bottom 60%", scrub: 0.5 }
      });
    });
  }

  if (document.readyState === "complete") iniciarMovimento();
  else document.addEventListener("DOMContentLoaded", iniciarMovimento);
})();

/* Advance · camiseta 3D (Three.js)
   - modelo próprio: frente, costas, mangas e gola, com volume e dobras
   - vitrine: portfólio em carrossel 3D, com frente e costas das estampas reais */
(function () {
  "use strict";
  var T = window.THREE;
  var vitrineEl = document.getElementById("vitrine3d");
  var reduzir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function temWebGL() {
    try { var c = document.createElement("canvas"); return !!(c.getContext("webgl") || c.getContext("experimental-webgl")); }
    catch (e) { return false; }
  }
  // texturas não carregam quando a página é aberta direto do disco (file://)
  if (!T || !temWebGL() || location.protocol === "file:") {
    document.documentElement.classList.add("sem-3d");
    return;
  }
  document.documentElement.classList.add("com-3d");

  /* ---------- Modelagem ---------- */
  var VW = 600, VH = 640, ESC = 768 / VW;
  var TW = 768, TH = Math.round(VH * ESC);
  var OMBRO = "L498 78C516 85 528 96 536 111L588 215L496 259L466 213L466 618C356 634 244 634 134 618L134 213L104 259L12 215L64 111C72 96 84 85 102 78Z";
  var FRENTE = new Path2D("M214 34C236 92 364 92 386 34" + OMBRO);
  var COSTAS = new Path2D("M214 34C236 62 364 62 386 34" + OMBRO);
  var FECHADA = new Path2D("M214 34L386 34" + OMBRO);
  
  function tela(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }

  // campo de distância até a borda: dá o volume arredondado
  var GX = 150, GY = 160;
  var campo = (function () {
    var c = tela(GX, GY), g = c.getContext("2d");
    g.scale(GX / VW, GY / VH); g.fillStyle = "#000"; g.fill(FECHADA);
    var d = g.getImageData(0, 0, GX, GY).data, f = new Float32Array(GX * GY), x, y, i;
    for (i = 0; i < f.length; i++) f[i] = d[i * 4 + 3] > 127 ? 1e4 : 0;
    function rel(i, j, k) { if (f[j] + k < f[i]) f[i] = f[j] + k; }
    for (y = 1; y < GY; y++) for (x = 1; x < GX - 1; x++) { i = y * GX + x; rel(i, i - 1, 1); rel(i, i - GX, 1); rel(i, i - GX - 1, 1.41); rel(i, i - GX + 1, 1.41); }
    for (y = GY - 2; y >= 0; y--) for (x = GX - 2; x > 0; x--) { i = y * GX + x; rel(i, i + 1, 1); rel(i, i + GX, 1); rel(i, i + GX + 1, 1.41); rel(i, i + GX - 1, 1.41); }
    return f;
  })();
  function amostra(vx, vy) {
    var x = Math.max(0, Math.min(GX - 1.001, vx / VW * GX - .5)), y = Math.max(0, Math.min(GY - 1.001, vy / VH * GY - .5));
    var x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0;
    var a = campo[y0 * GX + x0], b = campo[y0 * GX + x0 + 1], c = campo[(y0 + 1) * GX + x0], d = campo[(y0 + 1) * GX + x0 + 1];
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
  }
  function altura(vx, vy, lado) {
    var d = Math.min(amostra(vx, vy) / 17, 1);
    var z = .44 * Math.sqrt(Math.max(0, d * (2 - d)));
    var corpo = Math.max(0, 1 - Math.pow((vx - 300) / 170, 2));
    z += .16 * corpo * d * Math.exp(-Math.pow((vy - 230) / 200, 2));           // peito
    var dobra = Math.sin(vx * .045 + vy * .018 * lado) * Math.sin(vy * .021 + 1.3 * lado);
    z += dobra * .045 * d * Math.min(1, Math.max(0, (vy - 220) / 200));        // caimento
    z += .035 * d * Math.sin((vx - 300) * .09 + vy * .05) * Math.exp(-Math.pow((Math.abs(vx - 300) - 150) / 40, 2)) * Math.exp(-Math.pow((vy - 240) / 80, 2));
    return z;
  }
  function mundo(vx, vy) { return [(vx - 300) / 100, (336 - vy) / 100]; }

  function geometriaFace(lado) {
    var g = new T.PlaneGeometry(VW / 100, VH / 100, 96, 104);
    var p = g.attributes.position, uv = g.attributes.uv, i;
    for (i = 0; i < p.count; i++) {
      var u = uv.getX(i), v = uv.getY(i);
      var vx = u * VW, vy = (1 - v) * VH;
      var m = mundo(vx, vy);
      p.setXYZ(i, m[0], m[1], altura(vx, vy, lado) * lado);
      if (lado < 0) uv.setX(i, 1 - u); // as costas são lidas por trás
    }
    if (lado < 0) { var idx = g.index.array; for (i = 0; i < idx.length; i += 3) { var t = idx[i]; idx[i] = idx[i + 2]; idx[i + 2] = t; } }
    g.computeVertexNormals();
    return g;
  }
  // separa a face em corpo e mangas sem duplicar vértices nem texturas
  function dividir(geo) {
    var p = geo.attributes.position, idx = geo.index.array, partes = { corpo: [], mangaE: [], mangaD: [] }, i, k;
    for (i = 0; i < idx.length; i += 3) {
      var x = (p.getX(idx[i]) + p.getX(idx[i + 1]) + p.getX(idx[i + 2])) / 3;
      partes[x < -1.665 ? "mangaE" : x > 1.665 ? "mangaD" : "corpo"].push(idx[i], idx[i + 1], idx[i + 2]);
    }
    var res = {};
    for (k in partes) {
      var g = new T.BufferGeometry();
      ["position", "normal", "uv"].forEach(function (n) { g.setAttribute(n, geo.attributes[n]); });
      g.setIndex(partes[k]);
      res[k] = g;
    }
    return res;
  }
  var GEO_F = dividir(geometriaFace(1)), GEO_C = dividir(geometriaFace(-1));

  var trama = (function () {
    var c = tela(256, 256), g = c.getContext("2d"), d = g.createImageData(256, 256), i;
    for (i = 0; i < d.data.length; i += 4) {
      var x = (i / 4) % 256, y = (i / 4 / 256) | 0;
      var v = 128 + ((x % 3 === 0) ? 34 : 0) + ((y % 4 === 0) ? -26 : 0) + (Math.random() * 44 - 22);
      d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255;
    }
    g.putImageData(d, 0, 0);
    var t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(5, 5); return t;
  })();

  /* ---------- Imagens ---------- */
  var cache = {};
  function carregar(src) {
    if (!cache[src]) cache[src] = new Promise(function (ok) {
      var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { ok(null); }; i.src = src;
    });
    return cache[src];
  }

  /* ---------- Textura de cada face ---------- */
  function pintarBase(g, esp, costas) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, TW, TH);
    g.setTransform(ESC, 0, 0, ESC, 0, 0);
    var forma = costas ? COSTAS : FRENTE;
    g.save(); g.clip(forma);
    g.fillStyle = esp.cor; g.fillRect(0, 0, VW, VH);
    var total = costas ? esp.totalCostas : esp.totalFrente;
    if (total) {
      var rx = 134, ry = 30, rw = 332, rh = 604, r = Math.max(rw / total.width, rh / total.height);
      g.save(); g.beginPath(); g.rect(rx, ry, rw, rh); g.clip();
      g.drawImage(total, rx + (rw - total.width * r) / 2, ry + (rh - total.height * r) / 2, total.width * r, total.height * r);
      g.restore();
    }
    var luz = g.createLinearGradient(0, 0, VW, 0);
    luz.addColorStop(0, "rgba(0,0,0,.25)"); luz.addColorStop(.28, "rgba(0,0,0,0)"); luz.addColorStop(.72, "rgba(0,0,0,0)"); luz.addColorStop(1, "rgba(0,0,0,.25)");
    g.fillStyle = luz; g.fillRect(0, 0, VW, VH);
    g.restore();
    // costuras
    g.strokeStyle = esp.linha || "rgba(255,255,255,.16)"; g.lineWidth = 1.3; g.setLineDash([4, 4]);
    g.stroke(new Path2D("M140 600C246 616 354 616 460 600M140 607C246 623 354 623 460 607M99 249L24 213M501 249L576 213"));
    g.setLineDash([]); g.strokeStyle = "rgba(0,0,0,.35)"; g.lineWidth = 2;
    g.stroke(new Path2D("M130 72C124 120 130 175 134 214M470 72C476 120 470 175 466 214"));
  }
  function pintarEstampa(g, img, cx, y, w) {
    if (!img) return;
    var h = w * img.height / img.width;
    g.drawImage(img, cx - w / 2, y, w, h);
  }
  function textura(c) {
    var t = new T.CanvasTexture(c);
    t.encoding = T.sRGBEncoding; t.anisotropy = 8;
    return t;
  }
  function material(mapa) {
    return new T.MeshStandardMaterial({ map: mapa, roughness: .86, metalness: .02, bumpMap: trama, bumpScale: .012, alphaTest: .45, side: T.DoubleSide });
  }

  function gola(cor) {
    var grupo = new T.Group(), mat = new T.MeshStandardMaterial({ color: new T.Color(cor).convertSRGBToLinear().multiplyScalar(1.25), roughness: .9, bumpMap: trama, bumpScale: .02 });
    function arco(prof, lado) {
      var pts = [], i;
      for (i = 0; i <= 24; i++) {
        var t = i / 24, u = 1 - t;
        var vx = u * u * u * 214 + 3 * u * u * t * 236 + 3 * u * t * t * 364 + t * t * t * 386;
        var vy = u * u * u * 34 + 3 * u * u * t * prof + 3 * u * t * t * prof + t * t * t * 34;
        var m = mundo(vx, vy + 2);
        pts.push(new T.Vector3(m[0], m[1], altura(vx, vy + 3, lado) * lado));
      }
      return new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 60, .05, 8, false), mat);
    }
    grupo.add(arco(92, 1), arco(62, -1));
    return grupo;
  }

  function criarCamiseta(esp) {
    var grupo = new T.Group(), pecas = {};
    var baseF = tela(TW, TH), baseC = tela(TW, TH);
    pintarBase(baseF.getContext("2d"), esp, false);
    pintarBase(baseC.getContext("2d"), esp, true);
    (esp.frente || []).forEach(function (e) { pintarEstampa(baseF.getContext("2d"), e.img, e.cx, e.y, e.w); });
    (esp.costas || []).forEach(function (e) { pintarEstampa(baseC.getContext("2d"), e.img, e.cx, e.y, e.w); });
    var texF = textura(baseF), telaC = tela(TW, TH);
    telaC.getContext("2d").drawImage(baseC, 0, 0);
    var texC = textura(telaC), matF = material(texF), matC = material(texC), mats = [matF, matC];
    ["corpo", "mangaE", "mangaD"].forEach(function (nome) {
      var g = new T.Group();
      g.add(new T.Mesh(GEO_F[nome], matF), new T.Mesh(GEO_C[nome], matC));
      pecas[nome] = g; grupo.add(g);
    });
    pecas.gola = gola(esp.cor); grupo.add(pecas.gola);
    return {
      grupo: grupo, pecas: pecas, materiais: mats,
      redesenharCostas: function (desenhar) {
        var g = telaC.getContext("2d");
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, TW, TH); g.drawImage(baseC, 0, 0);
        g.setTransform(ESC, 0, 0, ESC, 0, 0);
        g.save(); g.clip(COSTAS); desenhar(g); g.restore();
        texC.needsUpdate = true;
      }
    };
  }

  /* ---------- Cena ---------- */
  function criarCena(container) {
    var renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.domElement.setAttribute("aria-hidden", "true");
    container.appendChild(renderer.domElement);
    var cena = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, .1, 100);
    cena.add(new T.HemisphereLight(0xbfd0f5, 0x0a1224, .72));
    var chave = new T.DirectionalLight(0xffffff, .78); chave.position.set(3, 4, 6); cena.add(chave);
    var ouro = new T.DirectionalLight(0xf0c970, 1.05); ouro.position.set(-6, 2, -2); cena.add(ouro);
    var azul = new T.DirectionalLight(0x4f78d8, .85); azul.position.set(6, -1, -3); cena.add(azul);
    var obj = { renderer: renderer, cena: cena, camera: camera, visivel: true, ajuste: null };
    function tamanho() {
      var w = container.clientWidth, h = container.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
      if (obj.ajuste) obj.ajuste(camera);
    }
    obj.tamanho = tamanho;
    if (window.ResizeObserver) new ResizeObserver(tamanho).observe(container); else window.addEventListener("resize", tamanho);
    if (window.IntersectionObserver) new IntersectionObserver(function (e) { obj.visivel = e[0].isIntersecting; }).observe(container);
    return obj;
  }
  function distancia(camera, alt, larg) {
    var t = Math.tan(camera.fov * Math.PI / 360);
    return Math.max(alt / 2 / t, larg / 2 / (t * camera.aspect));
  }
  function sair(t) { return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t); }
  function limitar(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function suave(v) { v = limitar(v); return v * v * (3 - 2 * v); }

  /* =========================================================
     VITRINE (portfólio)
     ========================================================= */
  var E = "img/estampas/";
  var PECAS = [
    { id: "dont-stop", cat: "marca", nome: "Don't Stop · Rompendo Limites", info: "Marca cristã · Silk 3 cores", cor: "#121316",
      frente: [["dontstop-frente.png", 300, 178, 214]], silk: true },
    { id: "frutos-da-graca", cat: "igreja", nome: "Frutos da Graça", info: "Graça Kids · Sublimação total", cor: "#317A3A",
      totalFrente: "frutos-frente.jpg", totalCostas: "frutos-costas.jpg" },
    { id: "terceirao-tubarao", cat: "terceirao", nome: "Terceirão 2025", info: "Turma de formatura", cor: "#0C0D10",
      frente: [["tubarao-frente.png", 374, 162, 74]], costas: [["tubarao-costas.png", 300, 122, 232]] },
    { id: "a-resposta", cat: "igreja", nome: "A Resposta", info: "Jovens que Vencem RS", cor: "#221F20",
      frente: [["resposta-frente.png", 300, 185, 164]], costas: [["resposta-costas.png", 300, 124, 186]] },
    { id: "stihl-dourado", cat: "empresa", nome: "STIHL Dourado", info: "Empresa · Uniforme", cor: "#17181A",
      frente: [["stihl-frente.png", 372, 168, 92], ["stihl-swoosh.png", 225, 386, 196]] },
    { id: "a-cura", cat: "igreja", nome: "A Cura", info: "Jovens que Vencem", cor: "#0F1A60",
      frente: [["cura-frente.png", 300, 142, 192]], costas: [["cura-costas.png", 300, 88, 62]] },
    { id: "terceirao-panico", cat: "terceirao", nome: "Terceirão em Pânico", info: "Turma de formatura", cor: "#0C0D10",
      frente: [["panico-frente.png", 374, 155, 68]], costas: [["panico-costas.png", 300, 108, 188]] },
    { id: "jovens-que-vencem", cat: "igreja", nome: "Jovens que Vencem", info: "Rio Grande do Sul", cor: "#1B1C1F",
      frente: [["vencem-frente.png", 300, 165, 186]], costas: [["vencem-costas.png", 300, 86, 62]] }
  ];

  if (vitrineEl) (function () {
    var cena = criarCena(vitrineEl);
    cena.ajuste = function (cam) { cam.position.set(0, .35, distancia(cam, 7.4, 6.2) + 2.4); cam.lookAt(0, 0, 2.4); };
    cena.tamanho();
    var anel = new T.Group(); cena.cena.add(anel);

    // pedestal: aros dourados sob a camiseta em destaque
    var aroMat = new T.MeshBasicMaterial({ color: 0xd3b064, transparent: true, opacity: .55 });
    [[2.3, .012], [3.0, .006]].forEach(function (a) {
      var aro = new T.Mesh(new T.TorusGeometry(a[0], a[1], 8, 120), aroMat);
      aro.rotation.x = Math.PI / 2; aro.position.set(0, -3.25, 2.4); cena.cena.add(aro);
    });

    var itens = [], lista = PECAS.map(function (_, i) { return i; }), pos = 0, posSuave = 0;
    var giro = 0, giroSuave = 0, arrastando = false, ultimoX = 0, mexeu = false, ultimaInteracao = 0;

    function montar(i) {
      var d = PECAS[i];
      var fontes = [];
      (d.frente || []).forEach(function (e) { fontes.push(carregar(E + e[0])); });
      (d.costas || []).forEach(function (e) { fontes.push(carregar(E + e[0])); });
      if (d.totalFrente) fontes.push(carregar(E + d.totalFrente), carregar(E + d.totalCostas));
      if (d.silk) fontes.push(carregar("img/layers/tela-laranja.png"), carregar("img/layers/tela-amarelo.png"), carregar("img/layers/tela-branco.png"));
      return Promise.all(fontes).then(function (im) {
        var n = 0;
        function mapa(e) { return { img: im[n++], cx: e[1], y: e[2], w: e[3] }; }
        var esp = { cor: d.cor, frente: (d.frente || []).map(mapa), costas: (d.costas || []).map(mapa) };
        if (d.totalFrente) { esp.totalFrente = im[n++]; esp.totalCostas = im[n++]; }
        var c = criarCamiseta(esp);
        if (d.silk) {
          var camadas = im.slice(n, n + 3);
          c.redesenharCostas(function (g) {
            // junta as três telas e apaga as marcas de registro do fotolito
            var t = tela(900, 1127), tg = t.getContext("2d");
            camadas.forEach(function (img) { tg.drawImage(img, 0, 0, 900, 1127); });
            tg.clearRect(60, 40, 215, 84); tg.clearRect(745, 40, 100, 84); tg.clearRect(405, 1025, 90, 90);
            g.drawImage(t, 193, 108, 214, 268);
          });
        }
        itens[i] = c; anel.add(c.grupo);
      });
    }

    var nomeEl = document.getElementById("peca-nome");
    var infoEl = document.getElementById("peca-info");
    var ctaEl = document.getElementById("peca-cta");
    var arteEl = document.getElementById("peca-arte");
    var minis = Array.prototype.slice.call(document.querySelectorAll(".mini"));
    var ativaAtual = -1;
    function indiceAtivo() { var n = lista.length; return lista[((Math.round(pos) % n) + n) % n]; }
    function legenda() {
      var i = indiceAtivo(); if (i === ativaAtual) return; ativaAtual = i;
      var d = PECAS[i];
      nomeEl.textContent = d.nome; infoEl.textContent = d.info;
      if (ctaEl && window.AdvanceWhats) ctaEl.href = window.AdvanceWhats("Olá, Advance! Vi a camiseta \"" + d.nome + "\" no site e quero uma nesse estilo.");
      if (arteEl) { arteEl.setAttribute("data-ampliar", "img/escuro/" + d.id + ".jpg"); arteEl.setAttribute("data-legenda", d.nome + " — " + d.info); }
      minis.forEach(function (m) { m.setAttribute("aria-current", +m.getAttribute("data-i") === i ? "true" : "false"); });
    }
    function girarPara(passos) { pos = Math.round(pos) + passos; giro = Math.round(giro / (Math.PI * 2)) * Math.PI * 2; ultimaInteracao = performance.now(); legenda(); }
    function irPara(i) {
      var k = lista.indexOf(i); if (k < 0) return;
      var n = lista.length, atual = ((Math.round(pos) % n) + n) % n, d = k - atual;
      if (d > n / 2) d -= n; if (d < -n / 2) d += n;
      girarPara(d);
    }

    document.getElementById("peca-anterior").addEventListener("click", function () { girarPara(-1); });
    document.getElementById("peca-proxima").addEventListener("click", function () { girarPara(1); });
    document.getElementById("peca-virar").addEventListener("click", function () {
      giro = (Math.round(giro / Math.PI) + 1) * Math.PI; ultimaInteracao = performance.now();
    });
    minis.forEach(function (m) { m.addEventListener("click", function () { irPara(+m.getAttribute("data-i")); }); });
    vitrineEl.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { e.preventDefault(); girarPara(1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); girarPara(-1); }
      if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); giro += e.key === "ArrowUp" ? Math.PI : -Math.PI; ultimaInteracao = performance.now(); }
    });
    vitrineEl.addEventListener("pointerdown", function (e) {
      arrastando = true; mexeu = false; ultimoX = e.clientX; vitrineEl.setPointerCapture(e.pointerId); vitrineEl.classList.add("is-girando");
    });
    vitrineEl.addEventListener("pointermove", function (e) {
      if (!arrastando) return;
      var dx = e.clientX - ultimoX; ultimoX = e.clientX;
      if (Math.abs(dx) > 1) mexeu = true;
      giro += dx * .012; ultimaInteracao = performance.now();
    });
    function soltar(e) {
      if (!arrastando) return;
      arrastando = false; vitrineEl.classList.remove("is-girando");
      if (!mexeu && e.type === "pointerup") {
        var r = vitrineEl.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
        if (x < .26) girarPara(-1); else if (x > .74) girarPara(1);
      }
    }
    vitrineEl.addEventListener("pointerup", soltar);
    vitrineEl.addEventListener("pointercancel", soltar);

    window.AdvanceVitrine = {
      filtrar: function (cat) {
        var nova = [];
        PECAS.forEach(function (d, i) { if (cat === "todos" || d.cat === cat) nova.push(i); });
        lista = nova; pos = 0; posSuave = -.6; giro = 0; ativaAtual = -1;
        minis.forEach(function (m) { m.parentNode.hidden = nova.indexOf(+m.getAttribute("data-i")) < 0; });
        legenda();
      }
    };

    // monta uma de cada vez para não travar a página
    var carregado = false;
    function carregarTudo() {
      if (carregado) return; carregado = true;
      PECAS.reduce(function (p, _, i) {
        return p.then(function () { return montar(i); }).then(function () { return new Promise(function (ok) { setTimeout(ok, 60); }); });
      }, Promise.resolve());
      vitrineEl.classList.add("is-pronto");
      requestAnimationFrame(quadro);
    }
    if (window.IntersectionObserver) {
      var obs = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { carregarTudo(); obs.disconnect(); } }, { rootMargin: "900px" });
      obs.observe(vitrineEl);
    } else carregarTudo();
    legenda();

    function quadro(agora) {
      requestAnimationFrame(quadro);
      if (!cena.visivel || document.hidden) return;
      posSuave += (pos - posSuave) * (reduzir ? 1 : .09);
      giroSuave += (giro - giroSuave) * (reduzir ? 1 : .14);
      var n = lista.length, ativo = indiceAtivo();
      var passo = Math.PI * 2 / Math.max(n, 5), raio = 6.2;
      itens.forEach(function (c, i) {
        if (!c) return;
        var k = lista.indexOf(i);
        if (k < 0) { c.grupo.visible = false; return; }
        var rel = k - posSuave; rel = ((rel % n) + n) % n; if (rel > n / 2) rel -= n;
        var ang = rel * passo, perto = limitar(1 - Math.abs(rel));
        c.grupo.visible = Math.abs(ang) < 2.4;
        c.grupo.position.set(Math.sin(ang) * raio, (reduzir ? 0 : Math.sin(agora / 900 + i) * .05) * perto, Math.cos(ang) * raio - raio + 2.4);
        var s = .62 + .38 * perto; c.grupo.scale.set(s, s, s);
        var parado = i === ativo && !arrastando && agora - ultimaInteracao > 3500 && !reduzir;
        c.grupo.rotation.y = i === ativo ? giroSuave + (parado ? Math.sin(agora / 1400) * .45 : 0) : ang * .4;
        var brilho = .3 + .7 * perto;
        c.materiais.forEach(function (m) { m.color.setScalar(brilho); });
        c.pecas.gola.visible = Math.abs(rel) < 1.6;
      });
      cena.renderer.render(cena.cena, cena.camera);
    }
  })();
})();

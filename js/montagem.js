/* Advance · montagem da camiseta com vento
   A foto real das camisetas vira um tecido: dobras com luz e sombra, ondulação de vento
   e estampa que acompanha as dobras. A rolagem une frente, costas e estampa.
   Quando termina, o desenho para: uma imagem estática, como num mockup. */
(function () {
  "use strict";
  var caixa = document.getElementById("montagem");
  if (!caixa) return;
  var palco = document.getElementById("palco");
  var canvas = document.createElement("canvas");
  canvas.className = "montagem__tela";
  canvas.setAttribute("aria-hidden", "true");
  var gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true });
  // abrindo o arquivo direto do disco, o navegador bloqueia as texturas: fica a imagem parada
  if (!gl || location.protocol === "file:") return;
  var reduzir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var DOBRAS = [
    // ponto inicial, ponto final, largura, altura  (coordenadas da foto: 0,0 no alto à esquerda)
    ".285,.43,.63,.73,.030, .95", ".270,.46,.44,.92,.036,-.85", ".725,.41,.54,.67,.026, .75",
    ".34,.24,.70,.55,.055,-.45",  ".60,.52,.73,.99,.040, .95",  ".40,.62,.33,.99,.030, .65",
    ".24,.66,.77,.75,.026, .55",  ".29,.81,.75,.87,.024,-.65",  ".05,.39,.25,.29,.022, .75",
    ".95,.38,.76,.29,.022,-.75",  ".29,.21,.47,.35,.020, .45",  ".52,.74,.62,.99,.022,-.55"
  ].map(function (d) { var n = d.split(",").map(Number); return "h += ruga(p, vec2(" + n[0].toFixed(3) + "," + n[1].toFixed(3) + "), vec2(" + n[2].toFixed(3) + "," + n[3].toFixed(3) + "), " + n[4].toFixed(3) + ", " + n[5].toFixed(3) + ");"; }).join("\n");

  var COMUM = [
    "uniform float uFase; uniform float uVento;",
    "float ruga(vec2 p, vec2 a, vec2 b, float w, float amp){",
    "  vec2 ab=b-a; float t=clamp(dot(p-a,ab)/dot(ab,ab),0.,1.);",
    "  float d=length(p-a-ab*t)/w; return amp*exp(-d*d)*(.35+.65*sin(3.14159*clamp(t*.9+.05,0.,1.)));",
    "}",
    "float relevo(vec2 p){",
    "  float h=0.;",
    DOBRAS,
    "  h *= smoothstep(.17,.34,p.y);",
    "  h += .34*sin(p.x*10.+p.y*7.-uFase*2.)*smoothstep(.42,1.,p.y);",
    "  h += .20*sin(p.x*19.-p.y*9.+uFase*3.)*smoothstep(.68,1.,p.y);",
    "  return h*uVento;",
    "}"
  ].join("\n");

  var VERT = [
    "precision highp float;",
    "attribute vec2 aUv;",
    "uniform vec2 uPos; uniform vec2 uVista; uniform float uEsc; uniform float uGiro; uniform float uIncl; uniform float uAlt;",
    "uniform vec2 uPeca; uniform vec2 uEstampaCentro; uniform float uEstampaEsc;",
    "varying vec2 vUv;",
    COMUM,
    "void main(){",
    "  vUv=aUv; vec2 q=aUv;",
    "  float preso=smoothstep(.19,.46,q.y); float baixo=max(q.y-.2,0.);",
    "  float lado=smoothstep(.2,.46,abs(q.x-.5));",
    "  float h=relevo(q);",
    "  vec3 p=vec3(q.x-.5, (.5-q.y)*uAlt, h*.030);",
    "  p.x += uVento*(preso*baixo*baixo*.115 + preso*.016*sin(q.y*9.-uFase*2.) + h*.007);",
    "  p.y += uVento*lado*preso*(.030+.010*sin(uFase*2.));",
    "  p.y += uVento*smoothstep(.72,1.,q.y)*.026*sin(q.x*10.5+uFase*2.);",
    "  p.z += uVento*baixo*baixo*.22*sin((q.x-.1)*3.6);",
    // estampa voando: ampliada em torno do próprio centro
    "  vec2 c=vec2(uEstampaCentro.x-.5, (.5-uEstampaCentro.y)*uAlt);",
    "  p.xy = c + (p.xy-c)*uEstampaEsc;",
    "  p.xy += uPeca;",
    "  float cg=cos(uGiro), sg=sin(uGiro); p=vec3(p.x*cg+p.z*sg, p.y, -p.x*sg+p.z*cg);",
    "  float ci=cos(uIncl), si=sin(uIncl); p.xy=vec2(p.x*ci-p.y*si, p.x*si+p.y*ci);",
    "  p*=uEsc; p.xy+=uPos;",
    "  float f=3.2/(3.2-p.z);",
    "  gl_Position=vec4(p.x*f/(uVista.x*.5), p.y*f/(uVista.y*.5), 0., 1.);",
    "}"
  ].join("\n");

  var FRAG = [
    "precision highp float;",
    "varying vec2 vUv;",
    "uniform sampler2D uTex; uniform int uModo; uniform vec4 uCorte; uniform vec4 uArea;",
    "uniform float uOpac; uniform float uCostura; uniform float uBrilho;",
    COMUM,
    "void main(){",
    "  vec2 q=vUv;",
    "  if(q.x<uCorte.x||q.y<uCorte.y||q.x>uCorte.z||q.y>uCorte.w) discard;",
    // sombra projetada: alfa borrado
    "  if(uModo==2){",
    "    float a=0.; for(int i=0;i<12;i++){ float an=float(i)*.5236; vec2 o=vec2(cos(an),sin(an)); a+=texture2D(uTex,q+o*.016,2.).a+texture2D(uTex,q+o*.034,3.).a; }",
    "    a/=24.; gl_FragColor=vec4(0.,0.,0.,a*.55*uOpac); return;",
    "  }",
    "  float e=.004;",
    "  vec2 g=vec2(relevo(q+vec2(e,0.))-relevo(q-vec2(e,0.)), relevo(q+vec2(0.,e))-relevo(q-vec2(0.,e)))/(2.*e);",
    "  vec4 t=texture2D(uTex, q+g*.00022);",
    "  float a=t.a; if(q.y>.2) a=smoothstep(.45,.92,a);",
    "  vec3 cor=t.rgb;",
    "  if(uModo==1){",
    "    float dentro=step(uArea.x,q.x)*step(uArea.y,q.y)*step(q.x,uArea.z)*step(q.y,uArea.w);",
    "    a*=dentro*smoothstep(.07,.17,max(cor.r,max(cor.g,cor.b)));",
    "  }",
    "  if(a<.01) discard;",
    "  vec3 n=normalize(vec3(-g.x*.034, g.y*.034, 1.));",
    "  vec3 L=normalize(vec3(-.6,.55,.55)); vec3 R=normalize(vec3(.85,.05,.45));",
    "  float luz=dot(n,L)-L.z; float aro=max(dot(n,R)-R.z,0.);",
    "  float claro=smoothstep(.12,.5,dot(cor,vec3(.33)));",
    // tecido escuro: a dobra aparece pelo reflexo; tinta clara: pela sombra
    "  vec3 tecido=cor*(1.+min(luz,0.)*.9) + vec3(.150,.172,.230)*max(luz,0.) + vec3(.085,.100,.150)*pow(max(luz+.12,0.),3.) + vec3(.20,.15,.06)*aro*.55;",
    "  vec3 tinta=cor*(1.+luz*.52);",
    "  cor=mix(tecido,tinta,claro);",
    "  cor*=1.-clamp(-relevo(q),0.,1.)*.22;",
    // costura dourada nas bordas de corte enquanto as peças estão separadas
    "  float borda=min(abs(q.x-uCorte.x), abs(q.x-uCorte.z));",
    "  if(uCorte.x<=0.) borda=abs(q.x-uCorte.z); if(uCorte.z>=1.) borda=abs(q.x-uCorte.x); if(uCorte.x<=0.&&uCorte.z>=1.) borda=1.;",
    "  cor=mix(cor, vec3(.96,.84,.52), (1.-smoothstep(.002,.007,borda))*uCostura);",
    "  cor+=vec3(.62,.48,.20)*uBrilho*(uModo==1?1.:.35);",
    "  a*=uOpac;",
    "  gl_FragColor=vec4(cor*a, a);",
    "}"
  ].join("\n");

  function compilar(tipo, src) {
    var s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return null; }
    return s;
  }
  var vs = compilar(gl.VERTEX_SHADER, VERT), fs = compilar(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return;
  var prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(prog)); return; }
  gl.useProgram(prog);

  var U = {};
  ["uFase", "uVento", "uPos", "uVista", "uEsc", "uGiro", "uIncl", "uAlt", "uPeca", "uEstampaCentro", "uEstampaEsc",
    "uTex", "uModo", "uCorte", "uArea", "uOpac", "uCostura", "uBrilho"].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });

  // malha
  var NX = 90, NY = 100, uv = [], idx = [], x, y;
  for (y = 0; y <= NY; y++) for (x = 0; x <= NX; x++) uv.push(x / NX, y / NY);
  for (y = 0; y < NY; y++) for (x = 0; x < NX; x++) {
    var i = y * (NX + 1) + x;
    idx.push(i, i + NX + 1, i + 1, i + 1, i + NX + 1, i + NX + 2);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uv), gl.STATIC_DRAW);
  var aUv = gl.getAttribLocation(prog, "aUv");
  gl.enableVertexAttribArray(aUv);
  gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  function textura(nome) {
    return new Promise(function (ok, erro) {
      var img = new Image();
      img.onload = function () {
        var c = document.createElement("canvas"); c.width = c.height = 1024;
        c.getContext("2d").drawImage(img, 0, 0, 1024, 1024);
        var t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        ok(t);
      };
      img.onerror = erro;
      img.src = "img/hero/" + nome + ".png";
    });
  }

  // composição final, como no mockup: costas à frente, frente um pouco atrás
  var PECAS = [
    { nome: "frente", alt: 1.124, esc: .90, pos: [.43, .075], giro: -.42, incl: -.065, fase: 2.3,
      area: [.33, .335, .71, .462], de: [.40, .10], giroDe: -.80, voo: [-.64, .30] },
    { nome: "costas", alt: 1.109, esc: 1.0, pos: [-.34, -.055], giro: .34, incl: .055, fase: .6,
      area: [.29, .20, .71, .565], de: [-.40, -.08], giroDe: .80, voo: [.66, -.20] }
  ];
  // [corte u0, u1, deslocamento x, y, inclinação do atraso]
  var PARTES = [
    { u0: 0, u1: .2235, dx: -.20, dy: .05, atraso: .10 },
    { u0: .7765, u1: 1, dx: .20, dy: .05, atraso: .16 },
    { u0: .2225, u1: .7775, dx: 0, dy: -.10, atraso: 0 }
  ];

  function lim(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function faixa(p, a, b) { var t = lim((p - a) / (b - a)); return t * t * (3 - 2 * t); }
  function mix(a, b, t) { return a + (b - a) * t; }

  var alvo = reduzir ? 1 : 0, atual = alvo, tempo = 0, anterior = 0, rodando = false, pronto = false, visivel = true, parado = false;
  var marcas = palco ? palco.querySelectorAll("[data-etapa]") : [];

  function desenhar(p) {
    var l = canvas.width, a = canvas.height;
    gl.viewport(0, 0, l, a);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    // a vista abre no começo (peças espalhadas) e fecha na composição final
    var zoom = 1 + .36 * (1 - faixa(p, 0, .55));
    var larg = 1.84 * zoom, alt = 1.30 * zoom;
    if (l / a > larg / alt) larg = alt * l / a; else alt = larg * a / l;
    gl.uniform2f(U.uVista, larg, alt);
    var assenta = faixa(p, .78, 1);

    PECAS.forEach(function (c, n) {
      var chega = faixa(p, n ? .02 : .08, n ? .50 : .56);
      var estampa = faixa(p, n ? .52 : .60, n ? .80 : .88);
      var fase = c.fase + Math.sin(tempo * 1.25 + n * 1.7) * 1.35 * (1 - assenta);
      var vento = 1 + .35 * (1 - assenta);
      var pos = [c.pos[0] + c.de[0] * (1 - chega), c.pos[1] + c.de[1] * (1 - chega) + Math.sin(tempo * .9 + n * 2) * .018 * (1 - assenta)];
      var giro = mix(c.giroDe, c.giro, chega) + Math.sin(tempo * .7 + n) * .06 * (1 - assenta);
      var incl = mix(c.incl * 3.2, c.incl, chega);
      var completa = estampa >= 1;
      var tex = c.t[completa ? 1 : 0];
      var pouso = Math.max(0, 1 - Math.abs(estampa - .92) / .08) * (completa ? 0 : 1);

      gl.uniform1f(U.uAlt, c.alt);
      gl.uniform1f(U.uFase, fase);
      gl.uniform1f(U.uVento, vento);
      gl.uniform1f(U.uEsc, c.esc);
      gl.uniform1f(U.uGiro, giro);
      gl.uniform1f(U.uIncl, incl);
      gl.uniform2f(U.uEstampaCentro, .5, .5);
      gl.uniform1f(U.uEstampaEsc, 1);
      gl.uniform4fv(U.uArea, c.area);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(U.uTex, 0);

      // sombra
      gl.uniform1i(U.uModo, 2);
      gl.uniform1f(U.uOpac, faixa(p, .3, .62));
      gl.uniform4f(U.uCorte, 0, 0, 1, 1);
      gl.uniform2f(U.uPos, pos[0] + .075, pos[1] - .060);
      gl.uniform2f(U.uPeca, 0, 0);
      gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);

      // corpo e mangas
      gl.uniform1i(U.uModo, 0);
      gl.uniform1f(U.uOpac, 1);
      gl.uniform2f(U.uPos, pos[0], pos[1]);
      var juntas = PARTES.map(function (m) { return faixa(p, .06 + m.atraso, .46 + m.atraso); });
      if (juntas.every(function (j) { return j >= 1; })) {
        gl.uniform4f(U.uCorte, 0, 0, 1, 1);
        gl.uniform2f(U.uPeca, 0, 0);
        gl.uniform1f(U.uCostura, 0);
        gl.uniform1f(U.uBrilho, pouso * .5);
        gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
      } else {
        PARTES.forEach(function (m, k) {
          var s = 1 - juntas[k];
          gl.uniform4f(U.uCorte, m.u0, 0, m.u1, 1);
          gl.uniform2f(U.uPeca, m.dx * s, m.dy * s);
          gl.uniform1f(U.uCostura, Math.min(1, s * 2.5));
          gl.uniform1f(U.uBrilho, 0);
          gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
        });
      }

      // estampa chegando por cima
      if (!completa) {
        var s = 1 - estampa;
        gl.bindTexture(gl.TEXTURE_2D, c.t[1]);
        gl.uniform1i(U.uModo, 1);
        gl.uniform4f(U.uCorte, 0, 0, 1, 1);
        gl.uniform1f(U.uCostura, 0);
        gl.uniform2f(U.uEstampaCentro, (c.area[0] + c.area[2]) / 2, (c.area[1] + c.area[3]) / 2);
        gl.uniform1f(U.uEstampaEsc, 1 + .55 * s);
        gl.uniform2f(U.uPeca, c.voo[0] * s, c.voo[1] * s);
        gl.uniform1f(U.uOpac, .88 + .12 * estampa);
        gl.uniform1f(U.uBrilho, .28 * Math.min(1, s * 3) * (1 - s) + pouso);
        gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
      }
    });
  }

  function estado(p) {
    var completa = p >= .999;
    caixa.style.setProperty("--p", p.toFixed(3));
    caixa.classList.toggle("is-completa", completa);
    if (palco) palco.classList.toggle("is-completa", completa);
    var limites = [.50, .56, .86];
    for (var i = 0; i < marcas.length; i++) marcas[i].classList.toggle("is-ok", p >= limites[i]);
  }

  function ajustar() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var l = Math.round(canvas.clientWidth * dpr), a = Math.round(canvas.clientHeight * dpr);
    if (l && a && (canvas.width !== l || canvas.height !== a)) { canvas.width = l; canvas.height = a; }
  }

  function quadro(agora) {
    if (!rodando) return;
    var dt = Math.min(.05, anterior ? (agora - anterior) / 1000 : .016);
    anterior = agora;
    atual += (alvo - atual) * Math.min(1, dt * 9);
    if (Math.abs(alvo - atual) < .0015) atual = alvo;
    var terminou = atual >= .999 && alvo >= .999;
    if (terminou) atual = 1; else tempo += dt;
    ajustar();
    desenhar(atual);
    estado(atual);
    // pronta: a imagem fica parada e o computador descansa
    if (terminou || !visivel || document.hidden) { rodando = false; parado = terminou; return; }
    requestAnimationFrame(quadro);
  }
  function acordar() {
    if (!pronto || rodando) return;
    rodando = true; parado = false; anterior = 0;
    requestAnimationFrame(quadro);
  }

  Promise.all([textura("frente-lisa"), textura("frente"), textura("costas-lisa"), textura("costas")]).then(function (t) {
    PECAS[0].t = [t[0], t[1]];
    PECAS[1].t = [t[2], t[3]];
    caixa.appendChild(canvas);
    caixa.classList.add("com-gl");
    if (palco) palco.classList.add("com-gl");
    pronto = true;
    ajustar(); desenhar(atual); estado(atual);
    acordar();
    if (window.ResizeObserver) new ResizeObserver(function () { if (!pronto) return; ajustar(); desenhar(atual); }).observe(canvas);
    if (window.IntersectionObserver) new IntersectionObserver(function (e) { visivel = e[0].isIntersecting; if (visivel && !parado) acordar(); }).observe(caixa);
    document.addEventListener("visibilitychange", function () { if (!document.hidden && !parado) acordar(); });
    if (window.ScrollTrigger) window.ScrollTrigger.refresh();
  }).catch(function () { /* sem texturas, fica a imagem parada */ });

  canvas.addEventListener("webglcontextlost", function () { rodando = false; pronto = false; caixa.classList.remove("com-gl"); });

  window.AdvanceMontagem = {
    // v de 0 (peças separadas) a 1 (camiseta completa)
    definir: function (v, imediato) {
      if (reduzir) return;
      alvo = lim(v);
      if (imediato) { atual = alvo; if (pronto) { ajustar(); desenhar(atual); estado(atual); } }
      acordar();
    }
  };
})();

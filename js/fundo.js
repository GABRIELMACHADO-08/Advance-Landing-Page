/* Advance · fundo vivo em azul-marinho (WebGL)
   Degradê que se transforma devagar, muda com a rolagem e reage ao mouse.
   Veios dourados finos aparecem nas cristas do degradê. */
(function () {
  "use strict";
  var canvas = document.getElementById("fundo");
  if (!canvas) return;
  var gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
  if (!gl) { document.documentElement.classList.add("sem-webgl"); return; }

  var vert = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
  var frag = [
    "precision highp float;",
    "uniform vec2 uRes;uniform float uTime;uniform float uScroll;uniform vec2 uMouse;",
    "vec2 hash(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return -1.+2.*fract(sin(p)*43758.5453123);}",
    "float noise(vec2 p){const float K1=.366025404;const float K2=.211324865;vec2 i=floor(p+(p.x+p.y)*K1);vec2 a=p-i+(i.x+i.y)*K2;float m=step(a.y,a.x);vec2 o=vec2(m,1.-m);vec2 b=a-o+K2;vec2 c=a-1.+2.*K2;vec3 h=max(.5-vec3(dot(a,a),dot(b,b),dot(c,c)),0.);vec3 n=h*h*h*h*vec3(dot(a,hash(i)),dot(b,hash(i+o)),dot(c,hash(i+1.)));return dot(n,vec3(70.));}",
    "float fbm(vec2 p){float f=0.;float a=.5;mat2 r=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<4;i++){f+=a*noise(p);p=r*p;a*=.42;}return f;}",
    "void main(){",
    " vec2 uv=gl_FragCoord.xy/uRes;",
    " vec2 p=(gl_FragCoord.xy-.5*uRes)/uRes.y;",
    " float t=uTime*.04;",
    " p+=(uMouse-.5)*.10;",
    " p.y+=uScroll*.55;",
    " vec2 q=vec2(fbm(p*.55+vec2(0.,t)),fbm(p*.55+vec2(5.2,-t*.8)));",
    " vec2 r=vec2(fbm(p*.6+1.4*q+vec2(1.7,9.2)+t*.6),fbm(p*.6+1.4*q+vec2(8.3,2.8)-t*.5));",
    " float v=.5+.62*fbm(p*.5+1.6*r);",
    " vec3 c0=vec3(.016,.029,.063);",   // #04070F
    " vec3 c1=vec3(.039,.071,.141);",   // #0A1224
    " vec3 c2=vec3(.082,.149,.290);",   // #15264A
    " vec3 c3=vec3(.161,.275,.522);",   // #294685
    " vec3 col=mix(c0,c1,smoothstep(.12,.52,v));",
    " col=mix(col,c2,smoothstep(.42,.80,v)*.92);",
    " col=mix(col,c3,smoothstep(.68,.98,v)*.6*(.55+.45*length(r)));",
    " float l=abs(fract(v*4.+t*.5)-.5);",
    " float vein=smoothstep(.012,0.,l)*smoothstep(.55,.85,v);",
    " col+=vec3(.83,.69,.39)*vein*.16;",
    " float vig=smoothstep(1.3,.2,length((uv-.5)*vec2(1.15,1.)));",
    " col*=mix(.55,1.,vig);",
    " gl_FragColor=vec4(col,1.);",
    "}"
  ].join("\n");

  function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
  var prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vert));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, frag));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { document.documentElement.classList.add("sem-webgl"); return; }
  gl.useProgram(prog);

  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(prog, "a");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  var uRes = gl.getUniformLocation(prog, "uRes");
  var uTime = gl.getUniformLocation(prog, "uTime");
  var uScroll = gl.getUniformLocation(prog, "uScroll");
  var uMouse = gl.getUniformLocation(prog, "uMouse");

  var ESCALA = 0.34; // renderiza em resolução reduzida: o degradê é suave, e o desempenho agradece
  function redimensionar() {
    var w = Math.max(1, Math.round(window.innerWidth * ESCALA));
    var h = Math.max(1, Math.round(window.innerHeight * ESCALA));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    gl.uniform2f(uRes, w, h);
  }
  window.addEventListener("resize", redimensionar);
  redimensionar();

  var mouse = { x: .5, y: .5, tx: .5, ty: .5 };
  window.addEventListener("pointermove", function (e) {
    mouse.tx = e.clientX / window.innerWidth;
    mouse.ty = 1 - e.clientY / window.innerHeight;
  }, { passive: true });

  var rolagem = 0, rolagemAlvo = 0;
  function lerRolagem() { rolagemAlvo = window.scrollY / Math.max(1, window.innerHeight); }
  window.addEventListener("scroll", lerRolagem, { passive: true });
  lerRolagem(); rolagem = rolagemAlvo;

  var reduzir = window.matchMedia("(prefers-reduced-motion: reduce)");
  var inicio = performance.now();
  var tempoFixo = 18; // quadro usado quando o movimento está reduzido

  function desenhar(agora) {
    mouse.x += (mouse.tx - mouse.x) * .04;
    mouse.y += (mouse.ty - mouse.y) * .04;
    rolagem += (rolagemAlvo - rolagem) * .06;
    gl.uniform1f(uTime, reduzir.matches ? tempoFixo : (agora - inicio) / 1000 + tempoFixo);
    gl.uniform1f(uScroll, rolagem * .35);
    gl.uniform2f(uMouse, mouse.x, mouse.y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  var rodando = false;
  var ultimo = 0;
  function quadro(agora) {
    if (!rodando) return;
    // 24 quadros por segundo bastam para um degradê lento e deixam a placa livre para o 3D
    if (agora - ultimo > 40) { ultimo = agora; desenhar(agora); }
    requestAnimationFrame(quadro);
  }
  function iniciar() { if (rodando) return; rodando = true; requestAnimationFrame(quadro); }
  function parar() { rodando = false; }

  document.addEventListener("visibilitychange", function () { document.hidden ? parar() : iniciar(); });
  desenhar(performance.now());
  canvas.classList.add("is-pronto");
  iniciar();
})();

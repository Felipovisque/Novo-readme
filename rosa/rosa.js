(() => {
"use strict";
const $ = id => document.getElementById(id);
const tela = $("tela"), slider = $("abertura");
const gl = tela.getContext("webgl2", { antialias: true, alpha: false });
if (!gl) { $("erro").hidden = false; $("pular").hidden = true; return; }

// ---------- tempos da abertura (segundos) ----------
const T_CHEGADA = 13;    // até quando entram frases novas
const T_VOO = 1.7;       // letra saindo da frase até a flor
const T_ABRIR = 7;       // duração do desabrochar

const NA_FRENTE = 0.11;    // fração das frases que atravessa a tela; as outras brotam como pontos de luz na própria pétala

const PETALAS = 27, ALT = 0.062, LARG = 0.036;
const AUREO = 2.399963;
let semente = 7;
const rnd = () => { // aleatório repetível: a rosa sai sempre igual
  semente = (semente + 0x6D2B79F5) | 0;
  let t = Math.imul(semente ^ (semente >>> 15), 1 | semente);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const mix = (a, b, t) => a + (b - a) * t;
const suave = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

// ---------- partes da flor: tipo, camada (0 centro, 1 fora), ângulo, semente ----------
const PETALA = 0, CAULE = 1, FOLHA = 2, SEPALA = 3;
const partes = [[CAULE, 0, 0, 0], [FOLHA, 0.42, 0.35, 0.3], [FOLHA, 0.62, 3.3, 0.8]];
for (let i = 0; i < 5; i++) partes.push([SEPALA, 0, i * Math.PI * 0.4, i / 5]);
for (let i = 0; i < PETALAS; i++) partes.push([PETALA, i / (PETALAS - 1), i * AUREO, rnd()]);

// Meia largura e comprimento; a mesma conta existe no shader.
const meiaLargura = (tipo, t, v) =>
  tipo === PETALA ? mix(0.30, 0.66, t) * mix(0.3, 1, suave(0, 0.55, v)) * (1 - 0.14 * suave(0.7, 1, v)) :
  tipo === FOLHA ? 0.25 * Math.pow(Math.sin(Math.PI * Math.pow(v, 0.75)), 0.85) :
  tipo === SEPALA ? 0.10 * Math.pow(1 - v, 0.7) : 0.95;
const comprimento = (tipo, t) => tipo === PETALA ? mix(1.0, 1.12, t) : tipo === FOLHA ? 0.95 : tipo === SEPALA ? 0.55 : 0.3;

const SUPERFICIE = `
uniform float uAbrir; uniform mat3 uR; uniform vec4 uCam; uniform vec2 uProj;
vec3 caule(float s){ return vec3(.13*sin(s*2.4)*s, -1.95*s, .06*s*s); }
vec3 S(vec4 p, float u, float v){
  float t=p.y, a=p.z;
  vec3 d=vec3(cos(a),0.,sin(a)), l=vec3(sin(a),0.,-cos(a));
  if(p.x>.5 && p.x<1.5){
    float s=u*.5+.5, g=6.2832*v;
    float r=.031+.08*smoothstep(.09,.0,s);
    return caule(s)+r*vec3(cos(g),0.,sin(g));
  }
  float L, w, r=0., y=0., f0, f1, curva=0., barriga=0., b;
  if(p.x<.5){
    b=smoothstep(0.,1.,clamp(uAbrir*1.7-.7*(1.-t),0.,1.));
    L=mix(1.,1.12,t);
    w=mix(.30,.66,t)*mix(.3,1.,smoothstep(0.,.55,v))*(1.-.14*smoothstep(.7,1.,v));
    v*=(1.-.24*pow(abs(u),2.6)+.018*exp(-u*u*18.));
    f0=mix(mix(.22,1.05,t), mix(.34,1.32,t), b);
    f1=mix(mix(-.12,-.52,t), mix(-.22,1.02,pow(t,1.35)), b);
    curva=b*mix(.05,1.3,t)*(.8+.4*p.w);
    barriga=b*.62*t;
    r=.018+.075*t; y=-.05*t;
  } else if(p.x<2.5){
    b=1.; L=.95; w=.25*pow(max(sin(3.14159*pow(v,.75)),0.),.85);
    f0=.75; f1=1.75;
  } else {
    b=smoothstep(.1,.8,uAbrir); L=.55; w=.10*pow(max(1.-v,0.),.7);
    f0=mix(1.35,1.6,b); f1=mix(-.1,2.5,b); r=.07; y=-.07;
  }
  // soma a curva da linha central em passos pequenos
  float h=v/9.;
  for(int i=0;i<9;i++){
    float q=(float(i)+.5)*h;
    float f=mix(f0,f1,q)+curva*smoothstep(.62,1.05,q)-barriga*sin(3.14159*min(q,1.));
    r+=L*h*sin(f); y+=L*h*cos(f);
  }
  if(p.x<.5){
    float R=max(r,.06)*mix(1.,1.18,b*t)+.10*b*t;
    float g=clamp(u*w/R,-2.7,2.7);
    float onda=b*t*.035*sin(u*7.+p.w*20.)*smoothstep(.55,1.,v);
    return d*(r-R*(1.-cos(g)))+l*R*sin(g)+vec3(0.,y+onda,0.);
  }
  vec3 o=d*r+l*u*w+vec3(0.,y,0.);
  if(p.x<2.5){ o.y+=abs(u)*w*.45+.012*sin(v*26.)*abs(u); o+=caule(t); }
  return o;
}
vec3 vista(vec3 p){ return uR*(p-vec3(0.,uCam.x,0.))-vec3(0.,0.,uCam.y); }
// perspectiva com plano perto em .5 e longe em 50
vec4 projeta(vec3 q){ return vec4(q.xy*uProj+vec2(0.,uCam.z*-q.z), -q.z*1.0202-1.0101, -q.z); }
`;

const VS_MALHA = `#version 300 es
precision highp float;
layout(location=0) in vec2 aUV; layout(location=1) in vec4 aP; layout(location=2) in vec2 aT;
${SUPERFICIE}
uniform float uT; out vec3 vN,vQ; out vec2 vUV; flat out vec4 vP; flat out float vCresce;
void main(){
  vec3 c=S(aP,aUV.x,aUV.y); float e=.012;
  float ux=aUV.x>.9?-e:e, vy=aUV.y>.9?-e:e;
  vec3 A=(S(aP,aUV.x+ux,aUV.y)-c)/ux, B=(S(aP,aUV.x,aUV.y+vy)-c)/vy;
  vN=uR*cross(A,B); vQ=vista(c); vUV=aUV; vP=aP;
  vCresce=clamp((uT-aT.x)/(aT.y-aT.x),0.,1.);
  gl_Position=projeta(vQ);
}`;
const FS_MALHA = `#version 300 es
precision highp float;
in vec3 vN,vQ; in vec2 vUV; flat in vec4 vP; flat in float vCresce; out vec4 cor;
uniform float uCamada; // 0 = pétalas de trás, vistas por transparência; 1 = superfície da frente
void main(){
  bool petala=vP.x<.5, caule=vP.x>.5&&vP.x<1.5;
  float onde=caule ? 1.-(vUV.x*.5+.5) : vUV.y;
  float nasce=smoothstep(0.,.16,vCresce*1.16-onde);
  if(nasce<=.01) discard;
  vec3 n=normalize(vN+1e-6), olho=normalize(-vQ); if(dot(n,olho)<0.) n=-n;
  vec3 L=normalize(vec3(-.45,.8,.55));
  float nl=dot(n,L), frente=max(nl,0.), atraves=max(-nl,0.);
  float borda=pow(1.-max(dot(n,olho),0.),2.6);
  float brilho=pow(max(dot(n,normalize(L+olho)),0.),38.);
  float beira=max(vUV.y,abs(vUV.x)*.97);
  vec3 c; float a;
  if(petala){
    c=mix(vec3(.50,.03,.20),vec3(.90,.22,.44),smoothstep(.05,.62,vUV.y));
    c=mix(c,vec3(1.,.55,.70),smoothstep(.55,1.,vUV.y)*.85);
    // nervuras finas que abrem em leque
    float x=vUV.x*(1.+.25*vUV.y)*17.+sin(vUV.y*5.+vP.w*9.)*.25;
    float nerv=smoothstep(.75,1.,abs(cos(x*1.5708)))*smoothstep(1.,.35,vUV.y);
    c*=1.-.13*nerv;
    c*=.50+.62*frente+.42*atraves;
    c+=vec3(1.,.72,.82)*(borda*.34+brilho*.20+smoothstep(.965,1.,beira)*.22);
    a=mix(.50,.90,max(borda,smoothstep(.9,1.,beira)*.5));
    a=mix(a,.80,smoothstep(.45,.0,vUV.y));
  } else {
    c=mix(vec3(.06,.24,.17),vec3(.30,.56,.38),.25+.75*frente);
    if(!caule){
      float x=abs(vUV.x);
      float nerv=max(smoothstep(.05,.0,x),.5*smoothstep(.86,1.,cos((vUV.y*9.-x*2.2)*6.2832)));
      c*=1.+.35*nerv; c+=atraves*vec3(.08,.20,.08);
    }
    c+=vec3(.62,.90,.72)*(borda*.30+brilho*.12);
    a=caule?.82:mix(.60,.92,borda);
  }
  a*=nasce;
  if(uCamada<.5) cor=vec4(c*nasce*(petala?.17:.25),1.); else cor=vec4(c,a);
}`;
const VS_LETRA = `#version 300 es
precision highp float;
layout(location=0) in vec2 aC; layout(location=1) in vec4 aP; layout(location=2) in vec4 aUV;
layout(location=3) in vec4 aFrase; // instante de entrada, posição na frase, espera, tamanho (0 = brota no lugar)
layout(location=4) in vec4 aJeito; // linha na tela, profundidade (negativa = vem da esquerda), acaso, glifo
${SUPERFICIE}
uniform float uT,uMeiaL,uMeiaA; uniform vec3 uToque[4]; uniform vec2 uAtlas;
out vec2 vG,vC; flat out float vVerde; out float vPonto,vA;
void main(){
  vG=vec2(0.); vC=aC; vVerde=step(.5,aP.x); vPonto=0.; vA=0.;
  float tau=uT-aFrase.x;
  gl_Position=vec4(2.,2.,2.,1.);
  if(tau<0.) return;
  vec3 alvoC=vista(S(aP,aUV.x,aUV.y));
  // frase atravessando a tela da direita para a esquerda
  float lado=sign(aJeito.y), z=abs(aJeito.y), k=z/uCam.y, tam=aFrase.w*min(1.,.52+.32*uMeiaL/uMeiaA)*k;
  float passo=tam*.58, vel=uMeiaL*k*1.15/aFrase.z;
  float sai=aFrase.z+aFrase.y*min(passo/vel,.09);
  vec3 fila=vec3(lado*(uMeiaL*k*1.05-vel*tau+aFrase.y*passo), aJeito.x*uMeiaA*k+.03*sin(tau*2.+aJeito.z*6.), -z);
  float m=clamp((tau-sai)/${T_VOO.toFixed(2)},0.,1.); float s=m*m*(3.-2.*m);
  vec3 c=mix(fila,alvoC,s);
  if(aFrase.w==0.){ // brota perto do lugar, subindo de leve
    passo=.02; tam=.035;
    c=alvoC+(1.-s)*vec3(.5*sin(aJeito.z*90.),-.35-.4*aJeito.z,.35);
  }
  float arco=aFrase.w==0.?0.:sin(3.14159*s);
  c+=arco*vec3(.35*sin(aJeito.z*40.),.45*cos(aJeito.z*23.),.5*aJeito.z);
  vec3 canto=mix(vec3(aC.x*passo*.5,aC.y*tam*.5,0.),vec3(aC*.03,0.),s);
  // a letra vira um ponto de luz e se apaga dentro da pétala
  float ponto=aFrase.w==0.?1.:smoothstep(.45,.85,m), some=1.-smoothstep(0.,.9,tau-sai-1.6);
  // toque: um pouco de luz se solta da pétala e volta
  vec4 pc=projeta(alvoC); vec2 sc=pc.xy/pc.w;
  for(int i=0;i<4;i++){
    float q=uT-uToque[i].z; if(q<0.||q>5.||m<1.) continue;
    vec2 dd=(sc-uToque[i].xy)*vec2(uMeiaL/uMeiaA,1.);
    float f=smoothstep(.28,.0,length(dd));
    float e=f*(1.-exp(-7.*q))*exp(-1.3*q)*(1.-smoothstep(3.5,5.,q));
    c+=e*vec3(normalize(dd+.001)*(.4+1.6*aJeito.z)+.4*sin(aJeito.z*50.+q*3.), .9+aJeito.z*.6);
    some=max(some,smoothstep(.02,.2,e)*step(aJeito.z,.45));
  }
  vPonto=ponto; vA=some*(aFrase.w==0.?smoothstep(.15,.8,m):smoothstep(0.,.3,tau)*mix(clamp(1.45-z/8.5,.4,1.),1.,s));
  if(vA<=.004) return;
  gl_Position=projeta(c+canto); gl_Position.z-=.0035*gl_Position.w;
  float g=aJeito.w; vec2 cel=vec2(mod(g,uAtlas.x),floor(g/uAtlas.x));
  vG=(cel+vec2(aC.x*.5+.5,.5-aC.y*.5))/uAtlas;
}`;
const FS_LETRA = `#version 300 es
precision highp float;
in vec2 vG,vC; flat in float vVerde; in float vPonto,vA; out vec4 cor;
uniform sampler2D uTex;
void main(){
  float letra=texture(uTex,vG,-.6).r, d=length(vC);
  float luz=exp(-d*d*5.)*smoothstep(1.,.7,d);
  vec3 c=mix(vec3(1.,.62,.72),vec3(.62,.88,.68),vVerde);
  c=mix(c,vec3(1.,.90,.92),vPonto*(1.-vVerde)*.6);
  cor=vec4(c,mix(letra,luz*.8,vPonto)*vA);
}`;

function programa(vs, fs) {
  const p = gl.createProgram();
  for (const [tipo, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(tipo);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {};
  for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
    const nome = gl.getActiveUniform(p, i).name;
    u[nome.replace("[0]", "")] = gl.getUniformLocation(p, nome);
  }
  return { p, u };
}
function atributo(loc, dados, n, passo, desloc, div) {
  if (dados) { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, dados, gl.STATIC_DRAW); }
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, n, gl.FLOAT, false, passo * 4, desloc * 4);
  gl.vertexAttribDivisor(loc, div);
}

// ---------- escreve as frases na superfície ----------
const lista = FRASES.map(f => f.trim()).filter(Boolean);
if (!lista.length) lista.push("Uma rosa.");
const glifos = [...new Set(lista.join("").replace(/\s/g, ""))];
const indice = new Map(glifos.map((g, i) => [g, i]));

const letras = [], frasesNoAr = [];
let qual = 0;
partes.forEach((p, ip) => {
  const [tipo, t] = p;
  const celas = [];
  const L = comprimento(tipo, t);
  if (tipo === CAULE) {
    // linhas correndo ao longo do caule
    for (let f = 0; f < 5; f++) for (let x = -0.9; x < 0.97; x += LARG / 0.98)
      celas.push([x, (f + 0.5) / 5, LARG / 1.96, 0.1]);
  } else for (const lado of tipo === SEPALA ? [1] : [1, -1]) {
    const nl = Math.floor(L * 0.93 / ALT);
    for (let k = nl - 1; k >= 0; k--) {
      const v = 0.05 + (k + 0.5) / nl * 0.93, w = meiaLargura(tipo, t, v);
      const n = Math.floor(2 * w * 0.94 / LARG);
      for (let i = 0; i < n; i++) {
        const du = 1.88 / n;
        celas.push([lado * (-0.94 + (i + 0.5) * du), v, lado * du / 2, ALT / L / 2]);
      }
    }
  }
  let i = 0;
  while (i < celas.length) {
    const texto = [...lista[qual++ % lista.length]], id = frasesNoAr.length;
    frasesNoAr.push(ip);
    for (let j = 0; j < texto.length && i < celas.length; j++, i++) {
      const g = indice.get(texto[j]);
      if (g !== undefined) letras.push({ p, c: celas[i], id, j, n: texto.length, g });
    }
    i++;
  }
});

const nf = frasesNoAr.length;
const janela = partes.map(() => [1e9, 0]);
let naFrente = 0;
const totalFrente = nf * NA_FRENTE;
const voos = frasesNoAr.map((ip, k) => {
  const vista = k < 10 || rnd() < NA_FRENTE;
  const calma = vista ? Math.max(0, 1 - naFrente++ / 12) : 0; // as primeiras passam grandes e devagar
  const ritmo = vista ? naFrente / totalFrente : k / nf;
  const entra = T_CHEGADA * Math.pow(Math.min(1, ritmo), 0.55) + (vista ? 0 : 2);
  const espera = vista ? mix(1.6 + rnd() * 1.4, 2.8, calma) : 0.1;
  const j = janela[ip];
  j[0] = Math.min(j[0], entra + espera + T_VOO); j[1] = Math.max(j[1], entra + espera + T_VOO + 1.6);
  const z = mix(3.2 + rnd() * 5, 5, calma);
  return {
    entra, espera, z: naFrente === 1 || rnd() < 0.5 ? z : -z,
    tam: vista ? mix(0.11 + rnd() * 0.12, 0.28, calma) : 0,
    linha: k === 0 ? 0.12 : (k * 0.618034 % 1) * 1.8 - 0.9,
  };
});
const T_PRONTA = Math.max(...janela.map(j => j[1])) - 1.2;
const T_FIM = T_PRONTA + T_ABRIR;

const dados = new Float32Array(letras.length * 16);
letras.forEach((l, i) => {
  const v = voos[l.id];
  dados.set([...l.p, ...l.c, v.entra, v.z > 0 ? l.j : l.n - 1 - l.j, v.espera, v.tam, v.linha, v.z, rnd(), l.g], i * 16);
});

const pLetra = programa(VS_LETRA, FS_LETRA), pMalha = programa(VS_MALHA, FS_MALHA);

const vaoLetra = gl.createVertexArray();
gl.bindVertexArray(vaoLetra);
atributo(0, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), 2, 2, 0, 0);
atributo(1, dados, 4, 16, 0, 1);
for (let i = 1; i < 4; i++) atributo(i + 1, null, 4, 16, i * 4, 1);

const NU = 36, NV = 30, grade = [], tri = [];
for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) grade.push(i / NU * 2 - 1, j / NV);
for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
  const a = j * (NU + 1) + i, b = a + NU + 1;
  tri.push(a, a + 1, b, a + 1, b + 1, b);
}
const vaoMalha = gl.createVertexArray();
gl.bindVertexArray(vaoMalha);
atributo(0, new Float32Array(grade), 2, 2, 0, 0);
atributo(1, new Float32Array(partes.flatMap((p, i) => [...p, ...janela[i]])), 4, 6, 0, 1);
atributo(2, null, 2, 6, 4, 1);
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(tri), gl.STATIC_DRAW);
gl.bindVertexArray(null);

const COL = 10, LIN = Math.ceil(glifos.length / COL);
function fazAtlas() {
  const cw = 58, ch = 100, c = document.createElement("canvas");
  c.width = COL * cw; c.height = LIN * ch;
  const x = c.getContext("2d");
  x.fillStyle = "#000"; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = "#fff"; x.font = '700 84px "Courier Prime", monospace'; x.textAlign = "center";
  glifos.forEach((g, i) => x.fillText(g, (i % COL + 0.5) * cw, Math.floor(i / COL) * ch + 72, cw));
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

// ---------- estado e interação ----------
const GIRO0 = 0.5, INCL0 = 0.2, INCL_ABERTA = 0.62;
let t = 0, antes = 0, pronta = false, abrir = 0, alvoAbrir = 1;
let giro = GIRO0, incl = INCL0, vGiro = 0, vIncl = 0, zoom = 1, mexeu = false;
const toques = new Float32Array(12).fill(-99);
let nToque = 0;
const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;

function ficaPronta() {
  pronta = true; alvoAbrir = slider.value / 100;
  document.body.classList.add("pronta"); $("controles").inert = false;
}
function pula() { t = T_FIM; abrir = 1; if (!mexeu) incl = INCL_ABERTA; ficaPronta(); }
function recomeca() {
  t = 0; pronta = false; abrir = 0; slider.value = 100; toques.fill(-99);
  giro = GIRO0; incl = INCL0; vGiro = vIncl = 0; zoom = 1; mexeu = false;
  document.body.classList.remove("pronta"); $("controles").inert = true;
}
$("pular").onclick = pula;
$("denovo").onclick = recomeca;
slider.oninput = () => { alvoAbrir = slider.value / 100; };

const dedos = new Map();
let andou = 0, pinca = 0;
const abertura2 = () => { const [a, b] = [...dedos.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
const poeZoom = z => { zoom = Math.min(2.6, Math.max(0.7, z)); };
tela.addEventListener("pointerdown", e => {
  tela.setPointerCapture(e.pointerId);
  dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (dedos.size === 1) andou = 0;
  if (dedos.size === 2) { pinca = abertura2(); andou = 99; }
  vGiro = vIncl = 0; tela.classList.add("pegando");
});
tela.addEventListener("pointermove", e => {
  const d = dedos.get(e.pointerId); if (!d) return;
  const dx = e.clientX - d.x, dy = e.clientY - d.y;
  d.x = e.clientX; d.y = e.clientY;
  if (dedos.size === 2) { const n = abertura2(); if (pinca) poeZoom(zoom * n / pinca); pinca = n; return; }
  andou += Math.hypot(dx, dy);
  if (andou < 6) return;
  mexeu = true;
  giro += dx * 0.008; incl += dy * 0.006;
  vGiro = dx * 0.4; vIncl = dy * 0.25;
});
const solta = e => {
  if (!dedos.delete(e.pointerId)) return;
  if (e.type === "pointerup" && andou < 6 && !dedos.size && pronta) {
    toques.set([e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2, t], nToque * 3);
    nToque = (nToque + 1) % 4;
  }
  if (!dedos.size) tela.classList.remove("pegando");
};
tela.addEventListener("pointerup", solta);
tela.addEventListener("pointercancel", solta);
tela.addEventListener("wheel", e => { e.preventDefault(); poeZoom(zoom * Math.exp(-e.deltaY * 0.0012)); }, { passive: false });
addEventListener("keydown", e => {
  if (e.target === slider) return;
  const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (k) { mexeu = true; vGiro += k[0] * 1.2; vIncl += k[1] * 0.8; }
  else if (e.key === "+" || e.key === "=") poeZoom(zoom * 1.12);
  else if (e.key === "-") poeZoom(zoom / 1.12);
});

function quadro(agora) {
  requestAnimationFrame(quadro);
  const dt = Math.min(0.1, (agora - antes) / 1000 || 0); antes = agora;
  t += dt;
  if (!pronta) {
    const q = Math.min(1, Math.max(0, (t - T_PRONTA) / T_ABRIR));
    abrir = q * q * (3 - 2 * q);
    if (!mexeu) incl = mix(INCL0, INCL_ABERTA, abrir);
    if (q >= 1) ficaPronta();
  } else abrir += (alvoAbrir - abrir) * (1 - Math.exp(-dt * 3.5));
  if (!dedos.size) {
    giro += vGiro * dt; incl += vIncl * dt;
    const f = Math.exp(-dt * 2.6); vGiro *= f; vIncl *= f;
    if (!mexeu && !calmo) giro += dt * 0.13;
  }
  incl = Math.min(1.45, Math.max(-0.7, incl));

  const dpr = Math.min(devicePixelRatio || 1, 2);
  const W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr);
  if (tela.width !== W || tela.height !== H) { tela.width = W; tela.height = H; }
  const asp = W / H, tg = 0.36, reserva = Math.min(0.3, 90 / innerHeight);
  const base = Math.max(1.5 / tg / (1 - reserva), 1.16 / (tg * asp)), dist = base / zoom;
  const cg = Math.cos(giro), sg = Math.sin(giro), ci = Math.cos(incl), si = Math.sin(incl);
  const R = [cg, si * sg, -ci * sg, 0, ci, si, sg, -si * cg, ci * cg]; // por colunas
  const foco = mix(-0.3, 0.3, Math.min(1, Math.max(0, zoom - 1)));

  gl.viewport(0, 0, W, H);
  gl.clearColor(0, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);
  for (const { p, u } of [pMalha, pLetra]) {
    gl.useProgram(p);
    gl.uniform1f(u.uT, t);
    gl.uniform1f(u.uAbrir, abrir + (calmo ? 0 : 0.012 * Math.sin(t * 1.1) * abrir));
    gl.uniformMatrix3fv(u.uR, false, R);
    gl.uniform4f(u.uCam, foco, dist, reserva * 0.45, 0);
    gl.uniform2f(u.uProj, 1 / (tg * asp), 1 / tg);
    if (p === pMalha.p) {
      gl.bindVertexArray(vaoMalha);
      const desenha = () => gl.drawElementsInstanced(gl.TRIANGLES, tri.length, gl.UNSIGNED_SHORT, 0, partes.length);
      // 1) todas as camadas somadas de leve, em qualquer ordem
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
      gl.disable(gl.DEPTH_TEST); gl.uniform1f(u.uCamada, 0); desenha();
      // 2) descobre qual superfície está na frente
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
      gl.colorMask(false, false, false, false); desenha(); gl.colorMask(true, true, true, true);
      // 3) pinta só ela, translúcida
      gl.uniform1f(u.uCamada, 1); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); desenha();
    } else {
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      gl.uniform1f(u.uMeiaL, dist * tg * asp); gl.uniform1f(u.uMeiaA, dist * tg);
      gl.uniform3fv(u.uToque, toques); gl.uniform2f(u.uAtlas, COL, LIN);
      gl.bindVertexArray(vaoLetra);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, letras.length);
      gl.depthMask(true);
    }
  }
}
tela.addEventListener("webglcontextlost", () => location.reload());

const comeca = () => { fazAtlas(); if (calmo) pula(); requestAnimationFrame(a => { antes = a; quadro(a); }); };
document.fonts.load('700 84px "Courier Prime"', "Aé").then(comeca, comeca);
})();

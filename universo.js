(() => {
"use strict";
const $ = id => document.getElementById(id);
const tela = $("tela");
const gl = tela.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
const falhou = () => { $("erro").hidden = false; document.querySelector("main").hidden = document.querySelector("nav").hidden = true; };
if (!gl) return falhou();
const FLOAT = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float");
const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
const celular = matchMedia("(pointer: coarse)").matches;
const N = celular ? 90000 : 170000;

// duração, câmera (distância, inclinação, altura do foco), meia largura que precisa caber, brilho
const CENAS = [
  { dur: 1e9,  dist: 5.0, incl: 0.0,  foco: 0,    larg: 0.8, luz: 0.10 }, // o nada
  { dur: 6.5,  dist: 5.0, incl: 0.1,  foco: 0,    larg: 1.2, luz: 0.95 }, // tudo de uma vez
  { dur: 10.5, dist: 5.2, incl: 0.62, foco: -0.2, larg: 2.0, luz: 0.60 }, // galáxia
  { dur: 10,   dist: 5.3, incl: 0.2,  foco: -0.36, larg: 1.45, luz: 1.25 }, // planeta
  { dur: 10.5, dist: 5.0, incl: 0.12, foco: 0.13, larg: 1.0, luz: 1.35 }, // mar e lua
  { dur: 13,   dist: 5.0, incl: 0.5,  foco: -0.42, larg: 1.2, luz: 0.56 }, // rosa
  { dur: 12.5, dist: 5.4, incl: 0.55, foco: -0.2, larg: 1.9, luz: 0.8 }, // duas luzes
  { dur: 1e9,  dist: 5.2, incl: 0.05, foco: -0.3, larg: 1.35, luz: 0.36 }, // coração
];
const PASSAGEM = 3.4, BATIDA = 1.15;

const PETALA = `float uAbre;
vec3 petala(float j,float a,float ac,float u,float v){
  vec3 d=vec3(cos(a),0.,sin(a)), l=vec3(sin(a),0.,-cos(a));
  float b=smoothstep(0.,1.,clamp(uAbre*1.7-.7*(1.-j),0.,1.)), L=mix(1.,1.12,j);
  float w=mix(.30,.66,j)*mix(.3,1.,smoothstep(0.,.55,v))*(1.-.14*smoothstep(.7,1.,v));
  v*=1.-.24*pow(abs(u),2.6)+.018*exp(-u*u*18.);
  float f0=mix(mix(.22,1.05,j),mix(.34,1.32,j),b), f1=mix(mix(-.12,-.52,j),mix(-.22,1.02,pow(j,1.35)),b);
  float cv=b*mix(.05,1.3,j)*(.8+.4*ac), ba=b*.62*j, r=.018+.075*j, y=-.05*j, h=v/7.;
  for(int i=0;i<7;i++){ float q=(float(i)+.5)*h, f=mix(f0,f1,q)+cv*smoothstep(.62,1.05,q)-ba*sin(PI*min(q,1.)); r+=L*h*sin(f); y+=L*h*cos(f); }
  float R=max(r,.06)*mix(1.,1.18,b*j)+.10*b*j, g=clamp(u*w/R,-2.7,2.7);
  return d*(r-R*(1.-cos(g)))+l*R*sin(g)+vec3(0.,y+b*j*.035*sin(u*7.+ac*20.)*smoothstep(.55,1.,v),0.);
}`;

// ---------- cada grão sabe onde deve estar em cada cena ----------
const VS_MOVE = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec3 iPos; layout(location=1) in vec3 iVel; layout(location=2) in vec4 iCor; layout(location=3) in vec4 aS;
out vec3 oPos; out vec3 oVel; out vec4 oCor;
uniform float uDt,uT,uM,uT0,uT1,uForca,uPuxa,uEstouro,uPulso; uniform int uA,uB; uniform mat3 uR; uniform vec4 uCam; uniform vec2 uDedo;
const float PI=3.14159265;
float hash(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float ruido(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*ruido(p); p=p*2.03+7.1; a*=.5; } return s; }
vec3 esfera(float a,float b){ float z=a*2.-1.,r=sqrt(max(0.,1.-z*z)); return vec3(r*cos(b*2.*PI),z,r*sin(b*2.*PI)); }
float gauss(float a){ float x=a*2.-1.; return x*x*x*1.6+x*.25; }
vec3 giraY(vec3 p,float a){ float c=cos(a),s=sin(a); return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z); }
vec3 ceu(vec4 s){ vec3 d=esfera(s.y,s.z); return d*(6.+5.*s.x); }
float cintila(vec4 s){ return .45+.55*sin(uT*(1.+3.*s.x)+s.y*40.); }

vec3 nada(vec4 s,float t,out vec4 c){
  if(s.w>.975){ c=vec4(.7,.6,.75,6.*cintila(s.yzxw)); return esfera(s.x,s.y)*(1.2+3.*s.z)+.1*sin(uT*.2+s.xyz*20.); }
  float p=1.+.22*sin(uT*2.24);
  c=vec4(1.,.80,.66,1.); return esfera(s.x,s.y)*.075*pow(s.z,.6)*p;
}
vec3 estouro(vec4 s,float t,out vec4 c){
  vec3 d=esfera(s.x,s.y);
  float fio=fbm(d*3.2); d=normalize(d+.42*sin(d.yzx*7.+fio*5.));
  float r=(.25+3.9*pow(s.z,.55)*(.45+fio))*(1.-exp(-t*1.25))+.12*t;
  float q=clamp(r/3.4,0.,1.);
  vec3 k=mix(vec3(1.,.93,.82),vec3(1.,.58,.26),smoothstep(0.,.35,q));
  k=mix(k,vec3(.93,.20,.42),smoothstep(.25,.65,q)); k=mix(k,vec3(.34,.22,.86),smoothstep(.55,1.,q));
  c=vec4(k,(.45+1.7*smoothstep(.45,.7,fio))*(1.+5.*exp(-t*1.6)));
  return d*r;
}
vec3 galaxia(vec4 s,float t,out vec4 c){
  if(s.w>.965){ c=vec4(.75,.8,1.,3.*cintila(s)); return ceu(s); }
  if(s.w<.2){
    float r=.62*pow(s.z,1.5); c=vec4(1.,.78,.50,.75);
    return esfera(s.x,s.y)*r*vec3(1.,.55,1.);
  }
  float r=.32+2.55*pow(s.x,.72), braco=floor(s.y*2.)*PI, larga=gauss(s.z);
  float solto=step(.80,fract(s.w*97.));
  float a=braco+2.5*log(r+.12)+mix(larga*.62/(.6+r*.45),s.z*2.*PI,solto)-t*.17;
  vec3 p=vec3(cos(a)*r,gauss(fract(s.w*31.))*.085*(1.2-.25*r),sin(a)*r);
  float no=fbm(vec3(cos(a+t*.17),sin(a+t*.17),0.)*r*3.1+2.);
  vec3 k=mix(vec3(1.,.74,.50),vec3(.50,.62,1.),smoothstep(.3,1.9,r));
  k=mix(k,vec3(1.,.28,.52),smoothstep(.54,.68,no)*.8*(1.-solto));
  c=vec4(k,mix(1.25*(.25+1.9*smoothstep(.34,.66,no)),.4,solto)*(fract(s.w*53.)>.985?7.:1.));
  return p;
}
vec3 planeta(vec4 s,float t,out vec4 c){
  vec3 sol=normalize(vec3(-.72,.42,.55));
  if(s.w>.965){ c=vec4(.8,.85,1.,3.*cintila(s)); return ceu(s); }
  if(s.w>.935){ // a lua dele
    vec3 n=esfera(s.x,s.y); float a=t*.16+2.3; float z=(uR*n).z;
    c=vec4(vec3(1.,.94,.88)*(.5+.9*smoothstep(.3,.65,fbm(n*4.))),1.1*max(z,0.)*max(.01,dot(uR*n,sol)));
    return vec3(cos(a)*2.05,.62+.1*sin(a),sin(a)*1.2)+n*.15;
  }
  vec3 n=esfera(s.x,s.y), w=giraY(n,t*.12+.6); vec3 nv=uR*w;
  float dia=dot(nv,sol), claro=smoothstep(-.10,.75,dia), visto=smoothstep(0.,.35,nv.z)*(.35+.65*nv.z);
  if(s.w>.86){ // ar
    float b=pow(1.-abs(nv.z),4.); c=vec4(mix(vec3(.20,.45,1.),vec3(.55,.85,1.),b),1.5*b*smoothstep(-.3,.7,dia)*step(-.12,nv.z));
    return w*(1.158+.07*s.z*s.z*s.z);
  }
  float dobra=fbm(n*2.2+11.), h=fbm(n*1.75+3.1+.9*dobra), terra=smoothstep(.525,.54,h);
  float nuvem=smoothstep(.50,.74,fbm(n*vec3(2.6,5.2,2.6)+1.6*dobra+vec3(t*.02,9.,0.)));
  if(s.w>.62){ c=vec4(1.,.95,.92,1.55*nuvem*claro*visto); return w*1.172; }
  float seco=smoothstep(.56,.70,h+.10*(ruido(n*14.)-.5));
  vec3 k=mix(vec3(.02,.10,.36)+vec3(.02,.16,.20)*smoothstep(.45,.53,h),mix(vec3(.16,.34,.16),vec3(.80,.52,.28),seco),terra);
  k=mix(k,vec3(.9,.94,1.),smoothstep(.88,.95,abs(n.y)+.06*dobra));
  float brilho=pow(max(dot(reflect(-sol,nv),vec3(0.,0.,1.)),0.),14.)*(1.-terra);
  float cidade=terra*step(.93,s.z)*smoothstep(.02,-.18,dia)*smoothstep(.50,.62,fbm(n*9.));
  k=mix(k,vec3(1.,.62,.26),step(.01,cidade)); k+=vec3(1.,.75,.5)*brilho*.8;
  c=vec4(k,(1.75*claro+.03+cidade*9.)*visto+brilho*.6);
  return w*(1.15+.012*terra*seco);
}
vec3 mar(vec4 s,float t,out vec4 c){
  if(s.w>.93){ vec3 p=ceu(s); p.y=abs(p.y)*.8+.1; p.z=-abs(p.z)-2.; c=vec4(.75,.82,1.,2.6*cintila(s)); return p; }
  vec3 lua=vec3(0.,1.22,-3.6);
  if(s.w>.80){
    if(s.w>.90){ float r=.62+1.5*s.z*s.z; float a=s.x*2.*PI; c=vec4(.80,.80,1.,.16*(1.-s.z)); return lua+vec3(cos(a)*r,sin(a)*r,-.2); }
    vec3 n=esfera(s.x,s.y); n.z=abs(n.z);
    c=vec4(1.,.91,.78,2.1*n.z*(.38+.95*smoothstep(.34,.60,fbm(n*2.3+4.)))); return lua+n*.62;
  }
  float z=2.6-8.4*pow(s.y,.8), x=(s.x-.5)*(5.5-z*1.15)*1.5;
  vec2 p=vec2(x,z); float y=0.,dy=0.; vec2 g=vec2(0.);
  for(int i=0;i<5;i++){ float f=1.1*pow(1.55,float(i)),am=.115*pow(.60,float(i)); vec2 d=vec2(sin(float(i)*1.9+.5)*.7,1.); d=normalize(d);
    float q=dot(p,d)*f+t*(1.25+.28*float(i)); y+=am*sin(q); g+=d*am*f*cos(q); }
  float trilha=exp(-pow(x/(.40+.10*(z+5.8)),2.));
  float brilha=pow(clamp(.56+g.y*1.35,0.,1.),3.5)*trilha*(.55+.45*sin(uT*5.+s.z*60.))*mix(1.,.16,smoothstep(-1.6,.8,z));
  float crista=smoothstep(.07,.24,y);
  vec3 k=mix(vec3(.03,.13,.36),vec3(.20,.50,.78),crista); k=mix(k,vec3(1.,.86,.68),clamp(brilha*1.6,0.,1.));
  c=vec4(k,.34+.75*crista+5.5*brilha);
  return vec3(x,-.72+y,z);
}
${PETALA}
vec3 caule(float s){ return vec3(.13*sin(s*2.4)*s,-1.75*s,.06*s*s); }
vec3 rosa(vec4 s,float t,out vec4 c){
  uAbre=smoothstep(1.6,9.5,t);
  float gira=t*.16;
  if(s.w>.985){ float v=fract(s.z+t*.05); float a=s.x*2.*PI+t*.2; c=vec4(1.,.66,.55,2.2*sin(PI*v)*cintila(s)); return vec3(cos(a),0.,sin(a))*(.3+1.5*s.y)+vec3(0.,v*2.8-1.1,0.); }
  if(s.w>.90){ float q=pow(s.x,.9),a=s.y*2.*PI; vec3 n=vec3(cos(a),0.,sin(a)); c=vec4(.20,.40,.24,.08+.42*pow(1.-abs((uR*n).z),2.)); return giraY(caule(q)+n*(.03+.07*smoothstep(.09,0.,q)),gira); }
  if(s.w>.82){ // folhas e sépalas
    float qual=floor(s.x*7.), u=s.y*2.-1., v=s.z, a, L, W; vec3 o; float f0,f1;
    if(s.x<.62){ qual=floor(s.x/.31); a=.35+qual*2.95; o=caule(.42+.2*qual); L=.95; W=.25*pow(sin(PI*pow(v,.75)),.85); f0=.75; f1=1.75; }
    else { qual=floor((s.x-.62)/.076); a=qual*1.2566; o=vec3(0.,-.07,0.); L=.55; W=.10*pow(1.-v,.7); f0=mix(1.35,1.6,uAbre); f1=mix(-.1,2.5,uAbre); }
    if(s.w<.827) u=sign(u); else if(s.w<.832) u*=.03;
    float f=mix(f0,f1,v*.5); vec3 d=vec3(cos(a),0.,sin(a));
    vec3 p=o+d*(L*v*sin(f)+.04)+vec3(sin(a),0.,-cos(a))*u*W+vec3(0.,L*v*cos(f)+abs(u)*W*.4,0.);
    float nerv=smoothstep(.8,1.,cos((v*9.-abs(u)*2.2)*2.*PI));
    c=vec4(mix(vec3(.13,.34,.20),vec3(.46,.72,.46),max(nerv,step(.97,abs(u)))),.34+.45*nerv+.35*step(.97,abs(u))); return giraY(p,gira);
  }
  float i=floor(pow(s.x,.66)*27.), j=pow(i/26.,.85), ac=fract(sin(i*12.9)*437.5), a=i*2.399963;
  float u=s.y*2.-1., v=pow(s.z,.62), beira=0., k=fract(s.w*131.);
  if(k<.085){ v=1.-.03*fract(s.w*977.); beira=1.; } else if(k<.115){ u=sign(u)*(1.-.03*fract(s.w*977.)); beira=.7; }
  vec3 p=petala(j,a,ac,u,v); float e=.03;
  vec3 A=petala(j,a,ac,u-e*sign(u),v)-p, B=petala(j,a,ac,u,v-e)-p;
  vec3 n=normalize(uR*giraY(cross(A,B),gira)+1e-7); if(n.z<0.) n=-n;
  vec3 P=giraY(p,gira);
  float luz=max(dot(n,normalize(vec3(-.5,.75,.5))),0.), fres=pow(1.-n.z,2.4), perto=smoothstep(-.8,.7,(uR*P).z);
  float veio=smoothstep(.72,1.,abs(cos((u*(1.+.25*v)*13.+sin(v*5.+ac*9.)*.3)*1.5708)));
  vec3 cor=mix(vec3(.42,.0,.09),vec3(.95,.07,.22),smoothstep(.15,.75,v)); cor=mix(cor,vec3(1.,.46,.50),clamp(beira*.45+fres*.35+luz*luz*.30,0.,1.));
  c=vec4(cor,(.10+1.15*pow(luz,2.2)+.60*fres+.22*beira)*(1.-.34*veio)*smoothstep(-.05,.5,v)*mix(.45,1.1,perto)); return P;
}
vec3 duas(vec4 s,float t,out vec4 c){
  if(s.w>.965){ c=vec4(.8,.8,1.,3.*cintila(s)); return ceu(s); }
  float lado=step(.5,s.x), at=pow(s.y,1.7)*3.1, q=t-at;
  float R=mix(2.25,.17,smoothstep(-1.,10.,q)), f=q*(.75+.055*q)+lado*PI;
  if(s.z<.13) { at=0.; q=t; R=mix(2.25,.17,smoothstep(-1.,10.,q)); f=q*(.75+.055*q)+lado*PI; }
  vec3 p=vec3(cos(f)*R,.30*R*sin(f*2.+.6),sin(f)*R);
  bool cab=s.z<.13; float fio=floor(fract(s.x*97.)*9.), gf=fio*.698+at*(2.6+.25*fio)+t*.9;
  vec3 frente=normalize(vec3(-sin(f),.5*cos(f*2.+.6),cos(f))), l1=normalize(cross(frente,vec3(0.,1.,0.))), l2=cross(frente,l1);
  float esp=(.018+.075*at)*(.55+.45*sin(fio*2.1));
  p+=(l1*cos(gf)+l2*sin(gf))*esp+esfera(fract(s.w*83.),fract(s.w*311.))*(.004+.012*at);
  if(cab) p=vec3(cos(f)*R,.30*R*sin(f*2.+.6),sin(f)*R)+esfera(fract(s.x*97.),fract(s.w*83.))*.055*fract(s.w*41.);
  vec3 k=lado>.5?mix(vec3(1.,.82,.50),vec3(.95,.34,.08),min(1.,at/2.4)):mix(vec3(1.,.56,.70),vec3(.66,.08,.52),min(1.,at/2.4));
  c=vec4(k,cab?.10:.85*pow(1.-at/3.2,1.2)*(.45+.55*sin(at*9.-t*5.+fio))); return p;
}
float bate(float t){ float f=mod(t,${BATIDA}); return exp(-pow((f-.10)/.065,2.))+.62*exp(-pow((f-.34)/.08,2.)); }
vec3 coracao(vec4 s,float t,out vec4 c){
  float lado=step(.5,s.x);
  if(s.w>.94){ float a=s.y*2.*PI+t*(.12+.2*s.z), r=1.5+1.2*s.z*s.z; c=vec4(mix(vec3(1.,.45,.60),vec3(1.,.78,.45),lado),2.6*cintila(s)*(1.2-s.z)); return vec3(cos(a)*r,(s.x-.5)*.5+.25*sin(a*2.+s.z*3.),sin(a)*r); }
  float a=s.y*2.*PI, h=fract(s.x*2.), z0=sign(s.z-.5), tipo=fract(s.w*61.), fio=0., anda=0.;
  bool dentro=s.w>.86, linha=!dentro&&tipo<.62;
  if(linha){ // fios de luz que dão a volta no coração
    fio=floor(h*46.); h=pow((fio+.5)/46.,1.15)+.030*sin(a*2.+fio*.9+t*.35)*(1.-h)+.014*sin(a*5.-fio*1.7-t*.5); h=clamp(h,0.,1.);
    anda=pow(.5+.5*sin(a*(1.+mod(fio,3.))-t*(1.1+.25*mod(fio,4.))*(lado>.5?1.:-1.)+fio*2.4),5.);
  }
  float ro=sqrt(h), sa=sin(a);
  float X=sa*sa*sa, Y=(13.*cos(a)-5.*cos(2.*a)-2.*cos(3.*a)-cos(4.*a))/16.;
  float dX=3.*sa*sa*cos(a), dY=(-13.*sa+10.*sin(2.*a)+6.*sin(3.*a)+4.*sin(4.*a))/16.;
  float vale=clamp(length(vec2(dX,dY))/1.25,.0,1.25);            // evita amontoar luz nas pontas
  float cheio=pow(max(0.,1.-ro*ro),.5);
  vec3 p=vec3(X*ro,Y*ro+.10*(1.-ro),z0*.66*cheio*(1.-.35*max(0.,-Y*ro)));
  vec3 n=normalize(vec3(p.x*.95,(p.y-.05)*.8,p.z*2.)+1e-5);
  float onda=length(p-vec3(0.,.1,0.))*.10;
  float b=bate(t-onda), b2=uPulso-onda*2.5; b+=b2>0.?1.1*exp(-pow((b2-.12)/.09,2.)):0.;
  vec3 nv=uR*n; float luz=max(dot(nv,normalize(vec3(-.5,.7,.55))),0.), fres=pow(1.-abs(nv.z),2.2), frente=smoothstep(-.4,.3,nv.z);
  vec3 ouro=vec3(1.,.52,.20), ros=vec3(1.,.13,.30);
  if(dentro){ float e=pow(s.z,.6)*.8; c=vec4(1.,.16,.20,(.10+.85*b)*vale); return p*e*1.12*(1.+.09*b); }
  if(linha){ p+=n*.012; c=vec4(mix(ros,ouro,lado),(.30+3.6*anda+.45*fres)*vale*mix(.22,1.,frente)*(1.+.6*b)); }
  else { p*=.985; c=vec4(mix(vec3(.60,.0,.12),vec3(1.,.16,.28),luz+fres*.5),(.10+.62*luz*luz+.34*fres)*vale*mix(.3,1.,frente)*(1.+.9*b)); }
  return p*1.14*(1.+.075*b);
}
vec3 alvo(int q,vec4 s,float t,out vec4 c){
  if(q==0) return nada(s,t,c); if(q==1) return estouro(s,t,c); if(q==2) return galaxia(s,t,c); if(q==3) return planeta(s,t,c);
  if(q==4) return mar(s,t,c); if(q==5) return rosa(s,t,c); if(q==6) return duas(s,t,c); return coracao(s,t,c);
}
void main(){
  vec4 cb,ca; vec3 B=alvo(uB,aS,uT1,cb), T=B; vec4 cor=cb;
  float m=1., meio=0.;
  if(uM<1.){
    vec3 A=alvo(uA,aS,uT0,ca);
    m=smoothstep(0.,1.,clamp(uM*1.7-.7*fract(aS.x*7.3+aS.z*3.1),0.,1.)); T=mix(A,B,m); cor=mix(ca,cb,m); meio=sin(PI*m);
  }
  float k=mix(26.,7.,meio), at=mix(9.,3.6,meio);
  if(uB==1){ k=60.; at=14.; }
  vec3 f=(T-iPos)*k-iVel*at;
  // redemoinho suave durante as passagens
  vec3 w=iPos*1.7+vec3(0.,uT*.23,0.);
  vec3 cur=vec3(sin(w.z)+cos(w.y),sin(w.x)+cos(w.z),sin(w.y)+cos(w.x));
  cur+=.5*vec3(sin(w.z*2.3+1.)+cos(w.y*2.1),sin(w.x*2.2)+cos(w.z*2.4),sin(w.y*2.3)+cos(w.x*2.));
  if(uB!=1) f+=cur*4.2*meio;
  // dedo ou mouse
  vec3 q=uR*(iPos-vec3(0.,uCam.x,0.))-vec3(0.,0.,uCam.y);
  if(q.z<-.3){
    vec2 d=q.xy-uDedo*-q.z; float r=length(d)+1e-4, perto=exp(-r*r*5.);
    vec3 e=vec3((d/r*1.1+vec2(-d.y,d.x)/r*1.7)*perto*uForca*9.,perto*uForca*3.*(aS.z-.3));
    float largo=exp(-r*r*.55);
    e+=vec3((-d/r*min(r*2.6,1.)+vec2(-d.y,d.x)/r*.75)*largo*uPuxa*34.,-(q.z+uCam.y)*largo*uPuxa*22.);
    e+=vec3(d/r,(aS.w-.5)*2.)*exp(-r*r*.5)*uEstouro*(60.+150.*aS.y);
    f+=e*uR;
  }
  vec3 v=iVel+f*uDt; float vm=length(v); if(vm>24.) v*=24./vm;
  oVel=v; oPos=iPos+v*uDt;
  oCor=mix(iCor,cor,1.-exp(-uDt*9.));
}`;

const VS_SOMBRA = `#version 300 es
precision highp float; layout(location=0) in vec2 aUV; uniform mat3 uR; uniform vec4 uCam; uniform vec2 uProj; uniform float uGiro,uAbrir; out float vZ;
const float PI=3.14159265;
${PETALA}
void main(){
  uAbre=uAbrir; float i=float(gl_InstanceID), a=i*2.399963, c=cos(uGiro), s=sin(uGiro);
  vec3 p=petala(pow(i/26.,.85),a,fract(sin(i*12.9)*437.5),aUV.x,aUV.y); p=vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);
  vec3 q=uR*(p-vec3(0.,uCam.x,0.))-vec3(0.,0.,uCam.y); vZ=-q.z;
  gl_Position=vec4(q.xy*uProj+vec2(0.,uCam.z*-q.z),-q.z*1.02-1.01,-q.z);
}`;
const FS_SOMBRA = `#version 300 es
precision highp float; in float vZ; out vec4 o; void main(){ o=vec4(vZ,0.,0.,1.); }`;
const VS_GRAO = `#version 300 es
precision highp float;
layout(location=0) in vec3 iPos; layout(location=2) in vec4 iCor; layout(location=3) in vec4 aS;
uniform mat3 uR; uniform vec4 uCam; uniform vec2 uProj; uniform float uPx,uLuz,uOculta; uniform sampler2D uZ; out vec3 vC;
void main(){
  vec3 q=uR*(iPos-vec3(0.,uCam.x,0.))-vec3(0.,0.,uCam.y);
  gl_Position=vec4(q.xy*uProj+vec2(0.,uCam.z*-q.z),0.,-q.z);
  float fora=abs(-q.z-uCam.y)/uCam.y;                       // longe do foco: maior e mais tênue
  float base=(.0062+.0045*aS.z*aS.z)*uPx/max(-q.z,.3);
  float d=clamp(base+uPx*.0052*max(0.,fora-.22),1.25,46.);
  gl_PointSize=d+1.; vC=iCor.rgb*max(iCor.a,0.)*uLuz*clamp(base*base/(d*d),.012,1.6)*(q.z>-.5?0.:1.);
  if(uOculta>0.){ vec2 e=gl_Position.xy/gl_Position.w*.5+.5; float z=texture(uZ,e).r; if(z>.1) vC*=1.-uOculta*.88*smoothstep(.035,.16,-q.z-z); }
  if(iCor.a*uLuz<.004) gl_Position=vec4(2.,2.,2.,1.);
}`;
const FS_GRAO = `#version 300 es
precision mediump float; in vec3 vC; out vec4 o;
void main(){ float r=length(gl_PointCoord*2.-1.); o=vec4(vC*smoothstep(1.,.35,r),1.); }`;
const VS_TELA = `#version 300 es
out vec2 v; void main(){ v=vec2(gl_VertexID&1,gl_VertexID>>1)*2.; gl_Position=vec4(v*2.-1.,0.,1.); }`;
const FS_COPIA = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uX; uniform float uK; void main(){ o=vec4(texture(uX,v).rgb*uK,1.); }`;
const FS_BORRA = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uX; uniform vec2 uD;
void main(){ vec3 c=texture(uX,v).rgb*.196; float p[4]=float[4](.175,.121,.065,.025);
  for(int i=0;i<4;i++){ vec2 d=uD*(float(i)*1.6+1.1); c+=(texture(uX,v+d).rgb+texture(uX,v-d).rgb)*p[i]; } o=vec4(c,1.); }`;
const FS_FINAL = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uX,uP,uG; uniform float uClarao,uT;
void main(){
  vec3 c=texture(uX,v).rgb+texture(uP,v).rgb*.55+texture(uG,v).rgb*.65;
  c+=uClarao*vec3(1.,.86,.72)*exp(-dot(v-.5,v-.5)*5.);
  float l=dot(c,vec3(.3,.55,.15)); c=mix(vec3(l),c,1.12); c=max(c,0.);
  c=1.-exp(-c*1.35); c=c*c*(1.18-.18*c); c=pow(c,vec3(.80));
  c*=1.-.35*smoothstep(.35,.85,length(v-.5));
  float n=fract(sin(dot(gl_FragCoord.xy+uT,vec2(12.98,78.23)))*43758.5);
  o=vec4(c+(n-.5)/255.*smoothstep(0.,.01,l),1.);
}`;

function programa(vs, fs, tf) {
  const p = gl.createProgram();
  for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  if (tf) gl.transformFeedbackVaryings(p, tf, gl.INTERLEAVED_ATTRIBS);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {};
  for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const k = gl.getActiveUniform(p, i).name; u[k] = gl.getUniformLocation(p, k); }
  return { p, u };
}
let pMove, pSombra, pGrao, pCopia, pBorra, pFinal;
try {
  pMove = programa(VS_MOVE, "#version 300 es\nprecision lowp float; out vec4 o; void main(){o=vec4(0.);}", ["oPos", "oVel", "oCor"]);
  if (FLOAT) pSombra = programa(VS_SOMBRA, FS_SOMBRA);
  pGrao = programa(VS_GRAO, FS_GRAO); pCopia = programa(VS_TELA, FS_COPIA);
  pBorra = programa(VS_TELA, FS_BORRA); pFinal = programa(VS_TELA, FS_FINAL);
} catch (e) { console.error(e); return falhou(); }

// ---------- poeira ----------
const sorte = new Float32Array(N * 4).map(Math.random), bSorte = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, bSorte); gl.bufferData(gl.ARRAY_BUFFER, sorte, gl.STATIC_DRAW);
const lados = [0, 1].map(() => {
  const b = gl.createBuffer(), vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, N * 40, gl.DYNAMIC_COPY);
  [[0, 3, 0], [1, 3, 12], [2, 4, 24]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 40, o); });
  gl.bindBuffer(gl.ARRAY_BUFFER, bSorte); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 0, 0);
  return { b, vao };
});
gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null);
const tf = gl.createTransformFeedback(), vazio = gl.createVertexArray();

// malha das pétalas, usada só para saber quem está na frente
const NU = 16, NV = 18, grade = [], tri = [];
for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) grade.push(i / NU * 2 - 1, j / NV);
for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b = a + NU + 1; tri.push(a, a + 1, b, a + 1, b + 1, b); }
const vaoMalha = gl.createVertexArray();
gl.bindVertexArray(vaoMalha);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(grade), gl.STATIC_DRAW);
gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(tri), gl.STATIC_DRAW);
gl.bindVertexArray(null);

// ---------- telas intermediárias ----------
function alvoTex(w, h) {
  const t = gl.createTexture(), f = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, t);
  if (FLOAT) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
  return { t, f, w, h };
}
let W = 0, H = 0, T = null, fundo = null, qualidade = 1;
function ajusta() {
  const dpr = Math.min(devicePixelRatio || 1, 2) * qualidade, w = Math.max(2, Math.round(innerWidth * dpr)), h = Math.max(2, Math.round(innerHeight * dpr));
  if (w === W && h === H) return;
  W = tela.width = w; H = tela.height = h;
  if (T) Object.values(T).forEach(x => { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); });
  const m = n => [Math.max(2, W >> n), Math.max(2, H >> n)];
  T = { a: alvoTex(W, H), b: alvoTex(W, H), p1: alvoTex(...m(2)), p2: alvoTex(...m(2)), g1: alvoTex(...m(4)), g2: alvoTex(...m(4)), z: alvoTex(...m(1)) };
  gl.bindFramebuffer(gl.FRAMEBUFFER, T.z.f); gl.bindTexture(gl.TEXTURE_2D, T.z.t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  if (fundo) gl.deleteRenderbuffer(fundo);
  fundo = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, fundo);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, T.z.w, T.z.h);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, fundo);
}
function passa(prog, destino, tex, põe) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, destino ? destino.f : null);
  gl.viewport(0, 0, destino ? destino.w : W, destino ? destino.h : H);
  gl.useProgram(prog.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.t); gl.uniform1i(prog.u.uX, 0);
  if (põe) põe(prog.u);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

// ---------- história ----------
const nome = (new URLSearchParams(location.search).get("para") || HISTORIA.para || "").trim().slice(0, 40);
const frase = i => (HISTORIA.frases[i] || "").replace("{nome}", nome ? ", " + nome : "");
const elFrase = $("frase");
let t = 0, atual = 0, anterior = 0, tc = 0, tcAntes = 0, passagem = 1, clarao = 0, pulso = 99, ultimaBatida = -1, mostrada = false;
const mostra = i => { elFrase.textContent = frase(i); requestAnimationFrame(() => elFrase.classList.add("la")); };
function vaiPara(i) {
  anterior = atual; tcAntes = tc; atual = i; tc = 0; passagem = anterior === i ? 1 : 0; mostrada = false; ultimaBatida = -1;
  elFrase.classList.remove("la");
  document.body.classList.toggle("andando", i > 0); document.body.classList.remove("fim");
  $("pular").textContent = i === 7 ? "Ver de novo" : "Pular";
  if (i === 1) { passagem = 1; clarao = calmo ? 0.25 : 1.5; }
  Som.cena(i);
}
function comeca() { if (atual) return; Som.comeca(); vaiPara(1); }
$("comecar").onclick = comeca;
$("pular").onclick = () => { if (atual === 7) { giro = 0; incl = 0; vaiPara(0); } else vaiPara(7); };
$("som").onclick = e => { const l = Som.alterna(); e.currentTarget.textContent = l ? "Som ligado" : "Som desligado"; e.currentTarget.setAttribute("aria-pressed", l); };
document.addEventListener("visibilitychange", () => Som.pausa(document.hidden));

// ---------- toque ----------
let giro = 0, incl = 0, vGiro = 0, vIncl = 0, dedoX = 0, dedoY = 0, forca = 0, puxa = 0, estouro = 0, apertado = false, desde = 0, andou = 0, idp = null;
const onde = e => { dedoX = e.clientX / innerWidth * 2 - 1; dedoY = 1 - e.clientY / innerHeight * 2; };
tela.addEventListener("pointerdown", e => {
  if (idp !== null) return;
  if (!atual) return comeca();
  idp = e.pointerId; tela.setPointerCapture(idp); onde(e); apertado = true; desde = t; andou = 0; vGiro = vIncl = 0;
});
tela.addEventListener("pointermove", e => {
  if (idp !== null && e.pointerId !== idp) return;
  const x = dedoX, y = dedoY; onde(e);
  const mx = (dedoX - x) * innerWidth, my = (dedoY - y) * innerHeight, d = Math.hypot(mx, my) / 2;
  forca = Math.min(1, forca + d * 0.02);
  if (!apertado) return;
  andou += d;
  if (andou > 8 && puxa < 0.3) { giro += mx * 0.0035; incl -= my * 0.0022; vGiro = mx * 0.13; vIncl = -my * 0.07; }
});
const solta = e => {
  if (e.pointerId !== idp) return;
  idp = null; apertado = false;
  if (e.type !== "pointerup") return;
  if (puxa > 0.35) { estouro = 1; Som.sopro(); if (atual === 7) { pulso = 0; Som.batida(1.1); } }
  else if (andou <= 8) { if (atual === 7) { pulso = 0; Som.batida(.9); } else estouro = 0.3; Som.sopro(); }
};
tela.addEventListener("pointerup", solta); tela.addEventListener("pointercancel", solta);
addEventListener("keydown", e => {
  if (e.target.tagName === "BUTTON" && (e.key === " " || e.key === "Enter")) return;
  if (e.key === " " || e.key === "Enter") { if (!atual) comeca(); else if (atual === 7) { pulso = 0; Som.batida(.9); } }
  else if (e.key === "ArrowRight" && atual && atual < 7) vaiPara(atual + 1);
  else if (e.key === "ArrowLeft" && atual > 1) vaiPara(atual - 1);
});

// ---------- quadro ----------
const mix = (a, b, x) => a + (b - a) * x;
const cam = { dist: 5, incl: 0, foco: 0, larg: .8, luz: .1 };
let antes = 0, vez = 0, quantos = N, lento = 0, medidos = 0, sorteio = 0;
function quadro(agora) {
  requestAnimationFrame(quadro);
  const real = (agora - antes) / 1000 || 0, dt = Math.min(0.05, Math.max(0, real)); antes = agora;
  // aparelho lento: menos pixels, depois menos poeira
  if (real > 0 && real < 0.5 && t > 1) { medidos++; if (real > 0.026) lento++; if (medidos >= 50) { if (lento > 30) { if (qualidade > 0.55) qualidade *= 0.8; else quantos = Math.max(35000, quantos * 0.8 | 0); } medidos = lento = 0; } }
  t += dt; tc += dt; tcAntes += dt; pulso += dt; passagem = Math.min(1, passagem + dt / PASSAGEM);
  const C = CENAS[atual];
  if (tc > C.dur) vaiPara(atual + 1);
  if (!mostrada && tc > (atual === 1 ? 1.6 : atual === 0 ? 0.6 : atual === 7 ? 3 : 2.2)) { mostrada = true; mostra(atual); }
  if (mostrada && tc > C.dur - 1.3) elFrase.classList.remove("la");
  if (atual === 7) {
    if (tc > 6.5) document.body.classList.add("fim");
    const b = Math.floor(tc / BATIDA); if (b !== ultimaBatida && tc > 2) { ultimaBatida = b; Som.batida(tc < 6 ? .8 : .45); }
  }
  Som.toca();
  clarao *= Math.exp(-dt * 2.1);
  forca *= Math.exp(-dt * 3); estouro *= Math.exp(-dt * 16);
  const segura = apertado && andou <= 8 && t - desde > 0.28;
  puxa += ((segura || (apertado && puxa > 0.3) ? 1 : 0) - puxa) * (1 - Math.exp(-dt * (apertado ? 2.6 : 12)));
  if (!apertado) { giro += vGiro * dt; incl += vIncl * dt; vGiro *= Math.exp(-dt * 2.2); vIncl *= Math.exp(-dt * 2.2); if (atual !== 7) { giro *= Math.exp(-dt * .5); } incl *= Math.exp(-dt * .5); }
  incl = Math.max(-0.9, Math.min(0.9, incl));
  const s = 1 - Math.exp(-dt * (atual === 1 ? 3 : 1.35));
  for (const k in cam) cam[k] = mix(cam[k], C[k], s);

  ajusta();
  const asp = W / H, tg = 0.36, dist = Math.max(cam.dist, cam.larg / (tg * asp) + (atual === 4 ? 0 : .3));
  const g = atual === 4 ? Math.max(-.35, Math.min(.35, giro)) : giro + (atual === 7 ? .35 * Math.sin(tc * .35) : 0);
  const i = atual === 4 ? Math.max(.02, cam.incl + incl * .3) : cam.incl + incl;
  const cg = Math.cos(g), sg = Math.sin(g), ci = Math.cos(i), si = Math.sin(i);
  const R = [cg, si * sg, -ci * sg, 0, ci, si, sg, -si * cg, ci * cg];

  // 1) move a poeira na placa de vídeo
  const de = lados[vez], para = lados[vez ^= 1], m = pMove.u;
  gl.useProgram(pMove.p);
  gl.uniform1f(m.uDt, dt); gl.uniform1f(m.uT, t); gl.uniform1f(m.uM, passagem); gl.uniform1f(m.uT0, tcAntes); gl.uniform1f(m.uT1, tc);
  gl.uniform1i(m.uA, anterior); gl.uniform1i(m.uB, atual); gl.uniformMatrix3fv(m.uR, false, R); gl.uniform4f(m.uCam, cam.foco, dist, 0, 0);
  gl.uniform2f(m.uDedo, dedoX * tg * asp, dedoY * tg); gl.uniform1f(m.uForca, forca); gl.uniform1f(m.uPuxa, puxa); gl.uniform1f(m.uEstouro, estouro); gl.uniform1f(m.uPulso, pulso);
  gl.bindVertexArray(de.vao); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, tf); gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, para.b);
  gl.enable(gl.RASTERIZER_DISCARD); gl.beginTransformFeedback(gl.POINTS); gl.drawArrays(gl.POINTS, 0, quantos); gl.endTransformFeedback();
  gl.disable(gl.RASTERIZER_DISCARD); gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);

  // profundidade das pétalas, para as da frente encobrirem as de trás
  const suave = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const oculta = !pSombra ? 0 : atual === 5 ? suave(2.6, 5, tc) : anterior === 5 ? 1 - suave(0, .12, passagem) : 0;
  if (oculta > 0) {
    const u = pSombra.u, tr = atual === 5 ? tc : tcAntes;
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.z.f); gl.viewport(0, 0, T.z.w, T.z.h);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    gl.useProgram(pSombra.p); gl.uniformMatrix3fv(u.uR, false, R); gl.uniform4f(u.uCam, cam.foco, dist, 0, 0); gl.uniform2f(u.uProj, 1 / (tg * asp), 1 / tg);
    gl.uniform1f(u.uGiro, tr * .16); gl.uniform1f(u.uAbrir, suave(1.6, 9.5, tr));
    gl.bindVertexArray(vaoMalha); gl.drawElementsInstanced(gl.TRIANGLES, tri.length, gl.UNSIGNED_SHORT, 0, 27); gl.disable(gl.DEPTH_TEST);
  }

  // 2) rastro do quadro anterior + poeira nova
  const rastro = Math.exp(-dt * 17);
  gl.bindVertexArray(vazio); gl.disable(gl.BLEND);
  passa(pCopia, T.a, T.b, u => gl.uniform1f(u.uK, rastro));
  gl.useProgram(pGrao.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
  const px = H / (2 * tg) * Math.max(1, Math.min(1.25, 700 / innerHeight));
  gl.uniformMatrix3fv(pGrao.u.uR, false, R); gl.uniform4f(pGrao.u.uCam, cam.foco, dist, 0, 0); gl.uniform2f(pGrao.u.uProj, 1 / (tg * asp), 1 / tg);
  gl.uniform1f(pGrao.u.uPx, px); gl.uniform1f(pGrao.u.uLuz, cam.luz * (1 - rastro) * 170000 / quantos * Math.min(1.3, Math.pow(dist / cam.dist, 1)) * Math.min(1, .15 + t));
  gl.uniform1f(pGrao.u.uOculta, oculta); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, T.z.t); gl.uniform1i(pGrao.u.uZ, 3); gl.activeTexture(gl.TEXTURE0);
  gl.bindVertexArray(para.vao); gl.drawArrays(gl.POINTS, 0, quantos);
  gl.disable(gl.BLEND); gl.bindVertexArray(vazio);

  // 3) brilho em volta da luz
  const borra = (a, b) => { passa(pBorra, b, a, u => gl.uniform2f(u.uD, 1 / a.w, 0)); passa(pBorra, a, b, u => gl.uniform2f(u.uD, 0, 1 / a.h)); };
  passa(pCopia, T.p1, T.a, u => gl.uniform1f(u.uK, 1)); borra(T.p1, T.p2);
  passa(pCopia, T.g1, T.p1, u => gl.uniform1f(u.uK, 1)); borra(T.g1, T.g2); borra(T.g1, T.g2);
  passa(pFinal, null, T.a, u => {
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.p1.t); gl.uniform1i(u.uP, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, T.g1.t); gl.uniform1i(u.uG, 2);
    gl.uniform1f(u.uClarao, clarao); gl.uniform1f(u.uT, t % 10);
  });
  [T.a, T.b] = [T.b, T.a];
}
tela.addEventListener("webglcontextlost", () => location.reload());
requestAnimationFrame(a => { antes = a; quadro(a); });
})();

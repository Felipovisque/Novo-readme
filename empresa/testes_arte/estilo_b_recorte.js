// B: recorte de papel. O personagem é o próprio objeto (celular com cara), sombra dura.
function peca(desenha, cor, sombra = 22) {
  g.save(); g.translate(sombra, sombra); g.fillStyle = 'rgba(20,10,40,.28)'; g.beginPath(); desenha(); g.fill(); g.restore();
  g.fillStyle = cor; g.beginPath(); desenha(); g.fill();
}
const ret = (x, y, w, h, r) => () => g.roundRect(x, y, w, h, r);
const circ = (x, y, rx, ry = rx) => () => g.ellipse(x, y, rx, ry, 0, 0, 6.283);
function membro(a, b, c, w, cor) {
  g.lineCap = 'round'; g.lineWidth = w; g.strokeStyle = cor;
  g.beginPath(); g.moveTo(...a); g.quadraticCurveTo(...b, ...c); g.stroke();
  peca(circ(c[0], c[1], w*.85), cor, 10);
}
function frame(t) {
  const panico = clamp(back(prog(t, 1.4, .35))), cai = prog(t, 3.4, .5);
  g.fillStyle = t < 1.4 ? '#4cc3b5' : '#f2685c'; g.fillRect(0, 0, W, H);
  g.save(); g.translate(540, 960); g.rotate(t * .15); g.fillStyle = 'rgba(255,255,255,.10)';
  for (let i = 0; i < 12; i++) { g.rotate(6.283/12); g.beginPath(); g.moveTo(0,0); g.lineTo(1500,-170); g.lineTo(1500,170); g.fill(); }
  g.restore();
  peca(ret(-60, 1560, 1200, 460, 60), '#3a2d57', 0);
  const zoom = 1 + .12 * eio(prog(t, 1.4, .25)) - .12 * eio(prog(t, 3.2, .4));
  g.save(); g.translate(540, 1100); g.scale(zoom, zoom); g.translate(-540, -1100);
  const resp = Math.sin(t*4)*.02, treme = t > 1.4 && t < 3.4 ? (rnd(Math.floor(t*30))-.5)*22 : 0;
  g.translate(540 + treme, 1500); g.rotate(eio(cai) * 1.45); g.scale(1 - resp, 1 + resp - eio(cai)*.1); g.translate(-540, -1500);
  membro([420,1380], [380,1480], [390,1575], 44, '#3a2d57');
  membro([660,1380], [700,1480], [690,1575], 44, '#3a2d57');
  const br = lerp(1150, 620, panico), bal = Math.sin(t*30)*40*panico;
  membro([320,1050], [130,1120], [150+bal, br], 40, '#3a2d57');
  membro([760,1050], [950,1120], [930-bal, br], 40, '#3a2d57');
  peca(ret(280, 520, 520, 900, 90), '#2b2b3a');
  peca(ret(312, 560, 456, 820, 60), '#fdf6e3', 0);
  const nivel = t < 1.4 ? lerp(.2, .18, t/1.4) : .015;
  peca(ret(390, 610, 300, 110, 24), '#cfc8b8', 8);
  g.fillStyle = t < 1.4 ? '#35b86b' : '#e53935'; g.fillRect(402, 622, Math.max(14, 276*nivel), 86);
  const olho = lerp(62, 98, panico), pup = lerp(28, 11, panico), pisca = (t % 2.1) > 2 ? .08 : 1;
  for (const s of [-1, 1]) {
    peca(circ(540+s*105, 900, olho, olho*pisca), '#fff', 8);
    peca(circ(540+s*105 + (t < 1.4 ? Math.sin(t*4)*16 : 0), 903, pup, pup*pisca), '#1b1b1f', 0);
    g.lineWidth = 24; g.lineCap = 'round'; g.strokeStyle = '#1b1b1f'; g.beginPath();
    g.moveTo(540+s*180, 810 - 55*panico + 30*panico); g.lineTo(540+s*55, 800 - 90*panico - 25*panico); g.stroke();
  }
  if (cai > .9) { g.lineWidth = 26; g.strokeStyle = '#1b1b1f';
    for (const s of [-1,1]) { g.fillStyle='#fdf6e3'; g.fillRect(540+s*105-90, 780, 180, 220);
      g.beginPath(); g.moveTo(540+s*105-50,860); g.lineTo(540+s*105+50,950); g.moveTo(540+s*105+50,860); g.lineTo(540+s*105-50,950); g.stroke(); } }
  const m = 25 + boca(t)*70 + 50*panico;
  peca(circ(540, 1140, 95, m*(1-cai*.8)), '#7a2630', 0);
  peca(circ(540, 1140 + m*.55*(1-cai), 55, m*.3*(1-cai)+4), '#ff8a80', 0);
  g.restore();
  const fase = t < 1.4 ? ['20%: relaxa', 0] : t < 3.4 ? ['1%!!!', 1.4] : ['adeus', 3.4];
  texto(fase[0], 540, 270, fase[1] === 1.4 ? 220 : 130, '#fff4b0', '#2b2b3a', prog(t, fase[1], .3));
}

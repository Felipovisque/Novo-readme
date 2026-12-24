// C: pixel art. Desenha em 180x320 e amplia 6x sem suavizar.
const p = document.createElement('canvas'); p.width = 180; p.height = 320; const q = p.getContext('2d');
const R = (x, y, w, h, c) => { q.fillStyle = c; q.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
function frame(t) {
  const alerta = t >= 1.4, run = eio(prog(t, 3.2, 1.6)), passo = Math.floor(t*10) % 2;
  R(0,0,180,320, alerta ? '#3b1426' : '#1d2b53');
  for (let i = 0; i < 40; i++) R(rnd(i)*180, rnd(i+9)*170, 1, 1, '#8b9bb4');
  R(14,60,44,52,'#c2c3c7'); R(17,63,38,46,'#0b1020'); R(35,63,2,46,'#c2c3c7'); R(40,70,10,10,'#fff1e8');
  R(0,250,180,70,'#5f3a2a'); for (let x = 0; x < 180; x += 24) R(x,250,1,70,'#3f261c');
  R(100,210,70,40,'#7e2553'); R(96,200,8,50,'#7e2553');
  const x = 62 + run*140 + (alerta && t < 3.2 ? (Math.floor(t*20)%2) : 0);
  const y = 190 - Math.sin(prog(t,1.4,.5)*Math.PI)*22 + (Math.floor(t*4)%2);
  // bicho original: uma "batata" laranja
  R(x+4,y-26,36,4,'#000'); R(x,y-22,44,66,'#000'); R(x+2,y-22,40,64,'#ffa300'); R(x+4,y-24,36,2,'#ffa300');
  R(x+4,y+24,36,16,'#ffcc66');
  const legs = run > 0 ? (passo ? 6 : -6) : 0;
  R(x+8+legs,y+44,8,14,'#000'); R(x+28-legs,y+44,8,14,'#000');
  const br = alerta ? -30 : 6; R(x-8,y+10+br,8,20,'#ffa300'); R(x+44,y+10+br,8,20,'#ffa300');
  const s = alerta ? 4 : 0, pisca = (t % 2.2) > 2.08;
  for (const ex of [x+7, x+25]) { R(ex-1,y-10-s,14,pisca?2:12+s,'#fff1e8'); if (!pisca) R(ex+(alerta?5:7),y-5-s/2,alerta?2:5,alerta?2:5,'#000'); }
  const m = 2 + boca(t)*8 + (alerta ? 4 : 0); R(x+15,y+10,14,m,'#4a0f1e');
  if (!alerta || run === 0) { R(x+50,y-4,16,28,'#000'); R(x+52,y-2,12,24,'#83769c'); R(x+54,y+6,alerta?2:4,6,alerta?'#ff004d':'#00e436'); }
  g.imageSmoothingEnabled = false; g.drawImage(p, 0, 0, W, H);
  const fase = !alerta ? ['SUSSA', 0] : t < 3.2 ? ['1%!', 1.4] : ['CORRE!', 3.2];
  texto(fase[0], 540, 260, 170, '#ffec27', '#000', prog(t, fase[1], .25));
}

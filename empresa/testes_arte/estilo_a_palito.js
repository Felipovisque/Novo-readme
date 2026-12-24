// A: boneco palito com cara grande, traço que "treme" (8 vezes por segundo), papel.
let semente = 0, n = 0;
function traco(pts, w = 16, cor = '#1b1b1f', fill) {
  const j = () => (rnd(semente + (n++) * 7.3) - .5) * 9;
  g.beginPath(); g.moveTo(pts[0][0] + j(), pts[0][1] + j());
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i-1], [bx, by] = pts[i];
    g.quadraticCurveTo((ax+bx)/2 + j()*1.6, (ay+by)/2 + j()*1.6, bx + j(), by + j());
  }
  if (fill) { g.fillStyle = fill; g.fill(); }
  g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = cor; g.stroke();
}
const elipse = (x, y, rx, ry, w, cor, fill) =>
  traco(Array.from({length: 17}, (_, i) => [x + rx*Math.cos(i/16*6.283), y + ry*Math.sin(i/16*6.283)]), w, cor, fill);

function frame(t) {
  semente = Math.floor(t * 8) * 100; n = 0;
  g.fillStyle = '#f6f1e4'; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#cfdbe6'; g.lineWidth = 3;
  for (let y = 120; y < H; y += 90) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  const susto = back(prog(t, 1.4, .35)), corre = eio(prog(t, 3.2, 1.6));
  const treme = t > 1.4 && t < 3.2 ? (rnd(Math.floor(t*30)) - .5) * 16 : 0;
  const x = 540 + treme + corre * 900, pulo = -Math.sin(prog(t, 1.4, .5) * Math.PI) * 140;
  const y = 1180 + pulo + Math.sin(t*3)*6, anda = t > 3.2 ? Math.sin(t*22) : 0;
  g.save(); g.translate(x, y); g.rotate(corre > 0 ? .2 : 0); g.translate(-x, -y);
  traco([[x, y-170], [x, y+150]], 22);
  traco([[x, y+150], [x-90 + anda*130, y+300], [x-110 + anda*170, y+440]], 22);
  traco([[x, y+150], [x+90 - anda*130, y+300], [x+110 - anda*170, y+440]], 22);
  const braco = lerp(40, -210, clamp(susto));
  traco([[x, y-110], [x-150, y-20], [x-230, y+braco]], 20);
  traco([[x, y-110], [x+140, y-40], [x+170, y-130]], 20);
  // celular na mão
  traco([[x+130, y-290], [x+240, y-280], [x+225, y-90], [x+118, y-100], [x+130, y-290]], 12, '#1b1b1f', '#2c2c34');
  const bat = t < 1.4 ? '20%' : '1%';
  g.fillStyle = t < 1.4 ? '#7ee081' : '#ff5a4d'; g.font = '900 46px Inter'; g.textAlign = 'center'; g.fillText(bat, x+178, y-175);
  // cabeça e cara
  const hy = y - 390;
  elipse(x, hy, 215, 205, 20, '#1b1b1f', '#fffdf6');
  const olho = lerp(48, 82, clamp(susto)), pup = lerp(19, 8, clamp(susto));
  const pisca = (t % 2.3) > 2.18 ? .1 : 1, olha = t < 1.4 ? 14 : 0;
  for (const s of [-1, 1]) {
    elipse(x + s*88, hy-25, olho, olho*pisca, 11, '#1b1b1f', '#fff');
    elipse(x + s*88 + olha, hy-22, pup, pup*pisca, 10, '#1b1b1f', '#1b1b1f');
    const sb = lerp(0, -55, clamp(susto));
    traco([[x + s*140, hy-100+sb + 18*susto], [x + s*45, hy-105+sb - 22*susto]], 15);
  }
  const abre = 12 + boca(t) * 55 + 35*clamp(susto);
  elipse(x + 5, hy+105, t > 1.4 ? 62 : 52, abre, 12, '#1b1b1f', '#7a2630');
  g.restore();
  if (t > 1.6 && t < 3.6) { // gota de suor
    const k = (t*1.3) % 1;
    traco([[x-235, y-500+k*120], [x-262, y-440+k*120], [x-235, y-415+k*120], [x-212, y-442+k*120], [x-235, y-500+k*120]], 9, '#1b1b1f', '#8fd0ff');
  }
  traco([[60, 1625], [520, 1618], [1020, 1630]], 12);
  texto(t < 1.4 ? 'TÁ TRANQUILO' : t < 3.2 ? '1% ?!' : 'CADÊ O CARREGADOR', 540, 330,
        t < 3.2 ? (t < 1.4 ? 100 : 190) : 84, '#fff', '#1b1b1f', prog(t, t < 1.4 ? .0 : t < 3.2 ? 1.4 : 3.2, .3));
}

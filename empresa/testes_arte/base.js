// Funções comuns. Tudo é função do tempo t (segundos): o mesmo t gera o mesmo quadro.
const W = 1080, H = 1920, FPS = 30;
const cv = document.getElementById('c'), g = cv.getContext('2d');
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const prog = (t, ini, dur) => clamp((t - ini) / dur);
const lerp = (a, b, k) => a + (b - a) * k;
const eio = k => k < .5 ? 4*k*k*k : 1 - Math.pow(-2*k + 2, 3) / 2;          // suave
const back = k => 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2);  // passa do ponto e volta
const rnd = s => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
// Boca: no vídeo real, ENV[quadro] = volume da narração (0..1), ver envelope.py
const boca = t => window.ENV ? (window.ENV[Math.floor(t * FPS)] || 0) : Math.abs(Math.sin(t * 17) * Math.sin(t * 5.3));
function texto(str, x, y, px, cor, contorno, k = 1) {
  if (k <= 0) return;
  g.save(); g.translate(x, y); g.scale(back(k), back(k));
  g.font = `900 ${px}px Inter, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineJoin = 'round'; g.lineWidth = px * .22; g.strokeStyle = contorno; g.strokeText(str, 0, 0);
  g.fillStyle = cor; g.fillText(str, 0, 0); g.restore();
}

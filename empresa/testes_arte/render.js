// Uso: node render.js estilo_a_palito saida.mp4 [segundos] [processos]
//      node render.js estilo_a_palito quadro.png --t=2.2
// Precisa do playwright global (NODE_PATH=$(npm root -g)) e do ffmpeg.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { spawn, execFileSync } = require('child_process');
const [estilo, saida, a3 = '5', a4 = '4'] = process.argv.slice(2);
const FPS = 30;
const html = '<canvas id="c" width="1080" height="1920"></canvas><script>' +
  ['base.js', estilo + '.js'].map(f => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n') + '</script>';

async function pagina() {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.setContent(html); await p.evaluate(() => document.fonts.load('900 100px Inter'));
  return [b, p];
}
const quadro = (p, t, tipo) => p.evaluate(([t, tipo]) => { frame(t); return cv.toDataURL(tipo, .92).split(',')[1]; }, [t, tipo])
  .then(s => Buffer.from(s, 'base64'));

async function trecho(ini, fim, arq) {
  const [b, p] = await pagina();
  const ff = spawn('ffmpeg', ['-loglevel','error','-y','-f','image2pipe','-framerate',''+FPS,'-i','-',
    '-c:v','libx264','-preset','veryfast','-crf','20','-threads','2','-pix_fmt','yuv420p',arq], { stdio: ['pipe','inherit','inherit'] });
  const fechou = new Promise((ok, no) => ff.on('close', c => c ? no(new Error('ffmpeg ' + c)) : ok()));
  for (let i = ini; i < fim; i++)
    if (!ff.stdin.write(await quadro(p, i / FPS, 'image/jpeg'))) await new Promise(r => ff.stdin.once('drain', r));
  ff.stdin.end(); await fechou; await b.close();
}

(async () => {
  if (a3.startsWith('--t=')) {
    const [b, p] = await pagina(); fs.writeFileSync(saida, await quadro(p, +a3.slice(4), 'image/png')); return b.close();
  }
  const t0 = Date.now(), total = Math.round(+a3 * FPS), N = +a4, tam = Math.ceil(total / N);
  const partes = [...Array(N).keys()].map(i => `${saida}.p${i}.mp4`);
  await Promise.all(partes.map((arq, i) => trecho(i * tam, Math.min(total, (i+1) * tam), arq)));
  fs.writeFileSync(saida + '.txt', partes.map(a => `file '${path.resolve(a)}'`).join('\n'));
  execFileSync('ffmpeg', ['-loglevel','error','-y','-f','concat','-safe','0','-i',saida+'.txt','-c','copy',saida]);
  [...partes, saida + '.txt'].forEach(f => fs.unlinkSync(f));
  const s = (Date.now() - t0) / 1000;
  console.log(`${estilo}: ${total} quadros em ${s.toFixed(1)} s = ${(total/s).toFixed(1)} q/s (${N} proc.)`);
})();

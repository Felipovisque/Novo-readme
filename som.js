// Trilha tocada ao vivo pelo navegador: nenhum arquivo de áudio.
const Som = (() => {
  let ac, saida, eco, ligado = true, acorde = null, relogio = 0, proxima = 0, passo = 0, mar;
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  // um acorde (notas MIDI) para cada cena
  const ACORDES = [
    [38, 57, 62], [38, 57, 62, 66, 69], [35, 54, 62, 66, 73], [43, 55, 62, 66, 71],
    [40, 55, 59, 66, 71], [45, 57, 61, 64, 71], [35, 54, 62, 66, 69], [38, 57, 62, 66, 73],
  ];
  const FINAL = [[38, 57, 62, 66, 73], [43, 55, 62, 66, 71], [35, 54, 62, 66, 69], [45, 57, 61, 64, 71]];
  const RITMO = [0, .45, .5, .42, .6, .42, .36, .46]; // segundos entre notas; 0 = silêncio
  let cena = 0, compasso = 0;

  function nota(freq, quando, dur, vol, ataque, tipo, corte) {
    const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
    o.type = tipo; o.frequency.value = freq; f.type = "lowpass"; f.frequency.value = corte;
    g.gain.setValueAtTime(0, quando);
    g.gain.linearRampToValueAtTime(vol, quando + ataque);
    g.gain.exponentialRampToValueAtTime(1e-4, quando + dur);
    o.connect(f).connect(g); g.connect(saida); g.connect(eco);
    o.start(quando); o.stop(quando + dur + .05);
    return o;
  }
  const tecla = (m, q, vol) => { // timbre de piano macio
    nota(hz(m), q, 2.8, vol, .008, "sine", 5000);
    nota(hz(m) * 2.001, q, 1.3, vol * .28, .005, "sine", 6000);
    nota(hz(m) * 3.003, q, .5, vol * .09, .003, "sine", 7000);
  };
  const cama = (notas, q, dur) => notas.forEach((m, i) => [-4, 4].forEach(d =>
    nota(hz(m), q, dur, i ? .017 : .05, dur * .35, i ? "sawtooth" : "sine", i ? 620 : 300).detune.value = d));
  function ruido(seg, laco) {
    const b = ac.createBuffer(1, ac.sampleRate * seg, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = ac.createBufferSource(); n.buffer = b; n.loop = !!laco; return n;
  }
  function monta(contexto) {
    ac = contexto;
    saida = ac.createGain(); saida.gain.value = ligado ? .8 : 0;
    const c = ac.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 5;
    saida.connect(c).connect(ac.destination);
    const tam = ac.sampleRate * 4, imp = ac.createBuffer(2, tam, ac.sampleRate);
    for (let k = 0; k < 2; k++) { const d = imp.getChannelData(k); for (let i = 0; i < tam; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / tam, 3.2); }
    eco = ac.createGain(); eco.gain.value = .5;
    const r = ac.createConvolver(); r.buffer = imp; eco.connect(r).connect(saida);
    mar = ac.createGain(); mar.gain.value = 0;
    const n = ruido(4, true), f = ac.createBiquadFilter(), o = ac.createOscillator(), og = ac.createGain();
    f.type = "lowpass"; f.frequency.value = 520; o.frequency.value = .16; og.gain.value = 260;
    o.connect(og).connect(f.frequency); n.connect(f).connect(mar).connect(saida); n.start(); o.start();
  }
  return {
    comeca() {
      const A = window.AudioContext || window.webkitAudioContext;
      if (!A) return;
      if (!ac) monta(new A());
      ac.resume();
    },
    monta, // usado para renderizar a trilha fora do tempo real
    alterna() { ligado = !ligado; if (ac) saida.gain.setTargetAtTime(ligado ? .8 : 0, ac.currentTime, .12); return ligado; },
    pausa(p) { if (ac) p ? ac.suspend() : ac.resume(); },
    cena(i, q) {
      cena = i; if (!ac) return;
      q ??= ac.currentTime; compasso = 0; passo = 0;
      acorde = ACORDES[i]; proxima = q + (i === 1 ? 2.4 : .3); relogio = q;
      mar.gain.setTargetAtTime(i === 4 ? .16 : 0, q, 1.2);
      if (i === 1) { // o grande estouro
        const o = nota(110, q, 5, .75, .02, "sine", 400);
        o.frequency.setValueAtTime(110, q); o.frequency.exponentialRampToValueAtTime(27, q + 2.2);
        const n = ruido(4), f = ac.createBiquadFilter(), g = ac.createGain();
        f.type = "lowpass"; f.frequency.setValueAtTime(5000, q); f.frequency.exponentialRampToValueAtTime(90, q + 3.4);
        g.gain.setValueAtTime(.3, q); g.gain.exponentialRampToValueAtTime(1e-4, q + 3.8);
        n.connect(f).connect(g); g.connect(saida); g.connect(eco); n.start(q);
      }
    },
    // chamado a cada quadro: agenda só o próximo instante
    toca(agora) {
      if (!ac || !acorde) return;
      agora ??= ac.currentTime;
      if (agora >= relogio) {
        if (cena === 7) acorde = FINAL[compasso % 4];
        cama(acorde, agora, 8.5); compasso++; relogio = agora + (cena === 7 ? 6.6 : 7);
      }
      const r = RITMO[cena];
      if (!r) return;
      if (proxima < agora - 1) proxima = agora;
      while (proxima < agora + .12) {
        const ordem = [1, 3, 2, 4, 3, 2, 4, 1], n = acorde[ordem[passo % 8] % acorde.length];
        if (passo % 8 !== 7) tecla(n + (passo % 16 > 8 ? 12 : 0), Math.max(proxima, agora), .085 + .03 * (passo % 4 === 0));
        passo++; proxima += r;
      }
    },
    batida(forca = 1, q) {
      if (!ac) return;
      q ??= ac.currentTime;
      [[0, .5, 62], [.24, .34, 52]].forEach(([d, v, f]) => {
        const o = nota(f, q + d, .32, v * forca, .008, "sine", 200);
        o.frequency.setValueAtTime(f * 1.5, q + d); o.frequency.exponentialRampToValueAtTime(f * .7, q + d + .2);
      });
    },
    sopro() { if (ac && acorde) [2, 3, 4].forEach((k, i) => tecla(acorde[k % acorde.length] + 12, ac.currentTime + i * .07, .06)); },
  };
})();

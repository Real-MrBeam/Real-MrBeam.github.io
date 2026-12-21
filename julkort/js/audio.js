// Ljudet i kortet: vind och vinterstämning med bjällror på avstånd (allt syntetiserat med
// Web Audio, inga ljudfiler), bjällrorna i granen och inspelningarna i site/ljud/.
// Webbläsare spelar inget ljud förrän man har tryckt någonstans, därför startar allt i unlock().

export function createAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, master = null, ambBus = null, started = false;
  let windBody = null, windWhistle = null, whistleBand = null, windPan = null;
  let white = null, brown = null;
  let introLevel = 0, lastIntro = -1, duckCount = 0;
  let muted = false;
  // ljudet är alltid på från början (av/på-knappen är borttagen, ett sparat "av" gäller inte)
  const clips = new Map();

  function noiseBuffer(seconds, kind) {
    const n = Math.floor(ctx.sampleRate * seconds), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
    }
    // mjuk skarv så att slingan inte klickar
    const f = Math.min(n >> 1, ctx.sampleRate * 0.05);
    for (let i = 0; i < f; i++) { const a = i / f; d[i] = d[i] * a + d[n - f + i] * (1 - a); }
    return b;
  }
  function loop(buffer) {
    const s = ctx.createBufferSource();
    s.buffer = buffer; s.loop = true;
    s.start();
    return s;
  }

  // ---- vind: ett mörkt sus (brunt brus) och ett ljusare vinande (bandpassat brus)
  function startWind() {
    windPan = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    windPan.connect(ambBus);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 380;
    windBody = ctx.createGain(); windBody.gain.value = 0;
    loop(brown).connect(lp).connect(windBody).connect(windPan);
    whistleBand = ctx.createBiquadFilter();
    whistleBand.type = 'bandpass'; whistleBand.frequency.value = 700; whistleBand.Q.value = 1.3;
    windWhistle = ctx.createGain(); windWhistle.gain.value = 0;
    loop(white).connect(whistleBand).connect(windWhistle).connect(windPan);
    gust();
  }
  // byar: nivå, tonhöjd och riktning ändras långsamt och slumpvis
  function gust() {
    if (!ctx) return;
    const t = ctx.currentTime, k = introLevel;
    const g = 0.6 + Math.random() * 0.6;
    windBody.gain.setTargetAtTime((0.01 + 0.34 * k) * g, t, 0.9);
    windWhistle.gain.setTargetAtTime((0.002 + 0.1 * k) * g * (0.6 + Math.random() * 0.6), t, 1.1);
    whistleBand.frequency.setTargetAtTime(480 + Math.random() * 520 + 1300 * k, t, 1.4);
    if (windPan.pan) windPan.pan.setTargetAtTime((Math.random() - 0.5) * 0.7, t, 2.5);
    setTimeout(gust, 700 + Math.random() * 1600);
  }

  // ---- små bjällror (granen)
  function bellHits(out, t, f, amp) {
    const nyq = ctx.sampleRate / 2 * 0.9;
    for (const [mul, a, dec] of [[1, 1, 0.45], [2.32, 0.45, 0.22], [4.25, 0.25, 0.12], [6.8, 0.12, 0.07]]) {
      if (f * mul > nyq) continue;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = f * mul;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(amp * a, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
      o.connect(g).connect(out);
      o.start(t); o.stop(t + dec + 0.03);
    }
    const n = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), ng = ctx.createGain();
    n.buffer = white;
    bp.type = 'bandpass'; bp.frequency.value = 6500 + Math.random() * 2500; bp.Q.value = 3;
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(amp * 0.5, t + 0.002);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    n.connect(bp).connect(ng).connect(out);
    n.start(t, Math.random()); n.stop(t + 0.06);
  }

  // ---- robotens ånglok
  // En utgång med kompressor, så att de tunga ljuden kan vara starka utan att spricka.
  function heavyOut(gain) {
    const out = ctx.createGain(); out.gain.value = gain;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 8; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    out.connect(comp).connect(master);
    return out;
  }

  function noiseHit(out, t, buf, type, f, q, amp, attack, decay, sweepTo) {
    const n = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = buf; n.loop = true;
    fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (sweepTo) fl.frequency.exponentialRampToValueAtTime(sweepTo, t + decay);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(amp, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    n.connect(fl).connect(g).connect(out);
    n.start(t, Math.random() * buf.duration * 0.9); n.stop(t + attack + decay + 0.05);
  }

  function thump(out, t, f0, f1, amp, decay) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + decay * 0.6);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(amp, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    o.connect(g).connect(out); o.start(t); o.stop(t + decay + 0.05);
  }

  // ett tungt tjoff ur skorstenen; len = tid till nästa tjoff
  function chuff(out, t, amp, accent, len) {
    const d = Math.min(0.5, len * 0.9);
    noiseHit(out, t, white, 'bandpass', 520, 0.7, 0.9 * amp, 0.012, d, 260);      // själva tjoffet
    noiseHit(out, t, white, 'highpass', 2600, 0.5, 0.22 * amp, 0.02, d * 0.9);    // ångans sus
    thump(out, t, 80, 36, (accent ? 0.75 : 0.5) * amp, 0.28);                      // tyngden
    if (accent) {
      // vevstakens tunga klonk
      for (const [f, a, dd] of [[178, 0.06, 0.5], [431, 0.04, 0.35], [776, 0.025, 0.25], [1193, 0.015, 0.18]]) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.value = f * (0.98 + Math.random() * 0.04);
        const tt = t + 0.05;
        g.gain.setValueAtTime(0.0001, tt);
        g.gain.exponentialRampToValueAtTime(a * amp, tt + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, tt + dd);
        o.connect(g).connect(out); o.start(tt); o.stop(tt + dd + 0.05);
      }
    }
  }

  // maskinens mullrande under tjoffen
  function rumble(out, t0, t1) {
    const n = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = brown; n.loop = true;
    lp.type = 'lowpass'; lp.frequency.value = 160;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.5, t0 + 0.6);
    g.gain.setTargetAtTime(0.0001, t1, 0.35);
    n.connect(lp).connect(g).connect(out); n.start(t0); n.stop(t1 + 2);
  }

  // en djup ångbåtsvissla (ett ackord av sågtandsvågor genom ett mjukt filter) och sedan ett stort ångpys
  function horn(out, t, dur) {
    const lp = ctx.createBiquadFilter(), g = ctx.createGain();
    lp.type = 'lowpass'; lp.frequency.value = 1100; lp.Q.value = 0.7;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.14);
    g.gain.setValueAtTime(0.16, t + dur - 0.1);
    g.gain.setTargetAtTime(0.0001, t + dur - 0.1, 0.12);
    lp.connect(g).connect(out);
    for (const f of [138, 174, 207]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f * 0.95, t);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.18);
      o.detune.value = (Math.random() - 0.5) * 8;
      o.connect(lp); o.start(t); o.stop(t + dur + 0.8);
    }
    noiseHit(out, t, white, 'bandpass', 760, 2.5, 0.12, 0.1, dur);                   // luften i visslan
    noiseHit(out, t + dur - 0.15, white, 'highpass', 1800, 0.5, 0.3, 0.05, 1.5);       // ångan pyser ut
  }

  // en smäll och konfetti som prasslar ner
  function boomSound() {
    const t = ctx.currentTime, out = heavyOut(1.2);
    noiseHit(out, t, brown, 'lowpass', 2400, 0.8, 1.0, 0.01, 1.4, 90);
    noiseHit(out, t, white, 'lowpass', 5000, 0.7, 0.5, 0.005, 0.5, 400);
    thump(out, t, 95, 28, 0.9, 0.9);
    for (let i = 0; i < 34; i++) {
      const tt = t + 0.08 + Math.random() * 1.4;
      noiseHit(master, tt, white, 'bandpass', 2500 + Math.random() * 3500, 2, 0.04 + Math.random() * 0.07, 0.002, 0.03);
    }
  }

  // ---- UFO:t
  function ufoHum() {
    const now = ctx.currentTime;
    const out = ctx.createGain(); out.gain.setValueAtTime(0.0001, now); out.gain.exponentialRampToValueAtTime(0.1, now + 0.8);
    out.connect(master);
    const trem = ctx.createGain(); trem.gain.value = 1; trem.connect(out);
    const tl = ctx.createOscillator(), tg = ctx.createGain(); tl.frequency.value = 8; tg.gain.value = 0.25;
    tl.connect(tg).connect(trem.gain);
    const oscs = [];
    for (const [f, type, a] of [[110, 'sine', 0.5], [111.5, 'sine', 0.4], [220, 'triangle', 0.12]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.value = f; g.gain.value = a;
      o.connect(g).connect(trem); oscs.push(o);
    }
    // ett svävande theremin-pip ovanpå
    const th = ctx.createOscillator(), thg = ctx.createGain(), vib = ctx.createOscillator(), vg = ctx.createGain();
    th.frequency.value = 660; thg.gain.value = 0.1; vib.frequency.value = 5.5; vg.gain.value = 30;
    vib.connect(vg).connect(th.frequency); th.connect(thg).connect(trem); oscs.push(th, vib, tl);
    oscs.forEach(o => o.start(now));
    return {
      away() {   // flyger iväg: tonen stiger och tonar bort
        const t = ctx.currentTime;
        oscs.slice(0, 4).forEach(o => o.frequency.exponentialRampToValueAtTime(o.frequency.value * 2.2, t + 1.4));
        out.gain.setTargetAtTime(0.0001, t + 0.3, 0.35);
        oscs.forEach(o => o.stop(t + 2.5));
      },
      stop() { const t = ctx.currentTime; out.gain.setTargetAtTime(0.0001, t, 0.08); oscs.forEach(o => o.stop(t + 0.6)); },
    };
  }

  function setMasterGain() {
    if (!master) return;
    master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.08);
    for (const a of clips.values()) a.muted = muted;
  }

  const api = {
    get muted() { return muted; },
    get started() { return started; },
    get context() { return ctx; },      // för test
    get output() { return master; },

    // anropas vid första trycket: skapar ljudet och startar vinden
    unlock() {
      if (!AC) return;
      if (!ctx) {
        ctx = new AC();
        master = ctx.createGain(); master.gain.value = muted ? 0 : 1;
        master.connect(ctx.destination);
        ambBus = ctx.createGain(); ambBus.gain.value = 1;
        ambBus.connect(master);
        white = noiseBuffer(2, 'white');
        brown = noiseBuffer(4, 'brown');
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) ctx.suspend(); else ctx.resume();
        });
      }
      if (ctx.state === 'suspended') ctx.resume();
      if (!started) {
        started = true;
        startWind();
      }
    },

    // vindens styrka under introt (1 = susande fart genom dimman, 0 = lugnt)
    wind(k) {
      introLevel = k;
      if (!ctx || !started || Math.abs(k - lastIntro) < 0.01) return;
      lastIntro = k;
      const t = ctx.currentTime;
      windBody.gain.setTargetAtTime(0.01 + 0.34 * k, t, 0.12);
      windWhistle.gain.setTargetAtTime(0.002 + 0.1 * k, t, 0.12);
      whistleBand.frequency.setTargetAtTime(650 + 1300 * k, t, 0.2);
    },

    // bjällrorna i granen
    jingle() {
      api.unlock();
      if (!ctx) return;
      const now = ctx.currentTime + 0.02, out = ctx.createGain();
      out.gain.value = 0.16;
      out.connect(master);
      [0, 0.2, 0.42].forEach((s0, si) => {
        for (let i = 0; i < 6; i++) {
          bellHits(out, now + s0 + i * 0.022 + Math.random() * 0.02, 2300 + Math.random() * 1700,
            (0.35 + Math.random() * 0.4) * (1 - si * 0.28));
        }
      });
    },

    // Robotens ånglok: tunga tjoff som går tätare och tätare, ett mullrande under, och en djup vissla
    // och ett stort ångpys när den stannar. Returnerar tidpunkterna (sekunder från nu) för varje tjoff,
    // så att röken och skakningen följer ljudet även när ljudet är avstängt.
    chug() {
      const beats = [];
      const n = 16;
      let t = 0.1;
      for (let i = 0; i < n; i++) {
        beats.push(t);
        const k = i / (n - 1);
        const len = 0.62 - 0.42 * Math.min(1, k * 1.35) + (k > 0.85 ? (k - 0.85) * 0.9 : 0);
        t += len * (0.96 + Math.random() * 0.08);
      }
      const hiss = t + 0.05;
      const HORN = 1.3;
      const res = { beats, hiss, horn: HORN, end: hiss + HORN + 1.2, stop() {} };
      api.unlock();
      if (!ctx) return res;
      const now = ctx.currentTime;
      const out = heavyOut(1.1);
      rumble(out, now, now + hiss);
      beats.forEach((b, i) => {
        const len = (beats[i + 1] ?? hiss) - b;
        chuff(out, now + b, 0.8 + 0.2 * Math.min(1, i / 6), i % 4 === 0, len);
      });
      horn(out, now + hiss, HORN);
      res.stop = () => out.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.04);
      return res;
    },

    boom() { if (ctx) boomSound(); },

    // en gnista från robotens skiva: ett litet knaster
    spark() {
      if (!ctx) return;
      const t = ctx.currentTime;
      for (let i = 0; i < 5; i++) {
        noiseHit(master, t + i * 0.012 + Math.random() * 0.01, white, 'bandpass', 3000 + Math.random() * 4000, 2, 0.09 + Math.random() * 0.08, 0.001, 0.015);
      }
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(3600, t); o.frequency.exponentialRampToValueAtTime(900, t + 0.06);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.03, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
      o.connect(g).connect(master); o.start(t); o.stop(t + 0.08);
    },

    // ---- kuvertet
    knifeTick() {      // silvret klirrar till när man tar i kniven
      if (!ctx) return;
      const t = ctx.currentTime;
      for (const [f, a, d] of [[2630, 0.03, 0.35], [4170, 0.018, 0.22], [6020, 0.01, 0.15]]) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(a, t + 0.002);
        g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(g).connect(master); o.start(t); o.stop(t + d + 0.05);
      }
    },
    // kniven som skär genom papperet: ett rispande sus som följer farten, och små knaster
    paperCut() {
      if (!ctx) return { speed() {}, end() {} };
      const t = ctx.currentTime;
      const n = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
      n.buffer = white; n.loop = true;
      bp.type = 'bandpass'; bp.frequency.value = 3000; bp.Q.value = 0.9;
      g.gain.value = 0;
      n.connect(bp).connect(g).connect(master); n.start(t);
      const n2 = ctx.createBufferSource(), bp2 = ctx.createBiquadFilter(), g2 = ctx.createGain();
      n2.buffer = brown; n2.loop = true;
      bp2.type = 'bandpass'; bp2.frequency.value = 900; bp2.Q.value = 1.4;
      g2.gain.value = 0;
      n2.connect(bp2).connect(g2).connect(master); n2.start(t);
      let last = 0;
      return {
        speed(v) {
          const now = ctx.currentTime, a = Math.min(1, Math.max(0, v) * 0.9);
          g.gain.setTargetAtTime(0.24 * a, now, 0.03);
          g2.gain.setTargetAtTime(0.75 * a, now, 0.03);
          bp.frequency.setTargetAtTime(2400 + 1800 * a, now, 0.05);
          if (a > 0.05 && now - last > 0.02 + Math.random() * 0.05) {
            last = now;
            noiseHit(master, now, white, 'bandpass', 2000 + Math.random() * 4000, 3, 0.04 + 0.08 * a * Math.random(), 0.001, 0.012);
          }
        },
        end() {
          const now = ctx.currentTime;
          noiseHit(master, now, white, 'bandpass', 2600, 1.2, 0.18, 0.003, 0.08);   // det sista lilla snittet
          g.gain.setTargetAtTime(0, now, 0.05); g2.gain.setTargetAtTime(0, now, 0.05);
          n.stop(now + 0.5); n2.stop(now + 0.5);
        },
      };
    },
    // kuvertet dras undan: papper som glider mot papper
    paperSlide(dur = 1.8) {
      if (!ctx) return;
      const t = ctx.currentTime + 0.7;
      noiseHit(master, t, white, 'bandpass', 700, 0.8, 0.12, 0.35, dur, 1900);
      noiseHit(master, t, brown, 'lowpass', 500, 0.7, 0.35, 0.3, dur * 0.9, 200);
    },

    // UFO-attacken: book.js säger till när varje del händer
    ufo() {
      api.unlock();
      if (!ctx) return { beam() {}, zap() {}, hit() {}, boom() {}, away() {}, stop() {} };
      const hum = ufoHum();
      return {
        beam(dur = 1.8) {   // dragstrålen: en stigande, darrande ton och glitter
          const t = ctx.currentTime;
          const o = ctx.createOscillator(), g = ctx.createGain(), tr = ctx.createOscillator(), tg = ctx.createGain();
          o.type = 'triangle';
          o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(880, t + dur);
          tr.frequency.value = 14; tg.gain.value = 0.05; tr.connect(tg).connect(g.gain);
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.08, t + 0.2);
          g.gain.setTargetAtTime(0.0001, t + dur, 0.15);
          o.connect(g).connect(master); o.start(t); tr.start(t); o.stop(t + dur + 1); tr.stop(t + dur + 1);
          noiseHit(master, t, white, 'bandpass', 4200, 3, 0.05, 0.3, dur);
        },
        zap() {             // piu!
          const t = ctx.currentTime;
          const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
          o.type = 'square';
          o.frequency.setValueAtTime(1700, t); o.frequency.exponentialRampToValueAtTime(170, t + 0.2);
          lp.type = 'lowpass'; lp.frequency.value = 2600;
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.11, t + 0.005);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
          o.connect(lp).connect(g).connect(master); o.start(t); o.stop(t + 0.25);
        },
        hit() { noiseHit(master, ctx.currentTime, white, 'bandpass', 1300, 1.2, 0.35, 0.004, 0.09); },
        boom() { boomSound(); },
        away() { hum.away(); },
        stop() { hum.stop(); },
      };
    },

    // en inspelning (ljud/<fil>); stämningsljudet sänks medan den spelas
    play(file, onEnd) {
      api.unlock();
      let a = clips.get(file);
      if (!a) {
        a = new Audio(`ljud/${file}`);
        a.preload = 'auto';
        clips.set(file, a);
      }
      a.muted = muted;
      a.currentTime = 0;
      const done = () => {
        a.onended = a.ontimeupdate = a.onerror = null;
        if (ambBus && --duckCount <= 0) { duckCount = 0; ambBus.gain.setTargetAtTime(1, ctx.currentTime, 0.4); }
        onEnd?.();
      };
      a.onended = done;
      a.onerror = () => { console.warn(`Hittar inte ljud/${file}`); done(); };
      a.ontimeupdate = () => { if (a.duration && a.currentTime >= a.duration - 0.05) done(); };
      if (ambBus) { duckCount++; ambBus.gain.setTargetAtTime(0.35, ctx.currentTime, 0.15); }
      a.play().catch(done);
    },

    toggleMute() {
      muted = !muted;
      try { localStorage.setItem('julkort-ljud', muted ? 'av' : 'pa'); } catch { /* privat läge */ }
      setMasterGain();
      return muted;
    },
  };
  return api;
}

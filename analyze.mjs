import { validateVocal, subtitles } from "./vocal.mjs";
export function stats(x, rate) {
  const n = Math.round(rate * 0.01),
    env = [];
  let power = 0,
    peak = 0,
    over = 0;
  for (let i = 0; i < x.length; i += n) {
    let v = 0;
    for (let j = i; j < Math.min(i + n, x.length); j++) {
      const a = Math.abs(x[j]);
      v += a * a;
      peak = Math.max(peak, a);
      if (a >= 0.999) over++;
    }
    power += v;
    env.push(Math.sqrt(v / n));
  }
  const gate = env.reduce((a, b) => Math.max(a, b), 0) * 0.1;
  const first = env.findIndex((e, i) => e > gate && env[i + 1] > gate);
  return {
    duration: x.length / rate,
    env,
    peak,
    over,
    first: first < 0 ? null : first / 100,
    rms: power ? 20 * Math.log10(Math.sqrt(power / x.length)) : null,
  };
}
export function difference(a, b) {
  const delta = (key) =>
    [a[key], b[key]].includes(null) ? null : b[key] - a[key];
  return {
    startDelaySeconds: delta("first"),
    durationDelta: delta("duration"),
    levelDeltaDb: delta("rms"),
  };
}
export function analyzePixels(rgba, prev) {
  let l = 0,
    sum = 0,
    d = 0,
    n = rgba.length / 4;
  const y = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const v =
      rgba[i * 4] * 0.2126 +
      rgba[i * 4 + 1] * 0.7152 +
      rgba[i * 4 + 2] * 0.0722;
    l += v;
    sum += v * v;
    y[i] = Math.round(v);
    if (prev) d += Math.abs(prev[i] - y[i]);
  }
  const light = l / n,
    contrast = Math.sqrt(Math.max(0, sum / n - light * light)),
    change = d / n;
  return {
    light,
    contrast,
    change,
    y,
    flag:
      light < 38
        ? "Dark"
        : light > 222
          ? "Bright"
          : contrast < 19
            ? "Low contrast"
            : change > 55
              ? "Large change"
              : "Balanced",
  };
}
export function direct(brief, duration, env) {
  if (
    !brief.trim() ||
    !Number.isFinite(duration) ||
    duration < 4 ||
    duration > 7200
  )
    throw Error("Use a brief and 4–7200 seconds.");
  const matches = (r) => r.test(brief.toLowerCase()),
    early = matches(/early|quick/),
    late = matches(/late|slow/),
    bold = matches(/strong|bold|loud|power/),
    air = matches(/airy|breathy/),
    fade = matches(/fade|soft|quiet|taper/),
    wide = matches(/wide|full.body/),
    build = matches(/build|rise|lift|peak|grow|bright/);
  const times = [0, 0.25, early ? 0.41 : late ? 0.72 : 0.58, 0.86].map(
    (f, i) => {
      let t = duration * f;
      if (i && env) {
        let best = Infinity;
        const k = Math.round(t * 100),
          window = Math.floor(Math.min(250, duration * 5));
        for (let j = k - window; j <= k + window; j++) {
          const energy =
            (env[j - 1] + env[j] + env[j + 1]) / 3 + 0.00001 * Math.abs(j - k);
          if (energy < best) {
            best = energy;
            t = j / 100;
          }
        }
      }
      return +t.toFixed(2);
    },
  );
  const voice = validateVocal({
    duration,
    phrases: times.map((time, i) => ({
      time,
      delivery: [
        air ? "airy" : bold ? "firm" : fade ? "soft" : "intimate",
        "clear",
        build ? "bright" : "firm",
        fade ? "soft" : bold ? "firm" : "clear",
      ][i],
      energy: [
        bold ? 4 : fade ? 1 : 2,
        3,
        build || bold ? 5 : 3,
        fade ? 1 : bold ? 5 : 3,
      ][i],
      breath: ["before", "none", "before", "after"][i],
      note: [
        air
          ? "Let a little air through the first vowel."
          : bold
            ? "Give the first word a firm attack."
            : "Start close and conversational.",
        "Keep a single line through the consonants.",
        build
          ? "Lift the intensity and open the vowels."
          : "Keep the tone even through the turn.",
        fade
          ? "Taper the last vowel."
          : "Hold the last sound steady, then release.",
      ][i],
    })),
  });
  const stage = {
    duration,
    pose: wide ? "hip-waist" : "closeup",
    sections: times.map((time, i) => ({
      time,
      label: [
        "Entrance",
        "Reveal",
        build ? "Peak" : "Turn",
        wide ? "Full body" : "Close-up",
      ][i],
    })),
  };
  return { voice, stage, srt: subtitles(voice) };
}
export function wav(buffer) {
  const rate = buffer.sampleRate,
    c = buffer.numberOfChannels,
    n = buffer.length,
    size = n * c * 2;
  const raw = new ArrayBuffer(44 + size),
    v = new DataView(raw);
  const tag = (at, s) =>
    [...s].forEach((ch, i) => v.setUint8(at + i, ch.charCodeAt()));
  tag(0, "RIFF");
  v.setUint32(4, size + 36, true);
  tag(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, c, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * c * 2, true);
  v.setUint16(32, c * 2, true);
  v.setUint16(34, 16, true);
  tag(36, "data");
  v.setUint32(40, size, true);
  for (let k = 0; k < c; k++) {
    const x = buffer.getChannelData(k);
    for (let j = 0; j < n; j++)
      v.setInt16(
        44 + (j * c + k) * 2,
        Math.round(Math.max(-1, Math.min(1, x[j])) * 32767),
        true,
      );
  }
  return raw;
}

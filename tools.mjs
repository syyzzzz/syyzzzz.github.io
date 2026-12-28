import { stats, difference, analyzePixels, direct, wav } from "./analyze.mjs";
import { useTake, stopRehearsal } from "./rehearse.mjs";
import { zipSync, strToU8 } from "./archive.mjs";
const $ = (id) => document.getElementById(id),
  put = (id, value) => ($(id).textContent = value);
function save(name, data) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data]));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
const json = (x) => JSON.stringify(x, null, 2);
function bind(id, fn, event = "onclick") {
  $(id)[event] = async (e) => {
    put("alert", "");
    try {
      await fn(e);
    } catch (err) {
      put("alert", err.message);
    }
  };
}
let ctx,
  src,
  start,
  pos = 0,
  index = 0,
  lab = false,
  tone,
  fx,
  tracks = [],
  pending;
function track(buffer, name) {
  return {
    buffer,
    name,
    ...stats(buffer.getChannelData(0), buffer.sampleRate),
  };
}
function test(i) {
  const b = new AudioBuffer({
    length: 192000,
    sampleRate: 24000,
    numberOfChannels: 1,
  });
  let x = b.getChannelData(0),
    seed = 15,
    v = 0;
  for (let k = 0; k < x.length; k++) {
    const t = k / 24000 - 0.28 - 0.2 * i;
    seed = (seed * 16807) % 2147483647;
    v = 0.68 * v + 0.32 * (seed / 1073741824 - 1);
    x[k] =
      t < 0 || t > 7.35
        ? 0
        : v *
          (i ? 0.5 : 0.73) *
          Math.pow(Math.abs(Math.sin(t * 1.74)), 0.65) *
          (0.14 +
            0.86 * Math.abs(Math.sin(t * 5.8 + i * 0.24) * Math.cos(t * 1.3)));
  }
  return track(b, "Test " + (i ? "B" : "A"));
}
function offset(i) {
  return !lab && $("align").checked ? tracks[i].first || 0 : 0;
}
function end() {
  return lab
    ? tone.duration
    : Math.max(...tracks.map((x, i) => x.duration - offset(i)));
}
function current() {
  return lab ? tone : tracks[index];
}
function draw(c, t, i) {
  const g = c.getContext("2d"),
    w = c.width,
    h = c.height,
    n = end();
  g.fillStyle = "#191c16";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#414439";
  for (let k = 0; k < 10; k++) g.fillRect((k * w) / 10, 0, 1, h);
  g.fillRect(0, h / 2, w, 1);
  g.fillStyle = i ? "#ff754b" : "#d3fb47";
  const gain = (h * 0.47) / (t.env.reduce((a, b) => Math.max(a, b), 0) || 1);
  for (let k = 0; k < w; k += 4) {
    const j = Math.floor((offset(i) + (k * n) / w) * 100);
    if (j >= t.env.length) break;
    let y = 1;
    for (let a = j; a <= j + Math.floor((400 * n) / w); a++)
      y = Math.max(y, (t.env[a] || 0) * gain);
    g.fillRect(k, h / 2 - y, 3, 2 * y);
  }
  g.fillStyle = "white";
  g.fillRect((pos * w) / n, 0, 3, h);
}
function paint() {
  if (lab) draw($("toneWave"), tone, 0);
  else tracks.forEach((t, i) => draw($("w" + i), t, i));
  put("counter", pos.toFixed(2) + " / " + end().toFixed(2) + "s");
  put("listen", (src ? "Ⅱ Pause " : "▶ Play ") + "AB"[index]);
  put("flip", "Switch to " + "BA"[index]);
  put("audition", src ? "Ⅱ Pause" : "▶ Preview");
}
function stop() {
  if (src) {
    pos = ctx.currentTime - start;
    src.onended = null;
    src.stop();
    src = null;
  }
  paint();
}
function play() {
  ctx ??= new AudioContext();
  ctx.resume();
  const b = current().buffer,
    o = offset(index);
  if (pos + o >= b.duration) pos = 0;
  const s = (src = ctx.createBufferSource());
  s.buffer = b;
  s.connect(lab ? chain(ctx) : ctx.destination);
  start = ctx.currentTime - pos;
  s.start(0, pos + o);
  s.onended = () => {
    if (src === s) {
      src = null;
      pos = 0;
      paint();
    }
  };
  function tick() {
    if (src === s) {
      pos = ctx.currentTime - start;
      paint();
      requestAnimationFrame(tick);
    }
  }
  tick();
}
function move(fn) {
  const resume = src;
  stop();
  fn();
  resume ? play() : paint();
}
function seek(c) {
  c.onclick = (e) => move(() => (pos = (end() * e.offsetX) / c.clientWidth));
}
for (const id of ["listen", "audition"])
  bind(id, () => (src ? stop() : play()));
bind("flip", () => move(() => (index = 1 - index)));
bind("align", () => move(() => (pos = 0)), "onchange");
function metrics() {
  const d = difference(...tracks);
  $("metrics").innerHTML = ["Start B − A", "Level · dB", "Length · s"]
    .map((s, i) => {
      const x = [d.startDelaySeconds, d.levelDeltaDb, d.durationDelta][i];
      return (
        '<div class="metric"><span>' +
        s +
        "</span><b>" +
        (x === null
          ? "—"
          : (x > 0 ? "+" : "") +
            (i ? x.toFixed(2) : Math.round(x * 1000) + " ms")) +
        "</b></div>"
      );
    })
    .join("");
  tracks.forEach((t, i) => put("n" + i, "AB"[i] + " / " + t.name));
  put("sample", "A / B    ·    FIRST CHANNEL METRICS");
  paint();
}
async function read(e) {
  const f = e.target.files[0];
  if (!f) return;
  if (f.size > 80000000) throw Error("Choose audio under 80 MB.");
  ctx ??= new AudioContext();
  const b = await ctx.decodeAudioData(await f.arrayBuffer());
  if (b.duration > 600 || b.numberOfChannels > 2)
    throw Error("Use mono or stereo up to ten minutes.");
  stop();
  pos = 0;
  return track(b, f.name);
}
for (let i = 0; i < 2; i++) {
  $("waves").insertAdjacentHTML(
    "beforeend",
    '<div class="channel"><div class="line"><small id="n' +
      i +
      '"></small><label class="file">Load ' +
      "AB"[i] +
      '<input type="file" accept="audio/*" id="load' +
      i +
      '"></label></div><canvas id="w' +
      i +
      '" width="1500" height="230"></canvas></div>',
  );
  seek($("w" + i));
  bind(
    "load" + i,
    async (e) => {
      let t = await read(e);
      if (t) {
        tracks[i] = t;
        index = i;
        metrics();
      }
    },
    "onchange",
  );
}
function reset() {
  if (src) stop();
  tracks = [test(0), test(1)];
  index = pos = 0;
  $("align").checked = false;
  metrics();
}
reset();
bind("example", reset);
bind("compare", () =>
  save(
    "comparison.json",
    json({
      channel: 1,
      takes: tracks.map(({ env, buffer, ...rest }) => rest),
      difference: difference(...tracks),
    }),
  ),
);
function setTone(t) {
  tone = t;
  put("toneName", t.name);
  draw($("toneWave"), tone, 0);
}
setTone(tracks[0]);
seek($("toneWave"));
bind("tolab", () => {
  stop();
  setTone(tracks[index]);
  location.hash = "lab";
});
bind(
  "toneFile",
  async (e) => {
    const t = await read(e);
    if (t) setTone(t);
  },
  "onchange",
);
let dry = false;
const knobs = [
  "Warmth · 250 Hz",
  "Air · 6 kHz",
  "Output level",
  "Dynamic range · compression",
];
function adjust(nodes = fx) {
  knobs.forEach((_, i) => {
    const value = +$("k" + i).value;
    put("db" + i, value + (i === 3 ? "%" : " dB"));
    if (i === 3) {
      if (nodes) nodes[3].ratio.value = dry ? 1 : 1 + value * 0.09;
      return;
    }
    if (nodes)
      nodes[i].gain.value =
        i === 2 ? 10 ** ((dry ? 0 : value) / 20) : dry ? 0 : value;
  });
  $("bypass").setAttribute("aria-pressed", dry);
  put(
    "mixStatus",
    dry
      ? "Original · export bypassed"
      : "EQ, compression and gain · positive gain can clip",
  );
}
function chain(c) {
  const a = c.createBiquadFilter(),
    b = c.createBiquadFilter(),
    g = c.createGain();
  a.type = "lowshelf";
  a.frequency.value = 250;
  b.type = "highshelf";
  b.frequency.value = 6000;
  const compressor = c.createDynamicsCompressor();
  compressor.threshold.value = -26;
  compressor.knee.value = 10;
  a.connect(b); if(c===ctx || (!dry && +$("k3").value)) b.connect(compressor).connect(g); else b.connect(g); g.connect(c.destination);
  const nodes = [a, b, g, compressor];
  if (c === ctx) fx = nodes;
  adjust(nodes);
  return a;
}
knobs.forEach((name, i) => {
  $("knobs").insertAdjacentHTML(
    "beforeend",
    "<label>" +
      name +
      '<output id="db' +
      i +
      '"></output><input id="k' +
      i +
      '" type="range" min="-12" max="12" value="0"></label>',
  );
  if (i === 3) {
    $("k3").min = 0;
    $("k3").max = 100;
  }
  $("k" + i).oninput = () => {
    dry = false;
    adjust();
  };
});
adjust();
bind("flat", () => {
  knobs.forEach((_, i) => ($("k" + i).value = 0));
  dry = false;
  adjust();
});
bind("bypass", () => {
  dry = !dry;
  adjust();
});
bind("bounce", async () => {
  const b = tone.buffer,
    c = new OfflineAudioContext(b.numberOfChannels, b.length, b.sampleRate),
    s = c.createBufferSource();
  s.buffer = b;
  s.connect(dry ? c.destination : chain(c));
  s.start();
  save("expression.wav", wav(await c.startRendering()));
});
const movie = $("movie");
let url,
  frames = [];
function frame(source, time, demo = false) {
  const c = document.createElement("canvas");
  c.width = 320;
  c.height = 180;
  const g = c.getContext("2d", { willReadFrequently: true });
  const w = source.videoWidth || source.width,
    h = source.videoHeight || source.height,
    r = Math.min(320 / w, 180 / h),
    x = Math.floor((320 - w * r) / 2),
    y = Math.floor((180 - h * r) / 2);
  g.fillStyle = demo ? "#ddfb69" : "black";
  g.fillRect(0, 0, 320, 180);
  g.drawImage(source, x + (demo ? 20 * Math.sin(time) : 0), y, w * r, h * r);
  if (demo) {
    g.fillStyle = "rgba(0,0,0," + [0.25, 0.9, 0.5, 0][time % 4] + ")";
    g.fillRect(0, 0, 320, 180);
  }
  const m = analyzePixels(
    g.getImageData(x, y, 320 - x * 2, 180 - y * 2).data,
    frames.at(-1)?.y,
  );
  const btn = document.createElement("button"),
    label = document.createElement("small");
  label.textContent = time.toFixed(2) + "s · " + m.flag;
  btn.append(c, label);
  $("frames").append(btn);
  frames.push({ ...m, c, label });
  btn.onclick = () => {
    if (!movie.hidden) movie.currentTime = time;
    put(
      "review",
      label.textContent +
        " · Light " +
        Math.round(m.light) +
        "/255 · Change " +
        Math.round(m.change) +
        " · " +
        {
          Dark: "Check shadow detail.",
          Bright: "Check highlights.",
          "Large change": "Check for a cut or a lighting jump.",
          "Low contrast": "Check subject separation.",
          Balanced: "No threshold crossed.",
        }[m.flag],
    );
  };
  if (frames.length === 1) btn.onclick();
}
for (let i = 0; i < 12; i++) frame($("portrait"), i, true);
put("frameInfo", "Test frames");
function waitFor(type) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => done(false), 12000);
    function done(ok) {
      clearTimeout(timer);
      movie["on" + type] = movie.onerror = null;
      ok ? resolve() : reject(Error("Cannot read this clip. Try MP4 or WebM."));
    }
    movie["on" + type] = () => done(true);
    movie.onerror = () => done(false);
  });
}
bind(
  "visual",
  async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    movie.pause();
    movie.hidden = true;
    URL.revokeObjectURL(url);
    frames = [];
    $("frames").replaceChildren();
    put("review", "");
    put("frameInfo", "Sampling…");
    $("visual").disabled = $("contact").disabled = true;
    try {
      if (f.type.startsWith("image/")) {
        const img = await createImageBitmap(f);
        frame(img, 0);
        img.close();
      } else {
        movie.preload = "auto";
        const loaded = waitFor("loadeddata");
        movie.src = url = URL.createObjectURL(f);
        await loaded;
        if (!Number.isFinite(movie.duration))
          throw Error("Choose a video with a known duration.");
        for (let i = 0; i < 12; i++) {
          const t = ((i + 0.5) * movie.duration) / 12,
            ready = waitFor("seeked");
          movie.currentTime = t;
          await ready;
          frame(movie, t);
        }
        movie.hidden = false;
        movie.currentTime = movie.duration / 24;
      }
    } finally {
      $("visual").disabled = false;
      $("contact").disabled = !frames.length;
      put("frameInfo", frames.length + " frames");
    }
  },
  "onchange",
);
bind("contact", () => {
  const c = document.createElement("canvas");
  c.width = Math.min(4, frames.length) * 320;
  c.height = Math.ceil(frames.length / 4) * 210;
  const g = c.getContext("2d");
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "white";
  g.font = "16px monospace";
  frames.forEach(({ c, label }, i) => {
    let x = (i % 4) * 320,
      y = Math.floor(i / 4) * 210;
    g.drawImage(c, x, y);
    g.fillText(label.textContent, x + 8, y + 201);
  });
  c.toBlob((blob) => save("frames.png", blob));
});
let plan, recipe;
function build() {
  const brief = $("direction").value,
    t = tracks[$("timing").value],
    duration = t ? t.duration : +$("length").value;
  plan = direct(brief, duration, t?.env);
  for (const id of ["toVoice", "toStage", "package"]) $(id).disabled = false;
  recipe = {
    brief,
    duration,
    timing: t ? "quiet windows" : "even",
    boundaries: plan.voice.phrases.map((p) => p.time),
  };
  put(
    "reason",
    (t ? t.name + " · quiet windows" : "Fixed intervals") +
      " · " +
      duration.toFixed(2) +
      "s",
  );
  $("runlist").innerHTML = plan.voice.phrases
    .map(
      (p, i) =>
        "<div><time>" +
        p.time +
        "s</time><b>" +
        plan.stage.sections[i].label +
        "</b><span>" +
        p.delivery +
        " · " +
        p.energy +
        "/5<br>" +
        p.note +
        "</span></div>",
    )
    .join("");
}
build();
bind("build", build);
$("agent").oninput = () => {
  put("reason", "Rebuild to apply changes.");
  for (const id of ["toVoice", "toStage", "package"]) $(id).disabled = true;
};
$("timing").onchange = () => ($("length").disabled = !!$("timing").value);
bind("toVoice", () => {
  useTake(plan.voice);
  location.hash = "direct";
});
bind("toStage", () => {
  pending = plan.stage;
  location.hash = "stage";
});
bind("package", () =>
  save(
    "performance.zip",
    zipSync(
      Object.fromEntries(
        Object.entries({
          "recipe.json": json(recipe),
          "voice.json": json(plan.voice),
          "stage.json": json(plan.stage),
          "notes.srt": plan.srt,
        }).map(([k, v]) => [k, strToU8(v)]),
      ),
    ),
  ),
);
const links = [...document.querySelectorAll("#switch a")];
window.addEventListener("message", (e) => {
  if (e.origin !== location.origin || !Number.isFinite(e.data?.height)) return;
  for (const f of document.querySelectorAll("iframe"))
    if (e.source === f.contentWindow) f.style.height = e.data.height + "px";
});
function route() {
  const active = links.find((a) => a.hash === location.hash) || links[0];
  if (location.hash === "#research") return;
  stop();
  stopRehearsal();
  movie.pause();
  pos = 0;
  lab = active.hash === "#lab";
  put("alert", "");
  for (const a of links) {
    const p = $(a.hash.slice(1)),
      f = p.querySelector("iframe");
    p.hidden = a !== active;
    a.classList.toggle("active", !p.hidden);
    if (!f) continue;
    if (p.hidden) {
      if (!f.src) continue;
      f.contentWindow.postMessage({ type: "pause" }, location.origin);
      f.contentDocument?.querySelector("audio")?.pause();
      continue;
    }
    const send = () => {
      if (p.id === "stage" && pending) {
        f.contentWindow.postMessage(
          { type: "stage-plan", plan: pending },
          location.origin,
        );
        pending = null;
      }
    };
    if (!f.src) {
      f.onload = () => {
        f.dataset.ready = "1";
        send();
      };
      f.src = f.dataset.url;
    } else if (f.dataset.ready) send();
  }
  paint();
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);
route();

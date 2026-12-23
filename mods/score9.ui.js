// Original short motifs, scheduled on the combat audio clock. No new music
// playback, speech settings or additional AudioContext are needed.
(function (W, U) {
  "use strict";
  if (!U || W.Score9) return;
  const voices = {
    knight: { notes: [50, 57, 62, 66], gap: .105, wave: "triangle", overtone: 2 },
    elf:    { notes: [69, 76, 81, 78], gap: .065, wave: "triangle", overtone: 1.5 },
    mage:   { notes: [81, 74, 77, 86], gap: .115, wave: "sine", overtone: 2.01 },
    sylph:  { notes: [66, 69, 73, 76], gap: .125, wave: "sine", overtone: 1.5 }
  };
  const priority = { preview: 1, entry: 2, ult: 3, break: 4, phase: 5, awake: 6 };
  const lastCast = new WeakMap();
  let current = null;
  const audible = () => !document.hidden && !U.S?.muted;
  function stop(kind) {
    const c = current;
    if (!c || (kind && kind !== c.kind)) return;
    current = null;
    const t = c.bus.context.currentTime;
    c.bus.gain.cancelScheduledValues(t);
    c.bus.gain.setTargetAtTime(0, t, .005);
    for (const osc of c.nodes) osc.stop(t + .024);
  }
  function note(c, midi, delay, duration, voice, level, fall = 0) {
    const ctx = c.bus.context, start = c.start + delay;
    const hz = 440 * Math.pow(2, (midi - 69) / 12);
    for (const ratio of [1, voice.overtone]) {
      const o = ctx.createOscillator(), env = ctx.createGain();
      o.type = ratio === 1 ? voice.wave : "sine";
      o.frequency.setValueAtTime(hz * ratio, start);
      if (fall) o.frequency.exponentialRampToValueAtTime(hz * ratio * fall, start + duration);
      env.gain.setValueAtTime(0, start);
      env.gain.linearRampToValueAtTime(level * (ratio === 1 ? 1 : .23), start + .009);
      env.gain.exponentialRampToValueAtTime(.0001, start + duration);
      env.gain.linearRampToValueAtTime(0, start + duration + .008);
      o.connect(env); env.connect(c.bus);
      c.nodes.add(o);
      o.onended = () => {
        o.disconnect(); env.disconnect(); c.nodes.delete(o);
        if (!c.nodes.size) {
          c.bus.disconnect();
          if (current === c) current = null;
        }
      };
      o.start(start); o.stop(start + duration + .015);
    }
  }
  function play(kind, hero, ult) {
    if (!audible() || !Object.hasOwn(priority, kind)) return false;
    const voice = Object.hasOwn(voices, hero) ? voices[hero] : voices.knight;
    const key = [kind, hero, ult].join("/");
    const now = performance.now();
    if (current && (current.rank > priority[kind] ||
      (key === current.key && now - current.at < 160))) return false;
    const source = U.juice?.scoreBus?.();
    if (!source || source.ctx.state !== "running") return false;
    stop();
    const bus = source.ctx.createGain();
    bus.gain.value = kind === "preview" ? .72 : .85;
    bus.connect(source.output);
    const c = current = {kind, key, at: now, rank: priority[kind], bus,
      nodes: new Set(), start: source.ctx.currentTime + .012};
    if (kind === "phase") {
      // Descending fifth, then an unresolved low pulse at the half-HP reveal.
      note(c, 55, 0, .28, voices.knight, .048, .67);
      note(c, 48, .16, .47, voices.knight, .046, .75);
      note(c, 43, .34, .42, voices.knight, .044);
    } else if (kind === "break") {
      [74, 81, 86].forEach((m, i) => note(c, m, i * .063, .25, voices.mage, .035));
    } else {
      const awake = kind === "awake" || ult === "awake";
      const index = W.TG?.Hero?.kit?.(hero)?.cfg?.ULT_IDS?.indexOf(ult) ?? -1;
      // Base ultimates already have impact sounds. Add a short pickup only.
      const pickup = kind === "ult" && index < 3;
      const phrase = voice.notes.slice(0, pickup ? 2 : 4);
      if (index >= 0 && !awake) phrase[phrase.length - 1] = voice.notes[0] + [12, 7, 16, 19, 14][index];
      const gap = voice.gap * (pickup ? .65 : 1);
      phrase.forEach((m, i) => note(c, m, gap * i, pickup ? .105 : .27,
        voice, pickup ? .025 : .039));
      if (awake || kind === "entry") {
        note(c, voice.notes[0] - 12, 0, .42, voices.knight, .033);
        if (awake) {
          note(c, voice.notes[0] + 7, gap * 4, .42, voice, .029);
          note(c, voice.notes[0] + 12, gap * 4, .49, voice, .038);
        }
      }
    }
    return true;
  }
  // On mobile, unlock on a real gesture. A blocked/suspended context must
  // never queue a stale fanfare to be played later.
  let unlocked = false;
  function unlock() {
    if (unlocked || !audible()) return;
    unlocked = U.juice?.scoreBus?.()?.ctx.state === "running";
  }
  for (const event of ["pointerdown","pointerup","keydown"])
    document.addEventListener(event, unlock, { capture: true, passive: true });
  document.addEventListener("click", () => {
    if (!audible()) stop();
    else unlock();
  });
  function silence() { stop(); unlocked = false; }
  document.addEventListener("visibilitychange", () => { if (document.hidden) silence(); });
  W.addEventListener("pagehide", silence);
  U.add("event", (ev, G) => {
    if (!ev || !G) return;
    if (ev.k === "heroAwake") {
      lastCast.set(G, ev.castId);
      play("awake", ev.hero, ev.ult);
    } else if (["heroUlt","knightUlt","advancedUlt"].includes(ev.k) && !ev.hit) {
      if (ev.castId != null && ev.castId === lastCast.get(G)) return;
      lastCast.set(G, ev.castId);
      play("ult", ev.hero || "knight", ev.ult);
    } else if (ev.k === "giantPhase" && ev.rage) play("phase");
    else if (ev.k === "giantSkill" && ev.broken) play("break");
  });
  U.add("end", () => { stop(); return []; });
  W.Score9 = { play, stop };
})(window, window.TGUI);

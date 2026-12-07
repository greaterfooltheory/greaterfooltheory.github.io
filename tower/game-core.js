// Tower of Fools: the game rules, with no drawing. The same code runs in the
// browser and in the replay checker, so a saved run (seed + drop steps) always
// rebuilds the same tower. Fixed 60 steps per second.
(function (root) {
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const W = 480, H = 680, BH = 58, GROUND = H - 70;
  const widthFor = n => Math.min(150, 64 + n * 3.2);

  function createSim(seed) {
    const R = rng(seed);
    const S = { W, H, BH, GROUND, seed, blocks: [{ x: W / 2, w: 170, y: GROUND, base: true }],
      cur: null, falling: null, state: "play", steps: 0, drops: [], perfect: 0, perfects: 0, events: [] };
    let pending = false;

    function spawn() {
      const n = S.blocks.length, top = S.blocks[n - 1];
      S.cur = { n, w: widthFor(n), y: top.y - BH - 150, phase: R() * Math.PI * 2, speed: 1.6 + Math.min(2.4, n * 0.07), amp: 150 };
    }
    S.curX = () => W / 2 + Math.sin(S.cur.phase) * S.cur.amp;
    S.drop = () => { if (S.state === "play" && S.cur && !S.falling) pending = true; };

    function land() {
      const top = S.blocks[S.blocks.length - 1], f = S.falling; S.falling = null;
      const overlap = Math.min(f.x + f.w / 2, top.x + top.w / 2) - Math.max(f.x - f.w / 2, top.x - top.w / 2);
      if (overlap <= 0) {
        S.state = "over";
        S.events.push({ type: "miss", block: { x: f.x, y: top.y - BH, w: f.w, n: f.n }, dir: f.x > top.x ? 1 : -1 });
        return;
      }
      let x = f.x;
      if (Math.abs(x - top.x) < 6) { x = top.x; S.perfect++; S.perfects++; S.events.push({ type: "perfect", x, y: top.y, combo: S.perfect }); }
      else { S.perfect = 0; S.events.push({ type: "land", x, y: top.y }); }
      S.blocks.push({ x, w: f.w, y: top.y - BH, n: f.n });
      for (let i = S.blocks.length - 2; i >= 0; i--) {
        let m = 0, mx = 0;
        for (let j = i + 1; j < S.blocks.length; j++) { const wt = S.blocks[j].w; m += wt; mx += S.blocks[j].x * wt; }
        const com = mx / m, b = S.blocks[i];
        if (com < b.x - b.w / 2 || com > b.x + b.w / 2) {
          const fallen = S.blocks.splice(i + 1);
          S.state = "over";
          S.events.push({ type: "topple", fallen, dir: com > b.x ? 1 : -1 });
          return;
        }
      }
      S.events.push({ type: "stacked", score: S.blocks.length - 1 });
      spawn();
    }

    S.step = () => {
      if (S.state !== "play") return;
      if (pending && S.cur && !S.falling) {
        S.drops.push(S.steps);
        S.falling = { n: S.cur.n, w: S.cur.w, x: S.curX(), y: S.cur.y, vy: 0 };
        S.cur = null;
      }
      pending = false;
      if (S.cur) S.cur.phase += S.cur.speed * 0.02;
      if (S.falling) {
        S.falling.vy += 0.9; S.falling.y += S.falling.vy;
        const top = S.blocks[S.blocks.length - 1];
        if (S.falling.y >= top.y - BH) { S.falling.y = top.y - BH; land(); }
      }
      S.steps++;
    };
    S.score = () => S.blocks.length - 1;
    spawn();
    return S;
  }

  // Rebuild a run from its seed and drop steps. Returns the score it really got.
  function replay(seed, drops, maxSteps = 600000) {
    const s = createSim(seed); let i = 0;
    while (s.state === "play" && s.steps < maxSteps) {
      if (i < drops.length && drops[i] === s.steps) { s.drop(); i++; }
      s.step();
      if (i >= drops.length && !s.falling) break;
    }
    return { score: s.score(), perfects: s.perfects, drops: drops.length, steps: s.steps };
  }

  const api = { createSim, replay, W, H, BH, GROUND };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.TowerCore = api;
})(typeof window !== "undefined" ? window : globalThis);

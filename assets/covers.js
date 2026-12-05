/* Live covers: each project card shows a small running system instead of a screenshot.
   One animation loop drives every visible cover; covers pause when off screen. */
{
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
let C = null;
function colors() {
  if (C) return C;
  const p = document.createElement("i"); p.style.display = "none"; document.body.appendChild(p);
  const g = (v) => { p.style.color = `var(${v})`; return getComputedStyle(p).color; };
  C = { accent: g("--accent"), accent2: g("--accent2"), good: g("--good"), bad: g("--bad"), warn: g("--warn"), line: g("--line2"), muted: g("--muted"), ink: g("--ink"), surface: g("--surface"), faint: g("--faint") };
  p.remove(); return C;
}
addEventListener("themechange", () => { C = null; });
window.__colors = colors;
const alpha = (rgb, a) => rgb.replace("rgb(", "rgba(").replace(")", `,${a})`);

function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }; }
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }

const painters = {
  /* RAG: chunks scattered in embedding space, a query wanders, nearest chunks light up and feed the model */
  rag(ctx, W, H, t, s) {
    const c = colors();
    if (!s.pts) { const r = rng(11); s.pts = Array.from({ length: 46 }, () => ({ x: .08 + r() * .58, y: .12 + r() * .76, k: r() })); }
    const qx = (.37 + Math.sin(t * .00045) * .2) * W, qy = (.5 + Math.cos(t * .0006) * .25) * H;
    const d = s.pts.map((p) => ({ p, d: Math.hypot(p.x * W - qx, p.y * H - qy) })).sort((a, b) => a.d - b.d);
    const top = d.slice(0, 4).map((o) => o.p);
    const mx = W * .84, my = H * .5;
    top.forEach((p, i) => { ctx.strokeStyle = alpha(c.accent, .55 - i * .1); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(qx, qy); ctx.lineTo(p.x * W, p.y * H); ctx.stroke();
      ctx.strokeStyle = alpha(c.accent2, .25); ctx.beginPath(); ctx.moveTo(p.x * W, p.y * H); ctx.quadraticCurveTo(W * .72, p.y * H, mx - 30, my); ctx.stroke(); });
    s.pts.forEach((p) => { const hit = top.includes(p); ctx.fillStyle = hit ? c.accent : alpha(c.muted, .45); rr(ctx, p.x * W - 9, p.y * H - 5, 18, 10, 3); ctx.fill(); });
    ctx.fillStyle = c.ink; ctx.beginPath(); ctx.arc(qx, qy, 6, 0, 7); ctx.fill();
    ctx.strokeStyle = alpha(c.ink, .3); ctx.beginPath(); ctx.arc(qx, qy, 14 + (t * .02) % 18, 0, 7); ctx.stroke();
    ctx.fillStyle = alpha(c.accent2, .14); ctx.strokeStyle = c.accent2; ctx.lineWidth = 1.5; rr(ctx, mx - 30, my - 30, 60, 60, 16); ctx.fill(); ctx.stroke();
    ctx.fillStyle = c.accent2; ctx.font = "600 12px Geist Mono, monospace"; ctx.textAlign = "center"; ctx.fillText("LLM", mx, my + 4);
    const f = ((t * .0008) % 1); ctx.fillStyle = c.accent; ctx.beginPath(); ctx.arc(mx - 30 + f * 0, my, 0, 0, 7); ctx.fill();
    ctx.fillStyle = c.muted; ctx.font = "500 11px Geist Mono, monospace"; ctx.textAlign = "left"; ctx.fillText("query", qx + 12, qy - 10);
  },
  /* Stream: partitions with events flowing right; duplicates are dropped at the dedupe gate */
  stream(ctx, W, H, t, s) {
    const c = colors(), lanes = 5, top = H * .16, lh = (H * .72) / lanes, gate = W * .62;
    if (!s.ev) { const r = rng(7); s.ev = Array.from({ length: 60 }, (_, i) => ({ lane: i % lanes, off: r(), sp: .7 + r() * .6, dup: r() < .14 })); }
    for (let l = 0; l < lanes; l++) { const y = top + l * lh + lh / 2; ctx.strokeStyle = alpha(c.muted, .18); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(W * .04, y); ctx.lineTo(W * .96, y); ctx.stroke(); }
    ctx.strokeStyle = alpha(c.warn, .7); ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.moveTo(gate, top - 8); ctx.lineTo(gate, top + lh * lanes + 8); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = c.warn; ctx.font = "500 11px Geist Mono, monospace"; ctx.textAlign = "center"; ctx.fillText("dedupe + watermark", gate, top - 14);
    s.ev.forEach((e) => {
      const x = W * .04 + ((t * .00012 * e.sp + e.off) % 1) * W * .92, y = top + e.lane * lh + lh / 2;
      if (e.dup && x > gate) { const fade = Math.max(0, 1 - (x - gate) / 40); if (!fade) return; ctx.globalAlpha = fade; }
      ctx.fillStyle = e.dup ? c.bad : x > gate ? c.good : c.accent; rr(ctx, x - 7, y - 5, 14, 10, 4); ctx.fill(); ctx.globalAlpha = 1;
    });
    ctx.fillStyle = c.muted; ctx.textAlign = "left"; ctx.fillText("Event Hubs partitions", W * .04, H * .95); ctx.textAlign = "right"; ctx.fillText("Delta Lake", W * .96, H * .95);
  },
  /* Lanes: one serial load vs the same load split into parallel lanes */
  lanes(ctx, W, H, t) {
    const c = colors(), x0 = W * .08, w = W * .84, cyc = 6000, f = (t % cyc) / cyc;
    ctx.font = "500 11px Geist Mono, monospace"; ctx.textAlign = "left";
    ctx.fillStyle = c.muted; ctx.fillText("one stream", x0, H * .18);
    rr(ctx, x0, H * .22, w, 14, 7); ctx.fillStyle = alpha(c.muted, .15); ctx.fill();
    rr(ctx, x0, H * .22, w * Math.min(f * 1.0, 1), 14, 7); ctx.fillStyle = c.warn; ctx.fill();
    ctx.fillStyle = c.muted; ctx.fillText("parallel loads", x0, H * .44);
    for (let i = 0; i < 4; i++) { const y = H * .48 + i * 24; rr(ctx, x0, y, w, 12, 6); ctx.fillStyle = alpha(c.muted, .15); ctx.fill();
      rr(ctx, x0, y, w * Math.min(f * 4 * (0.9 + i * .04), 1), 12, 6); ctx.fillStyle = Math.min(f * 4 * (0.9 + i * .04), 1) >= 1 ? c.good : c.accent; ctx.fill(); }
    ctx.textAlign = "right"; ctx.fillStyle = f * 4 >= 1.05 ? c.good : c.muted; ctx.fillText(f * 4 >= 1.05 ? "done" : "loading", x0 + w, H * .44);
  },
  /* Layers: isometric medallion slabs with records rising */
  layers(ctx, W, H, t, s) {
    const c = colors(), cx = W * .5, n = 4, cols = ["rgb(217,119,6)", c.muted, "rgb(234,179,8)", c.accent2], names = ["Bronze", "Silver", "Gold", "BI / AI"];
    const sw = Math.min(W * .34, 220), sh = sw * .38, gap = Math.min(H * .17, 62), baseY = H * .5 + gap * 1.5;
    if (!s.d) { const r = rng(5); s.d = Array.from({ length: 24 }, () => ({ u: r() * 2 - 1, v: r() * 2 - 1, o: r() })); }
    for (let i = 0; i < n; i++) { const y = baseY - i * gap;
      ctx.beginPath(); ctx.moveTo(cx, y - sh); ctx.lineTo(cx + sw, y); ctx.lineTo(cx, y + sh); ctx.lineTo(cx - sw, y); ctx.closePath();
      ctx.fillStyle = alpha(cols[i], .12); ctx.fill(); ctx.strokeStyle = alpha(cols[i], .8); ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = c.muted; ctx.font = "500 11px Geist Mono, monospace"; ctx.textAlign = "left"; ctx.fillText(names[i], cx + sw + 10, y + 4); }
    s.d.forEach((p) => { const f = ((t * .00016 + p.o) % 1), lv = f * (n - 1), y = baseY - lv * gap + (p.u * .5) * sh * .6, x = cx + p.v * sw * .45;
      ctx.fillStyle = cols[Math.min(n - 1, Math.round(lv))]; ctx.globalAlpha = Math.sin(Math.PI * f); ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 7); ctx.fill(); ctx.globalAlpha = 1; });
  },
  /* Playground tiles */
  pipeline(ctx, W, H, t) {
    const c = colors(), names = ["Extract", "Validate", "Transform", "Load", "Publish"], n = 5;
    const k = Math.floor((t / 700) % (n + 2));
    if (H > W * 1.1) {   // tall frame: stack the stages vertically
      const bh = Math.min(64, (H * .7) / n - 12), bw = W * .7, x = (W - bw) / 2, y0 = (H - (n * (bh + 12) - 12)) / 2 - 10;
      names.forEach((nm, i) => { const y = y0 + i * (bh + 12); rr(ctx, x, y, bw, bh, 12);
        ctx.fillStyle = i < k ? alpha(c.good, .16) : i === k ? alpha(c.accent, .18) : alpha(c.muted, .08); ctx.fill();
        ctx.strokeStyle = i < k ? c.good : i === k ? c.accent : alpha(c.muted, .3); ctx.lineWidth = 1.4; ctx.stroke();
        ctx.fillStyle = c.ink; ctx.font = "500 14px Geist, sans-serif"; ctx.textAlign = "left"; ctx.fillText(nm, x + 18, y + bh / 2 + 5);
        ctx.fillStyle = c.muted; ctx.font = "500 11px Geist Mono, monospace"; ctx.textAlign = "right"; ctx.fillText(i < k ? "done" : i === k ? "running" : String(i + 1).padStart(2, "0"), x + bw - 16, y + bh / 2 + 4);
        if (i < n - 1) { ctx.strokeStyle = alpha(c.muted, .4); ctx.beginPath(); ctx.moveTo(W / 2, y + bh); ctx.lineTo(W / 2, y + bh + 12); ctx.stroke(); } });
      ctx.fillStyle = c.muted; ctx.font = "500 11px Geist Mono, monospace"; ctx.textAlign = "center"; ctx.fillText("drag to reorder, then run", W / 2, y0 + n * (bh + 12) + 16);
      return;
    }
    const bw = (W * .84) / n - 8, y = H * .42, x0 = W * .08;
    names.forEach((nm, i) => { const x = x0 + i * (bw + 8); rr(ctx, x, y, bw, 40, 10);
      ctx.fillStyle = i < k ? alpha(c.good, .16) : i === k ? alpha(c.accent, .18) : alpha(c.muted, .08); ctx.fill();
      ctx.strokeStyle = i < k ? c.good : i === k ? c.accent : alpha(c.muted, .3); ctx.lineWidth = 1.3; ctx.stroke();
      ctx.fillStyle = c.ink; ctx.font = `500 ${Math.max(9, Math.min(12, bw / 6.5))}px Geist, sans-serif`; ctx.textAlign = "center"; ctx.fillText(nm, x + bw / 2, y + 24); });
    ctx.fillStyle = c.muted; ctx.font = "500 11px Geist Mono, monospace"; ctx.fillText("drag to reorder, then run", W / 2, H * .8);
  },
  wave(ctx, W, H, t) {
    const c = colors(), pts = 60;
    [[c.accent, 0, 1], [c.good, 1.2, .8], [c.warn, 2.1, .5]].forEach(([col, ph, a]) => { ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath();
      for (let i = 0; i <= pts; i++) { const x = W * .06 + (i / pts) * W * .88, y = H * .55 - Math.sin(i * .25 + t * .002 + ph) * H * .14 * a - Math.sin(i * .07 + t * .001) * H * .08; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke(); });
    ctx.setLineDash([4, 4]); ctx.strokeStyle = alpha(c.muted, .6); ctx.beginPath(); ctx.moveTo(W * .06, H * .3); ctx.lineTo(W * .94, H * .3); ctx.stroke(); ctx.setLineDash([]);
  },
  code(ctx, W, H, t) {
    const c = colors(), lines = 9, shown = Math.floor((t / 160) % (lines * 6)) / 6, cols = [c.accent, c.accent2, c.good, c.muted];
    for (let i = 0; i < lines; i++) { if (i > shown) break; const y = H * .16 + i * (H * .7 / lines), r = rng(i + 3);
      let x = W * .08 + (i % 3 === 1 ? 18 : i % 3 === 2 ? 36 : 0); const segs = 2 + Math.floor(r() * 3);
      for (let s2 = 0; s2 < segs; s2++) { const w = 20 + r() * 60; rr(ctx, x, y, w, 7, 4); ctx.fillStyle = alpha(cols[(i + s2) % 4], .8); ctx.fill(); x += w + 8; } }
  },
};

const live = new Set();
function mount(canvas, type) {
  const ctx = canvas.getContext("2d"), st = {};
  const item = { canvas, ctx, type, st, vis: true, w: 0, h: 0 };
  const size = () => { const r = canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); item.w = r.width; item.h = r.height; canvas.width = r.width * d; canvas.height = r.height * d; ctx.setTransform(d, 0, 0, d, 0, 0); paint(item, performance.now()); };
  item.ro = new ResizeObserver(size); item.ro.observe(canvas);
  item.io = new IntersectionObserver((e) => { item.vis = e[0].isIntersecting; }); item.io.observe(canvas);
  live.add(item); size(); tick();
  return { destroy() { item.ro.disconnect(); item.io.disconnect(); live.delete(item); } };
}
function paint(it, t) { if (!it.w) return; it.ctx.clearRect(0, 0, it.w, it.h); (painters[it.type] || painters.layers)(it.ctx, it.w, it.h, reduced ? 4000 : t, it.st); }
let raf = 0;
function tick() { if (raf) return; const loop = (t) => { let any = false; live.forEach((it) => { if (it.vis && document.contains(it.canvas)) { paint(it, t); any = true; } }); raf = (any && !reduced) ? requestAnimationFrame(loop) : 0; if (!any || reduced) raf = 0; }; raf = requestAnimationFrame(loop); }
addEventListener("scroll", () => tick(), { passive: true });
addEventListener("themechange", () => live.forEach((it) => paint(it, performance.now())));
window.Covers = { mount, tick };
}

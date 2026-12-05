/* 3D lakehouse drawn on a 2D canvas with a hand-rolled projection.
   Drag to rotate (it keeps spinning, then settles). Tap a layer: it lifts out of the
   stack, grows, and a panel explains how I approach that layer. Hotspots are real
   buttons, so it works with keyboard and touch too. */
{
function mountLake(stage) {
  stage.classList.add("stage");
  stage.innerHTML = `<div class="stage-head"><span class="chip-live"><i></i>Interactive</span><span class="muted hint-txt">Drag to rotate. Tap a layer.</span></div>
    <canvas role="img" aria-label="3D model of a lakehouse: sources, bronze, silver, gold and an AI layer, with data rising through them"></canvas>
    <div class="hotspots"></div>
    <div class="hs-card" role="region" aria-live="polite" aria-label="Layer details"></div>
    <p class="stage-foot">How I think about a platform. A concept, not an employer's system.</p>`;
  const cv = stage.querySelector("canvas"), ctx = cv.getContext("2d");
  const D = window.PORTFOLIO, reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const layers = D.hero3d, N = layers.length, GAP = 0.78, base = -((N - 1) * GAP) / 2;
  const hues = ["", "rgb(217,119,6)", "rgb(148,163,184)", "rgb(234,179,8)", ""];
  let hovering = false, W = 0, H = 0, yaw = -0.62, pitch = 0.52, vy = 0, drag = null, active = -1, hover = { x: 0, y: 0 }, last = performance.now(), visible = true, raf = 0;
  let pop = 0, popV = 0, shown = -1;           // pop: 0 = stacked, 1 = selected layer lifted out
  const REST_P = 0.52;
  const r = (() => { let s = 42; return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296); })();
  const parts = Array.from({ length: 150 }, () => ({ x: r() * 1.8 - .9, z: r() * 1.8 - .9, o: r(), sp: .6 + r() * .8 }));
  const inPlane = Array.from({ length: 40 }, () => ({ a: r() * 6.28, rad: .15 + r() * .75, sp: .2 + r() * .6, o: r() }));

  const hsWrap = stage.querySelector(".hotspots"), card = stage.querySelector(".hs-card");
  hsWrap.innerHTML = layers.map((l, i) => `<button type="button" class="hs" data-i="${i}" aria-pressed="false" aria-controls="" style="--c:${hues[i] || (i === 0 ? "var(--muted)" : "var(--accent2)")}"><i></i>${l.name}</button>`).join("");
  const hsEls = [...hsWrap.children];
  const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  function select(i) {
    active = active === i ? -1 : i;
    hsEls.forEach((b, k) => b.setAttribute("aria-pressed", k === active));
    stage.classList.toggle("popped", active >= 0);
    if (active < 0) { card.classList.remove("show"); kick(); return; }
    shown = active;
    const l = layers[active];
    card.innerHTML = `<div class="hs-top"><small>Layer ${active + 1} of ${N} · ${esc(l.tag)}</small><button type="button" class="hs-x" aria-label="Back to all layers">×</button></div>
      <b>${esc(l.name)}</b><p>${esc(l.text)}</p>
      <p class="hs-h">How I approach it</p><ol>${l.approach.map((a) => `<li>${esc(a)}</li>`).join("")}</ol>
      <div class="hs-nav"><button type="button" data-step="-1">← ${esc(layers[(active - 1 + N) % N].name)}</button><button type="button" data-step="1">${esc(layers[(active + 1) % N].name)} →</button></div>`;
    card.classList.add("show"); card.scrollTop = 0; kick();
  }
  hsWrap.addEventListener("click", (e) => { const b = e.target.closest(".hs"); if (b) select(+b.dataset.i); });
  card.addEventListener("click", (e) => {
    if (e.target.closest(".hs-x")) { select(active); hsEls[shown]?.focus(); return; }
    const s = e.target.closest("[data-step]"); if (s) { const n = (active + +s.dataset.step + N) % N; active = -1; select(n); }
  });
  stage.addEventListener("keydown", (e) => { if (e.key === "Escape" && active >= 0) { e.stopPropagation(); const k = active; select(active); hsEls[k]?.focus(); } });

  function size() { const b = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); W = b.width; H = b.height; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); kick(); }
  new ResizeObserver(size).observe(cv);
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; if (visible) kick(); }).observe(cv);
  let C = null;
  addEventListener("themechange", () => { C = null; kick(); });
  const col = () => (C ||= window.__colors());
  const a = (rgb, al) => rgb.replace("rgb(", "rgba(").replace(")", `,${Math.max(0, Math.min(1, al))})`);
  const wide = () => W >= 640;

  // world -> screen. sc scales a layer in its own plane (used for the lifted layer)
  function proj(x, y, z, sc = 1) {
    x *= sc; z *= sc;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const x1 = x * cy - z * sy, z1 = x * sy + z * cy;
    const y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
    const s = Math.min(W * (W < 560 ? .3 : .26), H * .2), f = 5 / (5 + z2);
    const ox = wide() ? -pop * W * .2 : 0, oy = wide() ? 0 : -pop * H * .22;   // make room for the panel
    return { x: W * .5 + ox + x1 * s * f + hover.x * 8, y: H * .52 + oy - y2 * s * f + hover.y * 6, z: z2 };
  }
  function layerY(i) {
    const home = base + i * GAP;
    if (shown < 0) return home;
    if (i === shown) return home + (0.15 - home) * pop;                 // lift to the middle
    return home + Math.sign(i - shown) * pop * 0.9;                       // others slide away
  }
  function slab(i, t) {
    const c = col(), y = layerY(i), hue = hues[i] || (i === 0 ? c.muted : c.accent2), sel = i === shown, k = sel ? pop : 0;
    const sc = 1 + (W < 640 ? .05 : .28) * k, fade = shown >= 0 && !sel ? 1 - .82 * pop : 1;
    const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => proj(x, y, z, sc));
    if (sel && k > .02) {   // thickness, so the lifted layer reads as a solid tile
      const th = .09 * k, bot = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => proj(x, y - th, z, sc));
      for (let e = 0; e < 4; e++) { const n = (e + 1) % 4; ctx.beginPath(); ctx.moveTo(pts[e].x, pts[e].y); ctx.lineTo(pts[n].x, pts[n].y); ctx.lineTo(bot[n].x, bot[n].y); ctx.lineTo(bot[e].x, bot[e].y); ctx.closePath(); ctx.fillStyle = a(hue, .22 * k); ctx.fill(); }
      ctx.save(); ctx.shadowColor = a(hue, .6); ctx.shadowBlur = 30 * k;
    }
    ctx.beginPath(); pts.forEach((p, n) => (n ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath();
    ctx.fillStyle = a(hue, (sel ? .14 + .2 * k : .12) * fade); ctx.fill();
    ctx.strokeStyle = a(hue, (sel ? .75 + .25 * k : .75) * fade); ctx.lineWidth = sel ? 1.3 + 1.2 * k : 1.3; ctx.stroke();
    if (sel && k > .02) ctx.restore();
    const steps = sel ? 2 + Math.round(4 * k) : 2;   // finer grid on the lifted layer
    ctx.strokeStyle = a(hue, .16 * fade + .1 * k); ctx.lineWidth = 1;
    for (let g = 1; g < steps; g++) { const v = -1 + (2 * g) / steps; let p = proj(v, y, -1, sc), q = proj(v, y, 1, sc); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); p = proj(-1, y, v, sc); q = proj(1, y, v, sc); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); }
    if (sel && k > .05) {   // records circulating inside the lifted layer
      inPlane.forEach((d) => { const ang = d.a + (reduced ? 0 : t * .0004 * d.sp), q = proj(Math.cos(ang) * d.rad, y + .01, Math.sin(ang) * d.rad, sc);
        ctx.globalAlpha = k * (.5 + .5 * Math.sin(d.o * 6 + t * .002)); ctx.fillStyle = i === N - 1 ? c.accent2 : c.accent; ctx.beginPath(); ctx.arc(q.x, q.y, 2.6, 0, 7); ctx.fill(); });
      ctx.globalAlpha = 1;
    }
    return pts.reduce((m, p) => (p.x > m.x ? p : m), pts[0]);
  }

  function draw(t) {
    const c = col(); ctx.clearRect(0, 0, W, H);
    const fadeAll = shown >= 0 ? 1 - .85 * pop : 1;
    ctx.strokeStyle = a(c.muted, .18 * fadeAll); ctx.lineWidth = 1;
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, z]) => { const p = proj(x, base, z), q = proj(x, base + (N - 1) * GAP, z); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); });
    const order = [...Array(N).keys()].filter((i) => i !== shown).concat(shown >= 0 ? [shown] : []);   // lifted layer drawn last
    const labelPos = [];
    order.forEach((i) => (labelPos[i] = slab(i, t)));
    const span = (N - 1) * GAP;
    parts.forEach((p) => {
      const f = reduced ? p.o : ((t * .00006 * p.sp + p.o) % 1), y = base + f * span, lv = Math.min(N - 1, Math.round(f * (N - 1)));
      const q = proj(p.x, y, p.z); ctx.fillStyle = lv >= N - 1 ? c.accent2 : c.accent; ctx.globalAlpha = .9 * Math.sin(Math.PI * f) * fadeAll;
      ctx.beginPath(); ctx.arc(q.x, q.y, 2.1 * (5 / (5 + q.z)), 0, 7); ctx.fill();
    });
    ctx.globalAlpha = 1;
    hsEls.forEach((b, i) => { const p = labelPos[i]; const x = Math.min(W - 70, Math.max(70, p.x + 52)); b.style.left = x + "px"; b.style.top = Math.min(H - 24, Math.max(52, p.y)) + "px"; b.style.opacity = shown >= 0 && i !== shown ? 1 - .6 * pop : 1; });
  }

  function step(t) {
    const dt = Math.min(48, t - last); last = t;
    const target = active >= 0 ? 1 : 0;
    if (reduced) pop = target;
    else for (let rem = dt; rem > 0; rem -= 16) { const h = Math.min(16, rem); popV += ((target - pop) * .0009 - popV * .055) * h; pop += popV * h; }  // springy lift, small steps keep it stable
    if (active < 0 && pop < .002 && Math.abs(popV) < .0001) { pop = 0; popV = 0; shown = -1; }
    if (!drag) {
      yaw += vy * dt; vy *= Math.pow(.94, dt / 16);
      if (!reduced && !hovering && active < 0 && Math.abs(vy) < .00012) yaw += .00009 * dt;  // idle drift, paused while you aim
      if (!reduced && active >= 0 && !hovering) yaw += .00012 * dt;                           // the lifted layer turns slowly, pauses while you aim
      pitch += (REST_P + (active >= 0 ? .12 : 0) - pitch) * Math.min(1, dt * .006);
    }
    draw(t);
    const moving = drag || Math.abs(vy) > .00002 || Math.abs(pop - target) > .001 || !reduced;
    raf = visible && moving ? requestAnimationFrame(step) : 0;
  }
  function kick() { if (!raf && W) { last = performance.now(); raf = requestAnimationFrame(step); } }

  cv.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, t: performance.now(), touch: e.pointerType === "touch", moved: 0 }; cv.setPointerCapture(e.pointerId); vy = 0; kick(); });
  cv.addEventListener("pointermove", (e) => {
    const b = cv.getBoundingClientRect();
    if (!drag) { if (e.pointerType === "mouse") { hover.x = ((e.clientX - b.left) / b.width - .5) * 2; hover.y = ((e.clientY - b.top) / b.height - .5) * 2; kick(); } return; }
    const now = performance.now(), dx = e.clientX - drag.x, dy = e.clientY - drag.y, dt = Math.max(8, now - drag.t);
    drag.moved += Math.abs(dx) + Math.abs(dy);
    yaw += dx * .008; vy = (dx * .008) / dt;
    if (!drag.touch) pitch = Math.max(.12, Math.min(1.15, pitch + dy * .005));
    drag.x = e.clientX; drag.y = e.clientY; drag.t = now;
  });
  const end = () => { drag = null; kick(); };
  cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
  stage.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") hovering = true; });
  stage.addEventListener("pointerleave", () => { hovering = false; hover.x = hover.y = 0; kick(); });
  hsWrap.addEventListener("focusin", () => (hovering = true)); hsWrap.addEventListener("focusout", () => (hovering = false));
  cv.tabIndex = 0;
  cv.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") { vy = -.003; e.preventDefault(); } else if (e.key === "ArrowRight") { vy = .003; e.preventDefault(); }
    else if (e.key === "ArrowUp") { pitch = Math.min(1.15, pitch + .1); e.preventDefault(); } else if (e.key === "ArrowDown") { pitch = Math.max(.12, pitch - .1); e.preventDefault(); }
    kick();
  });
  size();
}
window.Lake3D = { mount: mountLake };
}

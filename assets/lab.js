/* Playground demos. Synthetic data only; nothing here calls an external service. */
{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const rng = (seed) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const ts = () => new Date().toLocaleTimeString([], { hour12: false });

/* FLIP: animate elements from where they were to where they are now */
function flip(els, before) {
  if (reduced) return;
  els.forEach((el) => { const a = before.get(el), b = el.getBoundingClientRect(); if (!a) return; const dy = a.top - b.top;
    if (!dy) return; el.style.transition = "none"; el.style.transform = `translateY(${dy}px)`;
    requestAnimationFrame(() => { el.style.transition = "transform .32s cubic-bezier(.2,.7,.2,1)"; el.style.transform = ""; }); });
}

/* ===== 1. Pipeline builder: drag to reorder, then run ===== */
const STAGES = {
  Extract: "Read yesterday's changes from the source",
  Validate: "Nulls, duplicates, ranges, schema",
  Transform: "Conform types, join dimensions",
  Load: "MERGE into fact_orders",
  Publish: "Refresh dashboards, mark fresh",
};
const CORRECT = Object.keys(STAGES);
function pipeline(root) {
  let order = ["Transform", "Extract", "Load", "Validate", "Publish"], running = false, drag = null, picked = null, saved = null, timers = [];
  root.innerHTML = `
  <p class="lab-intro">Five stages, wrong order. Put them in the order you'd actually run a nightly batch, then press Run. Try running it wrong first and read the log, those are the failures I design against.</p>
  <div class="lab-grid">
    <div>
      <p class="hint" id="pl-hint">Drag a stage, or focus one and press Space, then use the arrow keys. Esc cancels.</p>
      <ol class="dlist" id="pl-list" aria-label="Pipeline stages, in run order"></ol>
      <label class="switch" style="display:flex;gap:10px;align-items:center;min-height:44px;font-size:15px"><input type="checkbox" id="pl-bad" checked style="width:20px;height:20px;accent-color:var(--accent)"> Include some bad rows in the batch</label>
      <div class="cta" style="margin-top:10px"><button class="btn btn-primary" id="pl-run" type="button"><span class="lbl">Run pipeline</span></button><button class="btn btn-ghost" id="pl-shuffle" type="button">Shuffle</button></div>
      <p class="sr" id="pl-live" aria-live="assertive" style="position:absolute;left:-9999px"></p>
    </div>
    <div>
      <div class="stats"><div class="stat"><b id="pl-read">0</b><span>read</span></div><div class="stat"><b id="pl-q">0</b><span>quarantined</span></div><div class="stat"><b id="pl-ok">0</b><span>loaded</span></div><div class="stat"><b id="pl-st">idle</b><span>status</span></div></div>
      <div class="log" id="pl-log" role="log" aria-label="Run log"></div>
    </div>
  </div>`;
  const list = $("#pl-list", root), live = $("#pl-live", root), log = $("#pl-log", root);
  const say = (m) => (live.textContent = m);
  const line = (m, c = "") => { log.insertAdjacentHTML("beforeend", `<div class="${c}"><span class="d">${ts()}</span> ${esc(m)}</div>`); log.scrollTop = log.scrollHeight; };
  function render(animate) {
    const before = new Map($$(".ditem", list).map((el) => [el, el.getBoundingClientRect()]));
    const existing = new Map($$(".ditem", list).map((el) => [el.dataset.s, el]));
    order.forEach((s, i) => {
      let el = existing.get(s);
      if (!el) { el = document.createElement("li"); el.className = "ditem"; el.tabIndex = 0; el.dataset.s = s; el.setAttribute("aria-roledescription", "sortable stage");
        el.innerHTML = `<span class="grip" aria-hidden="true">⋮⋮</span><div><b>${s}</b><small>${STAGES[s]}</small></div><span class="pos"></span>`; }
      $(".pos", el).textContent = String(i + 1).padStart(2, "0");
      el.setAttribute("aria-label", `${s}, position ${i + 1} of ${order.length}`);
      list.appendChild(el);
    });
    if (animate) flip($$(".ditem", list), before);
  }
  const clearMarks = () => $$(".ditem", list).forEach((el) => el.classList.remove("ok", "bad", "run"));

  /* pointer drag: the stage follows the finger, neighbours slide aside to preview the drop */
  list.addEventListener("pointerdown", (e) => {
    const it = e.target.closest(".ditem"); if (!it || running || e.button > 0) return;
    e.preventDefault(); clearMarks();
    const els = $$(".ditem", list), rects = els.map((n) => n.getBoundingClientRect());
    const step = els.length > 1 ? rects[1].top - rects[0].top : rects[0].height + 8;
    drag = { it, els, rects, step, from: els.indexOf(it), to: els.indexOf(it), y0: e.clientY, id: e.pointerId };
    it.setPointerCapture(e.pointerId); it.classList.add("lifted"); it.style.transition = "none";
    els.forEach((n) => { if (n !== it) n.style.transition = "transform .22s cubic-bezier(.2,.7,.2,1)"; });
  });
  list.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { it, els, rects, step, from } = drag, dy = e.clientY - drag.y0;
    const minY = rects[0].top - rects[from].top - 12, maxY = rects[rects.length - 1].top - rects[from].top + 12;
    const y = Math.max(minY, Math.min(maxY, dy));
    it.style.transform = `translateY(${y}px) scale(1.02)`;
    const center = rects[from].top + rects[from].height / 2 + y;
    let to = from;
    els.forEach((n, i) => { const mid = rects[i].top + rects[i].height / 2; if (i < from && center < mid) to = Math.min(to, i); if (i > from && center > mid) to = Math.max(to, i); });
    drag.to = to;
    els.forEach((n, i) => { if (n === it) return; const s = from < to && i > from && i <= to ? -step : from > to && i >= to && i < from ? step : 0; n.style.transform = s ? `translateY(${s}px)` : ""; });
  });
  function endDrag(commit) {
    if (!drag) return;
    const { it, els, from, to } = drag; drag = null;
    const before = new Map(els.map((el) => [el, el.getBoundingClientRect()]));
    els.forEach((n) => { n.style.transition = "none"; n.style.transform = ""; });
    it.classList.remove("lifted");
    if (commit && to !== from) { const [s] = order.splice(from, 1); order.splice(to, 0, s); say(`${s} moved to position ${to + 1}`); }
    render(false); flip($$(".ditem", list), before);
  }
  list.addEventListener("pointerup", () => endDrag(true));
  list.addEventListener("pointercancel", () => endDrag(false));

  /* keyboard: Space picks up, arrows move, Space drops, Esc restores */
  list.addEventListener("keydown", (e) => {
    const it = e.target.closest(".ditem"); if (!it || running) return;
    const s = it.dataset.s, i = order.indexOf(s);
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      if (picked) { picked = null; saved = null; it.classList.remove("lifted"); say(`${s} dropped at position ${i + 1}`); }
      else { picked = s; saved = [...order]; it.classList.add("lifted"); clearMarks(); say(`${s} picked up. Use arrow keys to move, Space to drop, Escape to cancel.`); }
    } else if (picked && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault(); const j = e.key === "ArrowUp" ? i - 1 : i + 1; if (j < 0 || j >= order.length) return;
      order.splice(i, 1); order.splice(j, 0, s); render(true); it.focus(); say(`${s}, position ${j + 1}`);
    } else if (e.key === "Escape" && (picked || drag)) {
      e.preventDefault(); e.stopPropagation();
      if (drag) endDrag(false); else { order = saved; picked = null; it.classList.remove("lifted"); render(true); it.focus(); say("Move cancelled"); }
    } else if (!picked && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault(); const n = $$(".ditem", list)[i + (e.key === "ArrowUp" ? -1 : 1)]; n && n.focus();
    }
  });
  const escDrag = (e) => { if (e.key === "Escape" && drag) { e.stopPropagation(); endDrag(false); } };
  addEventListener("keydown", escDrag, true);

  $("#pl-shuffle", root).addEventListener("click", () => { if (running) return; const r = Math.random; do { order.sort(() => r() - .5); } while (order.join() === CORRECT.join()); clearMarks(); render(true); });
  $("#pl-run", root).addEventListener("click", () => {
    if (running) return; running = true; clearMarks(); log.innerHTML = ""; const btn = $("#pl-run", root); btn.disabled = true;
    const N = 12000, bad = $("#pl-bad", root).checked ? 312 : 0, els = order.map((s) => $(`.ditem[data-s="${s}"]`, list));
    const idx = (s) => order.indexOf(s); let validated = false, transformed = false, loaded = false, outcome = "ok", stop = false;
    ["#pl-read", "#pl-q", "#pl-ok"].forEach((s) => ($(s, root).textContent = "0")); $("#pl-st", root).textContent = "running";
    line(`Run started. Order: ${order.join(" → ")}`, "d");
    const steps = order.map((s, i) => () => {
      if (stop) return; const el = els[i]; el.classList.add("run");
      setTimeout(() => {
        el.classList.remove("run");
        if (s === "Extract") { if (i !== 0) { line(`Extract ran at step ${i + 1}. Everything before it worked on an empty dataset.`, "e"); outcome = "fail"; }
          $("#pl-read", root).textContent = N.toLocaleString(); line(`Extract: ${N.toLocaleString()} rows read since the last watermark`); }
        if (s !== "Extract" && idx("Extract") > i) { line(`${s}: nothing to work on yet, 0 rows`, "w"); el.classList.add("bad"); outcome = "fail"; return; }
        if (s === "Validate") { validated = true; if (bad) { $("#pl-q", root).textContent = bad; line(`Validate: ${bad} rows failed (null customer_id, duplicate order_id, negative totals), moved to quarantine`, "w"); } else line("Validate: all checks passed"); }
        if (s === "Transform") { transformed = true; line("Transform: types conformed, order_date derived, joined dim_customer"); }
        if (s === "Load") {
          if (!transformed) { line("Load failed: column order_date not found. Transform hasn't run yet.", "e"); el.classList.add("bad"); outcome = "fail"; stop = true; return; }
          loaded = true; const n = validated ? N - bad : N; $("#pl-ok", root).textContent = n.toLocaleString();
          if (!validated && bad) { line(`Load: ${n.toLocaleString()} rows merged, including ${bad} bad ones. Nothing checked them first.`, "e"); el.classList.add("bad"); outcome = "dirty"; return; }
          line(`Load: MERGE into fact_orders, ${n.toLocaleString()} upserts`);
        }
        if (s === "Publish") {
          if (!loaded) { line("Publish: dashboards refreshed before the load. People saw yesterday's numbers marked as fresh.", "e"); el.classList.add("bad"); outcome = "fail"; return; }
          line("Publish: dashboards refreshed, freshness SLA met");
        }
        el.classList.add("ok");
      }, reduced ? 60 : 520);
    });
    steps.forEach((f, i) => timers.push(setTimeout(f, i * (reduced ? 120 : 700))));
    timers.push(setTimeout(() => {
      running = false; btn.disabled = false;
      const st = $("#pl-st", root);
      if (outcome === "ok" && order.join() === CORRECT.join()) { st.textContent = "success"; st.style.color = "var(--good)"; line("Run succeeded. That's the order I'd ship.", "o"); window.__say && window.__say("Pipeline succeeded"); }
      else if (outcome === "dirty") { st.textContent = "bad data"; st.style.color = "var(--warn)"; line("Run 'succeeded', which is worse than failing: bad rows are now in the warehouse. Validate before Load.", "w"); }
      else { st.textContent = "failed"; st.style.color = "var(--bad)"; line("Run failed. Reorder the stages and try again.", "e"); }
    }, order.length * (reduced ? 120 : 700) + (reduced ? 100 : 600)));
  });
  render(false);
  return () => { timers.forEach(clearTimeout); removeEventListener("keydown", escDrag, true); };
}

/* ===== 2. Streaming simulator ===== */
function stream(root) {
  root.innerHTML = `
  <p class="lab-intro">A toy model of a stream. Push more events than the consumer can handle and watch the backlog and latency climb, then events start dropping. This is why I size partitions and consumers for peak, not average.</p>
  <div class="lab-grid">
    <div>
      ${[["in", "Incoming events/sec", 500, 8000, 100, 3000], ["cap", "Processing capacity/sec", 500, 8000, 100, 4500], ["buf", "Buffer size (events)", 1000, 40000, 1000, 15000], ["err", "Malformed events %", 0, 10, .5, .5]]
        .map(([id, l, mn, mx, st, v]) => `<div class="ctrl"><label for="s-${id}">${l}<output id="s-${id}o"></output></label><input type="range" id="s-${id}" min="${mn}" max="${mx}" step="${st}" value="${v}"></div>`).join("")}
      <div class="cta"><button class="btn btn-primary" id="s-pause" type="button" aria-pressed="false"><span class="lbl">Pause</span></button><button class="btn btn-ghost" id="s-burst" type="button"><span class="lbl">Send a 3s burst</span></button></div>
    </div>
    <div>
      <div class="stats"><div class="stat"><b id="s-lat">0 ms</b><span>latency</span></div><div class="stat"><b id="s-q">0</b><span>backlog</span></div><div class="stat"><b id="s-drop">0</b><span>dropped</span></div><div class="stat"><b id="s-dlq">0</b><span>dead-letter</span></div></div>
      <div class="chart"><canvas id="s-cv" role="img" aria-label="Live chart of incoming and processed events per second, and latency"></canvas></div>
      <div class="legend"><span><i style="background:var(--accent)"></i>incoming/s</span><span><i style="background:var(--good)"></i>processed/s</span><span><i style="background:var(--warn)"></i>latency</span><span><i style="background:var(--muted)"></i>500 ms budget</span></div>
      <p class="state" id="s-state" aria-live="polite"></p>
    </div>
  </div>`;
  const val = {}; const fmt = { in: (v) => v.toLocaleString(), cap: (v) => v.toLocaleString(), buf: (v) => v.toLocaleString(), err: (v) => v + "%" };
  ["in", "cap", "buf", "err"].forEach((k) => { const i = $("#s-" + k, root), o = $(`#s-${k}o`, root), f = () => { val[k] = +i.value; o.textContent = fmt[k](val[k]); }; i.addEventListener("input", f); f(); });
  let q = 0, drop = 0, dlq = 0, paused = false, burst = 0, hist = [], last = performance.now(), raf, acc = 0, lastState = "";
  const r = rng(7), cv = $("#s-cv", root), ctx = cv.getContext("2d");
  $("#s-pause", root).addEventListener("click", (e) => { paused = !paused; const b = e.currentTarget; $(".lbl", b).textContent = paused ? "Resume" : "Pause"; b.setAttribute("aria-pressed", paused); });
  $("#s-burst", root).addEventListener("click", (e) => { burst = 3; const l = $(".lbl", e.currentTarget); l.textContent = "Burst sent"; setTimeout(() => (l.textContent = "Send a 3s burst"), 1500); });
  function tick(dt) {
    const inc = val.in * (burst > 0 ? 2.2 : 1) * (0.9 + r() * 0.2) * dt; burst = Math.max(0, burst - dt);
    q += inc; const proc = Math.min(q, val.cap * dt); q -= proc; dlq += proc * (val.err / 100);
    if (q > val.buf) { drop += q - val.buf; q = val.buf; }
    const lat = 40 + (q / val.cap) * 1000 + val.err * 6;
    hist.push({ i: inc / dt, p: proc / dt, l: lat }); if (hist.length > 120) hist.shift();
    $("#s-lat", root).textContent = Math.round(lat).toLocaleString() + " ms"; $("#s-q", root).textContent = Math.round(q).toLocaleString();
    $("#s-drop", root).textContent = Math.round(drop).toLocaleString(); $("#s-dlq", root).textContent = Math.round(dlq).toLocaleString();
    const st = q >= val.buf ? "full" : lat > 500 ? "slow" : "ok";
    if (st !== lastState) { lastState = st; const el = $("#s-state", root);
      el.textContent = st === "full" ? "Buffer full. Events are being dropped. Add consumers or partitions, or push back on producers." : st === "slow" ? "Over the 500 ms budget. The consumer is falling behind." : "Healthy. Processing keeps up and latency is inside budget.";
      el.style.color = st === "full" ? "var(--bad)" : st === "slow" ? "var(--warn)" : "var(--good)"; }
  }
  function draw() {
    const c = window.__colors(), W = cv.clientWidth, H = cv.clientHeight, d = Math.min(devicePixelRatio || 1, 2);
    if (cv.width !== Math.round(W * d)) { cv.width = W * d; cv.height = H * d; } ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, W, H);
    const pad = 12, x = (k) => pad + (k / 119) * (W - pad * 2), yR = (v) => H - pad - Math.min(v / 18000, 1) * (H - pad * 2), yL = (v) => H - pad - Math.min(v / 3000, 1) * (H - pad * 2);
    ctx.setLineDash([4, 4]); ctx.strokeStyle = c.muted; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(pad, yL(500)); ctx.lineTo(W - pad, yL(500)); ctx.stroke(); ctx.setLineDash([]);
    const ln = (k, y, col) => { ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); hist.forEach((h, i) => (i ? ctx.lineTo(x(i), y(h[k])) : ctx.moveTo(x(i), y(h[k])))); ctx.stroke(); };
    ln("i", yR, c.accent); ln("p", yR, c.good); ln("l", yL, c.warn);
  }
  function loop(t) { const dt = Math.min((t - last) / 1000, .1); last = t; if (!paused) { acc += dt; while (acc >= .1) { tick(.1); acc -= .1; } } draw(); raf = requestAnimationFrame(loop); }
  for (let k = 0; k < 40; k++) tick(.1);
  raf = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(raf);
}

/* ===== 3. RAG explorer ===== */
const DOCS = [
  { id: "MM-21-04", title: "Hydraulic pump inspection", text: "Inspect the engine-driven hydraulic pump every 600 flight hours. Check the case drain filter for metal particles. If particles are larger than 0.5 mm, replace the pump and flush the system. Record the inspection in the maintenance log with the pump serial number." },
  { id: "MM-32-11", title: "Landing gear tire pressure", text: "Check main landing gear tire pressure cold, at least three hours after the last flight. Inflate with dry nitrogen only. A tire more than 10 percent below nominal pressure must be removed and inspected. Do not deflate a hot tire." },
  { id: "MM-36-02", title: "Bleed air leak troubleshooting", text: "A bleed air leak caution usually follows a duct overheat detected by the loop sensors. Isolate the affected bleed, then inspect duct clamps and seals in the affected zone. Replace any clamp showing discoloration. Run a leak check at idle before returning the aircraft to service." },
  { id: "MM-49-07", title: "APU start failure", text: "If the auxiliary power unit fails to start, check battery voltage first; it must be above 24 volts. Then inspect the starter generator brushes and the fuel solenoid. Three consecutive failed starts require a 30 minute cool-down before another attempt." },
  { id: "MM-21-09", title: "Hydraulic fluid servicing", text: "Service the hydraulic reservoir with approved phosphate ester fluid only. Never mix fluid types. Wear gloves and eye protection because the fluid irritates skin and eyes. After servicing, bleed air from the system and verify reservoir level on the gauge." },
  { id: "MM-30-01", title: "Wing anti-ice check", text: "Test the wing anti-ice valve during the daily check by selecting the system on with engines running. Confirm the valve open indication within ten seconds. If the valve does not open, the aircraft may be dispatched only under the minimum equipment list with no known icing conditions." },
];
const STOP = new Set("a an the and or of to in on at for with is are be must if then than any only every from by this that it its as do not no after before first another may usually what should i how often can won't doesn't".split(" "));
const tok = (s) => s.toLowerCase().replace(/[^a-z0-9.\s-]/g, " ").split(/\s+/).map((w) => w.replace(/\.$/, "")).filter((w) => w && !STOP.has(w)).map((w) => w.replace(/(ing|ed|es|s)$/, ""));
function rag(root) {
  root.innerHTML = `
  <p class="lab-intro">Six short, made-up maintenance pages get chunked and turned into TF-IDF vectors (a stand-in for real embeddings), then ranked by cosine similarity. The answer is stitched only from what was retrieved. If nothing matches, it says so instead of guessing.</p>
  <div class="lab-grid">
    <div>
      <div class="ctrl"><label for="r-q">Ask something</label><input class="field" id="r-q" value="What do I check first if the APU won't start?"></div>
      <div class="presets">${["How often is the hydraulic pump inspected?", "Can I deflate a hot tire?", "Which fluid goes in the reservoir?", "Anti-ice valve won't open"].map((x) => `<button type="button" class="btn btn-ghost" data-q="${esc(x)}">${esc(x)}</button>`).join("")}</div>
      <div class="ctrl"><label for="r-size">Max chunk size (words)<output id="r-so"></output></label><input type="range" id="r-size" min="12" max="70" step="2" value="30"></div>
      <div class="ctrl"><label for="r-k">Passages to retrieve (top-k)<output id="r-ko"></output></label><input type="range" id="r-k" min="1" max="5" value="3"></div>
      <p class="hint">Try a tiny chunk size, then a huge one, and watch the scores change. That trade-off is most of RAG tuning.</p>
    </div>
    <div><p class="eyebrow" id="r-meta"></p><div class="chunks" id="r-chunks" aria-live="polite"></div><div class="answer" id="r-ans"></div></div>
  </div>`;
  const size = $("#r-size", root), k = $("#r-k", root), qi = $("#r-q", root);
  function chunk(n) { const out = []; DOCS.forEach((d) => { const ss = d.text.match(/[^.]+\./g) || [d.text]; let cur = []; ss.forEach((s) => { if ((cur.join(" ") + " " + s).trim().split(/\s+/).length > n && cur.length) { out.push({ d, t: cur.join(" ").trim() }); cur = []; } cur.push(s.trim()); }); if (cur.length) out.push({ d, t: cur.join(" ").trim() }); }); return out; }
  function run() {
    $("#r-so", root).textContent = size.value; $("#r-ko", root).textContent = k.value;
    const ch = chunk(+size.value), toks = ch.map((c) => tok(c.t + " " + c.d.title)), df = {};
    toks.forEach((t) => new Set(t).forEach((w) => (df[w] = (df[w] || 0) + 1)));
    const idf = (w) => Math.log((ch.length + 1) / ((df[w] || 0) + 1)) + 1, vec = (t) => { const v = {}; t.forEach((w) => (v[w] = (v[w] || 0) + 1)); for (const w in v) v[w] *= idf(w); return v; };
    const cos = (a, b) => { let d = 0, na = 0, nb = 0; for (const w in a) { na += a[w] ** 2; if (b[w]) d += a[w] * b[w]; } for (const w in b) nb += b[w] ** 2; return na && nb ? d / Math.sqrt(na * nb) : 0; };
    const qv = vec(tok(qi.value)), sc = ch.map((c, i) => ({ ...c, s: cos(qv, vec(toks[i])) })).sort((a, b) => b.s - a.s), top = sc.slice(0, +k.value).filter((c) => c.s > .06);
    $("#r-meta", root).textContent = `${ch.length} chunks indexed · top 6 by similarity`;
    $("#r-chunks", root).innerHTML = sc.slice(0, 6).map((c, i) => `<div class="chunk ${i < top.length ? "hit" : ""}"><div class="sc"><span>${esc(c.d.id)} · ${esc(c.d.title)}</span><span>${c.s.toFixed(3)}</span></div>${esc(c.t)}<div class="bar"><i style="width:${Math.round(c.s * 100)}%"></i></div></div>`).join("");
    $("#r-ans", root).innerHTML = top.length ? `<p class="eyebrow" style="margin-bottom:8px">Grounded answer (simulated)</p><p style="margin:0 0 8px">${esc(top.map((c) => c.t).join(" "))}</p><span class="muted" style="font-size:13px">Sources: ${top.map((c) => esc(c.d.id)).join(", ")}. A real system would have an LLM rewrite this into a short answer and keep the citations.</span>`
      : `<p class="eyebrow" style="margin-bottom:8px;color:var(--warn)">No grounded answer</p><p style="margin:0">Nothing in the index is close enough. A good RAG system says that out loud instead of inventing something.</p>`;
  }
  size.addEventListener("input", run); k.addEventListener("input", run); qi.addEventListener("input", run);
  $$("[data-q]", root).forEach((b) => b.addEventListener("click", () => { qi.value = b.dataset.q; run(); }));
  run(); return () => {};
}

/* ===== 4. Code ===== */
const SNIPS = [
  { n: "Incremental MERGE upsert", lang: "SQL", why: "Keep only the latest change per key from the CDC batch, then upsert, including deletes.", code:
`-- Latest change per key, then upsert into Silver
MERGE INTO silver.orders AS t
USING (
  SELECT * FROM (
    SELECT c.*,
           ROW_NUMBER() OVER (PARTITION BY order_id
                              ORDER BY change_ts DESC) AS rn
    FROM bronze.orders_cdc c
    WHERE change_ts > (SELECT COALESCE(MAX(change_ts), '1900-01-01')
                       FROM silver.orders)
  ) WHERE rn = 1
) AS s
ON t.order_id = s.order_id
WHEN MATCHED AND s.op = 'D' THEN DELETE
WHEN MATCHED THEN UPDATE SET
  t.status = s.status, t.amount = s.amount, t.change_ts = s.change_ts
WHEN NOT MATCHED AND s.op <> 'D' THEN
  INSERT (order_id, status, amount, change_ts)
  VALUES (s.order_id, s.status, s.amount, s.change_ts);` },
  { n: "Streaming dedupe with a watermark", lang: "PySpark", why: "Watermark bounds late data and state; dropDuplicates inside it removes replayed events; the checkpoint makes restarts safe.", code:
`events = (spark.readStream.format("kafka")       # Event Hubs Kafka endpoint
          .option("subscribe", "card-events")
          .load()
          .select(F.from_json(F.col("value").cast("string"), schema).alias("e"))
          .select("e.*"))

deduped = (events
           .withWatermark("event_ts", "10 minutes")
           .dropDuplicates(["event_id", "event_ts"]))

(deduped.writeStream.format("delta")
    .option("checkpointLocation", "/chk/card_events")
    .outputMode("append")
    .start("/lake/silver/card_events"))` },
  { n: "Validation gate with quarantine", lang: "PySpark", why: "Bad rows go to quarantine; if too many break, the run fails and consumers keep yesterday's data.", code:
`RULES = {
    "customer_id_present": F.col("customer_id").isNotNull(),
    "amount_in_range":     F.col("amount").between(0, 50_000),
}

def validate(df, max_bad_ratio=0.05):
    ok = F.lit(True)
    for cond in RULES.values():
        ok = ok & cond
    flagged = df.withColumn("_ok", ok)
    good, bad = flagged.filter("_ok"), flagged.filter(~F.col("_ok"))
    total, n_bad = df.count(), bad.count()
    if total and n_bad / total > max_bad_ratio:
        raise ValueError(f"{n_bad}/{total} rows failed validation")
    bad.write.format("delta").mode("append").save("/lake/quarantine/orders")
    return good.drop("_ok")` },
  { n: "Source-to-target reconciliation", lang: "SQL", why: "What proved a migration before cutover: counts and business totals must match per day.", code:
`-- Any row returned is a mismatch that blocks cutover
WITH src AS (
  SELECT claim_date, COUNT(*) AS n, SUM(paid_amount) AS paid
  FROM hadoop_claims GROUP BY claim_date
), tgt AS (
  SELECT claim_date, COUNT(*) AS n, SUM(paid_amount) AS paid
  FROM redshift.fact_claims GROUP BY claim_date
)
SELECT COALESCE(s.claim_date, t.claim_date) AS claim_date,
       s.n AS src_rows, t.n AS tgt_rows,
       s.paid AS src_paid, t.paid AS tgt_paid
FROM src s FULL OUTER JOIN tgt t ON s.claim_date = t.claim_date
WHERE s.n IS DISTINCT FROM t.n
   OR s.paid IS DISTINCT FROM t.paid;` },
];
function hl(src, lang) {
  const kw = lang === "SQL" ? /\b(SELECT|FROM|WHERE|AND|OR|MERGE|INTO|USING|ON|WHEN|MATCHED|NOT|THEN|UPDATE|SET|INSERT|VALUES|DELETE|AS|OVER|PARTITION|BY|ORDER|DESC|ROW_NUMBER|COALESCE|MAX|COUNT|SUM|WITH|GROUP|FULL|OUTER|JOIN|IS|DISTINCT|NULL)\b/g : /\b(from|import|def|return|for|in|if|raise|and|or|not|True|False|None)\b/g;
  const cm = lang === "SQL" ? /(--[^\n]*)/g : /(#[^\n]*)/g;
  return esc(src).split(cm).map((p, i) => i % 2 ? `<span class="cm">${p}</span>` : p.replace(/(&quot;[^&]*?&quot;|&#39;[^&]*?&#39;)/g, '<span class="st">$1</span>').replace(kw, (m) => `<span class="kw">${m}</span>`).replace(/\b([a-zA-Z_]+)(?=\()/g, '<span class="fn">$1</span>')).join("");
}
function code(root) {
  let cur = 0;
  root.innerHTML = `<p class="lab-intro">Patterns from the case studies, written fresh for this site. Not employer code.</p>
  <div class="lab-grid" style="grid-template-columns:minmax(0,.7fr) minmax(0,1.6fr)">
    <div class="snips" id="c-list">${SNIPS.map((s, i) => `<button type="button" class="btn btn-ghost" data-i="${i}" aria-pressed="${i === 0}"><span>${esc(s.n)}</span><span class="tag">${s.lang}</span></button>`).join("")}</div>
    <div><div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:10px"><p style="margin:0" class="muted" id="c-why"></p><button class="btn btn-ghost btn-sm" type="button" id="c-copy"><span class="lbl">Copy code</span></button></div>
    <pre class="code" tabindex="0" aria-label="Code example"><code id="c-code"></code></pre></div></div>`;
  const show = (i) => { cur = i; $("#c-why", root).textContent = SNIPS[i].why; $("#c-code", root).innerHTML = hl(SNIPS[i].code, SNIPS[i].lang); $$("#c-list [data-i]", root).forEach((b) => b.setAttribute("aria-pressed", +b.dataset.i === i)); };
  $("#c-list", root).addEventListener("click", (e) => { const b = e.target.closest("[data-i]"); if (b) show(+b.dataset.i); });
  $("#c-copy", root).addEventListener("click", async (e) => { const b = e.currentTarget, l = $(".lbl", b); try { await navigator.clipboard.writeText(SNIPS[cur].code); l.textContent = "Copied"; } catch (_) { l.textContent = "Copy blocked"; } b.classList.add("done"); setTimeout(() => { l.textContent = "Copy code"; b.classList.remove("done"); }, 1600); });
  show(0); return () => {};
}

window.Lab = {
  demos: [
    { id: "pipeline", name: "Break a pipeline", desc: "Drag five stages into order and run them. Get it wrong and the log tells you exactly how.", cover: "pipeline", render: pipeline },
    { id: "stream", name: "Stall a stream", desc: "Push more events than the consumer can take and watch backlog, latency and drops.", cover: "wave", render: stream },
    { id: "rag", name: "Tune retrieval", desc: "Change chunk size and top-k on a tiny RAG index and see which passages win.", cover: "rag", render: rag },
    { id: "code", name: "Read the code", desc: "Incremental merges, streaming dedupe, validation gates and migration reconciliation.", cover: "code", render: code },
  ],
  render(id, el) { const d = this.demos.find((x) => x.id === id); return d ? d.render(el) || (() => {}) : () => {}; },
};
}

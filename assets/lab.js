/* Engineering lab — synthetic, in-browser demos. Nothing here calls an external service. */
{
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const panel = $("#lab-panel");
let cleanup = () => {};

const demos = [
  { id: "etl", name: "ETL pipeline simulator", render: etl },
  { id: "stream", name: "Streaming simulator", render: stream },
  { id: "rag", name: "RAG explorer", render: rag },
  { id: "code", name: "SQL & PySpark", render: code },
];
$("#lab-tabs").innerHTML = demos.map((d, i) => `<button type="button" class="chip" role="tab" id="lt-${d.id}" data-id="${d.id}" aria-selected="${i === 0}" aria-pressed="${i === 0}" tabindex="${i ? -1 : 0}" aria-controls="lab-panel">${esc(d.name)}</button>`).join("");
function show(id) {
  cleanup(); cleanup = () => {};
  $$("#lab-tabs [role=tab]").forEach((b) => { const on = b.dataset.id === id; b.setAttribute("aria-selected", on); b.setAttribute("aria-pressed", on); b.tabIndex = on ? 0 : -1; });
  panel.setAttribute("aria-labelledby", "lt-" + id);
  demos.find((d) => d.id === id).render();
}
$("#lab-tabs").addEventListener("click", (e) => { const b = e.target.closest("[data-id]"); if (b) show(b.dataset.id); });
$("#lab-tabs").addEventListener("keydown", (e) => {
  if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
  const t = $$("#lab-tabs [role=tab]"), i = t.indexOf(document.activeElement); if (i < 0) return;
  const n = t[(i + (e.key === "ArrowRight" ? 1 : t.length - 1)) % t.length]; n.focus(); show(n.dataset.id);
});

/* seeded random so runs are reproducible */
function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }; }

/* ===== A. ETL pipeline simulator ===== */
function etl() {
  panel.innerHTML = `
  <div class="lab-grid">
    <div class="ctrls">
      <h3>Nightly batch, simulated</h3>
      <p class="muted" style="margin:0">Run a five-stage pipeline over synthetic order records. Turn on bad data to watch validation quarantine rows — or fail the run when too many break.</p>
      <div class="ctrl"><label for="etl-n">Records in batch <output id="etl-no"></output></label><input id="etl-n" type="range" min="1000" max="50000" step="1000" value="12000"></div>
      <div class="ctrl"><label for="etl-bad">Bad-record rate <output id="etl-bo"></output></label><input id="etl-bad" type="range" min="0" max="20" step="0.5" value="2"></div>
      <div class="ctrl"><label for="etl-th">Fail the run above <output id="etl-to"></output></label><input id="etl-th" type="range" min="1" max="15" step="1" value="5"></div>
      <label class="switch"><input type="checkbox" id="etl-schema"> Simulate an upstream schema change</label>
      <div class="cta"><button class="btn primary" id="etl-run" type="button">Run pipeline</button><button class="btn" id="etl-reset" type="button">Reset</button></div>
    </div>
    <div>
      <div class="stages" id="etl-stages">${["Extract", "Validate", "Transform", "Load", "Publish"].map((s) => `<div class="stage" data-s="${s}"><b>${s}</b><span>waiting</span></div>`).join("")}</div>
      <div class="stats"><div class="stat"><b id="etl-read">0</b><span>read</span></div><div class="stat"><b id="etl-ok">0</b><span>loaded</span></div><div class="stat"><b id="etl-q">0</b><span>quarantined</span></div><div class="stat"><b id="etl-t">0.0s</b><span>runtime</span></div></div>
      <div class="log" id="etl-log" role="log" aria-live="polite" aria-label="Pipeline log"></div>
    </div>
  </div>`;
  const bind = (id, out, fmt) => { const i = $(id), o = $(out), f = () => (o.textContent = fmt(+i.value)); i.addEventListener("input", f); f(); return i; };
  const nI = bind("#etl-n", "#etl-no", (v) => v.toLocaleString()), bI = bind("#etl-bad", "#etl-bo", (v) => v + "%"), tI = bind("#etl-th", "#etl-to", (v) => v + "% bad");
  const log = $("#etl-log"); let timers = [], running = false;
  const line = (msg, cls = "") => { const ts = new Date().toLocaleTimeString([], { hour12: false }); log.insertAdjacentHTML("beforeend", `<div class="${cls}">[${ts}] ${esc(msg)}</div>`); log.scrollTop = log.scrollHeight; };
  const stage = (s, st, txt) => { const el = $(`[data-s="${s}"]`, panel); el.className = "stage " + st; $("span", el).textContent = txt; };
  const reset = () => { timers.forEach(clearTimeout); timers = []; running = false; log.innerHTML = ""; $$(".stage", panel).forEach((e) => { e.className = "stage"; $("span", e).textContent = "waiting"; }); ["#etl-read", "#etl-ok", "#etl-q"].forEach((i) => ($(i).textContent = "0")); $("#etl-t").textContent = "0.0s"; $("#etl-run").disabled = false; line("Ready. Choose settings and run.", ""); };
  $("#etl-reset").addEventListener("click", reset);
  $("#etl-run").addEventListener("click", () => {
    if (running) return; reset(); running = true; $("#etl-run").disabled = true;
    const N = +nI.value, rate = +bI.value / 100, th = +tI.value / 100, schema = $("#etl-schema").checked, r = rng(N + Math.round(rate * 1000));
    const bad = Math.round(N * rate * (0.85 + r() * 0.3)), nulls = Math.round(bad * 0.5), dups = Math.round(bad * 0.3), range = bad - nulls - dups;
    const step = reduced ? 150 : 700; let t = 0;
    const at = (fn) => { t += step; timers.push(setTimeout(fn, t)); };
    const clock = (s) => ($("#etl-t").textContent = s.toFixed(1) + "s");
    line(`Run started · batch of ${N.toLocaleString()} synthetic orders`, "o");
    stage("Extract", "run", "reading…");
    at(() => { $("#etl-read").textContent = N.toLocaleString(); stage("Extract", "ok", "done"); line(`Extract: ${N.toLocaleString()} rows read from source (incremental, watermark = last run)`); clock(1.2); stage("Validate", "run", "checking…"); });
    if (schema) {
      at(() => { stage("Validate", "fail", "schema drift"); line("Validate: schema drift — expected column 'order_total DECIMAL', found 'order_total STRING'", "e"); line("Run halted before transform. Nothing written to the warehouse. Alert sent to owner.", "e"); line("Remediation: update contract or cast in Silver, then replay from Bronze.", "w"); clock(1.9); running = false; $("#etl-run").disabled = false; });
      return;
    }
    at(() => {
      line(`Validate: not_null(customer_id) → ${nulls} failures`, nulls ? "w" : "");
      line(`Validate: unique(order_id) → ${dups} duplicates`, dups ? "w" : "");
      line(`Validate: 0 ≤ order_total ≤ 50,000 → ${range} out of range`, range ? "w" : "");
      $("#etl-q").textContent = bad.toLocaleString(); clock(2.6);
      if (bad / N > th) {
        stage("Validate", "fail", "threshold");
        line(`Bad rate ${((bad / N) * 100).toFixed(1)}% exceeds ${(th * 100).toFixed(0)}% threshold — run failed safely, consumers keep yesterday's data.`, "e");
        line("Remediation: inspect quarantine table, fix source, re-run.", "w"); running = false; $("#etl-run").disabled = false; timers.forEach(clearTimeout); return;
      }
      stage("Validate", bad ? "warn" : "ok", bad ? `${bad} quarantined` : "all passed");
      if (bad) line(`${bad.toLocaleString()} rows written to quarantine; ${(N - bad).toLocaleString()} continue.`, "w");
      stage("Transform", "run", "running…");
    });
    at(() => { if (!running) return; stage("Transform", "ok", "done"); line("Transform: conform types, derive order_date, join dim_customer (SCD2)"); clock(4.1); stage("Load", "run", "merging…"); });
    at(() => { if (!running) return; $("#etl-ok").textContent = (N - bad).toLocaleString(); stage("Load", "ok", "merged"); line(`Load: MERGE into fact_orders · ${(N - bad).toLocaleString()} upserts`); clock(5.3); stage("Publish", "run", "…"); });
    at(() => { if (!running) return; stage("Publish", "ok", "fresh"); line("Publish: freshness SLA met, downstream dashboards refreshed. Run succeeded.", "o"); clock(5.8); running = false; $("#etl-run").disabled = false; });
  });
  reset();
  cleanup = () => timers.forEach(clearTimeout);
}

/* ===== C. Streaming simulator ===== */
function stream() {
  panel.innerHTML = `
  <div class="lab-grid">
    <div class="ctrls">
      <h3>Producer vs consumer</h3>
      <p class="muted" style="margin:0">A toy queueing model of a stream. When events arrive faster than the processor can handle them, the buffer grows and latency climbs; when the buffer is full, events are dropped.</p>
      <div class="ctrl"><label for="s-in">Incoming events/sec <output id="s-ino"></output></label><input id="s-in" type="range" min="500" max="8000" step="100" value="3000"></div>
      <div class="ctrl"><label for="s-cap">Processing capacity/sec <output id="s-capo"></output></label><input id="s-cap" type="range" min="500" max="8000" step="100" value="4500"></div>
      <div class="ctrl"><label for="s-buf">Buffer size (events) <output id="s-bufo"></output></label><input id="s-buf" type="range" min="1000" max="40000" step="1000" value="15000"></div>
      <div class="ctrl"><label for="s-err">Error rate <output id="s-erro"></output></label><input id="s-err" type="range" min="0" max="10" step="0.5" value="0.5"></div>
      <div class="cta"><button class="btn primary" id="s-pause" type="button" aria-pressed="false">Pause</button><button class="btn" id="s-burst" type="button">Send a 3s burst</button></div>
    </div>
    <div>
      <div class="stats"><div class="stat"><b id="s-lat">0 ms</b><span>est. latency</span></div><div class="stat"><b id="s-q">0</b><span>buffered</span></div><div class="stat"><b id="s-drop">0</b><span>dropped</span></div><div class="stat"><b id="s-dlq">0</b><span>to dead-letter</span></div></div>
      <div class="chart"><canvas id="s-cv" role="img" aria-label="Live chart of incoming rate, processed rate and latency"></canvas></div>
      <div class="legend"><span><i style="background:var(--accent)"></i>incoming/s</span><span><i style="background:var(--good)"></i>processed/s</span><span><i style="background:var(--warn)"></i>latency (right scale)</span><span><i style="background:var(--muted)"></i>500 ms budget</span></div>
      <p class="note" id="s-state" aria-live="polite"></p>
    </div>
  </div>`;
  const ids = ["in", "cap", "buf", "err"], fmt = { in: (v) => v.toLocaleString(), cap: (v) => v.toLocaleString(), buf: (v) => v.toLocaleString(), err: (v) => v + "%" };
  const val = {}; ids.forEach((k) => { const i = $("#s-" + k), o = $(`#s-${k}o`), f = () => { val[k] = +i.value; o.textContent = fmt[k](val[k]); }; i.addEventListener("input", f); f(); });
  let q = 0, drop = 0, dlq = 0, paused = false, burst = 0, hist = [], last = performance.now(), raf, acc = 0;
  const r = rng(7), cv = $("#s-cv"), ctx = cv.getContext("2d");
  $("#s-pause").addEventListener("click", (e) => { paused = !paused; e.target.textContent = paused ? "Resume" : "Pause"; e.target.setAttribute("aria-pressed", paused); });
  $("#s-burst").addEventListener("click", () => (burst = 3));
  function tick(dt) {
    const inc = (val.in * (burst > 0 ? 2.2 : 1)) * (0.9 + r() * 0.2) * dt; burst = Math.max(0, burst - dt);
    q += inc; const proc = Math.min(q, val.cap * dt); q -= proc;
    const errs = proc * (val.err / 100); dlq += errs;
    if (q > val.buf) { drop += q - val.buf; q = val.buf; }
    const lat = 40 + (q / val.cap) * 1000 + val.err * 6;
    hist.push({ i: inc / dt, p: proc / dt, l: lat }); if (hist.length > 120) hist.shift();
    $("#s-lat").textContent = Math.round(lat).toLocaleString() + " ms"; $("#s-q").textContent = Math.round(q).toLocaleString();
    $("#s-drop").textContent = Math.round(drop).toLocaleString(); $("#s-dlq").textContent = Math.round(dlq).toLocaleString();
    const st = $("#s-state");
    st.textContent = q >= val.buf ? "Buffer full — events are being dropped. Add capacity (scale consumers / partitions) or apply backpressure."
      : lat > 500 ? "Over the 500 ms budget — the consumer is falling behind." : "Healthy — processing keeps up and latency is inside budget.";
    st.style.color = q >= val.buf ? "var(--bad)" : lat > 500 ? "var(--warn)" : "var(--good)";
  }
  function draw() {
    const c = window.__colors(), W = cv.clientWidth, H = cv.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    if (cv.width !== W * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    const pad = 12, maxR = 18000, maxL = 3000, x = (k) => pad + (k / 119) * (W - pad * 2);
    const yR = (v) => H - pad - Math.min(v / maxR, 1) * (H - pad * 2), yL = (v) => H - pad - Math.min(v / maxL, 1) * (H - pad * 2);
    ctx.setLineDash([4, 4]); ctx.strokeStyle = c.muted; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(pad, yL(500)); ctx.lineTo(W - pad, yL(500)); ctx.stroke(); ctx.setLineDash([]);
    const ln = (key, y, col) => { ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); hist.forEach((h, k) => (k ? ctx.lineTo(x(k), y(h[key])) : ctx.moveTo(x(k), y(h[key])))); ctx.stroke(); };
    ln("i", yR, c.accent); ln("p", yR, c.good); ln("l", yL, c.warn);
  }
  function loop(now) {
    const dt = Math.min((now - last) / 1000, 0.1); last = now;
    if (!paused) { acc += dt; while (acc >= 0.1) { tick(0.1); acc -= 0.1; } }
    draw(); raf = requestAnimationFrame(loop);
  }
  for (let k = 0; k < 40; k++) tick(0.1);
  raf = requestAnimationFrame(loop);
  cleanup = () => cancelAnimationFrame(raf);
}

/* ===== D. RAG explorer (deterministic, simulated) ===== */
const DOCS = [
  { id: "MM-21-04", title: "Hydraulic pump inspection (fictional manual)", text: "Inspect the engine-driven hydraulic pump every 600 flight hours. Check the case drain filter for metal particles. If particles are larger than 0.5 mm, replace the pump and flush the system. Record the inspection in the maintenance log with the pump serial number." },
  { id: "MM-32-11", title: "Landing gear tire pressure (fictional manual)", text: "Check main landing gear tire pressure cold, at least three hours after the last flight. Inflate with dry nitrogen only. A tire more than 10 percent below nominal pressure must be removed and inspected. Do not deflate a hot tire." },
  { id: "MM-36-02", title: "Bleed air leak troubleshooting (fictional manual)", text: "A bleed air leak caution usually follows a duct overheat detected by the loop sensors. Isolate the affected bleed, then inspect duct clamps and seals in the affected zone. Replace any clamp showing discoloration. Run a leak check at idle before returning the aircraft to service." },
  { id: "MM-49-07", title: "APU start failure (fictional manual)", text: "If the auxiliary power unit fails to start, check battery voltage first; it must be above 24 volts. Then inspect the starter generator brushes and the fuel solenoid. Three consecutive failed starts require a 30 minute cool-down before another attempt." },
  { id: "MM-21-09", title: "Hydraulic fluid servicing (fictional manual)", text: "Service the hydraulic reservoir with approved phosphate ester fluid only. Never mix fluid types. Wear gloves and eye protection because the fluid irritates skin and eyes. After servicing, bleed air from the system and verify reservoir level on the gauge." },
  { id: "MM-30-01", title: "Wing anti-ice check (fictional manual)", text: "Test the wing anti-ice valve during the daily check by selecting the system on with engines running. Confirm the valve open indication within ten seconds. If the valve does not open, the aircraft may be dispatched only under the minimum equipment list with no known icing conditions." },
];
const STOP = new Set("a an the and or of to in on at for with is are be must if then than any only every from by this that it its as do not no after before first another may usually".split(" "));
const tok = (s) => s.toLowerCase().replace(/[^a-z0-9.\s-]/g, " ").split(/\s+/).map((w) => w.replace(/\.$/, "")).filter((w) => w && !STOP.has(w)).map((w) => w.replace(/(ing|ed|es|s)$/, ""));
function chunkDocs(size) {
  const out = [];
  DOCS.forEach((d) => {
    const sents = d.text.match(/[^.]+\./g) || [d.text]; let cur = [];
    sents.forEach((s) => { const n = (cur.join(" ") + " " + s).trim().split(/\s+/).length; if (n > size && cur.length) { out.push({ doc: d, text: cur.join(" ").trim() }); cur = []; } cur.push(s.trim()); });
    if (cur.length) out.push({ doc: d, text: cur.join(" ").trim() });
  });
  return out;
}
function rag() {
  panel.innerHTML = `
  <div class="lab-grid">
    <div class="ctrls">
      <h3>Retrieval, step by step</h3>
      <p class="muted" style="margin:0">Six short fictional maintenance pages are chunked, turned into TF-IDF vectors (a stand-in for embeddings) and ranked by cosine similarity. The “answer” is assembled only from retrieved text, the way a grounded RAG system should behave.</p>
      <div class="ctrl"><label for="r-q">Question</label><input class="field" id="r-q" value="What should I do if the APU won't start?"></div>
      <div class="presets" aria-label="Example questions">${["How often is the hydraulic pump inspected?", "Can I deflate a hot tire?", "What fluid goes in the hydraulic reservoir?", "Anti-ice valve doesn't open"].map((q) => `<button type="button" class="btn sm" data-q="${esc(q)}">${esc(q)}</button>`).join("")}</div>
      <div class="ctrl"><label for="r-size">Max chunk size (words) <output id="r-so"></output></label><input id="r-size" type="range" min="12" max="70" step="2" value="30"></div>
      <div class="ctrl"><label for="r-k">Top-k passages <output id="r-ko"></output></label><input id="r-k" type="range" min="1" max="5" value="3"></div>
      <button class="btn primary" id="r-go" type="button">Retrieve &amp; answer</button>
    </div>
    <div>
      <p class="label" id="r-meta" style="margin-bottom:10px"></p>
      <div class="chunks" id="r-chunks" aria-live="polite"></div>
      <div class="answer" id="r-ans"></div>
    </div>
  </div>`;
  const size = $("#r-size"), k = $("#r-k");
  const upd = () => { $("#r-so").textContent = size.value; $("#r-ko").textContent = k.value; };
  function run() {
    upd();
    const chunks = chunkDocs(+size.value), toks = chunks.map((c) => tok(c.text + " " + c.doc.title)), df = {};
    toks.forEach((t) => new Set(t).forEach((w) => (df[w] = (df[w] || 0) + 1)));
    const idf = (w) => Math.log((chunks.length + 1) / ((df[w] || 0) + 1)) + 1;
    const vec = (t) => { const v = {}; t.forEach((w) => (v[w] = (v[w] || 0) + 1)); for (const w in v) v[w] *= idf(w); return v; };
    const cos = (a, b) => { let d = 0, na = 0, nb = 0; for (const w in a) { na += a[w] ** 2; if (b[w]) d += a[w] * b[w]; } for (const w in b) nb += b[w] ** 2; return na && nb ? d / Math.sqrt(na * nb) : 0; };
    const qv = vec(tok($("#r-q").value)), scored = chunks.map((c, i) => ({ ...c, s: cos(qv, vec(toks[i])) })).sort((a, b) => b.s - a.s);
    const top = scored.slice(0, +k.value).filter((c) => c.s > 0.05);
    $("#r-meta").textContent = `${chunks.length} chunks indexed · showing top ${Math.min(6, scored.length)} by similarity`;
    $("#r-chunks").innerHTML = scored.slice(0, 6).map((c, i) => `<div class="chunkc ${i < top.length ? "hit" : ""}"><div class="sc"><span>${esc(c.doc.id)} · ${esc(c.doc.title)}</span><span>${c.s.toFixed(3)}</span></div>${esc(c.text)}<div class="bar"><i style="width:${Math.round(c.s * 100)}%"></i></div></div>`).join("");
    $("#r-ans").innerHTML = top.length
      ? `<span class="label">Simulated grounded answer</span><p style="margin:8px 0 6px">${esc(top.map((c) => c.text).join(" "))}</p><span class="muted" style="font-size:13px">Sources: ${top.map((c) => esc(c.doc.id)).join(", ")}. A real system would have an LLM rewrite this context into a concise answer.</span>`
      : `<span class="label">No grounded answer</span><p style="margin:8px 0 0">Nothing in the index is similar enough. A well-built RAG system says so instead of guessing.</p>`;
  }
  size.addEventListener("input", run); k.addEventListener("input", run);
  $("#r-go").addEventListener("click", run);
  $("#r-q").addEventListener("keydown", (e) => { if (e.key === "Enter") run(); });
  $$("[data-q]", panel).forEach((b) => b.addEventListener("click", () => { $("#r-q").value = b.dataset.q; run(); }));
  run();
}

/* ===== F. Code showcase ===== */
const SNIPS = [
  { n: "Incremental MERGE (CDC)", lang: "SQL", why: "Apply only changed rows from a CDC feed into a Delta/Snowflake table, keeping the latest change per key and handling deletes.", code:
`-- Keep the latest change per key from the CDC batch, then upsert.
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
  { n: "Dedup with window functions", lang: "PySpark", why: "Remove duplicate events that arrive more than once, keeping the most recent version of each.", code:
`from pyspark.sql import functions as F, Window

w = Window.partitionBy("event_id").orderBy(F.col("ingest_ts").desc())

clean = (
    raw.withColumn("rn", F.row_number().over(w))
       .filter(F.col("rn") == 1)
       .drop("rn")
       .withColumn("event_date", F.to_date("event_ts"))
)

# Write partitioned so downstream reads can prune by date
clean.write.format("delta").mode("overwrite") \\
     .option("replaceWhere", "event_date >= '2026-01-01'") \\
     .partitionBy("event_date").save("/lake/silver/events")` },
  { n: "Validation gate", lang: "Python", why: "A lightweight quality gate in the spirit of Great Expectations: bad rows go to quarantine, and the run fails if too many break.", code:
`from pyspark.sql import functions as F

RULES = {
    "customer_id_not_null": F.col("customer_id").isNotNull(),
    "amount_in_range":      F.col("amount").between(0, 50_000),
}

def validate(df, max_bad_ratio=0.05):
    ok = F.lit(True)
    for cond in RULES.values():
        ok = ok & cond
    flagged = df.withColumn("_valid", ok)
    good = flagged.filter("_valid").drop("_valid")
    bad  = flagged.filter(~F.col("_valid"))

    total, n_bad = df.count(), bad.count()
    if total and n_bad / total > max_bad_ratio:
        raise ValueError(f"{n_bad}/{total} rows failed validation")
    bad.write.format("delta").mode("append").save("/lake/quarantine/orders")
    return good` },
  { n: "Streaming aggregation", lang: "PySpark", why: "One-minute windowed counts over an event stream, with a watermark so late data is bounded and state doesn't grow forever.", code:
`events = (spark.readStream.format("kafka")
          .option("subscribe", "ops-events")
          .load()
          .selectExpr("CAST(value AS STRING) AS json")
          .select(F.from_json("json", schema).alias("e")).select("e.*"))

per_minute = (
    events.withWatermark("event_ts", "5 minutes")
          .groupBy(F.window("event_ts", "1 minute"), "station")
          .agg(F.count("*").alias("events"),
               F.avg("delay_min").alias("avg_delay"))
)

(per_minute.writeStream.format("delta")
    .outputMode("append")
    .option("checkpointLocation", "/chk/ops_per_minute")
    .start("/lake/gold/ops_per_minute"))` },
  { n: "SCD Type 2 dimension", lang: "SQL", why: "Keep history in a customer dimension: close the old row and insert a new current one when attributes change.", code:
`-- 1) Close current rows whose tracked attributes changed
UPDATE dim_customer d
SET    is_current = FALSE, valid_to = CURRENT_TIMESTAMP
FROM   stg_customer s
WHERE  d.customer_id = s.customer_id
  AND  d.is_current
  AND  (d.segment <> s.segment OR d.region <> s.region);

-- 2) Insert new current versions (new keys + changed keys)
INSERT INTO dim_customer
  (customer_id, segment, region, valid_from, valid_to, is_current)
SELECT s.customer_id, s.segment, s.region,
       CURRENT_TIMESTAMP, NULL, TRUE
FROM   stg_customer s
LEFT JOIN dim_customer d
       ON d.customer_id = s.customer_id AND d.is_current
WHERE  d.customer_id IS NULL;` },
];
function hl(src, lang) {
  let s = esc(src);
  const kw = lang === "SQL"
    ? /\b(SELECT|FROM|WHERE|AND|OR|MERGE|INTO|USING|ON|WHEN|MATCHED|NOT|THEN|UPDATE|SET|INSERT|VALUES|DELETE|AS|OVER|PARTITION|BY|ORDER|DESC|ROW_NUMBER|COALESCE|MAX|LEFT|JOIN|IS|NULL|TRUE|FALSE)\b/g
    : /\b(from|import|def|return|for|in|if|raise|and|or|not|True|False|None)\b/g;
  const cm = lang === "SQL" ? /(--[^\n]*)/g : /(#[^\n]*)/g;
  const parts = s.split(cm);
  return parts.map((p, i) => i % 2 ? `<span class="cm">${p}</span>` : p
    .replace(/(&quot;[^&]*?&quot;|&#39;[^&]*?&#39;|"[^"\n]*")/g, '<span class="st">$1</span>')
    .replace(kw, (m) => `<span class="kw">${m}</span>`)
    .replace(/\b([a-zA-Z_]+)(?=\()/g, '<span class="fn">$1</span>')).join("");
}
function code() {
  let cur = 0;
  panel.innerHTML = `<div class="lab-grid" style="grid-template-columns:minmax(0,.75fr) minmax(0,1.6fr)">
    <div class="ctrls"><h3>Patterns I reach for</h3><p class="muted" style="margin:0">Original examples written for this site — not employer code.</p>
      <div style="display:grid;gap:8px" id="c-list">${SNIPS.map((s, i) => `<button type="button" class="btn" style="justify-content:space-between;text-align:left" data-i="${i}" aria-pressed="${i === 0}">${esc(s.n)}<span class="tag">${s.lang}</span></button>`).join("")}</div></div>
    <div><div class="code-head"><p style="margin:0" id="c-why"></p><button type="button" class="btn sm" id="c-copy">Copy code</button></div><pre class="code" tabindex="0" aria-label="Code example"><code id="c-code"></code></pre></div></div>`;
  const showS = (i) => { cur = i; $("#c-why").textContent = SNIPS[i].why; $("#c-code").innerHTML = hl(SNIPS[i].code, SNIPS[i].lang); $$("#c-list [data-i]").forEach((b) => b.setAttribute("aria-pressed", +b.dataset.i === i)); };
  $("#c-list").addEventListener("click", (e) => { const b = e.target.closest("[data-i]"); if (b) showS(+b.dataset.i); });
  $("#c-copy").addEventListener("click", () => window.__copy(SNIPS[cur].code, "Code copied"));
  showS(0);
}

show("etl");
}

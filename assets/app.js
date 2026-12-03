/* Rendering, routing and interactions. Content lives in data.js. */
{
const D = window.PORTFOLIO;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const P = D.profile;

/* ---------- theme ---------- */
const root = document.documentElement;
const themeBtn = $("#theme");
function curTheme() { return root.dataset.theme || (matchMedia("(prefers-color-scheme: light)").matches && !root.dataset.theme ? "dark" : "dark"); }
function paintThemeBtn() {
  const t = curTheme();
  themeBtn.setAttribute("aria-label", t === "dark" ? "Switch to light theme" : "Switch to dark theme");
  $("#theme-ic").setAttribute("d", t === "dark"
    ? "M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"
    : "M12 4V2m0 20v-2m8-8h2M2 12h2m13.66-5.66 1.41-1.41M4.93 19.07l1.41-1.41m0-11.32L4.93 4.93m14.14 14.14-1.41-1.41M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z");
}
themeBtn.addEventListener("click", () => {
  const next = curTheme() === "dark" ? "light" : "dark";
  root.dataset.theme = next;
  try { localStorage.setItem("sms-theme", next); } catch (e) {}
  paintThemeBtn(); colorCache = null; flows.forEach((f) => f.draw());
});
paintThemeBtn();

/* resolved colours for canvas drawing */
let colorCache = null;
function colors() {
  if (colorCache) return colorCache;
  const probe = document.createElement("i"); probe.style.display = "none"; document.body.appendChild(probe);
  const get = (v) => { probe.style.color = `var(${v})`; return getComputedStyle(probe).color; };
  colorCache = { accent: get("--accent"), accent2: get("--accent2"), good: get("--good"), line: get("--line"), muted: get("--muted"), bad: get("--bad"), warn: get("--warn") };
  probe.remove(); return colorCache;
}
window.__colors = colors;

/* ---------- menu ---------- */
const nav = $("#nav"), menu = $("#menu");
menu.addEventListener("click", () => { const o = nav.classList.toggle("open"); menu.setAttribute("aria-expanded", o); menu.setAttribute("aria-label", o ? "Close menu" : "Open menu"); });
nav.addEventListener("click", (e) => { if (e.target.closest("a")) { nav.classList.remove("open"); menu.setAttribute("aria-expanded", "false"); } });

/* ---------- toast + copy ---------- */
const toast = $("#toast"); let tt;
function say(msg) { toast.textContent = msg; toast.classList.add("show"); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove("show"), 2200); }
window.__say = say;
async function copyText(text, okMsg) {
  try { await navigator.clipboard.writeText(text); say(okMsg); }
  catch (e) {
    const ta = document.createElement("textarea"); ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch (_) {}
    ta.remove(); say(ok ? okMsg : "Copy blocked here — email: " + text);
  }
}
window.__copy = copyText;
document.addEventListener("click", (e) => { if (e.target.closest("[data-copy-email]")) copyText(P.email, "Email copied: " + P.email); });

/* ---------- hero ---------- */
$("#intro").textContent = P.intro;
const icon = {
  mail: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
  in: '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9.5h4v11H3v-11Zm6.5 0h3.8v1.6h.06c.53-1 1.83-2.06 3.77-2.06 4.03 0 4.77 2.65 4.77 6.1v5.36h-4v-4.75c0-1.13-.02-2.6-1.58-2.6-1.59 0-1.83 1.24-1.83 2.52v4.83h-4v-11Z"/></svg>',
  gh: '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.9 1.52 2.34 1.08 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.02a9.6 9.6 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.38.2 2.4.1 2.65.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.68-4.57 4.93.36.31.68.92.68 1.85v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2Z"/></svg>',
  pin: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 21s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11Z"/><circle cx="12" cy="10" r="2.5"/></svg>',
  phone: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>',
};
function socialLinks() {
  let h = `<button type="button" data-copy-email title="Copy email">${icon.mail}${esc(P.email)}</button>`;
  if (P.linkedin) h += `<a href="${esc(P.linkedin)}" rel="noopener" target="_blank">${icon.in}LinkedIn</a>`;
  if (P.github) h += `<a href="${esc(P.github)}" rel="noopener" target="_blank">${icon.gh}GitHub</a>`;
  if (P.showPhone && P.phone) h += `<a href="tel:${esc(P.phone.replace(/[^+\d]/g, ""))}">${icon.phone}${esc(P.phone)}</a>`;
  return h + `<span style="display:inline-flex;gap:7px;align-items:center;color:var(--muted)">${icon.pin}${esc(P.location)}${P.relocation ? " · " + esc(P.relocation) : ""}</span>`;
}
$("#quick").innerHTML = socialLinks();
if (P.linkedin) $("#contact-cta").insertAdjacentHTML("beforeend", `<a class="btn" href="${esc(P.linkedin)}" rel="noopener" target="_blank">${icon.in} LinkedIn</a>`);
if (P.github) $("#contact-cta").insertAdjacentHTML("beforeend", `<a class="btn" href="${esc(P.github)}" rel="noopener" target="_blank">${icon.gh} GitHub</a>`);
if (P.showPhone && P.phone) $("#contact-loc").insertAdjacentHTML("beforeend", ` · ${esc(P.phone)}`);
$$("[data-resume]").forEach((a) => a.setAttribute("href", P.resume));
$("#yr").textContent = new Date().getFullYear();

/* ---------- flow strips: nodes + canvas track with particles ---------- */
const flows = [];
function makeFlow(row, nodes, opts = {}) {
  row.innerHTML = nodes.map((n, i) => {
    const inner = `<span class="k">${String(i + 1).padStart(2, "0")}</span><b>${esc(n[0])}</b><small>${esc(n[1])}</small>`;
    return opts.onSelect
      ? `<button type="button" class="node" data-i="${i}" aria-pressed="${i === 0}">${inner}</button>`
      : `<div class="node">${inner}</div>`;
  }).join("") + "<canvas aria-hidden='true'></canvas>";
  const cv = $("canvas", row), ctx = cv.getContext("2d");
  if (opts.onSelect) {
    row.addEventListener("click", (e) => { const b = e.target.closest(".node"); if (!b) return; $$(".node", row).forEach((x) => x.setAttribute("aria-pressed", x === b)); opts.onSelect(+b.dataset.i); });
    row.addEventListener("keydown", (e) => {
      if (!["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"].includes(e.key)) return;
      const list = $$(".node", row), i = list.indexOf(document.activeElement); if (i < 0) return;
      e.preventDefault(); const n = list[(i + (e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : list.length - 1)) % list.length]; n.focus(); n.click();
    });
  }
  let pts = [], vertical = false, t0 = performance.now(), visible = true, raf = 0;
  function measure() {
    const r = row.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = r.width * dpr; cv.height = r.height * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const ns = $$(".node", row).map((n) => n.getBoundingClientRect());
    vertical = ns.length > 1 && Math.abs(ns[1].top - ns[0].top) > 10;
    pts = ns.map((b) => vertical ? { x: 10, y: b.top - r.top + b.height / 2, nx: b.left - r.left, ny: b.top - r.top + b.height / 2 }
                                 : { x: b.left - r.left + b.width / 2, y: r.height - 10, nx: b.left - r.left + b.width / 2, ny: b.bottom - r.top });
    draw();
  }
  function draw(now = performance.now()) {
    const c = colors(), W = cv.width, H = cv.height; ctx.clearRect(0, 0, W, H);
    if (pts.length < 2) return;
    const a = pts[0], z = pts[pts.length - 1];
    const grad = vertical ? ctx.createLinearGradient(0, a.y, 0, z.y) : ctx.createLinearGradient(a.x, 0, z.x, 0);
    grad.addColorStop(0, c.accent); grad.addColorStop(1, c.accent2);
    ctx.strokeStyle = c.line; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(z.x, z.y); ctx.stroke();
    pts.forEach((p) => {
      ctx.strokeStyle = c.line; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.nx, p.ny); ctx.stroke();
      ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(p.x, p.y, 4.5, 0, 7); ctx.fill();
    });
    const len = vertical ? z.y - a.y : z.x - a.x, N = 9, speed = 0.06;
    for (let i = 0; i < N; i++) {
      const f = reduced ? i / N : (((now - t0) * speed / Math.max(len, 1)) * 0.25 + i / N) % 1;
      const x = vertical ? a.x : a.x + len * f, y = vertical ? a.y + len * f : a.y;
      ctx.fillStyle = grad; ctx.globalAlpha = 0.35 + 0.65 * Math.sin(Math.PI * f);
      ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    }
  }
  function loop(now) { draw(now); if (visible && !reduced) raf = requestAnimationFrame(loop); }
  const ro = new ResizeObserver(measure); ro.observe(row);
  const io = new IntersectionObserver((es) => { visible = es[0].isIntersecting; cancelAnimationFrame(raf); if (visible && !reduced) raf = requestAnimationFrame(loop); });
  io.observe(row);
  const f = { draw: () => draw(), destroy: () => { ro.disconnect(); io.disconnect(); cancelAnimationFrame(raf); const k = flows.indexOf(f); if (k > -1) flows.splice(k, 1); } };
  flows.push(f); return f;
}
makeFlow($("#hero-flow"), [
  ["Data sources", "Ops systems · APIs · events"],
  ["Ingestion", "ADF · Event Hubs · IBM MQ"],
  ["Processing", "Spark · Databricks · Fabric"],
  ["Lakehouse", "OneLake · Delta Lake"],
  ["AI & analytics", "Azure AI Search · AI Foundry · Power BI"],
]);

/* ---------- metrics ---------- */
$("#metrics").innerHTML = D.metrics.map((m) => `<div class="metric reveal"><div class="v">${esc(m.value)}</div><p class="l">${esc(m.label)}</p><div class="o">${esc(m.org)}</div></div>`).join("");

/* ---------- case study cards ---------- */
function coverSVG(p) {
  const ns = p.arch.slice(0, 6), cols = 2, rows = Math.ceil(ns.length / cols), W = 420, bw = 170, bh = 46, gx = 40, gy = 26;
  const H = rows * bh + (rows - 1) * gy + 20, x0 = (W - (cols * bw + gx)) / 2;
  const pos = ns.map((n, i) => { const r = Math.floor(i / cols), c = r % 2 ? cols - 1 - (i % cols) : i % cols; return { x: x0 + c * (bw + gx), y: 10 + r * (bh + gy), n }; });
  let lines = "";
  for (let i = 1; i < pos.length; i++) {
    const a = pos[i - 1], b = pos[i];
    if (a.y === b.y) lines += `<line x1="${Math.min(a.x, b.x) + bw}" y1="${a.y + bh / 2}" x2="${Math.max(a.x, b.x)}" y2="${a.y + bh / 2}"/>`;
    else lines += `<line x1="${a.x + bw / 2}" y1="${a.y + bh}" x2="${b.x + bw / 2}" y2="${b.y}"/>`;
  }
  const boxes = pos.map((q, i) => `<g><rect x="${q.x}" y="${q.y}" width="${bw}" height="${bh}" rx="10" style="fill:var(--surface);stroke:${i === pos.length - 1 ? "var(--accent)" : "var(--line)"};stroke-width:1.5"/><text x="${q.x + 14}" y="${q.y + 28}" style="fill:var(--ink);font:600 13px var(--head)">${esc(q.n.n.length > 21 ? q.n.n.slice(0, 20) + "…" : q.n.n)}</text><circle cx="${q.x + bw - 14}" cy="${q.y + bh / 2}" r="4" style="fill:${i % 2 ? "var(--accent2)" : "var(--accent)"}"/></g>`).join("");
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Simplified architecture: ${esc(ns.map((n) => n.n).join(", "))}"><g style="stroke:var(--accent);stroke-width:2;stroke-dasharray:4 5;opacity:.7">${lines}</g>${boxes}</svg>`;
}
const flag = D.projects.filter((p) => p.flagship);
$("#flagships").innerHTML = flag.map((p, i) => `
  <article class="case reveal">
    <div class="cover">${coverSVG(p)}</div>
    <div class="case-body">
      <span class="num">${String(i + 1).padStart(2, "0")} — ${esc(p.kicker)}</span>
      <h3>${esc(p.title)}</h3>
      <p class="hook">${esc(p.hook)}</p>
      <span class="pill-k">${esc(p.headline)}</span>
      <div class="tags">${p.tech.slice(0, 6).map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div>
      <a class="arrow" href="#case-${p.slug}">View complete case study <span aria-hidden="true">→</span><span class="sr" hidden>: ${esc(p.title)}</span></a>
    </div>
  </article>`).join("");
const inds = ["All", ...new Set(D.projects.map((p) => p.industry))];
let curInd = "All";
function renderMinis() {
  $("#filters").innerHTML = inds.map((x) => `<button type="button" class="chip" aria-pressed="${x === curInd}" data-ind="${esc(x)}">${esc(x)}</button>`).join("");
  $("#minis").innerHTML = D.projects.filter((p) => curInd === "All" || p.industry === curInd).map((p) => `
    <a class="mini" href="#case-${p.slug}"><span class="k">${esc(p.org)} · ${esc(p.industry)}</span><h4>${esc(p.title)}</h4><span class="muted" style="font-size:15px">${esc(p.hook)}</span><span class="pill-k">${esc(p.headline)}</span></a>`).join("");
}
$("#filters").addEventListener("click", (e) => { const b = e.target.closest("[data-ind]"); if (!b) return; curInd = b.dataset.ind; renderMinis(); $(`[data-ind="${CSS.escape(curInd)}"]`).focus(); });
renderMinis();

/* ---------- about + profile ---------- */
$("#about-text").innerHTML = D.about.map((t) => `<p>${esc(t)}</p>`).join("");
const prof = [
  ["Designation", P.title],
  ["Experience", `${P.years} years · current: Senior Data Engineer – GenAI Specialist, American Airlines`],
  ["Specializations", "Lakehouse platforms · batch & real-time streaming · RAG pipelines & LLM evaluation · data governance"],
  ["Key technologies", "Microsoft Fabric · Azure Databricks · PySpark · Event Hubs · ADF · Azure AI Search · Azure AI Foundry · AWS Glue & Redshift"],
  ["Industries", "Aviation · Financial services · Healthcare"],
  ["Education", "MS Data Science, Rutgers (4.0) · B.Tech, GVPCE"],
  ["Location", P.relocation ? `${P.location} · ${P.relocation}` : P.location],
  ["Email", P.email],
];
$("#profile").innerHTML = prof.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join("");

/* ---------- timeline ---------- */
$("#timeline").innerHTML = D.experience.map((j, i) => `
  <div class="job ${j.education ? "edu" : ""} reveal">
    <details ${i === 0 ? "open" : ""}>
      <summary>
        <span class="co">${esc(j.company)}</span>
        <span class="dt">${esc(j.dates)}<br>${esc(j.location)}</span>
        <span class="rl">${esc(j.role)} · <span class="muted">${esc(j.industry)}</span></span>
        <span class="sm">${esc(j.summary)}</span>
        <span class="tog">${j.highlights.length} highlights</span>
      </summary>
      <div class="bd"><ul>${j.highlights.map((h) => `<li>${esc(h)}</li>`).join("")}</ul>
      ${j.stack.length ? `<div class="tags">${j.stack.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div>` : ""}</div>
    </details>
  </div>`).join("");

/* ---------- architecture explorer ---------- */
let archFlow = null;
function showArch(id) {
  const a = D.architectures.find((x) => x.id === id) || D.architectures[0];
  $$("#arch-tabs [role=tab]").forEach((b) => { const on = b.dataset.id === a.id; b.setAttribute("aria-selected", on); b.setAttribute("aria-pressed", on); b.tabIndex = on ? 0 : -1; });
  $("#arch-panel").setAttribute("aria-labelledby", "tab-" + a.id);
  if (archFlow) archFlow.destroy();
  const det = (i) => { const n = a.nodes[i]; $("#arch-detail").innerHTML = `<span class="label">${esc(a.name)} · step ${i + 1} of ${a.nodes.length}</span><h4>${esc(n[0])}</h4><p><span class="mono" style="color:var(--ink)">${esc(n[1])}</span> — ${esc(n[2])}</p>`; };
  archFlow = makeFlow($("#arch-flow"), a.nodes, { onSelect: det }); det(0);
}
$("#arch-tabs").innerHTML = D.architectures.map((a) => `<button type="button" class="chip" role="tab" id="tab-${a.id}" data-id="${a.id}" aria-controls="arch-panel">${esc(a.name)}</button>`).join("");
$("#arch-tabs").addEventListener("click", (e) => { const b = e.target.closest("[data-id]"); if (b) showArch(b.dataset.id); });
$("#arch-tabs").addEventListener("keydown", (e) => {
  if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
  const t = $$("#arch-tabs [role=tab]"), i = t.indexOf(document.activeElement); if (i < 0) return;
  const n = t[(i + (e.key === "ArrowRight" ? 1 : t.length - 1)) % t.length]; n.focus(); showArch(n.dataset.id);
});
showArch("rag");

/* ---------- skills ---------- */
const used = D.experience.flatMap((j) => j.stack).map((s) => s.toLowerCase());
const isUsed = (s) => { const k = s.toLowerCase(); return used.some((u) => u === k || u.includes(k) || k.includes(u)); };
$("#skills").innerHTML = D.skills.map((g) => `<div class="skill reveal"><h3>${esc(g.d)}</h3><div class="tags">${g.s.map((s) => `<span class="tag ${isUsed(s) ? "used" : ""}">${esc(s)}</span>`).join("")}</div></div>`).join("");

/* ---------- principles + education ---------- */
$("#principles").innerHTML = D.principles.map(([h, p]) => `<div class="reveal"><h3>${esc(h)}</h3><p>${esc(p)}</p></div>`).join("");
$("#education").innerHTML = D.education.map((e, i) => `
  <article class="reveal"><span class="label">${esc(e.dates)} · ${esc(e.place)}</span>
    <h3 style="margin:10px 0 4px">${esc(e.degree)}</h3><p class="muted">${esc(e.school)}</p>
    ${e.note ? `<div class="gpa">${esc(e.note.replace("GPA ", ""))}<span class="muted" style="font:500 14px var(--body)"> GPA</span></div>` : ""}
    ${e.courses.length ? `<div class="tags" style="margin-top:14px">${e.courses.map((c) => `<span class="tag">${esc(c)}</span>`).join("")}</div>` : ""}
  </article>`).join("");

/* ---------- case study view ---------- */
function bars(rows, max) {
  return `<div class="ba">${rows.map((r) => `<div class="row"><span>${esc(r.l)}</span><div class="track"><div class="fill" data-w="${(r.v / max) * 100}" style="background:${r.c}">${esc(r.t)}</div></div></div>`).join("")}</div>`;
}
function renderCase(slug) {
  const i = D.projects.findIndex((p) => p.slug === slug), p = D.projects[i];
  if (!p) return false;
  const nx = D.projects[(i + 1) % D.projects.length], pv = D.projects[(i - 1 + D.projects.length) % D.projects.length];
  const secs = [];
  const add = (id, t, h) => secs.push({ id, t, h });
  add("summary", "Executive summary", `<p>${esc(p.summary)}</p>`);
  add("challenge", "Business challenge", `<p>${esc(p.challenge)}</p>`);
  add("role", "My role", `<ul>${p.role.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>`);
  add("architecture", "Representative architecture", `<p class="muted">Select a component. This is a representative view based on my résumé — not the employer's production design.</p><div class="arch-panel"><div class="flow"><div class="flow-row" id="cs-flow"></div></div><div class="arch-detail" id="cs-detail" aria-live="polite"></div></div>`);
  if (p.beforeAfter) { const b = p.beforeAfter; add("performance", "Before and after", bars([{ l: "Before", v: b.before, t: b.beforeLabel, c: "var(--muted)" }, { l: "After", v: b.after, t: b.afterLabel, c: "var(--good)" }], b.before) + `<p class="note">${esc(b.label)}, before and after.</p>`); }
  if (p.throughput) add("outcomes", "Throughput and outcomes", `<p class="muted">Peak event load (events/second, 0–6,000 scale)</p>${bars([{ l: "Low peak", v: 3000, t: "3,000/s", c: "var(--accent)" }, { l: "High peak", v: 5000, t: "5,000/s", c: "var(--accent2)" }], 6000)}<p class="muted" style="margin-top:22px">Model outcomes, indexed to the previous baseline = 100</p>${bars([{ l: "Detection", v: 120, t: "~120 (+20%)", c: "var(--good)" }, { l: "False pos.", v: 85, t: "85 (−15%)", c: "var(--accent)" }, { l: "Low-risk alerts", v: 90, t: "90 (−10%)", c: "var(--accent2)" }], 130)}`);
  if (p.details && p.details.length) add("how", "How it was built", `<div class="dl">${p.details.map(([a, b]) => `<div><b>${esc(a)}</b><p style="margin:4px 0 0">${esc(b)}</p></div>`).join("")}</div>`);
  add("tech", "Technologies", `<div class="tags">${p.tech.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div>`);
  add("considerations", "Engineering considerations", `<p class="muted">General engineering perspective, not a description of the production system.</p><ul>${p.considerations.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>`);
  add("takeaways", "Key takeaways", `<ul>${p.takeaways.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>`);
  $("#case").innerHTML = `
    <section class="cs-hero"><div class="wrap">
      <a class="back" href="#work"><span aria-hidden="true">←</span> All work</a>
      <div class="label">${esc(p.org)} · ${esc(p.kicker)}</div>
      <h1 id="cs-title" tabindex="-1">${esc(p.title)}</h1>
      <p class="lede">${esc(p.hook)}</p>
      <div class="kpis">${p.kpis.map((k) => `<div class="kpi"><b>${esc(k.v)}</b><span>${esc(k.l)}</span></div>`).join("")}</div>
    </div></section>
    <div class="wrap cs-body">
      <nav class="toc" aria-label="On this page">${secs.map((s) => `<a href="#case-${p.slug}" data-jump="${s.id}">${esc(s.t)}</a>`).join("")}</nav>
      <div>${secs.map((s) => `<section class="cs-sec" id="sec-${s.id}"><h2>${esc(s.t)}</h2>${s.h}</section>`).join("")}
        <div class="next"><a class="arrow" href="#case-${pv.slug}">← ${esc(pv.title)}</a><a class="arrow" href="#case-${nx.slug}">${esc(nx.title)} →</a></div>
        <p class="note">Metrics are from my résumé and reflect team outcomes I contributed to. No confidential configuration, data or code is shown.</p>
      </div>
    </div>`;
  const det = (k) => { const n = p.arch[k]; $("#cs-detail").innerHTML = `<span class="label">Step ${k + 1} of ${p.arch.length}</span><h4>${esc(n.n)}</h4><p><span class="mono" style="color:var(--ink)">${esc(n.t)}</span> — ${esc(n.d)}</p>`; };
  if (caseFlow) caseFlow.destroy();
  caseFlow = makeFlow($("#cs-flow"), p.arch.map((n) => [n.n, n.t]), { onSelect: det }); det(0);
  $$(".toc [data-jump]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); $("#sec-" + a.dataset.jump).scrollIntoView({ behavior: reduced ? "auto" : "smooth" }); }));
  requestAnimationFrame(() => setTimeout(() => $$("#case .fill").forEach((f) => (f.style.width = f.dataset.w + "%")), 80));
  document.title = `${p.title} · Shaik Mohammed Sadiq`;
  return true;
}
let caseFlow = null;

/* ---------- routing ---------- */
const homeTitle = document.title;
function route() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h.startsWith("case-") && renderCase(h.slice(5))) {
    $("#home").hidden = true; $("#case").hidden = false; window.scrollTo(0, 0); $("#cs-title").focus({ preventScroll: true });
    $$(".nav a").forEach((a) => a.setAttribute("aria-current", a.getAttribute("href") === "#work"));
    return;
  }
  const wasCase = !$("#case").hidden;
  $("#case").hidden = true; $("#home").hidden = false; document.title = homeTitle;
  if (caseFlow) { caseFlow.destroy(); caseFlow = null; }
  flows.forEach((f) => f.draw());
  const t = h && document.getElementById(h);
  if (t) requestAnimationFrame(() => t.scrollIntoView({ behavior: wasCase || reduced ? "auto" : "smooth" }));
  else if (wasCase) window.scrollTo(0, 0);
}
addEventListener("hashchange", route);
route();

/* ---------- active nav + reveal ---------- */
const secIO = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) $$(".nav a").forEach((a) => a.setAttribute("aria-current", a.getAttribute("href") === "#" + e.target.id)); }), { rootMargin: "-45% 0px -50% 0px" });
$$("#home section[id]").forEach((s) => secIO.observe(s));
const revIO = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); revIO.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
$$(".reveal").forEach((el) => revIO.observe(el));
}

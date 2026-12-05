/* App: rendering, page routing with shared-element transitions, command palette, interactions. */
{
const D = window.PORTFOLIO, P = D.profile, L = window.Lab;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = matchMedia("(pointer: fine)").matches;
const root = document.documentElement;
const canVT = !!document.startViewTransition && !reduced;
const vt = (fn) => (canVT ? document.startViewTransition(fn).finished.catch(() => {}) : (fn(), Promise.resolve()));
const I = {
  arrow: "→",
  mail: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
  gh: '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.9 1.52 2.34 1.08 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.02a9.6 9.6 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.38.2 2.4.1 2.65.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.68-4.57 4.93.36.31.68.92.68 1.85v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2Z"/></svg>',
  in: '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9.5h4v11H3v-11Zm6.5 0h3.8v1.6h.06c.53-1 1.83-2.06 3.77-2.06 4.03 0 4.77 2.65 4.77 6.1v5.36h-4v-4.75c0-1.13-.02-2.6-1.58-2.6-1.59 0-1.83 1.24-1.83 2.52v4.83h-4v-11Z"/></svg>',
  doc: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/></svg>',
  check: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>',
  dl: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/></svg>',
};

/* ---------- theme ---------- */
const themeBtn = $("#theme"), cur = () => root.dataset.theme || "dark";
function paintTheme() {
  themeBtn.setAttribute("aria-label", cur() === "dark" ? "Switch to light theme" : "Switch to dark theme");
  $("#theme-ic").setAttribute("d", cur() === "dark" ? "M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" : "M12 4V2m0 20v-2m8-8h2M2 12h2m13.66-5.66 1.41-1.41M4.93 19.07l1.41-1.41m0-11.32L4.93 4.93m14.14 14.14-1.41-1.41M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z");
}
function toggleTheme() { vt(() => { root.dataset.theme = cur() === "dark" ? "light" : "dark"; try { localStorage.setItem("sms-theme", root.dataset.theme); } catch (e) {} paintTheme(); dispatchEvent(new Event("themechange")); }); }
themeBtn.addEventListener("click", toggleTheme); paintTheme();

/* ---------- nav ---------- */
const nav = $("#nav"), links = $("#links"), menu = $("#menu");
addEventListener("scroll", () => nav.classList.toggle("scrolled", scrollY > 8), { passive: true });
menu.addEventListener("click", () => { const o = links.classList.toggle("open"); menu.setAttribute("aria-expanded", o); });
links.addEventListener("click", (e) => { if (e.target.closest("a")) { links.classList.remove("open"); menu.setAttribute("aria-expanded", "false"); } });

/* ---------- feedback ---------- */
const toast = $("#toast"); let tt;
function say(msg, ok = true) { toast.innerHTML = (ok ? I.check : "") + `<span>${esc(msg)}</span>`; toast.classList.add("show"); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove("show"), 2400); }
window.__say = say;
function flash(btn, text) {
  const lbl = $(".lbl", btn) || btn, old = lbl.dataset.old || lbl.textContent; lbl.dataset.old = old;
  btn.classList.add("done"); lbl.textContent = "✓ " + text;
  clearTimeout(btn._t); btn._t = setTimeout(() => { lbl.textContent = old; btn.classList.remove("done"); }, 1800);
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch (e) { const ta = document.createElement("textarea"); ta.value = text; ta.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand("copy"); } catch (_) {} ta.remove(); return ok; }
}
window.__copy = async (text, msg) => say((await copy(text)) ? msg : "Copy was blocked. Select the text instead.");
async function copyEmail(btn) { const ok = await copy(P.email); if (btn) flash(btn, ok ? "Copied" : "Copy blocked"); say(ok ? `Copied ${P.email}` : `Email: ${P.email}`); }
document.addEventListener("click", (e) => {
  const c = e.target.closest("[data-copy-email]"); if (c) copyEmail(c);
  const r = e.target.closest("[data-resume]"); if (r) flash(r, "Downloading");
});
$$("[data-resume]").forEach((a) => { a.href = P.resume; a.setAttribute("download", P.resumeName); });
$$("[data-resume-open]").forEach((a) => (a.href = P.resume));

/* ---------- hero ---------- */
$("#lede").textContent = P.lede; $("#sub").textContent = P.sub; $("#yr").textContent = new Date().getFullYear();
$$("[data-reloc]").forEach((s) => (s.textContent = P.relocation));
$("#hero-icons").innerHTML = [
  P.github && `<a href="${esc(P.github)}" target="_blank" rel="noopener" aria-label="GitHub">${I.gh}</a>`,
  P.linkedin && `<a href="${esc(P.linkedin)}" target="_blank" rel="noopener" aria-label="LinkedIn">${I.in}</a>`,
  `<a href="mailto:${esc(P.email)}" aria-label="Send an email">${I.mail}</a>`,
  `<a href="${esc(P.resume)}" target="_blank" rel="noopener" aria-label="Open resume PDF">${I.doc}</a>`,
].filter(Boolean).join("");
const CAL = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>';
if (P.booking) $("#reach").innerHTML = `Email, or <a class="ulink" style="font-size:inherit" href="${esc(P.booking)}" target="_blank" rel="noopener">book a 15-minute call</a>`;
$("#contact-links").innerHTML = (P.booking ? `<a class="btn btn-primary" href="${esc(P.booking)}" target="_blank" rel="noopener">${CAL}${esc(P.bookingLabel)}</a>` : "")
  + `<a class="btn ${P.booking ? "btn-ghost" : "btn-primary"}" href="mailto:${esc(P.email)}">${I.mail}Send an email</a>`
  + `<a class="btn btn-ghost" data-resume href="${esc(P.resume)}" download="${esc(P.resumeName)}">${I.dl}<span class="lbl">Download resume</span></a>`
  + (P.linkedin ? `<a class="btn btn-ghost" href="${esc(P.linkedin)}" target="_blank" rel="noopener">${I.in}LinkedIn</a>` : "")
  + (P.github ? `<a class="btn btn-ghost" href="${esc(P.github)}" target="_blank" rel="noopener">${I.gh}GitHub</a>` : "");

/* cursor-reactive grid: squares near the pointer light up and fade; a few drift on their own */
{
  const cv = $("#grid-bg"), ctx = cv.getContext("2d"), hero = $(".hero"); let W = 0, H = 0, cells = [], cols = 0, rows = 0, mx = -999, my = -999, raf = 0, vis = true, last = 0;
  const PITCH = 34, SIZE = 26;
  const size = () => { const r = hero.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); cols = Math.ceil(W / PITCH) + 1; rows = Math.ceil(H / PITCH) + 1; cells = new Float32Array(cols * rows); draw(); };
  const sparks = Array.from({ length: 5 }, () => ({ x: Math.random(), y: Math.random(), vx: (Math.random() - .5) * .00004, vy: (Math.random() - .5) * .00004 }));
  function draw() {
    const c = window.__colors(); ctx.clearRect(0, 0, W, H);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const v = cells[j * cols + i], x = i * PITCH + 4, y = j * PITCH + 4;
      ctx.fillStyle = c.line; ctx.globalAlpha = .32; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, SIZE, SIZE, 5) : ctx.rect(x, y, SIZE, SIZE); ctx.fill();
      if (v > .02) { ctx.globalAlpha = v * .55; ctx.fillStyle = (i + j) % 3 ? c.good : c.accent; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, SIZE, SIZE, 5) : ctx.rect(x, y, SIZE, SIZE); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
  }
  function step(t) {
    const dt = Math.min(48, t - (last || t)); last = t; let active = false;
    for (let k = 0; k < cells.length; k++) if (cells[k] > 0) { cells[k] = Math.max(0, cells[k] - dt * .0012); active = true; }
    const light = (px, py, rad, amt) => { const ci = Math.floor(px / PITCH), cj = Math.floor(py / PITCH), rr = Math.ceil(rad / PITCH);
      for (let j = cj - rr; j <= cj + rr; j++) for (let i = ci - rr; i <= ci + rr; i++) { if (i < 0 || j < 0 || i >= cols || j >= rows) continue;
        const d = Math.hypot(i * PITCH + 17 - px, j * PITCH + 17 - py); if (d < rad) { const k = j * cols + i; cells[k] = Math.min(1, Math.max(cells[k], amt * (1 - d / rad))); active = true; } } };
    if (mx > -999) light(mx, my, 110, 1);
    if (!reduced) sparks.forEach((s) => { s.x += s.vx * dt; s.y += s.vy * dt; if (s.x < 0 || s.x > 1) s.vx *= -1; if (s.y < 0 || s.y > 1) s.vy *= -1; light(s.x * W, s.y * H, 46, .7); active = true; });
    draw(); raf = vis && (active || mx > -999) ? requestAnimationFrame(step) : 0;
  }
  const kick = () => { if (!raf && vis) { last = 0; raf = requestAnimationFrame(step); } };
  hero.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; const r = hero.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; kick(); });
  hero.addEventListener("pointerleave", () => { mx = my = -999; kick(); });
  new ResizeObserver(size).observe(hero);
  new IntersectionObserver((e) => { vis = e[0].isIntersecting; if (vis) kick(); }).observe(hero);
  addEventListener("themechange", () => { draw(); kick(); });
  size(); if (!reduced) kick();
}

/* ---------- covers ---------- */
function mountCovers(scope) { $$("canvas[data-cover]", scope).forEach((c) => { if (!c._m) c._m = window.Covers.mount(c, c.dataset.cover); }); }
const capFor = { rag: "live · query → nearest chunks → model", stream: "live · partitions → dedupe gate → Delta", lanes: "live · one stream vs parallel loads", layers: "live · records moving up the layers", pipeline: "live · stages running in order", wave: "live · incoming vs processed", code: "patterns · SQL and PySpark" };
const screen = (cover, cap, vtname) => `<div class="screen"${vtname ? ` data-vt="${vtname}"` : ""}><div class="bar"><i></i><i></i><i></i><span>${esc(cap)}</span></div><canvas data-cover="${cover}" aria-hidden="true"></canvas></div>`;

/* ---------- chapters (numbered featured work) ---------- */
const themes = [["ch-sky", "#1D4ED8"], ["ch-ink", "#0E7490"], ["ch-sand", "#B45309"]];
const feat = D.projects.filter((p) => p.featured);
$("#chapters").innerHTML = feat.map((p, i) => `
  <article class="chapter ${themes[i % 3][0]}" style="--fc:${themes[i % 3][1]}" data-slug="${p.slug}">
    <div class="ch-copy reveal">
      <span class="ch-num" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span>
      <p class="ch-meta">${esc(p.org)} · ${esc(p.industry)} · ${esc(p.year)}</p>
      <h3>${esc(p.title)}</h3>
      <p>${esc(p.shipped)}</p>
      <p class="ch-role"><b>My role:</b> ${esc(p.role)}</p>
      <div class="kpi"><b>${esc(p.kpi.v)}</b><span>${esc(p.kpi.l)}</span></div>
      <a class="ulink" href="#case-${p.slug}">View complete case study <span aria-hidden="true">→</span></a>
    </div>
    <a class="frame reveal" href="#case-${p.slug}" aria-label="Open case study: ${esc(p.title)}">
      ${screen(p.cover, capFor[p.cover], p.slug)}
      ${p.detail ? `<div class="zoom"><small>Up close</small><b>${esc(p.kpi.v)}</b><span>${esc(p.detail)}</span></div>` : ""}
    </a>
  </article>`).join("");

/* more case studies */
const inds = ["All", ...new Set(D.projects.map((p) => p.industry))];
let ind = "All", q = "";
function renderGrid() {
  $$("#grid canvas[data-cover]").forEach((c) => c._m && c._m.destroy());
  $("#chips").innerHTML = inds.map((x) => { const n = x === "All" ? D.projects.length : D.projects.filter((p) => p.industry === x).length; return `<button type="button" class="chip" data-ind="${esc(x)}" aria-pressed="${x === ind}">${esc(x)}<span class="n">${n}</span></button>`; }).join("");
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = D.projects.filter((p) => (ind === "All" || p.industry === ind) && words.every((w) => [p.title, p.org, p.industry, p.shipped, ...p.tech].join(" ").toLowerCase().includes(w)));
  $("#grid").innerHTML = list.length ? list.map((p) => `
    <a class="card spot" href="#case-${p.slug}" data-slug="${p.slug}">
      <div class="cover" data-vt="${p.slug}"><canvas data-cover="${p.cover}" aria-hidden="true"></canvas></div>
      <div class="card-body"><span class="meta">${esc(p.org)} · ${esc(p.year)}</span><h4>${esc(p.title)}</h4><p>${esc(p.kpi.v)} ${esc(p.kpi.l)}</p><span class="more">Read it <i>→</i></span></div>
    </a>`).join("")
    : `<div class="empty"><b>Nothing matches "${esc(q || ind)}".</b>Try "streaming", "Fabric" or "Redshift".<br><br><button type="button" class="btn btn-ghost btn-sm" id="clear">Clear filters</button></div>`;
  mountCovers($("#grid"));
  const cl = $("#clear"); if (cl) cl.addEventListener("click", () => { ind = "All"; q = ""; $("#q").value = ""; vt(renderGrid); $("#q").focus(); });
}
$("#chips").addEventListener("click", (e) => { const b = e.target.closest("[data-ind]"); if (!b) return; ind = b.dataset.ind; vt(renderGrid).then(() => $(`[data-ind="${CSS.escape(ind)}"]`)?.focus()); });
$("#q").addEventListener("input", (e) => { q = e.target.value.trim(); renderGrid(); });
renderGrid();

/* ---------- showcase gallery ---------- */
function galleryItem(s, prefix) {
  const act = s.demo ? `<button type="button" class="ulink" data-demo="${s.demo}">Open it <span aria-hidden="true">→</span></button>`
    : s.link ? `<a class="ulink" href="#case-${s.link}">Read the case study <span aria-hidden="true">→</span></a>`
    : `<span class="ulink" style="text-decoration:none">Try it right here, drag the model</span>`;
  const visual = s.kind === "3d" ? `<div class="lake" data-lake></div>` : screen(s.cover, capFor[s.cover], `${prefix}-${s.id}`);
  return `<article class="g-item ${s.size} reveal">
    <div class="g-frame" style="--fc:${s.frame}">${visual}</div>
    <div class="g-cap"><h3>${esc(s.title)}</h3><p>${esc(s.line)}</p><p class="tools">Built with: ${s.tools.map(esc).join(", ")}</p>${act}</div>
  </article>`;
}
$("#teaser-gallery").innerHTML = D.showcase.slice(0, 3).map((s) => galleryItem(s, "t")).join("");
$("#full-gallery").innerHTML = D.showcase.map((s) => galleryItem(s, "f")).join("");
$$("[data-lake]").forEach((el) => window.Lake3D.mount(el));

/* ---------- playground sheet ---------- */
const sheet = $("#sheet"); let sheetCleanup = null, sheetFrom = null;
function openDemo(id, from) {
  const d = L.demos.find((x) => x.id === id); if (!d) return;
  sheetFrom = from || null;
  const box = $(".sheet-box", sheet), src = from && (from.closest(".g-item")?.querySelector(".g-frame") || null);
  if (src) src.style.viewTransitionName = "demo-sheet";
  vt(() => { if (src) src.style.viewTransitionName = ""; box.style.viewTransitionName = "demo-sheet"; $("#sheet-title").textContent = d.name; sheet.hidden = false; sheetCleanup = L.render(id, $("#sheet-body")); document.body.style.overflow = "hidden"; })
    .then(() => { box.style.viewTransitionName = ""; $("#sheet-close").focus(); });
}
function closeDemo() {
  if (sheet.hidden) return;
  const box = $(".sheet-box", sheet), src = sheetFrom && sheetFrom.closest(".g-item")?.querySelector(".g-frame");
  box.style.viewTransitionName = "demo-sheet";
  vt(() => { box.style.viewTransitionName = ""; sheet.hidden = true; if (sheetCleanup) sheetCleanup(); sheetCleanup = null; $("#sheet-body").innerHTML = ""; document.body.style.overflow = ""; if (src) src.style.viewTransitionName = "demo-sheet"; })
    .then(() => { if (src) src.style.viewTransitionName = ""; sheetFrom?.focus(); });
}
document.addEventListener("click", (e) => { const t = e.target.closest("[data-demo]"); if (t) openDemo(t.dataset.demo, t); });
$("#sheet-close").addEventListener("click", closeDemo);
sheet.addEventListener("click", (e) => { if (e.target === sheet) closeDemo(); });

/* ---------- about page ---------- */
$("#about-copy").innerHTML = D.about.map((t) => `<p>${esc(t)}</p>`).join("");
if (P.booking) $(".profile-btns").insertAdjacentHTML("beforeend", `<a class="btn btn-ghost btn-sm" href="${esc(P.booking)}" target="_blank" rel="noopener">Book a call</a>`);
$("#profile-rows").innerHTML = D.profile_rows.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join("");
$("#stack-list").innerHTML = D.skills.map(([h, s]) => `<div><h3>${esc(h)}</h3><div class="tags">${s.map((x) => `<span class="tag">${esc(x)}</span>`).join("")}</div></div>`).join("");
$("#metrics").innerHTML = D.metrics.map((m) => `<div class="metric spot"><span class="v" data-count="${esc(m.big)}">${esc(m.big)}</span><p>${esc(m.label)}</p><small>${esc(m.org)}</small></div>`).join("");
function countUp(el) {
  const full = el.dataset.count, m = full.match(/(\d[\d,]*)(?!.*\d)/); if (!m || reduced) return;
  const target = +m[1].replace(/,/g, ""), pre = full.slice(0, m.index), post = full.slice(m.index + m[1].length), t0 = performance.now();
  const fmt = (n) => (m[1].includes(",") ? n.toLocaleString("en-US") : String(n));
  const f = (t) => { const k = Math.min(1, (t - t0) / 1300), e = 1 - Math.pow(1 - k, 3); el.textContent = pre + fmt(Math.round(target * e)) + post; if (k < 1) requestAnimationFrame(f); };
  requestAnimationFrame(f);
}
let baMode = "after";
const baMax = (r) => Math.max(r.before, r.after) * 1.08;
$("#ba-rows").innerHTML = D.beforeAfter.map((r, i) => `
  <div class="ba-row" data-i="${i}"><div class="l"><b>${esc(r.label)}</b><span>${esc(r.org)}${r.unit === "index" ? " · indexed" : ""}</span></div>
    <div class="track" role="img" aria-label="${esc(r.label)}: before ${r.before}${r.unit === "min" ? " minutes" : ""}, after ${r.after}${r.unit === "min" ? " minutes" : ""}"><span class="fill"></span><span class="ghost"></span></div>
    <span class="val">0</span></div>`).join("");
function paintBA(animate) {
  $$("#ba-rows .ba-row").forEach((row) => {
    const r = D.beforeAfter[+row.dataset.i], v = baMode === "after" ? r.after : r.before, better = baMode === "after" && (r.lower ? r.after < r.before : r.after > r.before);
    const fill = $(".fill", row), ghost = $(".ghost", row), val = $(".val", row);
    fill.style.width = (v / baMax(r)) * 100 + "%"; fill.style.background = baMode === "after" ? (better ? "var(--good)" : "var(--warn)") : "var(--muted)";
    ghost.style.left = ((baMode === "after" ? r.before : r.after) / baMax(r)) * 100 + "%";
    const unit = r.unit === "min" ? " min" : "", from = +(val.dataset.v || 0), t0 = performance.now(); val.dataset.v = v;
    if (!animate || reduced) { val.textContent = v + unit; return; }
    const f = (t) => { const k = Math.min(1, (t - t0) / 900), e = 1 - Math.pow(1 - k, 3); val.textContent = Math.round(from + (v - from) * e) + unit; if (k < 1) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  });
}
$(".seg").addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (!b) return; baMode = b.dataset.v; $$(".seg [data-v]").forEach((x) => x.setAttribute("aria-checked", x === b)); paintBA(true); });
$(".seg").addEventListener("keydown", (e) => { if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return; const n = $$(".seg [data-v]").find((x) => x.getAttribute("aria-checked") !== "true"); n.focus(); n.click(); });
$("#timeline").innerHTML = D.experience.map((j, i) => `
  <li class="job ${j.edu ? "edu" : ""}" data-open="${i === 0}">
    <button type="button" aria-expanded="${i === 0}" aria-controls="job-${i}">
      <span class="when">${esc(j.when)}</span><span class="org">${esc(j.org)}</span><span class="role">${esc(j.role)}<br><small class="muted">${esc(j.where)}</small></span>
      <span class="pm" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 5v14M5 12h14"/></svg></span>
    </button>
    <div class="panel" id="job-${i}"><div><div class="inner"><p class="line">${esc(j.line)}</p><ul>${j.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div></div></div>
  </li>`).join("");
$("#timeline").addEventListener("click", (e) => { const b = e.target.closest(".job>button"); if (!b) return; const li = b.parentElement, o = li.dataset.open !== "true"; li.dataset.open = o; b.setAttribute("aria-expanded", o); });

/* ---------- pointer effects ---------- */
document.addEventListener("pointermove", (e) => { const s = e.target.closest && e.target.closest(".spot"); if (!s) return; const b = s.getBoundingClientRect(); s.style.setProperty("--mx", e.clientX - b.left + "px"); s.style.setProperty("--my", e.clientY - b.top + "px"); }, { passive: true });
if (finePointer && !reduced) {
  const pt = $(".tilt");
  pt.addEventListener("pointermove", (e) => { const b = pt.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - .5, y = (e.clientY - b.top) / b.height - .5; pt.style.transform = `perspective(900px) rotateY(${x * 8}deg) rotateX(${-y * 8}deg)`; });
  pt.addEventListener("pointerleave", () => (pt.style.transform = ""));
}

/* ---------- architecture flow in case studies ---------- */
function flow(el, nodes) {
  el.innerHTML = nodes.map(([n, t], i) => `<div class="fnode"><span class="k">${String(i + 1).padStart(2, "0")}</span><b>${esc(n)}</b><small>${esc(t)}</small></div>`).join("") + "<canvas aria-hidden='true'></canvas>";
  const cv = $("canvas", el), ctx = cv.getContext("2d"); let pts = [], vert = false, raf = 0, vis = true;
  const measure = () => { const r = el.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); cv.width = r.width * d; cv.height = r.height * d; ctx.setTransform(d, 0, 0, d, 0, 0);
    const ns = $$(".fnode", el).map((n) => n.getBoundingClientRect()); vert = ns.length > 1 && Math.abs(ns[1].top - ns[0].top) > 10;
    pts = ns.map((b) => (vert ? { x: 12, y: b.top - r.top + b.height / 2, nx: b.left - r.left, ny: b.top - r.top + b.height / 2 } : { x: b.left - r.left + b.width / 2, y: r.height - 12, nx: b.left - r.left + b.width / 2, ny: b.bottom - r.top })); };
  const draw = (t) => { const c = window.__colors(); ctx.clearRect(0, 0, cv.width, cv.height); if (pts.length < 2) return; const a = pts[0], z = pts[pts.length - 1];
    ctx.strokeStyle = c.line; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(z.x, z.y); ctx.stroke();
    pts.forEach((p) => { ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.nx, p.ny); ctx.stroke(); ctx.fillStyle = c.accent; ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, 7); ctx.fill(); });
    const len = vert ? z.y - a.y : z.x - a.x;
    for (let i = 0; i < 8; i++) { const f = reduced ? i / 8 : ((t * .00012 + i / 8) % 1); ctx.globalAlpha = Math.sin(Math.PI * f); ctx.fillStyle = i % 2 ? c.accent2 : c.accent; ctx.beginPath(); ctx.arc(vert ? a.x : a.x + len * f, vert ? a.y + len * f : a.y, 3, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1; };
  const loop = (t) => { draw(t); raf = vis && !reduced && document.contains(el) ? requestAnimationFrame(loop) : 0; };
  const ro = new ResizeObserver(() => { measure(); draw(performance.now()); }); ro.observe(el);
  const io = new IntersectionObserver((e) => { vis = e[0].isIntersecting; if (vis && !raf) raf = requestAnimationFrame(loop); }); io.observe(el);
  return () => { ro.disconnect(); io.disconnect(); cancelAnimationFrame(raf); };
}

/* ---------- case study page: title, role, timeframe, problem, then imagery ---------- */
let caseCleanup = [];
function caseHTML(p) {
  const i = D.projects.indexOf(p), nx = D.projects[(i + 1) % D.projects.length], pv = D.projects[(i - 1 + D.projects.length) % D.projects.length];
  const S = [], sec = (id, eyebrow, title, html) => S.push({ id, eyebrow, title, html });
  sec("shipped", "What shipped", "The finished thing", `<p>${esc(p.shipped)}</p>`);
  sec("did", "My part", "What I personally did", `<ul>${p.did.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`);
  sec("decisions", "Judgment", "Decisions that mattered", `<div class="decisions">${p.decisions.map((d) => `<div class="decision"><b>${esc(d.t)}</b><p>${esc(d.why)}</p></div>`).join("")}</div>`);
  sec("technical", "Under the hood", p.tech_note.t, `<div class="callout"><p>${esc(p.tech_note.text)}</p></div>`);
  sec("architecture", "Architecture", "How the pieces connect", `<p class="muted">Simplified from my resume. Nothing confidential.</p><div class="flow" id="cs-flow"></div>`);
  sec("outcome", "Result", "What happened afterward", `<p>${esc(p.outcome)}</p>${p.bars ? `<div class="cs-ba" id="cs-ba">${p.bars.map((b) => { const mx = Math.max(b.before, b.after) * 1.08; return `
      <div class="ba-row"><div class="l"><b>${esc(b.label)}</b><span>${b.unit === "min" ? "minutes" : "indexed, before = 100"}</span></div>
      <div class="track"><span class="fill" data-w="${(b.after / mx) * 100}" style="width:${(b.before / mx) * 100}%;background:var(--muted)"></span><span class="ghost" style="left:${(b.before / mx) * 100}%"></span></div>
      <span class="val">${b.before} → ${b.after}</span></div>`; }).join("")}</div>` : ""}`);
  sec("stack", "Stack", "Tools used", `<div class="tags">${p.tech.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div>`);
  const fi = feat.indexOf(p), fc = fi >= 0 ? themes[fi][1] : "#334155";
  return `<div class="progress" id="progress"></div>
  <div class="cs-top"><a class="back" href="#work" data-back>← Back to my work</a>
    <p class="eyebrow">${esc(p.org)} case study</p>
    <h1 class="cs-title" id="cs-title" tabindex="-1">${esc(p.title)}</h1>
    <dl class="cs-meta"><div><dt>Role</dt><dd>${esc(p.role)}</dd></div><div><dt>Timeframe</dt><dd>${esc(p.year)}</dd></div><div><dt>Company</dt><dd>${esc(p.org)}</dd></div><div><dt>Result</dt><dd style="color:var(--good)">${esc(p.kpi.v)}</dd></div></dl>
    <div class="problem"><p class="eyebrow">Problem</p><p>${esc(p.problem)}</p></div>
  </div>
  <div class="cs-frame"><div class="frame" style="--fc:${fc}">${screen(p.cover, capFor[p.cover], "cs").replace('data-vt="cs"', 'id="cs-cover"')}</div></div>
  <div class="cs-body"><nav class="toc" aria-label="On this page">${S.map((s) => `<a href="#case-${p.slug}" data-jump="${s.id}">${esc(s.eyebrow)}</a>`).join("")}</nav>
    <div>${S.map((s) => `<section class="cs-sec" id="sec-${s.id}"><p class="eyebrow">${esc(s.eyebrow)}</p><h2>${esc(s.title)}</h2>${s.html}</section>`).join("")}</div></div>
  <nav class="next" aria-label="More case studies"><a href="#case-${pv.slug}"><small>Previous</small><b>${esc(pv.title)}</b></a><a href="#case-${nx.slug}"><small>Next</small><b>${esc(nx.title)}</b></a></nav>`;
}
function renderCase(slug) {
  const p = D.projects.find((x) => x.slug === slug); if (!p) return false;
  caseCleanup.forEach((f) => f()); caseCleanup = [];
  const el = $("#view-case"); el.innerHTML = caseHTML(p);
  mountCovers(el); $$("canvas[data-cover]", el).forEach((c) => caseCleanup.push(() => c._m && c._m.destroy()));
  caseCleanup.push(flow($("#cs-flow"), p.arch));
  $$(".toc [data-jump]", el).forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); $("#sec-" + a.dataset.jump).scrollIntoView({ behavior: reduced ? "auto" : "smooth" }); }));
  const secIO = new IntersectionObserver((es) => es.forEach((x) => { if (x.isIntersecting) $$(".toc a", el).forEach((a) => a.setAttribute("aria-current", "sec-" + a.dataset.jump === x.target.id)); }), { rootMargin: "-40% 0px -55% 0px" });
  $$(".cs-sec", el).forEach((s) => secIO.observe(s)); caseCleanup.push(() => secIO.disconnect());
  const ba = $("#cs-ba");
  if (ba) { const bio = new IntersectionObserver((es) => { if (es[0].isIntersecting) { $$(".fill", ba).forEach((f) => { f.style.width = f.dataset.w + "%"; f.style.background = "var(--good)"; }); bio.disconnect(); } }, { threshold: .4 }); bio.observe(ba); caseCleanup.push(() => bio.disconnect()); }
  const prog = $("#progress"), onScroll = () => { const h = document.documentElement.scrollHeight - innerHeight; prog.style.width = (h > 0 ? (scrollY / h) * 100 : 0) + "%"; };
  addEventListener("scroll", onScroll, { passive: true }); caseCleanup.push(() => removeEventListener("scroll", onScroll));
  document.title = `${p.title} · Shaik Mohammed Sadiq`;
  return true;
}

/* ---------- routing ---------- */
const homeTitle = document.title;
const VIEWS = { home: $("#view-home"), showcase: $("#view-showcase"), about: $("#view-about"), case: $("#view-case") };
const ABOUT_ANCHORS = ["about", "impact", "experience", "stack"];
let current = "home", lastSlug = null, homeScroll = 0, pushed = 0, cameFrom = null;
function parse(hash) {
  const h = decodeURIComponent((hash || "").replace(/^#/, ""));
  if (h.startsWith("case-") && D.projects.some((p) => "case-" + p.slug === h)) return { view: "case", slug: h.slice(5) };
  if (h === "showcase") return { view: "showcase" };
  if (ABOUT_ANCHORS.includes(h)) return { view: "about", anchor: h === "about" ? null : h };
  if (h === "contact") return { view: null, anchor: "contact" };
  return { view: "home", anchor: h || null };
}
function clearNames() { $$("[data-vt]").forEach((c) => (c.style.viewTransitionName = "")); const cc = $("#cs-cover"); if (cc) cc.style.viewTransitionName = ""; }
function show(r, { fromEl, restore } = {}) {
  if (!r.view) { $("#" + r.anchor)?.scrollIntoView({ behavior: reduced ? "auto" : "smooth" }); return Promise.resolve(); }
  if (current === "home") homeScroll = scrollY;
  const leavingCase = current === "case" && r.view !== "case";
  if (fromEl) fromEl.style.viewTransitionName = "project-cover";
  else if (leavingCase && r.view === "home" && restore && $("#cs-cover")) $("#cs-cover").style.viewTransitionName = "project-cover";
  return vt(() => {
    clearNames();
    if (current === "case" && r.view !== "case") { caseCleanup.forEach((f) => f()); caseCleanup = []; VIEWS.case.innerHTML = ""; }
    if (r.view === "case") { renderCase(r.slug); lastSlug = r.slug; }
    Object.entries(VIEWS).forEach(([k, el]) => (el.hidden = k !== r.view));
    const prev = current; current = r.view; if (prev !== r.view) cameFrom = prev;
    if (r.view !== "case") document.title = r.view === "showcase" ? "Showcase · Shaik Mohammed Sadiq" : r.view === "about" ? "About · Shaik Mohammed Sadiq" : homeTitle;
    if (r.view === "case") { $("#cs-cover").style.viewTransitionName = "project-cover"; scrollTo({ top: 0, behavior: "instant" }); }
    else if (r.view === "home" && restore) scrollTo({ top: homeScroll, behavior: "instant" });
    else if (r.anchor) { const t = document.getElementById(r.anchor); if (t) (prev === r.view ? t.scrollIntoView({ behavior: reduced ? "auto" : "smooth" }) : t.scrollIntoView({ behavior: "instant" })); }
    else if (prev !== r.view) scrollTo({ top: 0, behavior: "instant" });
    if (r.view === "home" && restore && prev === "case" && lastSlug) { const back = $(`#chapters [data-vt="${lastSlug}"]`) || $(`#grid [data-vt="${lastSlug}"]`); if (back) back.style.viewTransitionName = "project-cover"; }
  }).then(() => {
    clearNames(); window.Covers.tick();
    const head = r.view === "case" ? $("#cs-title") : r.view === "showcase" ? $("#sc-title") : r.view === "about" && !r.anchor ? $("#about-title") : null;
    head?.focus({ preventScroll: true });
    $$("#links a").forEach((a) => a.setAttribute("aria-current", (r.view === "showcase" && a.getAttribute("href") === "#showcase") || (r.view === "about" && a.getAttribute("href") === "#about") || (r.view === "case" && a.getAttribute("href") === "#work")));
  });
}
function navigate(hash, opts = {}) { history.pushState({ n: ++pushed }, "", hash); return show(parse(hash), opts); }
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href^="#"]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
  const h = a.getAttribute("href"); e.preventDefault();
  if (a.hasAttribute("data-back")) { if (pushed > 0 && cameFrom === "home") { pushed--; history.back(); } else navigate(h, {}).then(() => {}); return; }
  if (h === location.hash && parse(h).view === current && current !== "home") return;
  const fromEl = h.startsWith("#case-") ? (a.querySelector("[data-vt]") || a.closest(".chapter, .card")?.querySelector("[data-vt]")) : null;
  navigate(h, { fromEl });
});
addEventListener("popstate", () => { const r = parse(location.hash); show(r, { restore: r.view === "home" && current !== "home" }); });
{ const r = parse(location.hash); if (r.view && r.view !== "home") show(r); else if (r.anchor) setTimeout(() => document.getElementById(r.anchor)?.scrollIntoView(), 50); }

/* ---------- command palette ---------- */
const pal = $("#palette"), pq = $("#pq"), plist = $("#plist");
const items = [
  ...[["#work", "My work"], ["#showcase", "Engineering showcase"], ["#about", "About me"], ["#impact", "Impact numbers"], ["#experience", "Experience"], ["#stack", "Tools"], ["#contact", "Get in touch"]].map(([h, n]) => ({ g: "Page", n, ic: "#", run: () => navigate(h) })),
  ...D.projects.map((p) => ({ g: "Case study", n: p.title, k: p.org + " " + p.tech.join(" "), ic: "◆", run: () => navigate("#case-" + p.slug) })),
  ...L.demos.map((d) => ({ g: "Showcase", n: d.name, ic: "▶", run: () => openDemo(d.id) })),
  { g: "Action", n: "Download resume", k: "cv pdf", ic: "↓", run: () => $("[data-resume]").click() },
  { g: "Action", n: "Open resume PDF", k: "cv", ic: "↗", run: () => window.open(P.resume, "_blank", "noopener") },
  { g: "Action", n: "Copy email address", k: "contact mail", ic: "@", run: () => copyEmail() },
  ...(P.booking ? [{ g: "Action", n: "Book an intro call", k: "calendly meeting schedule appointment", ic: "◷", run: () => window.open(P.booking, "_blank", "noopener") }] : []),
  { g: "Action", n: "Switch theme", k: "dark light mode", ic: "◐", run: toggleTheme },
  ...(P.github ? [{ g: "Link", n: "Open GitHub", ic: "↗", run: () => window.open(P.github, "_blank", "noopener") }] : []),
  ...(P.linkedin ? [{ g: "Link", n: "Open LinkedIn", ic: "↗", run: () => window.open(P.linkedin, "_blank", "noopener") }] : []),
];
let sel = 0, shown = items, palFrom = null;
function renderPal() {
  const w = pq.value.toLowerCase().split(/\s+/).filter(Boolean);
  shown = items.filter((it) => w.every((x) => (it.n + " " + it.g + " " + (it.k || "")).toLowerCase().includes(x)));
  sel = Math.min(sel, Math.max(0, shown.length - 1));
  plist.innerHTML = shown.length ? shown.map((it, i) => `<li role="option" id="po-${i}" aria-selected="${i === sel}" data-i="${i}"><span class="ic">${it.ic}</span>${esc(it.n)}<span class="g">${esc(it.g)}</span></li>`).join("")
    : `<li class="none" role="option" aria-disabled="true">No matches for "${esc(pq.value)}". Try "fraud", "Fabric" or "resume".</li>`;
  pq.setAttribute("aria-activedescendant", shown.length ? "po-" + sel : "");
  $(`#po-${sel}`)?.scrollIntoView({ block: "nearest" });
}
function openPal() { palFrom = document.activeElement; pal.hidden = false; pq.value = ""; sel = 0; renderPal(); pq.focus(); }
function closePal() { pal.hidden = true; palFrom?.focus?.(); }
function runSel(i) { const it = shown[i]; if (!it) return; closePal(); setTimeout(it.run, 30); }
$("#open-palette").addEventListener("click", openPal);
pq.addEventListener("input", () => { sel = 0; renderPal(); });
pq.addEventListener("keydown", (e) => {
  if (e.key === "ArrowDown") { sel = (sel + 1) % Math.max(1, shown.length); renderPal(); e.preventDefault(); }
  else if (e.key === "ArrowUp") { sel = (sel - 1 + shown.length) % Math.max(1, shown.length); renderPal(); e.preventDefault(); }
  else if (e.key === "Enter") { runSel(sel); e.preventDefault(); }
  else if (e.key === "Tab") e.preventDefault();
});
plist.addEventListener("click", (e) => { const li = e.target.closest("[data-i]"); if (li) runSel(+li.dataset.i); });
plist.addEventListener("pointermove", (e) => { const li = e.target.closest("[data-i]"); if (li && +li.dataset.i !== sel) { sel = +li.dataset.i; $$("#plist [data-i]").forEach((x) => x.setAttribute("aria-selected", +x.dataset.i === sel)); } });
pal.addEventListener("click", (e) => { if (e.target === pal) closePal(); });
addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); pal.hidden ? openPal() : closePal(); }
  else if (e.key === "/" && pal.hidden && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); openPal(); }
  else if (e.key === "Escape") { if (!pal.hidden) closePal(); else if (!sheet.hidden) closeDemo(); }
});

/* ---------- reveal on scroll, counters ---------- */
const rio = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; e.target.classList.add("in"); rio.unobserve(e.target); }), { rootMargin: "0px 0px -8% 0px" });
$$(".reveal").forEach((el) => rio.observe(el));
const cio = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { countUp(e.target); cio.unobserve(e.target); } }), { threshold: .5 });
$$("[data-count]").forEach((el) => cio.observe(el));
const bio = new IntersectionObserver((es) => { if (es[0].isIntersecting) { paintBA(true); bio.disconnect(); } }, { threshold: .3 }); bio.observe($("#ba"));
mountCovers(document);
}

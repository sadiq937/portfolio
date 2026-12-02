# Shaik Mohammed Sadiq — Portfolio

A static, dependency-free portfolio site: plain HTML, CSS and JavaScript. No build step, no framework, no backend, no tracking. It deploys as-is to Vercel, Netlify, GitHub Pages or any static host.

## Structure

```
index.html                 Page shell, SEO tags, section skeleton
assets/data.js             ALL CONTENT — profile, metrics, jobs, case studies, skills, architectures
assets/app.js              Rendering, routing (#case-<slug>), theme, architecture explorer
assets/lab.js              Engineering lab demos (ETL, streaming, RAG, code showcase)
assets/styles.css          Design system (dark + light themes)
images/headshot.jpg        Portrait
images/og.jpg              Social share image (1200×630)
images/favicon.svg         Favicon
documents/…Resume.pdf      Public résumé (phone number removed)
tests/smoke.py             Playwright smoke tests
robots.txt, sitemap.xml, 404.html, vercel.json, netlify.toml
```

## Run locally

```bash
cd site
python3 -m http.server 8765
# open http://localhost:8765
```

## Edit content

Everything you see comes from `assets/data.js`.

- **LinkedIn / GitHub:** set `profile.linkedin` and `profile.github`. Buttons appear automatically when a URL is present.
- **Phone:** stored in `profile.phone`; set `showPhone: true` only if you want it published.
- **New job:** add an object to `experience` (most recent first). Use `education: true` for degrees in the timeline.
- **New case study:** add to `projects` with a unique `slug`. `flagship: true` puts it in the numbered homepage cards (keep it to three). It's reachable at `#case-<slug>`.
- **Metrics:** edit `metrics` (six fit the grid best). Keep each metric's `org` so figures are never mixed across employers.
- **Architecture patterns:** edit `architectures`; each node is `[name, tech, description]`.

## Replace the résumé

Drop your file into `documents/` as `Shaik_Mohammed_Sadiq_Resume.pdf`, or change `profile.resume` to the new file name. The bundled PDF was generated from your résumé text with the phone number removed.

## Deploy

**Vercel (recommended)**
1. Push this folder to a GitHub repository (`git init && git add . && git commit -m "Portfolio" && git branch -M main && git remote add origin <repo-url> && git push -u origin main`).
2. On vercel.com → *Add New Project* → import the repo. Framework preset: **Other**. No build command, output directory `.`.
3. Deploy.

**Netlify:** *Add new site → Import from Git* (publish directory `.`), or drag the folder onto app.netlify.com/drop.

**GitHub Pages:** repo *Settings → Pages* → deploy from the `main` branch, root folder.

## Custom domain

Add the domain in your host's dashboard and follow its DNS records (Vercel: an A record to `76.76.21.21` or a CNAME to `cname.vercel-dns.com`). Then:
1. Uncomment the `<link rel="canonical">` in `index.html` and set your domain.
2. Change `og:image` to an absolute URL (`https://your-domain/images/og.jpg`) — some social sites require it.
3. Replace `YOUR-DOMAIN` in `sitemap.xml` and `robots.txt`.

## Tests

```bash
pip install playwright && python -m playwright install chromium
python3 -m http.server 8765 &   # from the site folder
python3 tests/smoke.py
```

Covers: no horizontal overflow at 375/390/768/1024/1440/1920px, no console errors, theme toggle, project filter, architecture explorer, all six case studies, lab demos, résumé served, phone not published, skip link. (The script points at `/usr/bin/google-chrome`; remove `executable_path` to use Playwright's own Chromium.)

For Lighthouse: Chrome DevTools → Lighthouse, on the deployed URL.

## Troubleshooting

- **Fonts look different offline:** fonts load from Google Fonts; without network, system fonts are used.
- **Résumé downloads as a page:** some hosts ignore `download`; the PDF still opens in a new tab.
- **A case study link shows the homepage:** check the `slug` in `data.js` matches `#case-<slug>`.
- **Old content after deploy:** hard refresh — `assets/` is cached for one hour.

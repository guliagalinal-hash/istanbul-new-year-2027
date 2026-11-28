// esbuild pipeline: build-time rendering of two pages -> dist/ru/index.html, dist/bg/index.html (+ root redirect, sitemap, robots).
//   node scripts/build.mjs            production build -> dist/
//   node scripts/build.mjs --serve    dev server (http://localhost:5173)
//   node scripts/build.mjs --preview  serve the finished dist/
// Build variables (Cloudflare Pages → Settings → Variables): SITE_URL, ALLOW_INDEX=1 (production only), GTM_ID, GA4_ID, META_PIXEL_ID
import * as esbuild from 'esbuild';
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { join, extname } from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const dev = args.includes('--serve'), preview = args.includes('--preview');
const PORT = Number(process.env.PORT || 5173);
const OUT = 'dist', TMP = '.build', LANGS = ['ru', 'bg'];
const env = (k, d = '') => (process.env[k] ?? d).trim();
const SITE_URL = env('SITE_URL', 'https://istanbul-new-year-2027.pages.dev').replace(/\/+$/, '');
const ALLOW = env('ALLOW_INDEX') === '1';
const defs = {
  __SITE_URL__: JSON.stringify(SITE_URL), __ALLOW_INDEX__: JSON.stringify(ALLOW ? '1' : ''),
  __GTM_ID__: JSON.stringify(env('GTM_ID')), __GA4_ID__: JSON.stringify(env('GA4_ID')), __META_PIXEL_ID__: JSON.stringify(env('META_PIXEL_ID')),
};
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
let clientFiles = { js: 'app.js', css: 'app.css' };

const clientOptions = {
  entryPoints: ['src/main.tsx'], bundle: true, outdir: join(OUT, 'assets'),
  entryNames: dev ? 'app' : 'app-[hash]', format: 'iife', target: 'es2020', jsx: 'automatic',
  minify: !dev, sourcemap: dev, metafile: true, logLevel: 'warning',
  define: { 'process.env.NODE_ENV': dev ? '"development"' : '"production"', ...defs },
};
const serverOptions = {
  entryPoints: ['src/server.tsx'], bundle: true, outfile: join(TMP, 'server.mjs'), platform: 'node', format: 'esm',
  packages: 'external', jsx: 'automatic', logLevel: 'warning', define: defs,
};

function rootPage() {
  // Root → Bulgarian by default; a language the visitor chose before is remembered (localStorage).
  return `<!doctype html><html lang="bg"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Нова година 2027 в Истанбул</title><meta name="robots" content="${ALLOW ? 'noindex, follow' : 'noindex, nofollow'}">
<link rel="canonical" href="${SITE_URL}/bg/"><link rel="alternate" hreflang="bg" href="${SITE_URL}/bg/"><link rel="alternate" hreflang="ru" href="${SITE_URL}/ru/"><link rel="alternate" hreflang="x-default" href="${SITE_URL}/bg/">
<noscript><meta http-equiv="refresh" content="0; url=bg/"></noscript>
<script>(function(){var l='bg';try{var s=localStorage.getItem('woe_ist_lang');if(s==='ru'||s==='bg')l=s}catch(e){}
var q=location.search+location.hash;location.replace(l+'/'+q)})();</script></head>
<body><p><a href="bg/">Български</a> · <a href="ru/">Русский</a></p></body></html>`;
}

function writeSeoFiles() {
  const urls = LANGS.map((l) => `  <url>\n    <loc>${SITE_URL}/${l}/</loc>\n${LANGS.map((x) => `    <xhtml:link rel="alternate" hreflang="${x}" href="${SITE_URL}/${x}/"/>`).join('\n')}\n    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE_URL}/bg/"/>\n  </url>`).join('\n');
  writeFileSync(join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`);
  writeFileSync(join(OUT, 'robots.txt'), ALLOW
    ? `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${SITE_URL}/sitemap.xml\n`
    : `# PREVIEW — not for indexing\nUser-agent: *\nDisallow: /\n`);
  const hdr = `/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n/images/*\n  Cache-Control: public, max-age=31536000, immutable\n/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n${ALLOW ? '' : '  X-Robots-Tag: noindex, nofollow\n'}`;
  writeFileSync(join(OUT, '_headers'), hdr);
}

async function renderAll() {
  const mod = await import(pathToFileURL(join(process.cwd(), TMP, 'server.mjs')).href + '?t=' + Date.now());
  const tpl = readFileSync('index.html', 'utf8');
  for (const lang of LANGS) {
    const page = mod.renderPage(lang);
    const vars = { ...page, ...clientFiles };
    const html = tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => (k === 'html' ? page.html : esc(vars[k] ?? '')));
    mkdirSync(join(OUT, lang), { recursive: true });
    writeFileSync(join(OUT, lang, 'index.html'), html);
  }
  writeFileSync(join(OUT, 'index.html'), rootPage());
  writeSeoFiles();
  console.log(`rendered: ${LANGS.map((l) => `${OUT}/${l}/index.html`).join(', ')}, root redirect, sitemap.xml, robots.txt (${ALLOW ? 'INDEXABLE' : 'preview/noindex'})`);
}

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.map': 'application/json', '.txt': 'text/plain', '.xml': 'application/xml' };
function serve() {
  createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p.endsWith('/')) p += 'index.html';
    const file = join(OUT, p);
    if (!existsSync(file) && existsSync(file + '/index.html')) { res.writeHead(301, { Location: p + '/' }); return res.end(); }
    if (!file.startsWith(OUT) || !existsSync(file)) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' });
    res.end(readFileSync(file));
  }).listen(PORT, () => console.log(`\n  http://localhost:${PORT}/  (/ru/  /bg/)\n`));
}
function setClientFiles(result) {
  const outs = Object.keys(result.metafile.outputs).map((f) => f.split('/').pop());
  clientFiles = { js: outs.find((f) => f.endsWith('.js')), css: outs.find((f) => f.endsWith('.css')) };
}

if (preview) { serve(); }
else {
  rmSync(OUT, { recursive: true, force: true }); rmSync(TMP, { recursive: true, force: true });
  cpSync('public', OUT, { recursive: true });
  if (dev) {
    const client = await esbuild.context({ ...clientOptions, plugins: [{ name: 'c', setup: (b) => b.onEnd(async (r) => { if (r.metafile) { setClientFiles(r); if (existsSync(join(TMP, 'server.mjs'))) await renderAll().catch(console.error); } }) }] });
    const server = await esbuild.context({ ...serverOptions, plugins: [{ name: 's', setup: (b) => b.onEnd(() => renderAll().catch(console.error)) }] });
    await client.watch(); await server.watch(); serve();
  } else {
    const r = await esbuild.build(clientOptions); setClientFiles(r);
    await esbuild.build(serverOptions); await renderAll();
    rmSync(TMP, { recursive: true, force: true });
    console.log('build ok -> dist/');
  }
}

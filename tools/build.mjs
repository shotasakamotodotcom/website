// data/ と img/ からサイト一式を dist/ に書き出す。外部パッケージは不要。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(process.env.OUT || path.join(ROOT, 'dist'));
const EXT = process.env.LINK_EXT || '';            // 手元で見るときだけ ".html"
const json = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8'));
const site = json('site.json');
const all = json('works.json');
const works = all.filter(w => !w.hidden);
const pending = new Map(json('adobe-import.json').map(i => [i.to, i]));
const origin = (site.url || '').replace(/\/+$/, '');

const RESERVED = new Set(['index', 'work', 'contact', 'admin', '404', 'assets', 'img', 'data']);
const seen = new Set();
for (const w of all) {
  if (!/^[a-z0-9][a-z0-9-]*$/i.test(w.slug || '') || RESERVED.has(w.slug)) throw new Error(`URL名が使えません: ${w.slug}`);
  if (seen.has(w.slug)) throw new Error(`URL名が重複しています: ${w.slug}`);
  seen.add(w.slug);
}

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const exists = p => fs.existsSync(path.join(ROOT, p));
const local = p => /^img\/[\w./-]+$/.test(p) && !p.includes('..');
// まだ取り込んでいない画像は、元のAdobe側の画像をそのまま表示しておく
const src = p => exists(p) || !pending.get(p)?.from ? p : pending.get(p).from;

function size(p) {
  if (!local(p) || !exists(p)) return null;
  const b = fs.readFileSync(path.join(ROOT, p));
  try {
    if (b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)];
    if (b.toString('latin1', 0, 3) === 'GIF') return [b.readUInt16LE(6), b.readUInt16LE(8)];
    if (b.toString('latin1', 8, 12) === 'WEBP') {
      const k = b.toString('latin1', 12, 16);
      if (k === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
      if (k === 'VP8L') { const n = b.readUInt32LE(21); return [(n & 0x3fff) + 1, ((n >>> 14) & 0x3fff) + 1]; }
      return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    }
    if (b[0] === 0xff && b[1] === 0xd8) {
      for (let i = 2; i < b.length - 9;) {
        if (b[i] !== 0xff) { i++; continue; }
        const m = b[i + 1];
        if (m === 0xff) { i++; continue; }
        if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
        i += 2 + b.readUInt16BE(i + 2);
      }
    }
  } catch {}
  return null;
}

const linkTo = s => `${s}${EXT}`;
const href = u => {
  if (/^https?:\/\//i.test(u) || /^mailto:/i.test(u)) return u;
  const s = u.replace(/^\//, '');
  return seen.has(s) || s === 'contact' ? linkTo(s) : null;
};
// 文章中のURL、メールアドレス、[文字](URL) をリンクにする
function rich(t) {
  const re = /\[([^\]\n]+)\]\(([^)\s]+)\)|(https?:\/\/[^\s<>"'）」』、。]+)|([\w.+-]+@[\w-]+\.[\w.-]+\w)/g;
  let out = '', at = 0;
  for (const m of t.matchAll(re)) {
    out += esc(t.slice(at, m.index));
    const tail = m[3]?.match(/[.,)”"]+$/)?.[0] || '';
    const u = m[2] ? href(m[2]) : m[3] ? m[3].slice(0, m[3].length - tail.length) : `mailto:${m[4]}`;
    const label = m[1] || (m[3] ? u : m[4]);
    const ext = u && /^http/i.test(u) ? ' target="_blank" rel="noopener"' : '';
    out += u ? `<a href="${esc(u)}"${ext}>${esc(label)}</a>${esc(tail)}` : esc(label);
    at = m.index + m[0].length;
  }
  return out + esc(t.slice(at));
}

export function player(u) {
  let m = u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|live\/|(shorts)\/))([\w-]{6,})/);
  if (m) return { src: `https://www.youtube.com/embed/${m[2]}`, tall: !!m[1] };
  m = u.match(/vimeo\.com\/(?:video\/)?(\d+)(?:\/(\w+))?/);
  if (m) return { src: `https://player.vimeo.com/video/${m[1]}${m[2] ? `?h=${m[2]}` : ''}` };
  return null;
}

function rows(items) {
  const n = items.length;
  if (n <= 3) return [items];
  const per = n === 4 ? 2 : 3, out = [];
  let head = n % per;
  if (per === 3 && head === 1) { out.push(items.slice(0, 2), items.slice(2, 4)); items = items.slice(4); head = 0; }
  if (head) { out.push(items.slice(0, head)); items = items.slice(head); }
  for (let i = 0; i < items.length; i += per) out.push(items.slice(i, i + per));
  return out;
}

function blocks(w) {
  const out = [];
  let clips = [];
  const flush = () => { if (clips.length) out.push(`<div class="clips">${clips.join('')}</div>`); clips = []; };
  for (const b of w.blocks || []) {
    if (b.type === 'video') {
      const url = (b.url || '').trim();
      if (local(url)) {
        const a = pending.get(url)?.adobeVideo;
        clips.push(exists(url) || !a
          ? `<video src="${esc(url)}" controls playsinline preload="metadata"></video>`
          : `<iframe src="https://www-ccv.adobe.io/v1/player/ccv/${esc(a)}/embed?api_key=BehancePro2View" loading="lazy" allowfullscreen title="${esc(w.title)}"></iframe>`);
        continue;
      }
      flush();
      const p = player(url);
      if (p) out.push(`<div class="frame${p.tall ? ' tall' : ''}"><iframe src="${esc(p.src)}" title="${esc(w.title)}" loading="lazy" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`);
      continue;
    }
    flush();
    if (b.type === 'images') {
      for (const r of rows((b.items || []).filter(local))) {
        out.push(`<div class="row${r.length > 2 ? ' many' : ''}">${r.map(p => {
          const s = size(p);
          return `<a href="${esc(src(p))}" target="_blank" rel="noopener"${s ? ` style="--r:${(s[0] / s[1]).toFixed(4)}"` : ''}><img src="${esc(src(p))}" alt="${esc(w.title)}" loading="lazy"${s ? ` width="${s[0]}" height="${s[1]}"` : ''}></a>`;
        }).join('')}</div>`);
      }
    } else if (b.type === 'text' && b.text?.trim()) {
      out.push(`<div class="text${b.align === 'center' ? ' center' : ''}">${rich(b.text.trim())}</div>`);
    }
  }
  flush();
  return out.join('\n');
}

const card = (w, eager) => `<li><a href="${linkTo(w.slug)}"><img src="${esc(src(w.thumb))}" alt="${esc(w.title)}" width="300" height="400"${eager ? '' : ' loading="lazy"'}><span><b>${esc(w.title)}</b><small>${esc([w.year, w.kind, w.role].filter(Boolean).join(' / '))}</small></span></a></li>`;

function page({ title, desc, file, image, body, nav, tag, viewer, index = true }) {
  const abs = p => /^https?:/.test(p) ? p : `${origin}/${p}`;
  return `<!doctype html>
<html lang="ja"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${index ? `<link rel="canonical" href="${esc(origin)}/${esc(file)}">` : '<meta name="robots" content="noindex">'}
<meta property="og:type" content="website"><meta property="og:site_name" content="${esc(site.title)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(origin)}/${esc(file)}">${image ? `<meta property="og:image" content="${esc(abs(image))}">` : ''}
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${esc(exists('assets/favicon.jpg') ? 'assets/favicon.jpg' : pending.get('assets/favicon.jpg')?.from || 'data:,')}">
<link rel="stylesheet" href="assets/style.css">
<style>:root{--bg:${/^#[0-9a-f]{3,8}$/i.test(site.background) ? site.background : '#fff700'};--cols-sp:${[1, 2, 3].includes(+site.mobileColumns) ? +site.mobileColumns : 1}}</style>
</head><body>
<header class="head"><nav><a href="${linkTo('work')}"${nav === 'work' ? ' aria-current="page"' : ''}>Works</a><a href="${linkTo('contact')}"${nav === 'contact' ? ' aria-current="page"' : ''}>Contact</a></nav><a class="logo" href="${linkTo('work')}">${esc(site.title)}</a></header>
${tag ? `<p class="tag">${esc(site.tagline)}</p>` : ''}
<main>${body}</main>
<footer>${esc(site.footer)}</footer>
<a class="top" href="#" aria-label="ページの先頭へ">↑</a>
<script>{const t=document.querySelector('.top'),f=()=>t.classList.toggle('on',scrollY>600);addEventListener('scroll',f,{passive:true});f()}</script>${viewer ? '\n<script src="assets/viewer.js"></script>' : ''}
</body></html>
`;
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
for (const d of ['assets', 'img']) if (exists(d)) fs.cpSync(path.join(ROOT, d), path.join(OUT, d), { recursive: true });
const write = (f, s) => fs.writeFileSync(path.join(OUT, f), s);

const top = works[0] && src(works[0].thumb);
const list = `<ul class="grid">${works.map((w, i) => card(w, i < 10)).join('\n')}</ul>`;
const home = file => page({ title: site.title, desc: `${site.tagline} ${site.description}`, file, image: top, body: list, nav: 'work', tag: true });
write('index.html', home(''));
write('work.html', home(''));
write('contact.html', page({ title: `Contact - ${site.title}`, desc: site.tagline, file: 'contact', image: top, nav: 'contact',
  body: `<article class="work contact"><h1>Contact</h1><div class="blocks"><div class="text center">${rich(site.contact)}</div></div></article>` }));
write('404.html', page({ title: `ページが見つかりません - ${site.title}`, desc: '', file: '', index: false,
  body: `<article class="work contact"><h1>ページが見つかりません</h1><div class="blocks"><div class="text center"><a href="${origin}/">作品一覧へ</a></div></div></article>` })
  .replace('<meta charset="utf-8">', `<meta charset="utf-8"><base href="${esc(origin)}/">`));

const hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
for (const w of works) {
  const others = works.filter(o => o !== w).map(o => [hash(w.slug + o.slug), o]).sort((a, b) => a[0] - b[0]).slice(0, 4).map(x => x[1]);
  const meta = [w.year, w.kind, w.role].filter(Boolean).join(' / ');
  const text = (w.blocks || []).find(b => b.type === 'text')?.text || '';
  write(`${w.slug}.html`, page({
    title: `${w.title} - ${site.title}`, desc: (text || meta).replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\s+/g, ' ').slice(0, 110), file: w.slug, image: src(w.thumb), viewer: (w.blocks || []).some(b => b.type === 'images'),
    body: `<article class="work"><h1>${esc(w.title)}</h1>${meta ? `<p class="meta">${esc(meta)}</p>` : ''}<div class="blocks">${blocks(w)}</div></article>
<section class="more"><h2>You may also like</h2><ul class="grid">${others.map(o => card(o)).join('')}</ul></section>`,
  }));
}

const admin = fs.readFileSync(path.join(ROOT, 'tools/admin.html'), 'utf8');
write('admin.html', admin.replace('__REPO__', () => (process.env.GITHUB_REPOSITORY || '').replace(/[^\w./-]/g, '')));
write('robots.txt', `User-agent: *\nDisallow: /admin\nSitemap: ${origin}/sitemap.xml\n`);
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['', 'contact', ...works.map(w => w.slug)].map(p => `<url><loc>${esc(origin)}/${p}</loc></url>`).join('')}</urlset>\n`);
write('.nojekyll', '');
console.log(`${works.length}作品を書き出しました → ${OUT}`);

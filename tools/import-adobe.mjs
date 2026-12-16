// Adobe Portfolio に置いてある画像と動画を、このリポジトリに引っ越すスクリプト。
// 取り込めたものは data/adobe-import.json から消えていき、空になったら完了。
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIST = path.join(ROOT, 'data/adobe-import.json');
const CCV = process.env.CCV_BASE || 'https://www-ccv.adobe.io/v1/player/ccv/';
const items = JSON.parse(fs.readFileSync(LIST, 'utf8'));
if (!items.length) { console.log('取り込み済み'); process.exit(0); }
const { default: sharp } = await import('sharp');

async function get(url) {
  for (let n = 1; ; n++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r;
    } catch (e) { if (n === 3) throw e; await new Promise(r => setTimeout(r, 1500 * n)); }
  }
}

async function image(i, to) {
  const buf = Buffer.from(await (await get(i.from)).arrayBuffer());
  const im = sharp(buf).rotate().resize({ width: i.width, withoutEnlargement: true });
  await (to.endsWith('.webp') ? im.webp({ quality: 84 }) : im.flatten({ background: '#fff' }).jpeg({ quality: 85, mozjpeg: true })).toFile(to);
}

async function video(i, to) {
  const html = await (await get(`${CCV}${i.adobeVideo}/embed?api_key=BehancePro2View`)).text();
  const find = ext => html.match(new RegExp(`https?:[^"'\\s]+?\\.${ext}[^"'\\s]*`))?.[0].replace(/\\u0026|&amp;/g, '&');
  // いちばん高画質の版をまとめる。だめなら配布用の mp4 をそのまま使う
  try {
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', find('m3u8'), '-c', 'copy', '-movflags', '+faststart', to], { timeout: 300000, stdio: 'pipe' });
    if (fs.statSync(to).size < 95e6 && fs.statSync(to).size > 1e4) return;
  } catch {}
  fs.rmSync(to, { force: true });
  const buf = Buffer.from(await (await get(find('mp4'))).arrayBuffer());
  if (buf.length > 95e6) throw new Error('100MBを超えるため置けません');
  fs.writeFileSync(to, buf);
}

const left = [];
let done = 0;
const queue = [...items];
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let i; (i = queue.shift());) {
    const to = path.join(ROOT, i.to);
    try {
      if (!fs.existsSync(to)) {
        fs.mkdirSync(path.dirname(to), { recursive: true });
        await (i.adobeVideo ? video(i, to) : image(i, to));
      }
      done++;
    } catch (e) { fs.rmSync(to, { force: true }); left.push(i); console.log(`::warning::取り込めませんでした ${i.to} (${e.message})`); }
  }
}));
left.sort((a, b) => items.indexOf(a) - items.indexOf(b));
fs.writeFileSync(LIST, left.length ? `[\n${left.map(i => JSON.stringify(i)).join(',\n')}\n]\n` : '[]\n');
console.log(`取り込み ${done} 件 / 残り ${left.length} 件`);

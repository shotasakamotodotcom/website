// 作品ページの画像を、ページの上に重ねて大きく見せる。
// 閉じ方: ×ボタン / 画像の外を押す / Esc / ブラウザの「戻る」
// 前後の画像: 左右のボタン / 矢印キー / スワイプ（最後まで行くと最初に戻る）
{
  const links = [...document.querySelectorAll('.row a')];
  const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const box = document.createElement('dialog');
  box.className = 'viewer';
  box.setAttribute('aria-label', '画像の拡大表示');
  box.innerHTML = `<img alt="">
<button type="button" class="x" aria-label="閉じる">${icon('M5 5l14 14M19 5L5 19')}</button>
<button type="button" class="prev" aria-label="前の画像">${icon('M15 4l-8 8 8 8')}</button>
<button type="button" class="next" aria-label="次の画像">${icon('M9 4l8 8-8 8')}</button>
<p aria-live="polite"></p>`;
  box.classList.toggle('single', links.length < 2);
  document.body.append(box);
  const opened = () => history.state?.viewer;
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  let at = 0, img = box.querySelector('img');

  function show(n, from = 0) {
    at = (n + links.length) % links.length;
    const s = links[at].querySelector('img');
    const next = new Image();
    next.alt = s.alt;
    next.draggable = false;
    for (const k of ['width', 'height']) if (s.getAttribute(k)) next.setAttribute(k, s.getAttribute(k));
    next.src = links[at].href;
    img.replaceWith(next);
    img = next;
    box.querySelector('p').textContent = `${at + 1} / ${links.length}`;
    if (from && !still.matches) img.animate([{ transform: `translateX(${from * 60}px)`, opacity: 0 }, {}], { duration: 180, easing: 'ease-out' });
    // となりの画像を先に読んでおく
    if (links.length > 1) for (const d of [1, -1]) new Image().src = links[(at + d + links.length) % links.length].href;
  }
  const move = d => { if (links.length > 1) show(at + d, d); };

  links.forEach((a, n) => a.addEventListener('click', e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    show(n);
    // 後ろのスクロールバーが消えても、ページの位置がずれないようにする
    document.body.style.paddingRight = `${innerWidth - document.documentElement.clientWidth}px`;
    box.showModal();
    history.pushState({ viewer: true }, '');
  }));
  box.querySelector('.prev').onclick = () => move(-1);
  box.querySelector('.next').onclick = () => move(1);
  box.addEventListener('click', e => { if (e.target !== img && !e.target.closest('.prev,.next')) box.close(); });
  box.addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    move(e.key === 'ArrowRight' ? 1 : -1);
  });

  // スワイプ。指2本の拡大中や、拡大したままの移動では動かさない
  let x = null, y = 0, dx = 0;
  const settle = () => { if (dx) img.style.transform = ''; x = null; dx = 0; };
  box.addEventListener('touchstart', e => {
    settle();
    if (e.touches.length > 1 || links.length < 2 || (window.visualViewport?.scale || 1) > 1.05) return;
    x = e.touches[0].clientX; y = e.touches[0].clientY;
  }, { passive: true });
  box.addEventListener('touchmove', e => {
    if (x === null) return;
    if (e.touches.length > 1) return settle();
    const mx = e.touches[0].clientX - x, my = e.touches[0].clientY - y;
    if (!dx && Math.abs(mx) < 10) return;
    if (!dx && Math.abs(my) > Math.abs(mx)) { x = null; return; }
    dx = mx;
    img.style.transform = `translateX(${dx}px)`;
  }, { passive: true });
  box.addEventListener('touchend', () => {
    const d = dx;
    settle();
    if (Math.abs(d) > 50) move(d < 0 ? 1 : -1);
  });
  box.addEventListener('touchcancel', settle);

  box.addEventListener('close', () => { document.body.style.paddingRight = ''; if (opened()) history.back(); });
  addEventListener('popstate', () => { if (box.open && !opened()) box.close(); });
  // 開いたまま再読み込みしたときは、残った履歴の印だけ消す
  if (opened()) history.replaceState(null, '');
}

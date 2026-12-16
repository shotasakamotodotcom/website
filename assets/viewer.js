// 作品ページの画像を、ページの上に重ねて大きく見せる。
// 閉じ方: ×ボタン / 画像の外を押す / Esc / ブラウザの「戻る」
{
  const box = document.createElement('dialog');
  box.className = 'viewer';
  box.setAttribute('aria-label', '画像の拡大表示');
  box.innerHTML = '<button type="button" aria-label="閉じる"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button><img alt="">';
  document.body.append(box);
  const img = box.querySelector('img');
  const opened = () => history.state?.viewer;

  document.addEventListener('click', e => {
    const a = e.target.closest('.row a');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    const s = a.querySelector('img');
    img.src = a.href;
    img.alt = s.alt;
    if (s.getAttribute('width')) { img.width = s.getAttribute('width'); img.height = s.getAttribute('height'); }
    // 後ろのスクロールバーが消えても、ページの位置がずれないようにする
    document.body.style.paddingRight = `${innerWidth - document.documentElement.clientWidth}px`;
    box.showModal();
    history.pushState({ viewer: true }, '');
  });
  box.addEventListener('click', e => { if (e.target !== img) box.close(); });
  box.addEventListener('close', () => { document.body.style.paddingRight = ''; if (opened()) history.back(); });
  addEventListener('popstate', () => { if (box.open && !opened()) box.close(); });
  // 開いたまま再読み込みしたときは、残った履歴の印だけ消す
  if (opened()) history.replaceState(null, '');
}

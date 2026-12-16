# shotasakamoto.com

ポートフォリオサイト一式。GitHub Pages（無料）で動きます。

## ふだんの更新

`https://shotasakamoto.com/admin` を開く（スマホでもOK）。

- **作品を足す**: YouTubeかVimeoのURLを貼って「追加」。タイトルとサムネイルは自動で入るので、文章を足して「公開する」。
- **直す・消す**: 作品を押す。
- **並べ替え**: ドラッグ、またはサムネイルの下の矢印。
- 公開を押してから、サイトに出るまで1〜2分。

解禁前の作品は「公開する」を押さないでください。このリポジトリは誰でも見られるので、「サイトに表示しない」にしても中身は見えます。

## 仕組み

`main` に変更が入るたびに、GitHub Actionsがサイトを書き出して公開します（Settings → Pages → Source は **GitHub Actions**）。

1回目はAdobe側の画像約400点を引っ越します。全部終わると `data/adobe-import.json` が `[]` になります。ならないときは、Actions → サイトを公開 → Run workflow でもう一度。残った分だけ取り直します。

## ドメインの切り替え

1. GitHubの Settings → Pages → Custom domain に `shotasakamoto.com` を入れて Save。
2. ドメインの管理画面（登録業者はeNom。代理店経由で買った場合はその会社）のDNS設定で、AdobeにつながっているAとCNAMEを次に置き換える。メール用のMXとTXTは触らない。

| 種類 | 名前 | 値 |
|---|---|---|
| A | @ | 185.199.108.153 |
| A | @ | 185.199.109.153 |
| A | @ | 185.199.110.153 |
| A | @ | 185.199.111.153 |
| CNAME | www | shotasakamotodotcom.github.io |

3. 反映後、Settings → Pages の **Enforce HTTPS** にチェック。

## Adobeを解約する前に

- `data/adobe-import.json` が `[]` になっている
- `https://shotasakamoto.com` が新しいサイトで開き、BIGLOBE光とART of SHINKANSENの動画が再生できる
- Photoshop、Lightroom、Adobe Fontsを同じプランで使っていない

## 中身

- `data/works.json` 作品データ / `data/site.json` サイト名や連絡先
- `img/` 画像
- `assets/style.css` 見た目
- `tools/` サイトを書き出すスクリプト、管理画面、Adobeからの引っ越し

手元で書き出すときは `LINK_EXT=.html node tools/build.mjs`。`dist/` にできます。

フォントは Magra と Signika（SIL Open Font License）。

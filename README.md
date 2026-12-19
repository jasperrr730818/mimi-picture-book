# 《小耳朵聽見風》

給 5 歲孩子的 iPad 橫式全螢幕互動繪本。米米有一對粉紅大耳朵，會先聽聽自己喜歡的聲音。

線上閱讀：https://jasperrr730818.github.io/mimi-picture-book/

## 本機開發

```bash
npm install
npm run dev
```

開發伺服器也會使用 GitHub Pages 的基底路徑，請打開：

`http://localhost:5173/mimi-picture-book/`

## 建置

```bash
npm ci
npm run build
```

產出在 `dist/`，所有圖片與 `story.json` 都走 `import.meta.env.BASE_URL`，可直接部署到 `https://jasperrr730818.github.io/mimi-picture-book/`。

## 部署

推送到 `main` 後，GitHub Actions 會建置並發佈到 GitHub Pages。請在倉庫 Settings → Pages 將來源設為 **GitHub Actions**。

## 操作

- 封面點「翻開故事書」開始
- 左右箭頭、滑動或鍵盤方向鍵翻頁
- 第 10、13、17 頁把葉子、白雲、蒲公英拖到米米身邊
- 每頁都可以找找藏起來的小瓢蟲 🐞

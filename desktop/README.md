# 紙研 電腦版（Windows）

*作者：ArchieKUO* · v2.0.0

用 Electron + TipTap 做的文書軟體：文件直接存成 **.docx**（Word 打得開），可以閱讀、搜尋 PDF，也能把 PDF 轉成可編輯的文件，匯出的 PDF 是可搜尋的文字 PDF。預設資料夾是 Google 雲端硬碟裡的「紙研」，手機版可以打開同一批檔案。

## 開發

```
npm install
npm start            # 編譯畫面並啟動
npm run dist:win     # 產生 release/Zhiyan-Setup-<版本>.exe（需要 makensis）
```

- `main.js`：主程式（視窗、讀寫檔、雲端硬碟位置、匯出 PDF、右鍵選單）
- `preload.js`：畫面與主程式的橋樑
- `src/renderer/`：畫面（`app.js`）、編輯器擴充（`extensions.js`）、Word 存讀（`docx-io.js`）、PDF（`pdf-io.js`）
- `build/installer.nsi`：Windows 安裝程式（每位使用者安裝、不需系統管理員；登記 .docx／.pdf 的「開啟檔案」）

紙研存的 .docx 會在 `customXml/item1.xml` 另外放一份完整格式，重新開啟時格式完全還原；如果檔案之後被 Word 改過（內容雜湊不同），就改讀 Word 的內容。

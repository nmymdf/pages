# 紙研

*作者：ArchieKUO* · v1.0.0

給自己用的手機文書編輯器。貼上截圖或文字、手指縮放紙張、表格與手寫簽名，自動存在手機裡，可以匯出 PDF、Word（.docx）、圖片。

- 網址：https://nmymdf.github.io/pages/
- 安裝：iPhone 用 Safari 開，按「分享 → 加入主畫面」；Android 用 Chrome 開，按「⋮ → 安裝應用程式」。
- Android 安裝檔：https://nmymdf.github.io/pages/zhiyan.apk（`android/` 是原始碼，改網頁後執行 `python3 android/sync-web.py` 再用 Gradle 編譯）
- 文件只存在手機上，不會上傳。換手機前請在 ☰ 選單「備份匯出」。

`lib/` 內是離線用的開源元件：docx 8.5.0、html2canvas 1.4.1、jsPDF 2.5.1、mammoth 1.6.0、pdf.js 3.11.174（各自依原授權）。

## 電腦版（Windows）

原始碼在 `desktop/`，說明見 `desktop/README.md`。文件存成 .docx，放在 Google 雲端硬碟的「紙研」資料夾。

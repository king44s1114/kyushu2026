# 九州旅伴手冊：給 Claude 的工作說明

這個 repo 是 2026/12/16–12/22 九州 10 人團的旅伴手冊網站（GitHub Pages）：
https://king44s1114.github.io/kyushu2026/

## 檔案

- `index.html`：**整本手冊，也是唯一的正本**。行程、集合時間、提醒、預算都直接寫在裡面，改這個檔就好。
  - 每天行程：搜尋 `const DAYS=[`。每筆是 `['時間','標題','說明',[標籤]]`。
    標籤：`must` 必搭／集合、`resv` 已訂位餐廳、`opt` 自選、`pay` 付款、`ship` 宅急便。
    每天的 `tips` 是「今天的提醒」，`alert` 是「今晚必做」之類的醒目提示。
  - 出發前待辦：搜尋 `t:'出發前 1 天'` 附近的陣列。
  - 預算表：搜尋 `btotal` 與預算表格。
- `weather.json`：GitHub Action（`.github/workflows`）每小時自動更新，**不要手動改**。
- `.github/`、圖示、`manifest.webmanifest`：沒有被要求就不要動。

## 規則

- **一律用繁體中文回覆。**
- **這是公開網址，不放任何個資**：不放電話號碼、Email、護照、訂位代號、成員全名；計程車分組的成員名字不放；訂位人只寫「LI」。
- 保留使用者自己的用詞，例如「情緒價值」。想換掉使用者的說法前先問。
- 用詞：「電車」（不用「火車」）、「預估」。穿著建議用「建議…」的句型。
- 頁面上的時間都是**日本時間**（比台灣快 1 小時）。
- 只改被要求的地方，改完說清楚改了哪幾處。

## 改完怎麼上線

1. 直接 commit 到 `main` 並 push（GitHub Pages 從 `main` 發佈）。commit 前先 `git pull --rebase`，因為天氣 Action 會一直推新的 `weather.json`。
2. 約 1–2 分鐘後，用 curl 抓 https://king44s1114.github.io/kyushu2026/ 確認新文字已經出現，再回報「已上線」。
3. 改壞了就 `git revert` 那個 commit 再推，不要 force push。

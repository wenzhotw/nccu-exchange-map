# 政大姊妹校群島

用 three.js 做的 3D 卡通群島：海上只長出有政大姊妹校的國家與地區，每所學校依校園所在城市蓋成一棟卡通校舍，點下去會跳出一張「交換登機證」，寫著甄試名額、語組和開放對象。每個國家放一座代表地標（日本富士山、法國艾菲爾鐵塔、美國自由女神像……共 36 座），台灣放台北 101 和政大校門，當作所有航線的起點。

線上版：<https://wenzhotw.github.io/nccu-exchange-map/islands/>

## 可以做什麼

- 拖曳、旋轉、縮放整個世界；下方按鈕快速飛到亞太、歐洲・亞西、北美、拉丁美洲或回政大
- 點校舍看學校資訊，點地標或國名看該國全部姊妹校
- 搜尋學校、城市或國家（中英文都可以）
- 「航線」按鈕顯示政大飛到每個國家的虛線航線
- 手機版資訊卡改成底部抽屜

## 資料

- 來源：國合處〈115.01 學校清單（總）〉校級交換學校一覽表（[Google 試算表](https://docs.google.com/spreadsheets/d/1upruwzQJC3IyeDdnk1HW0D_iEtbnuS4Se8bSTICwcyc/edit)），原始欄位存在 `data/oic-115-01-exchange-list.csv`。
- 整理成 195 所學校、35 個國家與地區：同一校的多個語組合併，亞太大學交流會（UMAP）屬聯盟，不列為單一學校；瑪莉鮑爾溫大學本期名額取消，校舍以灰色顯示。
- 名額是 115-1 甄試開放、116 學年出發的交換名額，實際以國合處公告為準。
- 國合處 2026 年 6 月統計的校級締約學校共 364 所，另有大陸地區 30 所；本頁目前只收本期開放交換名額的學校。
- 校園座標是城市層級，寫在 `scripts/schools_geo.py`。
- 國家輪廓來自 Natural Earth（經 world-atlas 套件），島的大小依姊妹校數量放大、位置保留相對方位，是示意圖，不是比例地圖。

## 自己重建

需要 Node.js 18 以上和 Python 3（加 `shapely`）。

```bash
cd islands
npm install
pip install shapely
npm run all      # 抽國家輪廓 → 排島與校舍 → 打包 three.js
npm run serve    # 開 http://localhost:8000
```

各步驟也可以分開跑：

| 指令 | 做什麼 | 產出 |
| --- | --- | --- |
| `npm run geo` | 從 world-atlas 抽出 36 個國家與地區的輪廓 | `data/countries.geojson` |
| `npm run world` | 投影、卡通化海岸線、依校數放大、推開重疊、擺地標、校舍、樹和山 | `world.json` |
| `npm run build` | 用 esbuild 把 `src/` 和 three.js 打包成一支檔案 | `app.js` |

## 換新一期名單

1. 用新的一覽表覆蓋 `data/oic-115-01-exchange-list.csv`（欄位順序不變）。
2. 新學校在 `scripts/schools_geo.py` 的 `GEO` 補上英文名、城市與經緯度；新國家在 `COUNTRIES` 補上地標。
3. 新地標在 `src/landmarks.js` 加一個模型，再跑 `npm run all`。

## 檔案

```
islands/
├── index.html        頁面與介面
├── app.js            打包好的程式（npm run build 產生）
├── world.json        島嶼、學校、樹與山的座標（npm run world 產生）
├── src/
│   ├── main.js       場景、海洋、相機、互動、資訊卡
│   ├── landmarks.js  36 座國家地標
│   ├── buildings.js  校舍、政大校門、樹、雲、船、飛機
│   └── kit.js        把基本形狀合併成單一模型的小工具
├── scripts/
│   ├── extract.mjs     抽國家輪廓
│   ├── build_world.py  排島與擺放
│   ├── schools_geo.py  校名、城市、座標、地標設定
│   └── preview2d.py    輸出 2D 平面預覽圖（除錯用）
└── data/
    └── oic-115-01-exchange-list.csv
```

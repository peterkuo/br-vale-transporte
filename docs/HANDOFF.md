# HANDOFF — `br-vale-transporte`

- **版本**：`v001 · Beta`（已完成 Codex Round-2 獨立官方法規與程式碼審核 `96/100 PASS: 0 P0 / 0 P1`、本機 `main` commit 與 Local `catalog.mjs` 登記，待 GH 發布員單線建倉上架）
- **地區與語系**：`(A)` 類硬法規地區限定，`data-region="BR"`、`BR-SP`、`America/Sao_Paulo`、幣別 `BRL`（整數 centavos `BigInt`）、UI 雙語 `[pt-BR, en]`、`tools/directory-names.json` 完整 18 語。
- **測試矩陣**：已確認並鎖版於 [tools/test-profile.json](../tools/test-profile.json)（`status: "confirmed"`, `checkedVersion: "v001"`）。

## 官方 2026 法規與票價依據
- **Lei nº 7.418/1985**（art. 4º, parágrafo único，`https://www.planalto.gov.br/ccivil_03/leis/L7418.htm`）與 **Decreto nº 10.854/2021**（arts. 114–117，`https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2021/decreto/d10854.htm`）：雇主最高扣款為基本薪資 6%（art. 114），且**不得超過實際月 VT 成本**（art. 116）；超額部分全由雇主負擔，不具薪資性質（免 INSS / FGTS / IRRF）。明示本工具採整月 6% 上限（未自動套用 art. 115 混合／不完整月份比例縮減與 art. 117 純佣金計酬基數）。
- **聖保羅雙軌票價（Comum vs VT）獨立建模**：分離 `directDailyFareCents`（Comum 直接購票）與 `vtDailyFareCents`（雇主儲值 VT 卡），支援三態判定（VT 勝 / 精確平手 / 直接購票勝），可精準揭露如 SP 公車 22 天月薪 R$ 4.000 時即使雇主補貼 R$ 16,08，直接購票仍省 R$ 6,80/月。
- **2026 聯邦最低工資（Decreto nº 12.797/2025）**：自 `2026-01-01` 起為 **R$ 1.621,00/月**（6% 上限 = R$ 97,26）。
- **聖保羅 2026 官方票價（Portaria SMT.GAB nº 005/2026，生效 `2026-01-06`）**：SPTrans 公車 Comum R$ 5,30（往返 R$ 10,60；VT 票價 R$ 5,82）、Metrô/CPTM Comum R$ 5,40（往返 R$ 10,80；VT 票價 R$ 5,92）、Integração Comum R$ 9,38（往返 R$ 18,76；VT 票價 R$ 11,32）。
- **里約熱內盧 2026 官方票價**：MetrôRio R$ 7,90（往返 R$ 15,80）、市區公車／BRT／VLT R$ 5,00（Decreto Rio nº 57.473/2025，生效 `2026-01-04`）。
- **年度檢視點**：`effectiveFrom: "2026-01-06"`、`effectiveTo: "2026-12-31"`、`reviewDue: "2027-01-01"`（`America/Sao_Paulo`）。

## 驗收與品質狀態
- `upgrade-fleet.mjs --apps br-vale-transporte --rebuild-offline --verify --smoke`：PASS（`upgraded: true`, `offlineRebuilt: true`, `verified: true`）
- `node --test tools/verify.mjs`：23/23 PASS
- `test-profile.mjs --require-confirmed`：PASS（`v001`, `status: confirmed`）
- `stability-lint.mjs --strict`：PASS（0 error, 0 warn）
- `stability-smoke.mjs`：PASS（8/8 gates）
- `tools/oracles/index.json`：16 組獨立手算 Oracle（`independent-hand-calculation`）＋ 9 組 R230 探針（amount / 4 fields / 4 boundaries）。
- 視覺截圖實檢：桌機 `1280×800`（`scrollH=800`, `headerH=44` 零捲動一屏）、手機 `390×844`（`scrollW=390`, `headerH=44` 無溢位）、A4 列印（`794×1123` 單頁乾淨）、`offline.html`（`1280×800` 完整離線可用）。
- 公開目錄 1 行介紹草稿：巴西 2026 CLT Vale-Transporte 6% 薪資扣款上限與直接購票比較，內建聖保羅／里約官方票價與損益兩平試算（離線可用）。

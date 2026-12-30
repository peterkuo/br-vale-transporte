# KNOWLEDGE — `br-vale-transporte`

## 🎯 願景、憲法與真人原話
- 協助巴西 CLT 受僱者在一屏內秒判「申辦 Vale-Transporte（6% 基本薪資扣款上限）vs 直接購票」是否划算、雇主實際補貼多少，以及薪資／票價／天數的精確損益兩平點。
- 嚴守 R266 全套防線：`BigInt` 整數 centavos（`BRL`, `moneyDigits: 2`）、`lookup.exact`、無效草稿完整撤回所有衍生輸出（含 `traceRuleVal`）、預設拒絕分享個資（`privacy.share: "none"` ＋ `#shareIncludeScenarioBtn` 明示授權）。

## 💡 給人看的技術真相與決策依據
- **聖保羅 Bilhete Único 的 VT 差別票價（P1-01 雙軌建模）**：在聖保羅，雇主儲值的 Vale-Transporte 卡往返票價（公車 R$ 11,64 / 地鐵 R$ 11,84 / 轉乘 R$ 22,64）高於一般卡 Comum（R$ 10,60 / R$ 10,80 / R$ 18,76）。引擎獨立追蹤 `directDailyFareCents` 與 `vtDailyFareCents`，精確計算 `vtEmployeeCost = min(6%, vtMonthly)` 與 `employerSubsidy = max(0, vtMonthly - vtEmployeeCost)`，並區分三種結果（VT 勝 / 精確平手 / 直接購票勝）。
- **Decreto nº 10.854/2021（arts. 114–117）**：URL 為 `https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2021/decreto/d10854.htm`；明示 art. 115（混合／部分天數比例縮減）、art. 116（扣款不超過實際 VT 成本）與 art. 117（純佣金／計件基數）。

## ⭐ 核心決策與踩坑解法
- `breakEvenDays` 採用 `floor(cap6PctCents / effectiveRoundTripFareCents) + 1`，確保為使雇主補貼嚴格大於 0 的最小整數通勤天數；超過 31 天回傳 `-1` 並以語意文案標示「Inalcançável em 31 dias/mês / Unreachable within 31 days/mo」。
- `commuteDaysPerMonth === 0` 時，`breakEvenDailyFareCents` 安全回傳 `-1`（防除以零）並顯示 `N/A (0 dias)`。

## 📥 近期收件區
- 2026-12-30：完成 `v001 · Beta` 初版建置、2026 官方聯邦法規與聖保羅／里約票價查核、15 組獨立手算 Oracle 與 8 組 R230 探針。

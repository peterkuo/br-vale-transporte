# Vale-Transporte 6% CLT 2026 (`br-vale-transporte`)

Offline-first Brazil 2026 CLT Vale-Transporte 6% salary deduction cap vs direct pay calculator (`v001 · Beta`, `(A)`-class `data-region="BR"`, `BR-SP`, `America/Sao_Paulo`, BRL centavos `BigInt`, `[pt-BR, en]`).

## Legal & Official 2026 Tariff Basis
- **Lei nº 7.418/1985 (art. 4º, parágrafo único)** (`https://www.planalto.gov.br/ccivil_03/leis/L7418.htm`) & **Decreto nº 10.854/2021 (arts. 114–117)** (`https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2021/decreto/d10854.htm`): employer deducts at most **6% of base salary** (art. 114), capped at the **actual monthly Vale-Transporte cost** (art. 116), and pays the excess free of INSS/FGTS/IRRF. Discloses art. 115 partial-month proration and art. 117 pure-commission/piecework scope exclusions.
- **2026 Federal Minimum Wage (Decreto nº 12.797/2025)** (`https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/decreto/d12797.htm`): **R$ 1.621,00/month** (effective 2026-01-01; 6% cap = R$ 97,26).
- **São Paulo 2026 Fares (Portaria SMT.GAB nº 005/2026, effective 2026-01-06)** (`https://www.sptrans.com.br/tarifas/`): SPTrans Bus Comum R$ 5,30 (VT R$ 5,82), Metrô/CPTM Comum R$ 5,40 (VT R$ 5,92), Integration Comum R$ 9,38 (VT R$ 11,32).
- **Rio de Janeiro 2026 Fares**: MetrôRio R$ 7,90; Municipal Bus/BRT/VLT R$ 5,00 (Decreto Rio nº 57.473/2025, effective 2026-01-04).

## Features
- Exact `BigInt` BRL centavos arithmetic (`HALF_UP` / `FLOOR`) powered by `calculator-kit` + declarative `descriptor.json`.
- 4 realistic Brazilian CLT presets + 4 verified 2026 SP/RJ round-trip fare chips + editable custom fare.
- Computes effective VT deduction, employer monthly/annual subsidy, 6% break-even salary, break-even daily fare, and minimum commute days/month.
- Default-deny Share privacy (`privacy.share: "none"` with explicit opt-in toggle), localized UTF-8 CSV export, A4 print layout, and standalone `offline.html`.

'use strict';
// Auto-generated calculator-kit descriptor payload for classic script & CommonJS adapters.
(function (root) {
  const descriptor = Object.freeze({
  "schemaVersion": "1.0.0",
  "id": "br-vale-transporte",
  "revision": "1.0.0",
  "mode": "production",
  "templates": [
    "E",
    "F"
  ],
  "crossPeriodPolicy": "eventDate",
  "LAW_META": {
    "region": "BR",
    "jurisdiction": "BR-SP",
    "taxYear": 2026,
    "effectiveFrom": "2026-01-06",
    "effectiveTo": "2026-12-31",
    "reviewDue": "2027-01-01",
    "authority": "Presidência da República (Lei nº 7.418/1985 & Decreto nº 10.854/2021) · SPTrans / Metrô-SP / CPTM · MetrôRio",
    "officialUrl": "https://www.planalto.gov.br/ccivil_03/leis/L7418.htm",
    "checkedAt": "2026-12-30",
    "timeZone": "America/Sao_Paulo",
    "sources": [
      "Lei nº 7.418, de 16 de dezembro de 1985 (art. 4º, parágrafo único) e Decreto nº 10.854, de 10 de novembro de 2021 (arts. 114–117) — https://www.planalto.gov.br/ccivil_03/leis/L7418.htm e https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2021/decreto/d10854.htm: desconto máximo legal de 6% do salário básico (art. 114), proporcionalidade em dias parciais (art. 115), limite ao custo efetivo do VT recebido (art. 116) e base especial para comissão/tarefa pura (art. 117); excedente custeado integralmente pelo empregador sem incidência de INSS, FGTS ou IRRF.",
      "Salário Mínimo Federal 2026 — Decreto nº 12.797, de 23 de dezembro de 2025 (https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/decreto/d12797.htm): R$ 1.621,00/mês a partir de 1º de janeiro de 2026 (teto legal de 6% = R$ 97,26/mês).",
      "Tarifas Oficiais 2026 de São Paulo (SPTrans / Metrô / CPTM, vigência 06/01/2026, Portaria SMT.GAB nº 005/2026 — https://www.sptrans.com.br/tarifas/): Ônibus SPTrans Comum R$ 5,30 / VT R$ 5,82 (ida/volta R$ 10,60 vs R$ 11,64), Metrô/CPTM Comum R$ 5,40 / VT R$ 5,92 (ida/volta R$ 10,80 vs R$ 11,84), Integração Ônibus + Trilhos Comum R$ 9,38 / VT R$ 11,32 (ida/volta R$ 18,76 vs R$ 22,64). Rio de Janeiro 2026: MetrôRio R$ 7,90 (ida/volta R$ 15,80 em ambas modalidades) e Ônibus/BRT/VLT municipal R$ 5,00 (Decreto Rio nº 57.473/2025, vigência 04/01/2026)."
    ],
    "exclusions": [
      "Calcula o desconto legal CLT de até 6% sobre o salário básico integral mensal (art. 114 do Decreto 10.854/2021), sem aplicar automaticamente a proporcionalidade de dias parciais (art. 115, ex.: regime híbrido ou admissão no meio do mês) nem a base especial de remuneração exclusiva por comissão ou tarefa (art. 117). Não modela convenções coletivas (ACT/CCT) com desconto inferior a 6%, vale-combustível, estacionamento ou fretado."
    ],
    "assumptions": [
      "Todos os valores são calculados em centavos inteiros exatos de BRL (1 R$ = 100 centavos, BigInt) com arredondamento HALF_UP (e FLOOR + 1 para dias de virada). Para São Paulo, o modelo separa automaticamente a tarifa Comum (pagamento direto) da tarifa diferenciada Bilhete Único Vale-Transporte (recarga empresarial), permitindo identificar quando o pagamento direto é estritamente mais barato mesmo com subsídio parcial do empregador. O salário de equilíbrio (~custo direto ÷ 6%) usa arredondamento HALF_UP."
    ]
  },
  "ruleSets": [
    {
      "id": "br-clt-vt-2026",
      "from": "2026-01-06",
      "toExclusive": "2027-01-01",
      "paramsRef": "cltVt2026"
    }
  ],
  "format": {
    "currency": "BRL",
    "moneyDigits": 2,
    "decimal": ",",
    "group": ".",
    "date": "YYYY-MM-DD",
    "rounding": "HALF_UP"
  },
  "inputs": [
    {
      "id": "farePreset",
      "type": "enum",
      "options": [
        "sp-bus",
        "sp-metro",
        "sp-integ",
        "rj-metro",
        "custom"
      ],
      "default": "sp-bus",
      "privacy": "public",
      "required": true
    },
    {
      "id": "baseSalaryCents",
      "type": "money",
      "min": "100",
      "max": "10000000",
      "default": "1621,00",
      "allowGrouping": false,
      "privacy": "private",
      "required": true
    },
    {
      "id": "directDailyFareCents",
      "type": "money",
      "min": "100",
      "max": "50000",
      "default": "10,60",
      "allowGrouping": false,
      "privacy": "private",
      "required": true
    },
    {
      "id": "vtDailyFareCents",
      "type": "money",
      "min": "100",
      "max": "50000",
      "default": "11,64",
      "allowGrouping": false,
      "privacy": "private",
      "required": true
    },
    {
      "id": "commuteDaysPerMonth",
      "type": "integer",
      "min": "0",
      "max": "31",
      "default": "22",
      "allowGrouping": false,
      "privacy": "private",
      "required": true
    }
  ],
  "presets": [
    {
      "id": "min-wage-sp-bus",
      "kind": "synthetic",
      "values": {
        "farePreset": "sp-bus",
        "baseSalaryCents": "1621,00",
        "directDailyFareCents": "10,60",
        "vtDailyFareCents": "11,64",
        "commuteDaysPerMonth": "22"
      }
    },
    {
      "id": "mid-salary-sp-integ",
      "kind": "synthetic",
      "values": {
        "farePreset": "sp-integ",
        "baseSalaryCents": "5000,00",
        "directDailyFareCents": "18,76",
        "vtDailyFareCents": "22,64",
        "commuteDaysPerMonth": "22"
      }
    },
    {
      "id": "high-salary-sp-direct",
      "kind": "synthetic",
      "values": {
        "farePreset": "sp-metro",
        "baseSalaryCents": "8000,00",
        "directDailyFareCents": "10,80",
        "vtDailyFareCents": "11,84",
        "commuteDaysPerMonth": "22"
      }
    },
    {
      "id": "hybrid-12d-rj-metro",
      "kind": "synthetic",
      "values": {
        "farePreset": "rj-metro",
        "baseSalaryCents": "3000,00",
        "directDailyFareCents": "15,80",
        "vtDailyFareCents": "15,80",
        "commuteDaysPerMonth": "12"
      }
    }
  ],
  "params": {
    "cltVt2026": {
      "minBaseSalaryCents": "100",
      "maxBaseSalaryCents": "10000000",
      "minRoundTripFareCents": "100",
      "maxRoundTripFareCents": "50000",
      "maxCommuteDays": "31",
      "statutoryCapPct": "6",
      "monthsPerYear": "12",
      "fareTable": {
        "sp-bus": {
          "directRoundTrip": "1060",
          "vtRoundTrip": "1164"
        },
        "sp-metro": {
          "directRoundTrip": "1080",
          "vtRoundTrip": "1184"
        },
        "sp-integ": {
          "directRoundTrip": "1876",
          "vtRoundTrip": "2264"
        },
        "rj-metro": {
          "directRoundTrip": "1580",
          "vtRoundTrip": "1580"
        },
        "custom": {
          "directRoundTrip": "0",
          "vtRoundTrip": "0"
        }
      }
    }
  },
  "nodes": [
    {
      "id": "checkedBaseSalaryCents",
      "op": "round.clamp",
      "args": [
        "$in.baseSalaryCents"
      ],
      "hardMin": "$p.minBaseSalaryCents",
      "hardMax": "$p.maxBaseSalaryCents",
      "errorField": "baseSalaryCents"
    },
    {
      "id": "checkedDirectFareCents",
      "op": "round.clamp",
      "args": [
        "$in.directDailyFareCents"
      ],
      "hardMin": "$p.minRoundTripFareCents",
      "hardMax": "$p.maxRoundTripFareCents",
      "errorField": "directDailyFareCents"
    },
    {
      "id": "checkedVtFareCents",
      "op": "round.clamp",
      "args": [
        "$in.vtDailyFareCents"
      ],
      "hardMin": "$p.minRoundTripFareCents",
      "hardMax": "$p.maxRoundTripFareCents",
      "errorField": "vtDailyFareCents"
    },
    {
      "id": "checkedCommuteDays",
      "op": "round.clamp",
      "args": [
        "$in.commuteDaysPerMonth"
      ],
      "hardMin": {
        "int": "0"
      },
      "hardMax": "$p.maxCommuteDays",
      "errorField": "commuteDaysPerMonth"
    },
    {
      "id": "isCustomFare",
      "op": "logic.eq",
      "args": [
        "$in.farePreset",
        {
          "literal": "custom"
        }
      ]
    },
    {
      "id": "tblDirectCents",
      "op": "lookup.exact",
      "args": [
        "$p.fareTable",
        "$in.farePreset"
      ],
      "field": "directRoundTrip"
    },
    {
      "id": "tblVtCents",
      "op": "lookup.exact",
      "args": [
        "$p.fareTable",
        "$in.farePreset"
      ],
      "field": "vtRoundTrip"
    },
    {
      "id": "effectiveDirectFareCents",
      "op": "logic.if",
      "args": [
        "$n.isCustomFare",
        "$n.checkedDirectFareCents",
        "$n.tblDirectCents"
      ]
    },
    {
      "id": "effectiveVtFareCents",
      "op": "logic.if",
      "args": [
        "$n.isCustomFare",
        "$n.checkedVtFareCents",
        "$n.tblVtCents"
      ]
    },
    {
      "id": "directMonthlyCostCents",
      "op": "math.mul",
      "args": [
        "$n.effectiveDirectFareCents",
        "$n.checkedCommuteDays"
      ]
    },
    {
      "id": "vtMonthlyCostCents",
      "op": "math.mul",
      "args": [
        "$n.effectiveVtFareCents",
        "$n.checkedCommuteDays"
      ]
    },
    {
      "id": "cap6PctCents",
      "op": "math.mulDivRound",
      "args": [
        "$n.checkedBaseSalaryCents",
        "$p.statutoryCapPct",
        {
          "int": "100"
        }
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "vtEmployeeCostCents",
      "op": "math.min",
      "args": [
        "$n.cap6PctCents",
        "$n.vtMonthlyCostCents"
      ]
    },
    {
      "id": "employerSubsidyCents",
      "op": "math.sub",
      "args": [
        "$n.vtMonthlyCostCents",
        "$n.vtEmployeeCostCents"
      ]
    },
    {
      "id": "vtSavingsVsDirectCents",
      "op": "math.sub",
      "args": [
        "$n.directMonthlyCostCents",
        "$n.vtEmployeeCostCents"
      ]
    },
    {
      "id": "directSavingsVsVtCents",
      "op": "math.sub",
      "args": [
        "$n.vtEmployeeCostCents",
        "$n.directMonthlyCostCents"
      ]
    },
    {
      "id": "bestOptionSavingsCents",
      "op": "math.max",
      "args": [
        "$n.vtSavingsVsDirectCents",
        "$n.directSavingsVsVtCents"
      ]
    },
    {
      "id": "annualBestSavingsCents",
      "op": "math.mul",
      "args": [
        "$n.bestOptionSavingsCents",
        "$p.monthsPerYear"
      ]
    },
    {
      "id": "annualEmployerSubsidyCents",
      "op": "math.mul",
      "args": [
        "$n.employerSubsidyCents",
        "$p.monthsPerYear"
      ]
    },
    {
      "id": "isVtStrictlyBetter",
      "op": "logic.lt",
      "args": [
        "$n.vtEmployeeCostCents",
        "$n.directMonthlyCostCents"
      ]
    },
    {
      "id": "isDirectStrictlyBetter",
      "op": "logic.lt",
      "args": [
        "$n.directMonthlyCostCents",
        "$n.vtEmployeeCostCents"
      ]
    },
    {
      "id": "directOrTieCode",
      "op": "logic.if",
      "args": [
        "$n.isDirectStrictlyBetter",
        {
          "int": "1"
        },
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "bestOptionCode",
      "op": "logic.if",
      "args": [
        "$n.isVtStrictlyBetter",
        {
          "int": "2"
        },
        "$n.directOrTieCode"
      ]
    },
    {
      "id": "breakEvenSalaryCents",
      "op": "math.mulDivRound",
      "args": [
        "$n.directMonthlyCostCents",
        {
          "int": "100"
        },
        "$p.statutoryCapPct"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "hasCommuteDays",
      "op": "logic.gt",
      "args": [
        "$n.checkedCommuteDays",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "safeCommuteDays",
      "op": "logic.if",
      "args": [
        "$n.hasCommuteDays",
        "$n.checkedCommuteDays",
        {
          "int": "1"
        }
      ]
    },
    {
      "id": "rawBreakEvenDailyFareCents",
      "op": "math.divRound",
      "args": [
        "$n.cap6PctCents",
        "$n.safeCommuteDays"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "breakEvenDailyFareCents",
      "op": "logic.if",
      "args": [
        "$n.hasCommuteDays",
        "$n.rawBreakEvenDailyFareCents",
        {
          "int": "-1"
        }
      ]
    },
    {
      "id": "isVtFareCheaperThanDirect",
      "op": "logic.lt",
      "args": [
        "$n.effectiveVtFareCents",
        "$n.effectiveDirectFareCents"
      ]
    },
    {
      "id": "floorDaysAtCap",
      "op": "math.divRound",
      "args": [
        "$n.cap6PctCents",
        "$n.effectiveDirectFareCents"
      ],
      "rounding": "FLOOR"
    },
    {
      "id": "rawBreakEvenDays",
      "op": "math.add",
      "args": [
        "$n.floorDaysAtCap",
        {
          "int": "1"
        }
      ]
    },
    {
      "id": "isBreakEvenDaysReachable",
      "op": "logic.lte",
      "args": [
        "$n.rawBreakEvenDays",
        "$p.maxCommuteDays"
      ]
    },
    {
      "id": "standardBreakEvenDays",
      "op": "logic.if",
      "args": [
        "$n.isBreakEvenDaysReachable",
        "$n.rawBreakEvenDays",
        {
          "int": "-1"
        }
      ]
    },
    {
      "id": "breakEvenDays",
      "op": "logic.if",
      "args": [
        "$n.isVtFareCheaperThanDirect",
        {
          "int": "1"
        },
        "$n.standardBreakEvenDays"
      ]
    }
  ],
  "outputs": [
    {
      "id": "effectiveDirectFareCents",
      "ref": "$n.effectiveDirectFareCents",
      "type": "money"
    },
    {
      "id": "effectiveVtFareCents",
      "ref": "$n.effectiveVtFareCents",
      "type": "money"
    },
    {
      "id": "directMonthlyCostCents",
      "ref": "$n.directMonthlyCostCents",
      "type": "money"
    },
    {
      "id": "vtMonthlyCostCents",
      "ref": "$n.vtMonthlyCostCents",
      "type": "money"
    },
    {
      "id": "cap6PctCents",
      "ref": "$n.cap6PctCents",
      "type": "money"
    },
    {
      "id": "vtEmployeeCostCents",
      "ref": "$n.vtEmployeeCostCents",
      "type": "money"
    },
    {
      "id": "employerSubsidyCents",
      "ref": "$n.employerSubsidyCents",
      "type": "money"
    },
    {
      "id": "annualEmployerSubsidyCents",
      "ref": "$n.annualEmployerSubsidyCents",
      "type": "money"
    },
    {
      "id": "bestOptionSavingsCents",
      "ref": "$n.bestOptionSavingsCents",
      "type": "money"
    },
    {
      "id": "annualBestSavingsCents",
      "ref": "$n.annualBestSavingsCents",
      "type": "money"
    },
    {
      "id": "breakEvenSalaryCents",
      "ref": "$n.breakEvenSalaryCents",
      "type": "money"
    },
    {
      "id": "breakEvenDailyFareCents",
      "ref": "$n.breakEvenDailyFareCents",
      "type": "integer"
    },
    {
      "id": "breakEvenDays",
      "ref": "$n.breakEvenDays",
      "type": "integer"
    },
    {
      "id": "bestOptionCode",
      "ref": "$n.bestOptionCode",
      "type": "integer"
    }
  ],
  "layout": {
    "blocks": [
      {
        "type": "header"
      },
      {
        "type": "quickInputs"
      },
      {
        "type": "kpi",
        "refs": [
          "vtEmployeeCostCents",
          "directMonthlyCostCents",
          "employerSubsidyCents",
          "breakEvenSalaryCents"
        ]
      },
      {
        "type": "breakdown"
      },
      {
        "type": "actions"
      },
      {
        "type": "sources"
      }
    ],
    "mobileTabs": [
      "result",
      "input",
      "detail"
    ]
  },
  "privacy": {
    "storage": "optIn",
    "share": "none",
    "shareFields": [],
    "allowSensitiveShare": false
  },
  "oracles": {
    "manifest": "tools/oracles/index.json",
    "required": [
      "BR-VT-01-DEFAULT-MIN-WAGE-SP-BUS",
      "BR-VT-02-MID-SALARY-SP-INTEG",
      "BR-VT-03-HIGH-SALARY-SP-METRO-DIRECT-WINS",
      "BR-VT-04-HYBRID-12D-RJ-METRO",
      "BR-VT-05-SP-BUS-4000-DIRECT-WINS-WITH-SUBSIDY",
      "BR-VT-06-EXACT-TIE-RJ-METRO-NO-SUBSIDY",
      "BR-VT-07-ONE-CENT-BELOW-BREAKEVEN-SALARY",
      "BR-VT-08-EXACT-BREAKEVEN-SP-METRO-TIE",
      "BR-VT-09-DAYS-CROSSOVER-BEFORE-9D-SP-BUS",
      "BR-VT-10-DAYS-CROSSOVER-AT-10D-SP-BUS",
      "BR-VT-11-HYBRID-RJ-CROSSOVER-BEFORE-11D",
      "BR-VT-12-ZERO-COMMUTE-DAYS",
      "BR-VT-13-CUSTOM-RJ-BUS-1000",
      "BR-VT-14-HALF-UP-ROUNDING-CAP",
      "BR-VT-15-MAX-DAYS-31-HIGH-FARE",
      "BR-VT-16-EXECUTIVE-MAX-SALARY-CAP"
    ]
  },
  "acceptance": {
    "capabilities": [
      "amount",
      "boundary",
      "field"
    ],
    "print": true,
    "offline": true
  }
});
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = descriptor;
  } else {
    root.CalculatorDescriptor = descriptor;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this));

// 2026–2027 US 1099 & Self-Employment Tax Calculator — Core Engine (100% browser-local, zero deps, MIT)

export const TAX_TABLES = {
  2026: {
    year: 2026,
    ssWageBase: 184500,
    standardDeduction: {
      single: 16100,
      mfj: 32200,
      hoh: 24150,
    },
    brackets: {
      single: [
        [12400, 0.10],
        [50400, 0.12],
        [105700, 0.22],
        [201775, 0.24],
        [256225, 0.32],
        [640600, 0.35],
        [Infinity, 0.37],
      ],
      mfj: [
        [24800, 0.10],
        [100800, 0.12],
        [211400, 0.22],
        [403550, 0.24],
        [512450, 0.32],
        [768700, 0.35],
        [Infinity, 0.37],
      ],
      hoh: [
        [17700, 0.10],
        [67450, 0.12],
        [105700, 0.22],
        [201750, 0.24],
        [256200, 0.32],
        [640600, 0.35],
        [Infinity, 0.37],
      ],
    },
    deadlines: [
      { quarter: 'Q4 2026 Est. Tax', date: '20270115', label: 'Jan 15, 2027' },
      { quarter: '2026 Annual Filing (Form 1040)', date: '20270415', label: 'Apr 15, 2027' },
    ],
  },
  2027: {
    year: 2027,
    ssWageBase: 192300,
    standardDeduction: {
      single: 16600,
      mfj: 33200,
      hoh: 24925,
    },
    brackets: {
      single: [
        [12800, 0.10],
        [52025, 0.12],
        [109125, 0.22],
        [208325, 0.24],
        [264550, 0.32],
        [661375, 0.35],
        [Infinity, 0.37],
      ],
      mfj: [
        [25600, 0.10],
        [104050, 0.12],
        [218250, 0.22],
        [416650, 0.24],
        [529100, 0.32],
        [793650, 0.35],
        [Infinity, 0.37],
      ],
      hoh: [
        [18350, 0.10],
        [69650, 0.12],
        [109125, 0.22],
        [208300, 0.24],
        [264550, 0.32],
        [661375, 0.35],
        [Infinity, 0.37],
      ],
    },
    deadlines: [
      { quarter: 'Q1 2027 Est. Tax (1040-ES)', date: '20270415', label: 'Apr 15, 2027' },
      { quarter: 'Q2 2027 Est. Tax (1040-ES)', date: '20270615', label: 'Jun 15, 2027' },
      { quarter: 'Q3 2027 Est. Tax (1040-ES)', date: '20270915', label: 'Sep 15, 2027' },
      { quarter: 'Q4 2027 Est. Tax (1040-ES)', date: '20280118', label: 'Jan 18, 2028' },
    ],
  },
};

export const ADDITIONAL_MEDICARE_THRESHOLD = {
  single: 200000,
  mfj: 250000,
  hoh: 200000,
};

function clampNum(v) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function computeProgressiveTax(taxableIncome, brackets) {
  let remaining = Math.max(0, taxableIncome);
  let prevCap = 0;
  let totalTax = 0;
  let marginalRate = brackets[0][1];

  for (const [cap, rate] of brackets) {
    if (remaining <= 0) break;
    const width = cap === Infinity ? remaining : Math.max(0, cap - prevCap);
    const slice = Math.min(remaining, width);
    totalTax += slice * rate;
    marginalRate = rate;
    remaining -= slice;
    prevCap = cap;
  }

  return { totalTax, marginalRate };
}

export function calculate1099Tax(input) {
  const year = TAX_TABLES[input.taxYear] ? Number(input.taxYear) : 2026;
  const table = TAX_TABLES[year];
  const filingStatus = table.standardDeduction[input.filingStatus] ? input.filingStatus : 'single';

  const gross1099 = clampNum(input.gross1099);
  const businessExpenses = Math.min(gross1099, clampNum(input.businessExpenses));
  const w2Wages = clampNum(input.w2Wages);
  const healthInsurance = clampNum(input.healthInsurance);
  const retirementContrib = clampNum(input.retirementContrib);
  const stateRatePct = Math.min(15, clampNum(input.stateRatePct));
  const applyQbi = input.applyQbi !== false;

  const netProfit1099 = Math.max(0, gross1099 - businessExpenses);

  // Schedule SE (92.35% of net SE profit)
  const seTaxableBase = netProfit1099 * 0.9235;
  const remainingSsCap = Math.max(0, table.ssWageBase - w2Wages);
  const ssTaxable = Math.min(seTaxableBase, remainingSsCap);
  const socialSecurityTax = ssTaxable * 0.124;
  const medicareTax = seTaxableBase * 0.029;
  const regularSeTax = socialSecurityTax + medicareTax;

  // Additional 0.9% Medicare tax over filing threshold
  const addMedThreshold = ADDITIONAL_MEDICARE_THRESHOLD[filingStatus];
  const combinedMedEarnings = w2Wages + seTaxableBase;
  const sePortionOverThreshold = Math.max(
    0,
    Math.min(seTaxableBase, combinedMedEarnings - Math.max(w2Wages, addMedThreshold))
  );
  const additionalMedicareTax = sePortionOverThreshold * 0.009;
  const totalSeTax = regularSeTax + additionalMedicareTax;

  // Above-the-line adjustments
  const halfSeDeduction = regularSeTax * 0.5;
  const cappedHealthDeduction = Math.min(healthInsurance, Math.max(0, netProfit1099 - halfSeDeduction));
  const cappedRetirement = Math.min(retirementContrib, Math.max(0, netProfit1099 - halfSeDeduction - cappedHealthDeduction));

  const agi = Math.max(0, w2Wages + netProfit1099 - halfSeDeduction - cappedHealthDeduction - cappedRetirement);
  const standardDeduction = table.standardDeduction[filingStatus];
  const taxableBeforeQbi = Math.max(0, agi - standardDeduction);

  // Section 199A QBI Deduction (up to 20% of qualified business income, capped at 20% of taxable income before QBI)
  const qbiBase = Math.max(0, netProfit1099 - halfSeDeduction - cappedHealthDeduction - cappedRetirement);
  const qbiDeduction = applyQbi ? Math.min(qbiBase * 0.20, taxableBeforeQbi * 0.20) : 0;

  const federalTaxableIncome = Math.max(0, taxableBeforeQbi - qbiDeduction);
  const brackets = table.brackets[filingStatus];
  const { totalTax: totalFederalIncomeTax, marginalRate } = computeProgressiveTax(federalTaxableIncome, brackets);

  // Isolate incremental federal income tax attributable to 1099 income (when W-2 income exists)
  let w2OnlyFederalTax = 0;
  if (w2Wages > 0) {
    const w2Taxable = Math.max(0, w2Wages - standardDeduction);
    w2OnlyFederalTax = computeProgressiveTax(w2Taxable, brackets).totalTax;
  }
  const incremental1099FederalTax = Math.max(0, totalFederalIncomeTax - w2OnlyFederalTax);

  // Estimated State Income Tax on net 1099 profit after retirement/health/half-SE proxy
  const stateTaxable1099 = Math.max(0, netProfit1099 - halfSeDeduction - cappedHealthDeduction - cappedRetirement);
  const estimatedStateTax1099 = stateTaxable1099 * (stateRatePct / 100);

  const total1099TaxOwed = totalSeTax + incremental1099FederalTax + estimatedStateTax1099;
  const quarterlyEstimatedPayment = total1099TaxOwed / 4;
  const monthlyTaxReserve = total1099TaxOwed / 12;
  const net1099TakeHome = Math.max(0, netProfit1099 - total1099TaxOwed);
  const recommendedReservePct = netProfit1099 > 0 ? (total1099TaxOwed / netProfit1099) * 100 : 0;
  const effectiveGrossRatePct = gross1099 > 0 ? (total1099TaxOwed / gross1099) * 100 : 0;

  // Write-off savings impact: compare against $0 business expenses
  let writeOffTaxSavings = 0;
  if (businessExpenses > 0) {
    const noExp = calculate1099TaxNoRecursion({ ...input, businessExpenses: 0 });
    writeOffTaxSavings = Math.max(0, noExp.total1099TaxOwed - total1099TaxOwed);
  }

  return {
    year,
    filingStatus,
    gross1099,
    businessExpenses,
    netProfit1099,
    w2Wages,
    seTaxableBase,
    socialSecurityTax,
    medicareTax,
    additionalMedicareTax,
    totalSeTax,
    halfSeDeduction,
    cappedHealthDeduction,
    cappedRetirement,
    standardDeduction,
    qbiDeduction,
    agi,
    federalTaxableIncome,
    marginalRatePct: marginalRate * 100,
    totalFederalIncomeTax,
    incremental1099FederalTax,
    estimatedStateTax1099,
    total1099TaxOwed,
    quarterlyEstimatedPayment,
    monthlyTaxReserve,
    net1099TakeHome,
    recommendedReservePct,
    effectiveGrossRatePct,
    writeOffTaxSavings,
    deadlines: table.deadlines,
  };
}

function calculate1099TaxNoRecursion(input) {
  return calculate1099Tax({ ...input, businessExpenses: 0 });
}

export function buildIcsReminders(result) {
  const fmtMoney = (n) => `$${Math.round(n).toLocaleString('en-US')}`;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//LocalFirst Indie Studio//1099 Quarterly Tax Reminders//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  const qAmt = fmtMoney(result.quarterlyEstimatedPayment);
  const annualAmt = fmtMoney(result.total1099TaxOwed);

  result.deadlines.forEach((d, idx) => {
    const uid = `irs-1099-${result.year}-${idx + 1}@wei1212wei.github.io`;
    lines.push(
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:20261225T120000Z`,
      `DTSTART;VALUE=DATE:${d.date}`,
      `SUMMARY:${d.quarter} — Est. ${qAmt}`,
      `DESCRIPTION:Estimated quarterly 1099 reserve: ${qAmt} (Annual est. total: ${annualAmt}\\, Reserve rate: ${result.recommendedReservePct.toFixed(1)}%). Pay online via IRS Direct Pay or EFTPS. Generated locally via https://wei1212wei.github.io/freelance-1099-tax-calc/`,
      'BEGIN:VALARM',
      'TRIGGER:-P7D',
      'ACTION:DISPLAY',
      `DESCRIPTION:${d.quarter} due in 7 days (${qAmt})`,
      'END:VALARM',
      'END:VEVENT'
    );
  });

  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

export function buildSummaryText(result) {
  const f = (n) => `$${Math.round(n).toLocaleString('en-US')}`;
  return [
    `=== ${result.year} US 1099 & Self-Employment Tax Estimate (${result.filingStatus.toUpperCase()}) ===`,
    `Gross 1099 Revenue:        ${f(result.gross1099)}`,
    `Business Deductions:       -${f(result.businessExpenses)} (saves ~${f(result.writeOffTaxSavings)} in tax)`,
    `Net 1099 Profit:           ${f(result.netProfit1099)}`,
    `W-2 Side-Job Wages:        ${f(result.w2Wages)}`,
    `--------------------------------------------------`,
    `Self-Employment Tax (SE):  ${f(result.totalSeTax)} (SS ${f(result.socialSecurityTax)} + Med ${f(result.medicareTax + result.additionalMedicareTax)})`,
    `1099 Federal Income Tax:   ${f(result.incremental1099FederalTax)} (Marginal ${result.marginalRatePct.toFixed(0)}%, QBI -${f(result.qbiDeduction)})`,
    `Est. State Tax on 1099:    ${f(result.estimatedStateTax1099)}`,
    `TOTAL EST. 1099 TAX OWED:  ${f(result.total1099TaxOwed)}`,
    `--------------------------------------------------`,
    `Set Aside Per Quarter:     ${f(result.quarterlyEstimatedPayment)}`,
    `Set Aside Per Month:       ${f(result.monthlyTaxReserve)}`,
    `Safe Tax Reserve Rate:     ${result.recommendedReservePct.toFixed(1)}% of net profit`,
    `Est. Net 1099 Take-Home:   ${f(result.net1099TakeHome)}`,
    ``,
    `Generated locally (0 uploads): https://wei1212wei.github.io/freelance-1099-tax-calc/`,
  ].join('\n');
}

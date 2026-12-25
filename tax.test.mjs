import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate1099Tax, buildIcsReminders, buildSummaryText } from './tax.js';

test('2026 Single $100,000 gross / $15,000 expenses computes exact Schedule SE, 50% SE, QBI, and Federal tax', () => {
  const r = calculate1099Tax({
    taxYear: 2026,
    filingStatus: 'single',
    gross1099: 100000,
    businessExpenses: 15000,
    w2Wages: 0,
    healthInsurance: 0,
    retirementContrib: 0,
    stateRatePct: 5,
    applyQbi: true,
  });

  assert.equal(r.netProfit1099, 85000);
  // Schedule SE: 85,000 * 0.9235 = 78,497.50 -> * 0.153 = 12,010.1175
  assert.ok(Math.abs(r.totalSeTax - 12010.12) < 0.05);
  assert.ok(Math.abs(r.halfSeDeduction - 6005.06) < 0.05);
  // QBI should be 20% of taxableBeforeQbi = (85,000 - 6,005.06 - 16,100) * 0.20 = 12,578.99
  assert.ok(Math.abs(r.qbiDeduction - 12578.99) < 0.1);
  // Write-off savings must be positive (~$5,000+ saved on $15k expenses)
  assert.ok(r.writeOffTaxSavings > 4500 && r.writeOffTaxSavings < 7000);
  assert.ok(r.quarterlyEstimatedPayment > 5000);
  // Federal taxable income = 85,000 - 6,005.06 - 16,100 - 12,578.99 = $50,315.95 (just under $50,400 12% cap!)
  assert.ok(Math.abs(r.federalTaxableIncome - 50315.95) < 0.2);
  assert.equal(r.marginalRatePct, 12);
  // At $110k gross / $15k expenses, taxable income crosses $50,400 into 22%
  const r22 = calculate1099Tax({ taxYear: 2026, filingStatus: 'single', gross1099: 110000, businessExpenses: 15000, applyQbi: true });
  assert.equal(r22.marginalRatePct, 22);
});

test('W-2 income respects 2026 Social Security wage base ($184,500) cap cleanly', () => {
  const r = calculate1099Tax({
    taxYear: 2026,
    filingStatus: 'single',
    gross1099: 40000,
    businessExpenses: 0,
    w2Wages: 190000, // already above $184,500 SS cap!
    stateRatePct: 0,
    applyQbi: false,
  });
  assert.equal(r.socialSecurityTax, 0);
  assert.ok(r.medicareTax > 0);
  assert.ok(r.additionalMedicareTax > 0); // combined > $200,000 single threshold
});

test('2027 tax year uses updated standard deduction ($16,600) and generates valid RFC 5545 .ics calendar', () => {
  const r = calculate1099Tax({
    taxYear: 2027,
    filingStatus: 'single',
    gross1099: 120000,
    businessExpenses: 20000,
    stateRatePct: 0,
    applyQbi: true,
  });
  assert.equal(r.standardDeduction, 16600);
  assert.equal(r.deadlines.length, 4);
  const ics = buildIcsReminders(r);
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(ics.includes('DTSTART;VALUE=DATE:20270415'));
  assert.ok(ics.includes('DTSTART;VALUE=DATE:20280118'));
  assert.ok(ics.includes('BEGIN:VALARM'));
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));

  const summary = buildSummaryText(r);
  assert.ok(summary.includes('2027 US 1099'));
  assert.ok(summary.includes('Set Aside Per Quarter:'));
});

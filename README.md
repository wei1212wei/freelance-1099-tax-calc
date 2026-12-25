# 2026–2027 US 1099 & Self-Employment Tax Calculator

**Live Tool (100% Browser-Local, Zero Uploads):** https://wei1212wei.github.io/freelance-1099-tax-calc/

Private, zero-backend US 1099 freelancer tax estimator using official 2026 & 2027 IRS standard deductions, 7-tier progressive federal income tax brackets, and Social Security wage-base caps (`$184,500` for 2026; `$192,300` for 2027).

## Features
- **Full Schedule SE Calculation**: `92.35%` net SE earnings base, `12.4%` Social Security capped properly when combined with W-2 side-job wages, `2.9%` Medicare, and `0.9%` Additional Medicare over filing thresholds.
- **Deductions & Write-Off Simulator**: Automatic 50% SE tax adjustment, optional 20% Section 199A QBI deduction, Solo 401(k)/SEP IRA, self-employed health insurance, and instant dollar savings per `$1,000` of business expenses.
- **1-Click `.ics` IRS Quarterly Deadlines Calendar**: Exports RFC 5545 `.ics` events with 7-day reminders and your exact calculated quarterly reserve pre-filled.
- **100% Private**: No account, no analytics, zero income numbers ever sent to a server.

## Run Unit Tests
```bash
node --test tax.test.mjs
```

## License
MIT

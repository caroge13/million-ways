# M0 Data Audit — Preliminary findings

**Scope:** first-pass audit of `sample_10k_rows(1).csv` (10,000 synthetically generated profiles, 274 columns). This is not a survey of real people.

## Confirmed findings

- 4,263 of 10,000 sample profiles (42.63%) are labeled millionaires. In the full dataset, the supplied validation report lists 42,492 of 100,000 (42.492%).
- `millionaire_status` is exactly equivalent to `net_worth >= $1,000,000` for every row in the sample. **Do not train on net worth, net-worth-derived columns, or wealth category/wealth bracket.**
- Some columns are constant in the sample: `dataset_version`, `generation_seed`, `currency`, `exchange_rate_to_usd`, and `has_debt`.
- 34 columns have missing values in the sample; `high_interest_debt` is missing for 11.35% of profiles. The full-data validation report lists 33 missing columns; this difference needs no forced reconciliation without examining the full data.
- 123 sampled profiles (1.23%) have negative savings rates. Frontend inputs should accommodate negative savings/deficits or clearly handle those cases.
- The debt repayment dataset categories do not contain an explicit `No credit card` answer. An ordinary user experience should.

## Selected Pearson correlations in the sample

| Variable | Correlation with `millionaire_status` |
|---|---:|
| `total_annual_income` | +0.483 |
| `monthly_investment_amount` | +0.325 |
| `savings_rate` | +0.316 |
| `automatic_savings` | −0.008 |
| `emergency_fund_months` | −0.005 |

`investment_frequency` is categorical. Its category-level millionaire-label shares range from roughly 40.9% (daily) to 43.6% (never) in this sample — differences that must not be interpreted as real-world financial lessons.

## Product implications

1. Separate educational ML outputs from practical financial projections. The dataset measures *existing synthetic millionaire status* and cannot estimate when someone will become a millionaire.
2. Start with the 12-question shortlist in the notebook rather than training on all 274 columns.
3. Some financially useful habits have weak direct relationships to the label. **Keep visual modules conceptually meaningful without assigning fabricated importance scores.**
4. Avoid equating raw percentages with real-world probabilities. Model probability calibration will be evaluated in M1, and only within synthetic data.
5. Approximate dollar answers, missing/N/A handling, and negative savings require thoughtful UI mapping.

## Open questions for M1

- Does the shortlist outperform a majority-class baseline on held-out data? Which features actually add useful information?
- Is the model calibrated and robust to age/income groups outside the core synthetic distribution?
- Can we reduce questions while keeping an informative user experience?
- Should the synthetic result be expressed numerically, or as descriptive pattern observations?

**Next:** run `notebooks/00_data_audit.ipynb` locally and examine the plots. Then move to M1.

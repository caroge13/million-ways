/** Run with: node tests/test_m7_financial_logic.cjs
 * Uses globally installed TypeScript to run standalone financial helpers without npm.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
let ts;
try { ts = require(require.resolve('typescript', {paths:[path.resolve(__dirname,'../web')]})); }
catch {
  try { ts = require('typescript'); }
  catch { throw new Error('TypeScript is missing. Run npm install inside web/ first.'); }
}
const root = path.resolve(__dirname, '../web/src');
function load(tsFile) {
  const filename = path.join(root, tsFile);
  const compiled = ts.transpileModule(fs.readFileSync(filename,'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    fileName: filename,
  });
  const instance = new Module(filename, module);
  instance.filename = filename;
  instance.paths = module.paths;
  instance._compile(compiled.outputText, filename);
  return instance.exports;
}
const { calculateNetWorthProjection, currentNetWorth, parseWealthDraft, DEFAULT_WEALTH_ASSUMPTIONS } = load('data/netWorth.ts');
const { calculateProjection } = load('data/projection.ts');
const { convertAmount } = load('data/currency.ts');
const { REFERENCES } = load('data/benchmarks.ts');
const approx = (actual, expected, precision=1e-6) => assert.ok(Math.abs(actual-expected)<precision, `${actual} != ${expected}`);
const w = { cash: 30000, homeValue: 750000, mortgage: 200000, otherAssets: 0, otherDebts: 0 };
const s = { startingBalance: 420000, monthlyInvestment: 0, annualReturnPercent: 0 };
approx(currentNetWorth(420000, w), 1000000);
assert.equal(calculateNetWorthProjection(s,w).monthsToTarget, 0);
// The net-worth model is not accidentally an investment-only calculator.
const example = calculateNetWorthProjection({startingBalance:0, monthlyInvestment:100, annualReturnPercent:0},
  {cash:1000,homeValue:10000,mortgage:20000,otherAssets:0,otherDebts:500});
approx(example.startingNetWorth,-9500);
approx(example.series[1].balance,-8300);
// Zero extra assumptions means non-investment holdings are constant, explicitly by design.
const stable = calculateNetWorthProjection({startingBalance:0,monthlyInvestment:0,annualReturnPercent:0},
  {cash:10000,homeValue:200000,mortgage:150000,otherAssets:0,otherDebts:10000});
approx(stable.valueAt40Years, 50000);
// Monthly debt repayment is only the principal, capped at remaining balance.
const paid = calculateNetWorthProjection({startingBalance:0,monthlyInvestment:0,annualReturnPercent:0},
  {cash:0,homeValue:0,mortgage:50,otherAssets:0,otherDebts:20},
  {monthlyCashSaving:100,monthlyMortgagePrincipal:100,monthlyOtherDebtPrincipal:100,homeAnnualGrowthPercent:0});
approx(paid.series[1].balance,1200);
approx(paid.breakdownAt40.mortgage,0);
approx(paid.breakdownAt40.otherDebts,0);
const appreciated = calculateNetWorthProjection({startingBalance:0,monthlyInvestment:0,annualReturnPercent:0},
  {cash:0,homeValue:100000,mortgage:0,otherAssets:0,otherDebts:0},
  {...DEFAULT_WEALTH_ASSUMPTIONS,homeAnnualGrowthPercent:10});
approx(appreciated.series[1].balance,110000,0.001);
const draft = {cash:'',homeValue:'100,000',mortgage:'55000',otherAssets:'',otherDebts:''};
assert.deepEqual(parseWealthDraft(draft),{cash:0,homeValue:100000,mortgage:55000,otherAssets:0,otherDebts:0});
assert.equal(parseWealthDraft({...draft,mortgage:'-1'}),null);
assert.equal(parseWealthDraft({...draft,cash:'anything'}),null);
assert.equal(calculateNetWorthProjection({...s, annualReturnPercent:101},w),null);
// Independently check source contexts and currency roundtrips.
assert.equal(REFERENCES.ca.ageMedians[0].median,159100);
assert.equal(REFERENCES.us.ageMedians[0].median,33000);
const source = 150000;
const cad = convertAmount(source,'USD','CAD',1.375);
approx(convertAmount(cad,'CAD','USD',1.375),source);
// Investment-only formula still behaves the same.
approx(calculateProjection({startingBalance:1000,monthlyInvestment:100,annualReturnPercent:0}).series[1].balance,2200);
console.log('PASS: M7 standalone financial logic, currency conversion, and survey tables (14 checks)');

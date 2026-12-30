const assert = require('node:assert/strict');
const path = require('node:path');
const calc = require(path.join(__dirname, '..', 'assets/js/mca-fee-calculator.js'));

assert.equal(calc.companyNormalFee('with_share_capital', 99999), 200);
assert.equal(calc.companyNormalFee('with_share_capital', 100000), 300);
assert.equal(calc.companyNormalFee('with_share_capital', 499999), 300);
assert.equal(calc.companyNormalFee('with_share_capital', 500000), 400);
assert.equal(calc.companyNormalFee('with_share_capital', 2499999), 400);
assert.equal(calc.companyNormalFee('with_share_capital', 2500000), 500);
assert.equal(calc.companyNormalFee('with_share_capital', 9999999), 500);
assert.equal(calc.companyNormalFee('with_share_capital', 10000000), 600);
assert.equal(calc.companyNormalFee('without_share_capital', 0), 200);

assert.equal(calc.llpNormalFee(100000), 50);
assert.equal(calc.llpNormalFee(100001), 100);
assert.equal(calc.llpNormalFee(500000), 100);
assert.equal(calc.llpNormalFee(500001), 150);
assert.equal(calc.llpNormalFee(1000000), 150);
assert.equal(calc.llpNormalFee(1000001), 200);
assert.equal(calc.llpNormalFee(2500000), 200);
assert.equal(calc.llpNormalFee(2500001), 400);
assert.equal(calc.llpNormalFee(10000000), 400);
assert.equal(calc.llpNormalFee(10000001), 600);

const aocRelaxed = calc.calculate({
  entityType: 'with_share_capital',
  form: 'AOC-4',
  capital: 100000,
  fy: '2025-26',
  agmDate: '2026-09-30',
  filingDate: '2026-12-31'
});
assert.equal(aocRelaxed.ok, true);
assert.equal(aocRelaxed.dueDate, '30/10/2026');
assert.equal(aocRelaxed.normalFee, 300);
assert.equal(aocRelaxed.additionalFee, 0);
assert.equal(aocRelaxed.totalFee, 300);
assert.match(aocRelaxed.explanation, /General Circular 07\/2026/);
assert.match(aocRelaxed.explanation, /31\/01\/2027/);

const aocRelaxedEnd = calc.calculate({
  entityType: 'with_share_capital',
  form: 'AOC-4',
  capital: 100000,
  fy: '2025-26',
  agmDate: '2026-09-30',
  filingDate: '2027-01-31'
});
assert.equal(aocRelaxedEnd.ok, true);
assert.equal(aocRelaxedEnd.additionalFee, 0);
assert.equal(aocRelaxedEnd.totalFee, 300);

const aocXbrlRelaxed = calc.calculate({
  entityType: 'with_share_capital',
  form: 'AOC-4 XBRL',
  capital: 100000,
  fy: '2025-26',
  agmDate: '2026-09-30',
  filingDate: '2027-01-10'
});
assert.equal(aocXbrlRelaxed.additionalFee, 0);

const aocLate = calc.calculate({
  entityType: 'with_share_capital',
  form: 'AOC-4',
  capital: 100000,
  fy: '2025-26',
  agmDate: '2026-09-30',
  filingDate: '2027-02-01'
});
assert.equal(aocLate.daysOfDelay, 94);
assert.equal(aocLate.additionalFee, 9400);
assert.equal(aocLate.totalFee, 9700);
assert.match(aocLate.explanation, /counted from the original due date/);

const mgtRelaxed = calc.calculate({
  entityType: 'with_share_capital',
  form: 'MGT-7',
  capital: 100000,
  fy: '2025-26',
  agmDate: '2026-09-30',
  filingDate: '2027-01-31'
});
assert.equal(mgtRelaxed.dueDate, '29/11/2026');
assert.equal(mgtRelaxed.additionalFee, 0);
assert.equal(mgtRelaxed.normalFee, 300);

const mgtLate = calc.calculate({
  entityType: 'with_share_capital',
  form: 'MGT-7A',
  capital: 100000,
  fy: '2025-26',
  agmDate: '2026-09-30',
  filingDate: '2027-02-01'
});
assert.equal(mgtLate.daysOfDelay, 64);
assert.equal(mgtLate.additionalFee, 6400);

const llpLate = calc.calculate({
  entityType: 'llp',
  form: 'LLP Form 11',
  contribution: 100000,
  fy: '2025-26',
  filingDate: '2026-06-19',
  smallLlp: false
});
assert.equal(llpLate.ok, true);
assert.equal(llpLate.dueDate, '30/05/2026');
assert.equal(llpLate.normalFee, 50);
assert.equal(llpLate.daysOfDelay, 20);
assert.equal(llpLate.additionalFee, 200);
assert.equal(llpLate.totalFee, 250);

const opc = calc.calculate({
  entityType: 'with_share_capital',
  form: 'AOC-4',
  capital: 100000,
  fy: '2025-26',
  opc: true,
  filingDate: '2026-09-27'
});
assert.equal(opc.dueDate, '27/09/2026');
assert.equal(opc.additionalFee, 0);

const form8 = calc.calculate({
  entityType: 'llp',
  form: 'LLP Form 8',
  contribution: 100000,
  fy: '2025-26',
  filingDate: '2026-10-30'
});
assert.equal(form8.dueDate, '30/10/2026');
assert.equal(form8.additionalFee, 0);

assert.equal(calc.calculate({
  entityType: 'with_share_capital',
  form: 'AOC-4',
  capital: '',
  fy: '2025-26',
  agmDate: '2026-09-30',
  filingDate: '2026-12-20'
}).ok, false);
assert.equal(calc.calculate({
  entityType: 'llp',
  form: 'LLP Form 11',
  contribution: '',
  fy: '2025-26',
  filingDate: '2026-05-30'
}).ok, false);
assert.equal(calc.calculate({
  entityType: 'with_share_capital',
  form: 'AOC-4',
  capital: 100000,
  agmDate: '2026-09-30',
  filingDate: '2026-12-29'
}).ok, false);
assert.equal(calc.calculate({
  entityType: 'with_share_capital',
  form: 'CHG-1',
  capital: 100000,
  eventDate: '2026-01-01',
  filingDate: '2026-03-15',
  amountSecured: ''
}).ok, false);

console.log('PASS: MCA fee calculator slabs, annual-form relaxation and LLP delay');

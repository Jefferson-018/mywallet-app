import assert from 'node:assert/strict';
import {
  calcTotals, groupByMonth, compareLastTwo, goalProgress,
  clampDay, dueDateForMonth, daysUntil, filterTransactions,
} from './finance.js';

let pass = 0;
let fail = 0;
function ok(name, fn) {
  try { fn(); pass++; console.log('PASS', name); }
  catch (e) { fail++; console.error('FAIL', name, '-', e.message); }
}

ok('calcTotals: soma receitas, despesas e saldo', () => {
  const r = calcTotals([{ amount: 100 }, { amount: -30 }, { amount: 50 }]);
  assert.equal(r.income, 150);
  assert.equal(r.expense, 30);
  assert.equal(r.balance, 120);
});

ok('calcTotals: lista vazia zera tudo', () => {
  assert.deepEqual(calcTotals([]), { income: 0, expense: 0, balance: 0 });
});

ok('groupByMonth: agrupa por mês e ordena', () => {
  const g = groupByMonth([
    { amount: 1000, date: '2026-11-05' },
    { amount: -200, date: '2026-11-10' },
    { amount: -100, date: '2026-12-01' },
  ]);
  assert.equal(g.length, 2);
  assert.equal(g[0].month, '2026-11');
  assert.equal(g[0].balance, 800);
  assert.equal(g[1].expense, 100);
});

ok('compareLastTwo: calcula variação entre os 2 últimos meses', () => {
  const c = compareLastTwo([
    { month: '2026-11', income: 1000, expense: 500, balance: 500 },
    { month: '2026-12', income: 1200, expense: 400, balance: 800 },
  ]);
  assert.equal(c.incomeDelta, 20);
  assert.equal(c.expenseDelta, -20);
  assert.equal(c.balanceDelta, 300);
});

ok('compareLastTwo: retorna null com menos de 2 meses', () => {
  assert.equal(compareLastTwo([{ month: '2026-12', income: 1, expense: 0, balance: 1 }]), null);
});

ok('goalProgress: calcula % e quanto falta', () => {
  const p = goalProgress(150, 500);
  assert.equal(p.pct, 30);
  assert.equal(p.remaining, 350);
  assert.equal(p.over, false);
});

ok('goalProgress: marca estouro acima do limite', () => {
  const p = goalProgress(600, 500);
  assert.equal(p.pct, 100);
  assert.equal(p.over, true);
});

ok('clampDay: dia 31 vira 28 em fevereiro de 2026', () => {
  assert.equal(clampDay(31, 2026, 1), 28);
});

ok('dueDateForMonth: vencimento no dia certo', () => {
  const d = dueDateForMonth(10, 2026, 11);
  assert.equal(d.getDate(), 10);
  assert.equal(d.getMonth(), 11);
});

ok('daysUntil: conta dias até o vencimento', () => {
  assert.equal(daysUntil(new Date(2026, 11, 15), new Date(2026, 11, 10)), 5);
  assert.equal(daysUntil(new Date(2026, 11, 9), new Date(2026, 11, 10)), -1);
});

ok('filterTransactions: busca por texto e por categoria', () => {
  const list = [
    { desc: 'Mercado', category: 'food' },
    { desc: 'Uber', category: 'transport' },
    { desc: 'Mercado Livre', category: 'shopping' },
  ];
  assert.equal(filterTransactions(list, { search: 'mercado' }).length, 2);
  assert.equal(filterTransactions(list, { category: 'food' }).length, 1);
  assert.equal(filterTransactions(list, { search: 'uber', category: 'food' }).length, 0);
});

console.log(`\n${pass} passaram, ${fail} falharam.`);
if (fail > 0) process.exit(1);

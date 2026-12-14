import assert from 'node:assert/strict';
import {
  calcTotals, groupByMonth, compareLastTwo, compareForMonth, expenseByCategory, goalProgress,
  clampDay, dueDateForMonth, daysUntil, filterTransactions,
  autoCategorize, parseCSV, dedupeImport, forecastMonth,
  detectDuplicates, topInsights, attentionItems, addMonthsClamped,
  patrimonyTotal, budgetProgress, answerQuestion, parseAmountBR,
  planDream, simulateBudget, parseValorDigitado, mascararValorReais, projectMonthEnd, rotuloPlano,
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

ok('autoCategorize: mercado vira food, uber vira transport', () => {
  assert.equal(autoCategorize('Mercado Assai'), 'food');
  assert.equal(autoCategorize('Uber *Viagem'), 'transport');
  assert.equal(autoCategorize('Netflix'), 'leisure');
  assert.equal(autoCategorize('coisa estranha'), 'other');
});

ok('parseAmountBR: aceita 1.234,56 e -50,00', () => {
  assert.equal(parseAmountBR('1.234,56'), 1234.56);
  assert.equal(parseAmountBR('-50,00'), -50);
  assert.equal(parseAmountBR('R$ 10,00'), 10);
});

ok('parseCSV: lê extrato com ; e data BR, categoriza', () => {
  const { rows, errors } = parseCSV('Data;Descrição;Valor\n05/12/2026;Mercado Assai;-250,00\n06/12/2026;Salário;3000,00\n');
  assert.equal(errors.length, 0);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].date, '2026-12-05');
  assert.equal(rows[0].category, 'food');
  assert.equal(rows[1].amount, 3000);
});

ok('dedupeImport: não importa o que já existe', () => {
  const ex = [{ date: '2026-12-05', desc: 'Mercado', amount: -250 }];
  const { toImport, duplicates } = dedupeImport([
    { date: '2026-12-05', desc: 'Mercado', amount: -250 },
    { date: '2026-12-06', desc: 'Uber', amount: -20 },
  ], ex);
  assert.equal(toImport.length, 1);
  assert.equal(duplicates.length, 1);
});

ok('forecastMonth: projeta despesa pelo ritmo do mês', () => {
  const tx = [{ amount: -100, date: '2026-12-05' }, { amount: 1000, date: '2026-12-01' }];
  const f = forecastMonth(tx, new Date(2026, 11, 10));
  assert.equal(f.daysElapsed, 10);
  assert.equal(f.projectedExpense, 310);
});

ok('detectDuplicates: acha cobrança repetida no mês', () => {
  const d = detectDuplicates([
    { desc: 'Netflix', amount: -39.9, date: '2026-12-01' },
    { desc: 'Netflix', amount: -39.9, date: '2026-12-15' },
    { desc: 'Uber', amount: -20, date: '2026-12-02' },
  ]);
  assert.equal(d.length, 1);
  assert.equal(d[0].count, 2);
});

ok('topInsights: maior gasto e maior categoria', () => {
  const ins = topInsights([
    { desc: 'Aluguel', amount: -1200, date: '2026-12-05', category: 'home' },
    { desc: 'Mercado', amount: -200, date: '2026-12-06', category: 'food' },
  ], null);
  assert.equal(ins.biggest.desc, 'Aluguel');
  assert.equal(ins.biggestCategory[0], 'home');
});

ok('attentionItems: sinaliza duplicata e meta estourada', () => {
  const items = attentionItems({
    transactions: [
      { desc: 'Netflix', amount: -39.9, date: '2026-12-01' },
      { desc: 'Netflix', amount: -39.9, date: '2026-12-15' },
      { desc: 'Mercado', amount: -600, date: '2026-12-05', category: 'food' },
    ],
    goals: [{ category: 'food', limit: 500 }],
    recurring: [], month: '2026-12',
  });
  assert.ok(items.some(i => i.type === 'duplicate'));
  assert.ok(items.some(i => i.type === 'goal'));
});

ok('addMonthsClamped: parcela de 31 jan cai em 28 fev', () => {
  assert.equal(addMonthsClamped('2026-01-31', 1), '2026-02-28');
  assert.equal(addMonthsClamped('2026-12-10', 2), '2027-02-10');
});

ok('patrimonyTotal: soma contas e investimentos', () => {
  const p = patrimonyTotal([{ balance: 1000 }, { balance: 500 }], [{ amount: 2000 }]);
  assert.equal(p.total, 3500);
});

ok('budgetProgress: calcula restante do orçamento', () => {
  const b = budgetProgress({ total: 3000, perCategory: { food: 800 } }, { food: 500 });
  assert.equal(b.remaining, 2500);
  assert.equal(b.perCat.food.remaining, 300);
});

ok('answerQuestion: responde com dados locais, sem inventar', () => {
  const tx = [
    { desc: 'Mercado Assai', amount: -250, date: '2026-12-05', category: 'food' },
    { desc: 'Salário', amount: 3000, date: '2026-12-01', category: 'salary' },
  ];
  const a = answerQuestion('quanto gastei com mercado esse mês?', { transactions: tx });
  assert.ok(a.includes('250'));
  const s = answerQuestion('qual é meu saldo?', { transactions: tx });
  assert.ok(s.includes('2.750'));
});

ok('compareForMonth: compara o mês selecionado com o anterior a ele', () => {
  const g = [
    { month: '2026-10', income: 1000, expense: 500, balance: 500 },
    { month: '2026-11', income: 1000, expense: 500, balance: 500 },
    { month: '2026-12', income: 2000, expense: 150, balance: 1850 },
  ];
  const c = compareForMonth(g, '2026-11');
  assert.equal(c.cur.month, '2026-11');
  assert.equal(c.prev.month, '2026-10');
  assert.equal(c.balanceDelta, 0);
  const nov = compareForMonth(g, '2026-11');
  assert.equal(nov.expenseDelta, 0);
});

ok('compareForMonth: mês sem lançamentos usa zeros, não o mês de dezembro', () => {
  const g = [{ month: '2026-12', income: 2000, expense: 150, balance: 1850 }];
  const c = compareForMonth(g, '2026-11');
  assert.equal(c.cur.income, 0);
  assert.equal(c.cur.balance, 0);
  assert.equal(c.prev.income, 0);
  assert.equal(c.expenseDelta, null);
  assert.equal(c.balanceDelta, 0);
});

ok('expenseByCategory: divide as saídas por categoria, sem as entradas', () => {
  const r = expenseByCategory([
    { amount: -200, category: 'food' },
    { amount: -100, category: 'transport' },
    { amount: -50, category: 'food' },
    { amount: 1000, category: 'salary' },
  ]);
  assert.equal(r.length, 2);
  assert.equal(r[0].category, 'food');
  assert.equal(r[0].amount, 250);
  assert.equal(r[1].category, 'transport');
});

ok('planDream: divide o que falta pelo prazo, com valor semanal', () => {
  const p = planDream(3000, 1200, 12);
  assert.equal(p.remaining, 1800);
  assert.equal(p.monthly, 150);
  assert.ok(p.weekly > 0 && p.weekly < p.monthly);
  assert.equal(p.reached, false);
  assert.ok(typeof p.finishLabel === 'string' && p.finishLabel.length > 0);
});

ok('planDream: meta já alcançada zera o plano mensal', () => {
  const p = planDream(1000, 1200, 6);
  assert.equal(p.remaining, 0);
  assert.equal(p.monthly, 0);
  assert.equal(p.reached, true);
});

ok('planDream: prazo zero não divide por zero', () => {
  const p = planDream(1000, 0, 0);
  assert.equal(p.remaining, 1000);
  assert.equal(p.monthly, 0);
  assert.equal(p.reached, false);
});

ok('planDream: caso do teste — alvo 12000, guardado 1000, 12 meses', () => {
  const p = planDream(12000, 1000, 12);
  assert.equal(p.remaining, 11000);
  assert.equal(p.monthly, 916.67);
});

ok('parseValorDigitado: lê o valor formatado pela máscara', () => {
  assert.equal(parseValorDigitado('R$ 1.000,00'), 1000);
  assert.equal(parseValorDigitado('50'), 50);
  assert.equal(parseValorDigitado('R$ 50,00'), 50);
  assert.equal(parseValorDigitado('2000'), 2000);
  assert.equal(parseValorDigitado('R$ 0,50'), 0.5);
  assert.equal(parseValorDigitado('R$ 12.000,00'), 12000);
});

ok('parseValorDigitado: vazio e nulo valem zero', () => {
  assert.equal(parseValorDigitado(''), 0);
  assert.equal(parseValorDigitado(null), 0);
  assert.equal(parseValorDigitado('R$ 0,00'), 0);
});

ok('mascararValorReais: digitar em reais sem perder dígito (bug da 4.3)', () => {
  // A máscara antiga reformatava o próprio "R$ 5,00" e o dígito seguinte
  // sumia: digitar "50" mostrava R$ 5,00; "1000" mostrava R$ 1,00.
  assert.equal(mascararValorReais('5'), 'R$ 5');
  assert.equal(mascararValorReais('50'), 'R$ 50');
  assert.equal(mascararValorReais('100'), 'R$ 100');
  assert.equal(mascararValorReais('1000'), 'R$ 1.000');
  assert.equal(mascararValorReais('2000'), 'R$ 2.000');
  assert.equal(mascararValorReais('50,9'), 'R$ 50,9');
  assert.equal(mascararValorReais('50,90'), 'R$ 50,90');
  assert.equal(mascararValorReais('50.90'), 'R$ 50,90');
  assert.equal(mascararValorReais(''), '');
});

ok('mascararValorReais + parseValorDigitado: ida e volta em reais', () => {
  for (const v of [5, 50, 100, 1000, 2000, 50.9]) {
    assert.equal(parseValorDigitado(mascararValorReais(String(v).replace('.', ','))), v);
  }
  assert.equal(parseValorDigitado(mascararValorReais('50,00')), 50);
});

ok('planDream: sem alvo não é "já alcançada" (bug da 4.3)', () => {
  assert.equal(planDream(0, 0, 12).reached, false);
  assert.equal(planDream(0, 5, 12).reached, false);
  assert.equal(planDream(3, 1, 12).reached, false);
  assert.equal(planDream(3, 1, 12).remaining, 2);
  assert.equal(planDream(3, 3, 12).reached, true);
});

ok('totais da demonstração batem: herói, lista e simulador usam a mesma base', () => {
  // Dados de exemplo da demo: entradas 6000, saídas 2674, saldo 3326.
  // O simulador da 4.3 somava só 2455 porque não tinha a categoria Saúde.
  const tx = [
    { amount: 5200, category: 'salary' }, { amount: 800, category: 'freelance' },
    { amount: -620, category: 'food' }, { amount: -1200, category: 'home' },
    { amount: -180, category: 'transport' }, { amount: -55, category: 'leisure' },
    { amount: -120, category: 'health' }, { amount: -240, category: 'food' },
    { amount: -160, category: 'home' }, { amount: -99, category: 'health' },
  ];
  const t = calcTotals(tx);
  assert.equal(t.income, 6000);
  assert.equal(t.expense, 2674);
  assert.equal(t.balance, 3326);
  const porCat = expenseByCategory(tx);
  assert.equal(porCat.reduce((s, c) => s + c.amount, 0), t.expense);
  const sim = simulateBudget(t.income, Object.fromEntries(porCat.map(c => [c.category, c.amount])));
  assert.equal(sim.totalExpenses, t.expense);
});

ok('simulateBudget: sobra, % guardada e projeção de 12 meses', () => {
  const s = simulateBudget(5000, { food: 800, transport: 300, home: 1200, leisure: 200, other: 100 });
  assert.equal(s.totalExpenses, 2600);
  assert.equal(s.leftover, 2400);
  assert.equal(s.leftoverPct, 48);
  assert.equal(s.yearly, 28800);
});

ok('simulateBudget: sem renda a % guardada é zero e a sobra fica negativa', () => {
  const s = simulateBudget(0, { food: 100 });
  assert.equal(s.leftover, -100);
  assert.equal(s.leftoverPct, 0);
  assert.equal(s.yearly, -1200);
});

ok('projectMonthEnd: projeta o fim do mês pelo ritmo dos dias passados', () => {
  assert.equal(projectMonthEnd(1000, 10, 30), 3000);
  assert.equal(projectMonthEnd(450, 15, 30), 900);
});

ok('projectMonthEnd: no dia 1 não há ritmo — devolve o gasto atual', () => {
  assert.equal(projectMonthEnd(200, 1, 31), 200);
  assert.equal(projectMonthEnd(0, 10, 30), 0);
});

ok('rotuloPlano: "(demo)" só aparece no modo demonstração', () => {
  assert.equal(rotuloPlano('free', true), 'Pro (demo)');
  assert.equal(rotuloPlano('pro', true), 'Pro (demo)');
});

ok('rotuloPlano: conta real com Pro mostra só "Pro", sem "(demo)"', () => {
  assert.equal(rotuloPlano('pro', false), 'Pro');
  assert.equal(rotuloPlano('free', false), 'Gratuito');
});

ok('parseValorDigitado: transitório R$ 100,000 vale 1000, nunca 100 (5.2)', () => {
  assert.equal(parseValorDigitado('R$ 100,000'), 1000);
  assert.equal(parseValorDigitado('R$ 10,000'), 100);
  assert.equal(parseValorDigitado('R$ 100,00'), 100);
  assert.equal(mascararValorReais('R$ 100,000'), 'R$ 1.000');
  assert.equal(parseValorDigitado(mascararValorReais('R$ 100,000')), 1000);
});

ok('forecastMonth: usa ano+mês exatos e não zera mês com saídas (5.2)', () => {
  const tx = [
    { amount: -180, date: '2026-11-06', category: 'transport' },
    { amount: -620, date: '2026-12-03', category: 'food' },
    { amount: -999, date: '2025-11-03', category: 'food' },
    { amount: 5200, date: '2026-11-01', category: 'salary' },
  ];
  const nov = forecastMonth(tx, new Date(2026, 10, 30));
  assert.equal(nov.spent, 180);
  assert.equal(nov.income, 5200);
});

ok('attentionItems: segue o mês selecionado, sem vencimento de hoje em mês passado (5.2)', () => {
  const items = attentionItems({
    transactions: [
      { desc: 'Mercado', amount: -860, date: '2026-12-03', category: 'food' },
      { desc: 'Uber', amount: -180, date: '2026-11-06', category: 'transport' },
    ],
    goals: [{ category: 'food', limit: 1000, month: '2026-12' }],
    recurring: [{ desc: 'Internet', amount: 99, day: 14, active: true }],
    month: '2026-11',
    now: new Date(2026, 11, 13),
    categoryLabels: { food: 'Alimentação' },
  });
  assert.equal(items.some(i => i.type === 'due'), false);
  assert.equal(items.some(i => i.type === 'goal'), false);
});

ok('simulateBudget: categorias da demo somam exatamente as saídas, sem diferença de R$ 6 (5.2)', () => {
  const gastos = { food: 860, transport: 180, home: 1360, leisure: 55, health: 219 };
  const s = simulateBudget(6000, gastos);
  assert.equal(s.totalExpenses, 2674);
  assert.equal(s.leftover, 3326);
});

console.log(`\n${pass} passaram, ${fail} falharam (total, incluindo os testes novos).`);
if (fail > 0) process.exit(1);

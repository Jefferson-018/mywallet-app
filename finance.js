// finance.js — funções puras (sem DOM, sem Firebase). Usadas pelo app e pelos testes.
// MyWallet 2.0 — Fases 1 a 4.
export function calcTotals(transactions) {
  let income = 0, expense = 0;
  for (const t of transactions || []) {
    const v = Number(t.amount) || 0;
    if (v > 0) income += v; else expense += v;
  }
  return { income, expense: Math.abs(expense), balance: income + expense };
}

export function monthKeyOf(dateStr) { return (dateStr || '').slice(0, 7); }

export function groupByMonth(transactions) {
  const map = new Map();
  for (const t of transactions || []) {
    const m = monthKeyOf(t.date);
    if (!m) continue;
    if (!map.has(m)) map.set(m, { month: m, income: 0, expense: 0 });
    const g = map.get(m);
    const v = Number(t.amount) || 0;
    if (v > 0) g.income += v; else g.expense += Math.abs(v);
  }
  return [...map.values()]
    .sort((a, b) => a.month.localeCompare(b.month))
    .map(g => ({ ...g, balance: g.income - g.expense }));
}

export function compareLastTwo(groups) {
  if (!groups || groups.length < 2) return null;
  const prev = groups[groups.length - 2];
  const cur = groups[groups.length - 1];
  const pct = (c, p) => (p === 0 ? null : ((c - p) / p) * 100);
  return {
    prev, cur,
    incomeDelta: pct(cur.income, prev.income),
    expenseDelta: pct(cur.expense, prev.expense),
    balanceDelta: cur.balance - prev.balance,
  };
}

export function goalProgress(spent, limit) {
  const l = Number(limit) || 0;
  const s = Math.abs(Number(spent) || 0);
  if (l <= 0) return { pct: 0, remaining: 0, over: s > 0 };
  return { pct: Math.min(100, Math.round((s / l) * 100)), remaining: Math.max(0, l - s), over: s > l };
}

export function clampDay(day, year, monthIndex0) {
  const last = new Date(year, monthIndex0 + 1, 0).getDate();
  return Math.min(Math.max(1, Number(day) || 1), last);
}

export function dueDateForMonth(day, year, monthIndex0) {
  return new Date(year, monthIndex0, clampDay(day, year, monthIndex0));
}

export function daysUntil(target, from = new Date()) {
  const a = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const b = new Date(target.getFullYear(), target.getMonth(), target.getDate());
  return Math.round((b - a) / 86400000);
}

export function filterTransactions(transactions, { search = '', category = '' } = {}) {
  const q = (search || '').trim().toLowerCase();
  return (transactions || []).filter(t => {
    if (category && t.category !== category) return false;
    if (q && !String(t.desc || '').toLowerCase().includes(q)) return false;
    return true;
  });
}

export function formatBRL(v) {
  return (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

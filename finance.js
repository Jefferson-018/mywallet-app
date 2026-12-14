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

export const CATEGORY_COLORS = ['#A8C93A', '#3DDC97', '#FF5C5C', '#F5B544', '#4CC9F0', '#FF8A5C', '#8A919C', '#0E9F6E', '#E5484D', '#2DD4BF', '#FACC15'];

// Gasto por categoria (só saídas), ordenado do maior para o menor.
// Usado pelo gráfico "Por Categoria", que antes mostrava só Entradas x Saídas.
export function expenseByCategory(transactions) {
  const byCat = {};
  for (const t of transactions || []) {
    if (Number(t.amount) >= 0) continue;
    const cat = t.category || 'other';
    byCat[cat] = (byCat[cat] || 0) + Math.abs(Number(t.amount) || 0);
  }
  const total = Object.values(byCat).reduce((a, v) => a + v, 0);
  return Object.entries(byCat)
    .sort((a, b) => b[1] - a[1])
    .map(([category, amount]) => ({ category, amount, pct: total > 0 ? (amount / total) * 100 : 0 }));
}

export function prevMonthKey(monthKey) {
  const m = String(monthKey || '').match(/^(\d{4})-(\d{2})$/);
  if (!m) return '';
  const d = new Date(Number(m[1]), Number(m[2]) - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

// Comparativo ancorado no mês selecionado (e não nos 2 últimos meses com
// dados). Se o mês selecionado ou o anterior não tiver lançamentos, usa zeros.
export function compareForMonth(groups, monthKey) {
  const zero = (month) => ({ month, income: 0, expense: 0, balance: 0 });
  const list = groups || [];
  const cur = list.find(g => g.month === monthKey) || zero(monthKey);
  const prev = list.find(g => g.month === prevMonthKey(monthKey)) || zero(prevMonthKey(monthKey));
  const pct = (c, p) => (p === 0 ? null : ((c - p) / p) * 100);
  return {
    prev, cur,
    incomeDelta: pct(cur.income, prev.income),
    expenseDelta: pct(cur.expense, prev.expense),
    balanceDelta: cur.balance - prev.balance,
  };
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

// ================= Pacote interativo 4.1 =================
// Configurador de metas de sonho e simulador de gastos. Tudo puro
// (sem DOM, sem Firebase): só calcula sobre os valores informados.

export function planDream(target, saved = 0, months = 12) {
  const t = Math.max(0, Number(target) || 0);
  const s = Math.max(0, Number(saved) || 0);
  const m = Math.max(0, Math.floor(Number(months) || 0));
  const remaining = Math.max(0, Math.round((t - s) * 100) / 100);
  // "Já alcançada" só existe com alvo maior que zero e guardado >= alvo:
  // antes, alvo 0 e guardado 0 davam remaining 0 e a meta aparecia como
  // alcançada — e com os valores lidos errado pela máscara antiga o plano
  // também marcava alcançada sem estar.
  if (t > 0 && s >= t) return { target: t, saved: s, remaining: 0, months: m, monthly: 0, weekly: 0, reached: true, finishLabel: 'já alcançada' };
  if (t <= 0) return { target: t, saved: s, remaining: 0, months: m, monthly: 0, weekly: 0, reached: false, finishLabel: null };
  if (m <= 0) return { target: t, saved: s, remaining, months: m, monthly: 0, weekly: 0, reached: false, finishLabel: null };
  const monthly = Math.round((remaining / m) * 100) / 100;
  const weekly = Math.round((monthly * 12 / 52) * 100) / 100;
  const finish = new Date();
  finish.setMonth(finish.getMonth() + m);
  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  return { target: t, saved: s, remaining, months: m, monthly, weekly, reached: false, finishLabel: `${MESES[finish.getMonth()]} ${finish.getFullYear()}` };
}

export function simulateBudget(income, expenses = {}) {
  const inc = Math.max(0, Number(income) || 0);
  const cats = {};
  let totalExpenses = 0;
  for (const [k, v] of Object.entries(expenses || {})) {
    const n = Math.max(0, Number(v) || 0);
    cats[k] = Math.round(n * 100) / 100;
    totalExpenses += n;
  }
  totalExpenses = Math.round(totalExpenses * 100) / 100;
  const leftover = Math.round((inc - totalExpenses) * 100) / 100;
  const leftoverPct = inc > 0 ? Math.round((leftover / inc) * 1000) / 10 : 0;
  return { income: inc, expenses: cats, totalExpenses, leftover, leftoverPct, yearly: Math.round(leftover * 12 * 100) / 100 };
}

// Lê o valor de um campo em reais (4.4): "50" vale R$ 50,00 — não R$ 0,50.
// A leitura antiga tratava os dígitos como centavos ("50" -> 0,5) e a
// máscara de digitação reformatava o próprio "R$ 5,00" a cada tecla, então
// o dígito seguinte sumia ("50" virava R$ 5,00, "1000" virava R$ 1,00).
// Agora tudo é lido em reais: "R$ 1.000,00" -> 1000, "50" -> 50,
// "R$ 0,50" -> 0,5. O valor transitório "R$ 100,000" (máscara antiga)
// não existe mais: a máscara nova nunca produz isso.
export function parseValorDigitado(raw) {
  if (raw == null) return 0;
  if (typeof raw === 'number') return Math.max(0, raw);
  let s = String(raw).replace(/R\$\s*/g, '').trim().replace(/\s/g, '');
  if (!s) return 0;
  if (s.includes(',')) {
    const [i, c = ''] = s.split(',');
    const centavosDigitados = c.replace(/\D/g, '');
    // 5.2: valor transitório com 3+ casas depois da vírgula ("R$ 100,000",
    // ao digitar o 0 seguinte sobre "R$ 100,00") é a sequência de dígitos
    // em centavos: 100000 centavos = R$ 1.000,00 — nunca R$ 100,00 (10x
    // menor). Com 1-2 casas, vale a leitura normal em reais.
    if (centavosDigitados.length > 2) {
      const digitos = ((i || '').replace(/\D/g, '') + centavosDigitados).replace(/^0+(?=\d)/, '');
      return Math.round((Number(digitos) || 0)) / 100;
    }
    const inteiro = Number((i || '0').replace(/\./g, '')) || 0;
    const centavos = Number((centavosDigitados + '00').slice(0, 2)) || 0;
    return Math.round((inteiro + centavos / 100) * 100) / 100;
  }
  return Number(s.replace(/\./g, '').replace(/\D/g, '')) || 0;
}

// Formata o que o usuário está digitando, sem inventar centavos (4.4):
// enquanto digita, "5" vira "R$ 5" e "50" vira "R$ 50" — sem o ",00"
// grudado, que fazia o dígito seguinte sumir ao reformar o próprio
// valor. Se digitar "," os centavos seguem o que foi digitado
// ("50,9" -> "R$ 50,9"; o ",90" completo só aparece ao sair do campo).
// Ponto com 1-2 dígitos no fim ("50.90") vale como decimal, como antes;
// ponto de milhar ("1.000") continua sendo milhar.
export function mascararValorReais(raw) {
  if (raw == null) return '';
  let s = String(raw).replace(/R\$\s*/g, '').trim();
  if (!s) return '';
  if (!s.includes(',') && /\.\d{1,2}$/.test(s)) s = s.replace(/\.(\d{1,2})$/, ',$1');
  if (s.includes(',')) {
    const [i, c = ''] = s.split(',');
    const centavosDigitados = c.replace(/\D/g, '');
    // 5.2: "R$ 100,000" (transitório) reformata para "R$ 1.000", sem
    // cortar o último dígito e salvar 10x menos.
    if (centavosDigitados.length > 2) {
      const valor = parseValorDigitado(s);
      const inteiro = Math.trunc(valor);
      const centavos = Math.round((valor - inteiro) * 100);
      return 'R$ ' + inteiro.toLocaleString('pt-BR') + (centavos ? ',' + String(centavos).padStart(2, '0') : '');
    }
    const digitos = (i || '').replace(/\D/g, '').replace(/^0+(?=\d)/, '');
    const inteiro = digitos === '' ? '0' : digitos;
    const centavos = centavosDigitados.slice(0, 2);
    return 'R$ ' + Number(inteiro).toLocaleString('pt-BR') + (centavos ? ',' + centavos : ',');
  }
  const digitos = s.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  if (!digitos) return '';
  return 'R$ ' + Number(digitos).toLocaleString('pt-BR');
}

// ================= Pacotes 1-3 + camada local =================
// Tudo aqui é puro (sem DOM, sem Firebase) e testável. Nenhuma função aqui
// conecta em banco, Open Finance ou API externa: só calcula sobre os dados
// que o usuário já lançou manualmente ou importou por CSV.

export const CATEGORY_KEYWORDS = {
  food: ['mercado', 'supermercado', 'padaria', 'ifood', 'rappi', 'delivery', 'restaurante', 'lanche', 'pizza', 'açougue', 'hortifruti', 'feira'],
  transport: ['uber', '99', 'combustivel', 'gasolina', 'posto', 'pedagio', 'estacionamento', 'onibus', 'metro', 'passagem'],
  home: ['aluguel', 'condominio', 'energia', 'luz', 'agua', 'internet', 'telefone', 'faxina'],
  education: ['escola', 'faculdade', 'curso', 'livro', 'material escolar'],
  leisure: ['cinema', 'netflix', 'spotify', 'streaming', 'show', 'festa', 'bar', 'jogo', 'game'],
  health: ['farmacia', 'remedio', 'medico', 'dentista', 'plano de saude', 'academia', 'exame'],
  invest: ['investimento', 'aplicacao', 'corretora', 'tesouro', 'cdb', 'poupanca'],
  shopping: ['roupa', 'calcado', 'loja', 'shopee', 'mercado livre', 'amazon', 'eletro'],
  salary: ['salario', 'pagamento', 'holerite', 'salário'],
  freelance: ['freelance', 'freela', 'projeto', 'servico', 'serviço'],
};

export function autoCategorize(desc) {
  const d = (desc || '').toLowerCase();
  for (const [cat, words] of Object.entries(CATEGORY_KEYWORDS)) {
    if (words.some(w => d.includes(w))) return cat;
  }
  return 'other';
}

export function parseAmountBR(raw) {
  if (raw == null) return null;
  if (typeof raw === 'number') return raw;
  let s = String(raw).trim().replace(/R\$\s*/g, '').replace(/\s/g, '');
  if (!s) return null;
  const neg = s.startsWith('(') && s.endsWith(')') || s.startsWith('-');
  s = s.replace(/[()\-]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const v = Number(s);
  if (Number.isNaN(v)) return null;
  return neg ? -Math.abs(v) : v;
}

export function parseDateBR(raw) {
  if (!raw) return null;
  const s = String(raw).trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return null;
}

function splitCsvLine(line, sep) {
  const out = [];
  let cur = '', inQ = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') { inQ = !inQ; continue; }
    if (c === sep && !inQ) { out.push(cur); cur = ''; continue; }
    cur += c;
  }
  out.push(cur);
  return out.map(x => x.trim());
}

// Extrato CSV: aceita ; ou , como separador, colunas data, descrição e valor
// (em qualquer ordem, com cabeçalho ou não). Linhas inválidas vão para errors.
export function parseCSV(text) {
  const rows = [], errors = [];
  const lines = String(text || '').split(/\r?\n/).filter(l => l.trim());
  if (!lines.length) return { rows, errors: ['Arquivo vazio.'] };
  const sep = (lines[0].match(/;/g) || []).length >= (lines[0].match(/,/g) || []).length ? ';' : ',';
  for (const line of lines) {
    const cols = splitCsvLine(line, sep);
    if (cols.length < 3) { errors.push('Linha ignorada (poucas colunas): ' + line.slice(0, 60)); continue; }
    const low = cols.map(c => c.toLowerCase());
    if (low.join(' ').includes('data') && low.join(' ').includes('scri')) continue; // cabeçalho
    // Acha a coluna de data (a que parseia) e a de valor (a que é número)
    let date = null, amount = null, desc = '';
    for (const c of cols) { const d = parseDateBR(c); if (d) { date = d; break; } }
    for (const c of cols) { const v = parseAmountBR(c); if (v !== null && /\d/.test(c)) { amount = v; break; } }
    desc = cols.find(c => c && parseDateBR(c) === null && parseAmountBR(c) === null) || cols[1] || '';
    if (!date || amount === null || !desc) { errors.push('Linha ignorada (sem data, valor ou descrição): ' + line.slice(0, 60)); continue; }
    rows.push({ date, desc, amount, category: autoCategorize(desc), source: 'csv' });
  }
  return { rows, errors };
}

export function importKey(t) {
  return `${t.date}|${(t.desc || '').trim().toLowerCase()}|${Number(t.amount) || 0}`;
}

export function dedupeImport(rows, existing) {
  const seen = new Set((existing || []).map(importKey));
  const toImport = [], duplicates = [];
  for (const r of rows || []) {
    const k = importKey(r);
    if (seen.has(k)) duplicates.push(r); else { seen.add(k); toImport.push(r); }
  }
  return { toImport, duplicates };
}

// Previsão de fim de mês: projeta a despesa pelo ritmo dos dias já passados.
export function forecastMonth(transactions, today = new Date()) {
  const y = today.getFullYear(), m = today.getMonth();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const daysElapsed = Math.max(1, today.getDate());
  // 5.2: ano+mês exatos — antes só o número do mês contava, então
  // novembro de um ano misturava com novembro de outro.
  const chaveMes = `${y}-${String(m + 1).padStart(2, '0')}`;
  const monthTx = (transactions || []).filter(t => t.date && String(t.date).startsWith(chaveMes));
  const t = calcTotals(monthTx);
  const projectedExpense = (t.expense / daysElapsed) * daysInMonth;
  return {
    income: t.income, spent: t.expense, daysElapsed, daysInMonth,
    projectedExpense: Math.round(projectedExpense * 100) / 100,
    projectedBalance: Math.round((t.income - projectedExpense) * 100) / 100,
    dailyAvg: Math.round((t.expense / daysElapsed) * 100) / 100,
  };
}

export function detectDuplicates(transactions) {
  const map = new Map();
  for (const t of transactions || []) {
    const k = `${(t.desc || '').trim().toLowerCase()}|${Math.abs(Number(t.amount) || 0)}`;
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(t);
  }
  return [...map.values()].filter(g => g.length > 1 && Math.abs(Number(g[0].amount) || 0) > 0)
    .map(g => ({ desc: g[0].desc, amount: Math.abs(Number(g[0].amount) || 0), count: g.length, items: g }));
}

// Gasto por categoria neste mês vs média dos meses anteriores.
export function categoryOutliers(groups) {
  if (!groups || groups.length < 2) return [];
  return [];
}

export function topInsights(transactions, groups) {
  const expenses = (transactions || []).filter(t => Number(t.amount) < 0);
  const biggest = expenses.length ? expenses.reduce((a, b) => Math.abs(b.amount) > Math.abs(a.amount) ? b : a) : null;
  const byCat = {};
  for (const t of expenses) byCat[t.category] = (byCat[t.category] || 0) + Math.abs(Number(t.amount) || 0);
  const biggestCategory = Object.entries(byCat).sort((a, b) => b[1] - a[1])[0] || null;
  let rising = null;
  if (groups && groups.length >= 2) {
    const prev = groups[groups.length - 2], cur = groups[groups.length - 1];
    if (prev.expense > 0) {
      const pct = ((cur.expense - prev.expense) / prev.expense) * 100;
      rising = { pct: Math.round(pct), prev: prev.expense, cur: cur.expense };
    }
  }
  return { biggest, biggestCategory, rising };
}

// "O que merece atenção": só regras sobre os dados do usuário, sem API externa.
export function attentionItems({ transactions = [], goals = [], recurring = [], month = '', now = new Date(), categoryLabels = {} } = {}) {
  const items = [];
  const monthTx = month ? transactions.filter(t => t.date && t.date.startsWith(month)) : transactions;
  for (const d of detectDuplicates(monthTx)) {
    items.push({ type: 'duplicate', title: 'Cobrança duplicada?', detail: `${d.desc} — ${formatBRL(d.amount)} apareceu ${d.count}x neste mês. Confira se não foi cobrada duas vezes.` });
  }
  for (const g of goals) {
    if (g.month && month && g.month !== month) continue;
    const spent = Math.abs(monthTx.filter(t => t.category === g.category && Number(t.amount) < 0).reduce((a, t) => a + Number(t.amount), 0));
    if (Number(g.limit) > 0 && spent > Number(g.limit)) {
      items.push({ type: 'goal', title: 'Meta estourada', detail: `Você gastou ${formatBRL(spent)} em ${categoryLabels[g.category] || g.category} e a meta era ${formatBRL(g.limit)}.` });
    }
  }
  // 5.2: vencimento "nos próximos 3 dias" só faz sentido no mês atual.
  // Num mês passado/futuro selecionado, a atenção segue aquele mês
  // (duplicatas e metas dele), sem importar vencimento de hoje.
  const mesAtual = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const vencimentosDoMes = !month || month === mesAtual;
  for (const r of (vencimentosDoMes ? recurring.filter(x => x.active !== false) : [])) {
    const due = dueDateForMonth(r.day, now.getFullYear(), now.getMonth());
    const d = daysUntil(due, now);
    if (d >= 0 && d <= 3) items.push({ type: 'due', title: 'Conta vencendo', detail: `${r.desc} ${d === 0 ? 'vence hoje' : 'vence em ' + d + ' dia(s)'} — ${formatBRL(r.amount)}.` });
  }
  return items;
}

export function addMonthsClamped(dateStr, n) {
  const [y, m, d] = (dateStr || '2000-01-01').split('-').map(Number);
  const target = new Date(y, m - 1 + n, 1);
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  const day = Math.min(d, last);
  return `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function patrimonyTotal(accounts, investments) {
  const acc = (accounts || []).reduce((a, x) => a + (Number(x.balance) || 0), 0);
  const inv = (investments || []).reduce((a, x) => a + (Number(x.amount) || 0), 0);
  return { accounts: acc, investments: inv, total: acc + inv };
}

export function budgetProgress(budget, spentByCategory) {
  if (!budget) return null;
  const totalSpent = Object.values(spentByCategory || {}).reduce((a, v) => a + v, 0);
  const perCat = {};
  for (const [cat, planned] of Object.entries(budget.perCategory || {})) {
    const spent = Number(spentByCategory[cat]) || 0;
    perCat[cat] = { planned: Number(planned) || 0, spent, remaining: (Number(planned) || 0) - spent, over: spent > (Number(planned) || 0) };
  }
  return { total: Number(budget.total) || 0, spent: totalSpent, remaining: (Number(budget.total) || 0) - totalSpent, perCat };
}

// Projeção de fim de mês pelo ritmo dos dias já passados (ideia do medidor
// de uso do Lucian UX/UI, 299-usage-meter): gasto até hoje ÷ dia atual ×
// dias no mês. No dia 1 ainda não há ritmo — devolve o gasto atual.
export function projectMonthEnd(spent, dayOfMonth, daysInMonth) {
  const s = Math.max(0, Number(spent) || 0);
  const n = Math.max(1, Number(daysInMonth) || 1);
  const d = Math.max(1, Math.min(Number(dayOfMonth) || 1, n));
  if (d <= 1) return s;
  return Math.round(((s / d) * n) * 100) / 100;
}

// Rótulo do selo de plano: o "(demo)" só aparece no modo demonstração.
// Uma conta real com plano Pro mostra só "Pro": antes, qualquer conta Pro
// mostrava "Pro (demo)" e parecia que o app estava na demo — uma conta
// real logada (com dados próprios) foi confundida com a demonstração.
export function rotuloPlano(plano, emDemo) {
  if (emDemo) return 'Pro (demo)';
  return plano === 'pro' ? 'Pro' : 'Gratuito';
}

const QA_SYNONYMS = [
  ['delivery', 'food'], ['ifood', 'food'], ['mercado', 'food'], ['aluguel', 'home'],
  ['uber', 'transport'], ['combustivel', 'transport'], ['gasolina', 'transport'],
  ['netflix', 'leisure'], ['spotify', 'leisure'], ['cinema', 'leisure'],
  ['farmacia', 'health'], ['roupa', 'shopping'], ['salario', 'salary'],
];

// Pergunta em linguagem natural, respondida só com os dados locais do usuário.
// Sem API externa: tudo é soma/filtro sobre as transações já carregadas.
export function answerQuestion(q, ctx = {}) {
  const s = (q || '').toLowerCase();
  const tx = ctx.transactions || [];
  const t = calcTotals(tx);
  const byDesc = (word) => tx.filter(x => (x.desc || '').toLowerCase().includes(word));
  const byCat = (cat) => tx.filter(x => x.category === cat);
  if (/(saldo|quanto tenho|quanto sobrou)/.test(s)) return `Seu saldo neste mês é ${formatBRL(t.balance)} — entradas ${formatBRL(t.income)} e saídas ${formatBRL(t.expense)}.`;
  if (/(quanto (ganhei|entrei|recebi))/.test(s)) return `Você recebeu ${formatBRL(t.income)} neste mês.`;
  if (/(maior gasto|gastei mais com|maior despesa)/.test(s)) {
    const ins = topInsights(tx, ctx.groups);
    if (ins.biggest) return `Seu maior gasto neste mês foi ${ins.biggest.desc}, ${formatBRL(Math.abs(ins.biggest.amount))} em ${ins.biggest.date}.`;
    return 'Ainda não há gastos neste mês.';
  }
  if (/quanto gastei/.test(s)) {
    for (const [word, cat] of QA_SYNONYMS) {
      if (s.includes(word)) {
        const list = byCat(cat).filter(x => Number(x.amount) < 0);
        const sum = list.reduce((a, x) => a + Math.abs(Number(x.amount) || 0), 0);
        if (sum > 0) return `Você gastou ${formatBRL(sum)} com ${word} neste mês, em ${list.length} lançamento(s).`;
      }
    }
    const words = s.replace(/quanto gastei com|quanto gastei|nesse mês|neste mês|\?/g, '').trim().split(/\s+/).filter(w => w.length > 2);
    for (const w of words) {
      const list = byDesc(w);
      if (list.length) {
        const sum = list.reduce((a, x) => a + Math.abs(Number(x.amount) || 0), 0);
        return `Você gastou ${formatBRL(sum)} com "${w}" neste mês, em ${list.length} lançamento(s).`;
      }
    }
    return `Você gastou ${formatBRL(t.expense)} neste mês. Pergunte, por exemplo: "quanto gastei com mercado esse mês?"`;
  }
  if (/(previs|fim do m|s|sobra no fim)/.test(s)) {
    const f = forecastMonth(tx, ctx.today || new Date());
    return `Pelo ritmo atual, você deve fechar o mês gastando cerca de ${formatBRL(f.projectedExpense)} e com saldo de ${formatBRL(f.projectedBalance)}.`;
  }
  if (/(meta|sonho)/.test(s) && ctx.dreams && ctx.dreams.length) {
    const d = ctx.dreams[0];
    const pct = d.target > 0 ? Math.round((Number(d.saved || 0) / Number(d.target)) * 100) : 0;
    return `Sua meta "${d.name}" está em ${pct}% — ${formatBRL(d.saved || 0)} de ${formatBRL(d.target)}.`;
  }
  return 'Posso responder com os seus dados deste mês. Tente: "quanto gastei com mercado esse mês?", "qual foi meu maior gasto?" ou "qual é meu saldo?".';
}

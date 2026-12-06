import { auth, db, provider, signInWithPopup, signOut, onAuthStateChanged, collection, addDoc, query, where, onSnapshot, deleteDoc, doc, updateDoc, setDoc, serverTimestamp, arrayUnion } from "./firebase.js";
import { calcTotals, groupByMonth, compareLastTwo, goalProgress, dueDateForMonth, daysUntil, filterTransactions, formatBRL } from "./finance.js";

// Registra o Plugin de Labels do Chart.js
Chart.register(ChartDataLabels);

const categoryConfig = {
    salary: { label: 'Receita', icon: 'banknote', color: 'text-green-600', bg: 'bg-green-100', type: 'income' },
    freelance: { label: 'Freelance', icon: 'laptop', color: 'text-emerald-600', bg: 'bg-emerald-100', type: 'income' },
    food: { label: 'Alimentação', icon: 'utensils', color: 'text-orange-600', bg: 'bg-orange-100', type: 'expense' },
    transport: { label: 'Transporte', icon: 'car', color: 'text-blue-600', bg: 'bg-blue-100', type: 'expense' },
    home: { label: 'Casa', icon: 'home', color: 'text-indigo-600', bg: 'bg-indigo-100', type: 'expense' },
    education: { label: 'Educação', icon: 'graduation-cap', color: 'text-cyan-600', bg: 'bg-cyan-100', type: 'expense' },
    leisure: { label: 'Lazer', icon: 'gamepad-2', color: 'text-purple-600', bg: 'bg-purple-100', type: 'expense' },
    health: { label: 'Saúde', icon: 'heart', color: 'text-red-600', bg: 'bg-red-100', type: 'expense' },
    invest: { label: 'Investimento', icon: 'trending-up', color: 'text-yellow-600', bg: 'bg-yellow-100', type: 'expense' },
    shopping: { label: 'Compras', icon: 'shopping-bag', color: 'text-pink-600', bg: 'bg-pink-100', type: 'expense' },
    other: { label: 'Outros', icon: 'package', color: 'text-gray-600', bg: 'bg-gray-100', type: 'expense' }
};

// CORES DOS BANCOS
const bankStyles = {
    nubank: { bg: 'bg-gradient-to-br from-purple-600 to-purple-800' },
    itau: { bg: 'bg-gradient-to-br from-orange-500 to-orange-600' },
    bb: { bg: 'bg-gradient-to-br from-yellow-400 to-yellow-600' },
    santander: { bg: 'bg-gradient-to-br from-red-600 to-red-800' },
    bradesco: { bg: 'bg-gradient-to-br from-red-600 to-red-700' },
    inter: { bg: 'bg-gradient-to-br from-orange-400 to-orange-500' },
    c6: { bg: 'bg-gradient-to-br from-gray-800 to-black' },
    blue: { bg: 'bg-gradient-to-br from-blue-500 to-blue-700' },
    green: { bg: 'bg-gradient-to-br from-emerald-500 to-emerald-700' }
};

// LOGOS DAS BANDEIRAS
const flagLogos = {
    visa: 'https://upload.wikimedia.org/wikipedia/commons/5/5e/Visa_Inc._logo.svg',
    master: 'https://upload.wikimedia.org/wikipedia/commons/2/2a/Mastercard-logo.svg',
    elo: 'https://upload.wikimedia.org/wikipedia/commons/1/16/Elo_logo.png', // Elo é .png, cuidado com fundo
    hiper: 'https://upload.wikimedia.org/wikipedia/commons/f/fa/Hipercard_logo.svg',
    amex: 'https://upload.wikimedia.org/wikipedia/commons/3/30/American_Express_logo.svg'
};

const loginScreen = document.getElementById('login-screen');
const appScreen = document.getElementById('app-screen');
const loadingScreen = document.getElementById('loading-screen');
const loginBtn = document.getElementById('login-btn');
const logoutBtn = document.getElementById('logout-btn');
const userNameDisplay = document.getElementById('user-name');
const form = document.getElementById('transaction-form');
const cardForm = document.getElementById('card-form');
const editCardForm = document.getElementById('edit-card-form');
const listElement = document.getElementById('transaction-list');
const cardsContainer = document.getElementById('cards-container');
const monthFilter = document.getElementById('month-filter');
const themeToggle = document.getElementById('theme-toggle');
const themeIcon = document.getElementById('theme-icon');
const sourceSelect = document.getElementById('transaction-source');

let donutChartInstance = null;
let lineChartInstance = null;
let currentUser = null;
let unsubscribeTrans = null;
let unsubscribeCards = null;
let allTransactions = []; 
let filteredTransactions = []; 
let allCards = [];
let allGoals = [];
let allRecurring = [];
let userProfile = { plan: 'free' };
let profileCreated = false;
let sharedWithMe = [];
let myShares = null;
let activeWalletUid = null;
let activeWalletReadOnly = false;
let unsubscribeGoals = null;
let unsubscribeRecurring = null;
let unsubscribeProfile = null;
let unsubscribeShares = null;
let unsubscribeMyShares = null;
let evolutionChartInstance = null;
let lastChartSig = '';
let monthlySig = '';

if(window.lucide) lucide.createIcons();
const dateInput = document.getElementById('date');
if(dateInput) dateInput.valueAsDate = new Date();

function updateThemeIcon(isDark) {
    themeIcon.setAttribute('data-lucide', isDark ? 'sun' : 'moon');
    if(window.lucide) lucide.createIcons();
}

const userTheme = localStorage.getItem('theme');
const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches;
if (userTheme === 'dark' || (!userTheme && systemTheme)) {
    document.documentElement.classList.add('dark');
    updateThemeIcon(true);
} else {
    updateThemeIcon(false);
}

if(themeToggle) {
    themeToggle.addEventListener('click', () => {
        const isDark = document.documentElement.classList.toggle('dark');
        localStorage.setItem('theme', isDark ? 'dark' : 'light');
        updateThemeIcon(isDark);
        if(donutChartInstance) renderCharts(filteredTransactions);
    });
}

function toggleLoading(show) {
    if(show) loadingScreen.classList.remove('opacity-0', 'pointer-events-none');
    else { loadingScreen.classList.add('opacity-0', 'pointer-events-none'); setTimeout(() => loadingScreen.style.display = 'none', 500); }
}

window.formatarMoedaInput = (input) => {
    let value = input.value.replace(/\D/g, "");
    value = (Number(value) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    input.value = value;
}

function limparValorMoeda(valorString) {
    if (!valorString) return 0;
    if (typeof valorString === 'number') return valorString;
    return Number(valorString.replace(/\./g, '').replace(',', '.').replace('R$', '').trim());
}

function popularSeletorMeses() {
    if(!monthFilter) return;
    monthFilter.innerHTML = ''; 
    const hoje = new Date();
    const dataInicio = new Date(hoje.getFullYear() - 1, hoje.getMonth(), 1);
    const nomesMeses = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
    for (let i = 0; i < 25; i++) {
        const d = new Date(dataInicio.getFullYear(), dataInicio.getMonth() + i, 1);
        const valor = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const texto = `${nomesMeses[d.getMonth()]} ${d.getFullYear()}`;
        const option = document.createElement('option');
        option.value = valor;
        option.text = texto;
        const mesAtualStr = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;
        if (valor === mesAtualStr) option.selected = true;
        monthFilter.appendChild(option);
    }
    monthFilter.addEventListener('change', aplicarFiltro);
}
popularSeletorMeses();

// --- AUTH ---
// Login com Google não funciona dentro do navegador interno do Instagram /
// Facebook (WKWebView com storage particionado): o popup do Firebase perde o
// sessionStorage e o Firebase devolve "missing initial state". Por isso não
// usamos signInWithRedirect como padrão — ele falha no mesmo ambiente. Em
// vez disso, detectamos o navegador interno e avisamos na tela de login.
const APP_URL = 'https://mywallet-app-chi.vercel.app/';
const INAPP_MESSAGE = 'O login com Google não funciona dentro do Instagram ou do Facebook. Abra o MyWallet no Safari ou no Chrome e faça o login por lá. Toque nos três pontinhos (···) no canto superior direito e depois em “Abrir no Safari”.';
function isInAppBrowser() {
    const ua = navigator.userAgent || '';
    return /instagram|fbav|fban|facebook|fb_iab|fbios/i.test(ua);
}
function showLoginError(msg) {
    const box = document.getElementById('login-error');
    const text = document.getElementById('login-error-text');
    if (!box || !text) { alert(msg); return; }
    text.textContent = msg;
    box.classList.remove('hidden');
}
function showInAppWarning() {
    document.getElementById('inapp-warning')?.classList.remove('hidden');
}
if (isInAppBrowser()) showInAppWarning();
document.getElementById('copy-link-btn')?.addEventListener('click', async () => {
    try {
        await navigator.clipboard.writeText(APP_URL);
    } catch (e) {
        const input = document.createElement('input');
        input.value = APP_URL;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        input.remove();
    }
    document.getElementById('copy-feedback')?.classList.remove('hidden');
});
loginBtn.addEventListener('click', async () => {
    if (isInAppBrowser()) {
        showInAppWarning();
        showLoginError(INAPP_MESSAGE);
        return;
    }
    try {
        await signInWithPopup(auth, provider);
    } catch (e) {
        console.error(e);
        const code = e && e.code ? String(e.code) : '';
        if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
            showLoginError('O navegador bloqueou a janela do Google. Permita pop-ups para este site e toque novamente em “Entrar com Google”. Se estiver dentro do Instagram ou do Facebook, abra o MyWallet no Safari ou no Chrome.');
        } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
            showLoginError('A janela do Google foi fechada antes de terminar o login. Toque novamente em “Entrar com Google”.');
        } else if (code === 'auth/unauthorized-domain' || /missing initial state/i.test(e && e.message ? e.message : '')) {
            showLoginError(INAPP_MESSAGE);
        } else {
            showLoginError('Não foi possível entrar com o Google. Verifique sua conexão e tente novamente. Se estiver dentro do Instagram ou do Facebook, abra o MyWallet no Safari ou no Chrome.');
        }
    }
});
logoutBtn.addEventListener('click', () => { toggleLoading(true); signOut(auth); });

onAuthStateChanged(auth, (user) => {
    if (user) {
        currentUser = user;
        loginScreen.classList.add('hidden');
        loginScreen.classList.remove('flex');
        appScreen.classList.remove('hidden');
        userNameDisplay.textContent = user.displayName;
        activeWalletUid = user.uid;
        activeWalletReadOnly = false;
        document.getElementById('shared-banner')?.classList.add('hidden');
        carregarDados(user.uid);
        carregarCartoes(user.uid);
        carregarMetas(user.uid);
        carregarRecorrentes(user.uid);
        carregarPerfil(user.uid);
        carregarCompartilhamentos(user);
    } else {
        currentUser = null;
        toggleLoading(false);
        loginScreen.classList.remove('hidden');
        loginScreen.classList.add('flex');
        appScreen.classList.add('hidden');
        if (unsubscribeTrans) unsubscribeTrans();
        if (unsubscribeCards) unsubscribeCards();
        if (unsubscribeGoals) unsubscribeGoals();
        if (unsubscribeRecurring) unsubscribeRecurring();
        if (unsubscribeProfile) unsubscribeProfile();
        if (unsubscribeShares) unsubscribeShares();
        if (unsubscribeMyShares) unsubscribeMyShares();
        listElement.innerHTML = '';
        cardsContainer.innerHTML = '';
        renderValues([]);
    }
});

// --- SALVAR TRANSAÇÃO ---
form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentUser) return;
    const desc = document.getElementById('desc').value;
    const amountVal = limparValorMoeda(document.getElementById('amount').value);
    if(amountVal <= 0) return alert("Valor inválido");
    const dateVal = document.getElementById('date').value;
    const category = document.getElementById('category').value;
    const paymentSource = document.getElementById('transaction-source').value;
    const type = categoryConfig[category].type;
    const finalAmount = type === 'expense' ? -Math.abs(amountVal) : Math.abs(amountVal);

    try {
        await addDoc(collection(db, "transactions"), { 
            uid: currentUser.uid, 
            desc: desc, 
            amount: finalAmount, 
            date: dateVal, 
            category: category, 
            source: paymentSource, 
            createdAt: new Date() 
        });

        if (type === 'expense' && paymentSource !== 'wallet') {
            const card = allCards.find(c => c.id === paymentSource);
            if (card) {
                const novaFatura = (card.bill || 0) + Math.abs(amountVal);
                await updateDoc(doc(db, "cards", paymentSource), { bill: novaFatura });
                showToast(`Fatura do ${card.name} atualizada!`);
            }
        }

        showToast("Salvo!");
        if(monthFilter && dateVal && monthFilter.value !== dateVal.slice(0, 7)) {
            monthFilter.value = dateVal.slice(0, 7);
            aplicarFiltro();
        }
        form.reset();
        document.getElementById('date').valueAsDate = new Date();
    } catch (e) { alert("Erro ao salvar"); console.error(e); }
});

// --- FUNÇÕES DE CARTÃO ---
window.abrirModalCartao = () => document.getElementById('card-modal').classList.remove('hidden');
window.fecharModalCartao = () => document.getElementById('card-modal').classList.add('hidden');

window.prepararEdicaoCartao = (id) => {
    const card = allCards.find(c => c.id === id);
    if (!card) return;
    document.getElementById('edit-card-modal').classList.remove('hidden');
    document.getElementById('edit-card-id').value = id;
    document.getElementById('edit-card-name').value = card.name;
    document.getElementById('edit-card-bill').value = (card.bill || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
window.fecharModalEdicaoCartao = () => document.getElementById('edit-card-modal').classList.add('hidden');

// Salvar NOVO cartão
cardForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if(!currentUser) return;
    const bank = document.getElementById('card-bank').value;
    const flag = document.getElementById('card-flag').value; // NOVA CAPTURA
    const name = document.getElementById('card-name').value;
    const last4 = document.getElementById('card-last4').value;
    const bill = limparValorMoeda(document.getElementById('card-bill').value);
    try {
        await addDoc(collection(db, "cards"), { uid: currentUser.uid, bank, flag, name, last4, bill, createdAt: new Date() });
        showToast("Cartão Criado!");
        fecharModalCartao();
        cardForm.reset();
    } catch(e) { alert("Erro"); }
});

editCardForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('edit-card-id').value;
    const name = document.getElementById('edit-card-name').value;
    const bill = limparValorMoeda(document.getElementById('edit-card-bill').value);
    try {
        await updateDoc(doc(db, "cards", id), { name, bill });
        showToast("Cartão Atualizado!");
        fecharModalEdicaoCartao();
    } catch(e) { alert("Erro ao editar cartão"); }
});

// --- CARREGAR DADOS ---
function carregarDados(uid) {
    const q = query(collection(db, "transactions"), where("uid", "==", uid));
    unsubscribeTrans = onSnapshot(q, (snapshot) => {
        const transactions = [];
        snapshot.forEach(doc => { 
            const data = doc.data();
            let dataCorrigida = data.date;
            try { if(data.date && data.date.seconds) dataCorrigida = new Date(data.date.seconds * 1000).toISOString().split('T')[0]; } catch(e) {}
            transactions.push({ id: doc.id, ...data, date: dataCorrigida }); 
        });
        transactions.sort((a, b) => new Date(b.date) - new Date(a.date));
        allTransactions = transactions;
        aplicarFiltro();
        toggleLoading(false);
    });
}

function carregarCartoes(uid) {
    const q = query(collection(db, "cards"), where("uid", "==", uid));
    unsubscribeCards = onSnapshot(q, (snapshot) => {
        allCards = [];
        snapshot.forEach(doc => allCards.push({ id: doc.id, ...doc.data() }));
        renderCards(allCards);
        popularSelectCartoes(allCards);
    });
}

function popularSelectCartoes(cards) {
    const defaultOption = '<option value="wallet">Carteira / Conta Corrente</option>';
    let options = defaultOption;
    cards.forEach(card => {
        options += `<option value="${card.id}">Cartão ${card.name} (Final ${card.last4})</option>`;
    });
    sourceSelect.innerHTML = options;
}

function renderCards(cards) {
    cardsContainer.innerHTML = '';
    cards.forEach(card => {
        const style = bankStyles[card.bank] || bankStyles['blue'];
        // Lógica da Bandeira: Se não tiver (cartão antigo), usa Visa como padrão
        const flagUrl = flagLogos[card.flag] || flagLogos['visa']; 
        
        const cardHtml = `
            <div class="min-w-[280px] h-44 ${style.bg} rounded-2xl p-5 text-white shadow-lg flex flex-col justify-between relative overflow-hidden group hover:scale-105 transition duration-300">
                <div class="absolute -right-6 -top-6 w-24 h-24 rounded-full bg-white opacity-10"></div>
                <div class="flex justify-between items-start z-10">
                    <span class="font-bold tracking-wider">${card.name}</span>
                    <div class="flex gap-2">
                        <button onclick="prepararEdicaoCartao('${card.id}')" aria-label="Editar" class="opacity-50 hover:opacity-100 transition cursor-pointer"><i data-lucide="pencil" class="w-4 h-4 text-white"></i></button>
                        <i data-lucide="nfc" class="w-6 h-6 opacity-70"></i>
                    </div>
                </div>
                <div class="z-10">
                    <p class="text-xs text-white/80 mb-1">Fatura Atual</p>
                    <p class="text-2xl font-bold">${(card.bill || 0).toLocaleString('pt-BR', {style:'currency', currency:'BRL'})}</p>
                </div>
                <div class="flex justify-between items-end z-10">
                    <p class="text-sm tracking-widest">**** ${card.last4}</p>
                    <div class="flex items-center gap-2">
                        <button onclick="deletarCartao('${card.id}')" aria-label="Excluir" class="opacity-50 hover:opacity-100 transition cursor-pointer"><i data-lucide="trash" class="w-4 h-4 text-white"></i></button>
                        <img src="${flagUrl}" class="h-8 bg-white/20 rounded px-1" alt="Bandeira Cartão">
                    </div>
                </div>
            </div>
        `;
        cardsContainer.innerHTML += cardHtml;
    });

    const addBtnHtml = `
        <button onclick="abrirModalCartao()" class="min-w-[100px] h-44 bg-gray-100 dark:bg-gray-800 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-2xl flex flex-col items-center justify-center text-gray-400 cursor-pointer hover:bg-gray-200 dark:hover:bg-gray-700 transition" aria-label="Adicionar Cartão">
            <i data-lucide="plus" class="w-8 h-8 mb-2"></i>
            <span class="text-xs font-medium">Novo</span>
        </button>
    `;
    if (!activeWalletReadOnly) cardsContainer.innerHTML += addBtnHtml;
    if(window.lucide) lucide.createIcons();
}

window.deletarItem = async (id) => { if(confirm("Apagar?")) await deleteDoc(doc(db, "transactions", id)); }
window.deletarCartao = async (id) => { if(confirm("Remover este cartão?")) await deleteDoc(doc(db, "cards", id)); }

window.prepararEdicao = (id) => { 
    const t = allTransactions.find(item => item.id === id);
    if (!t) return;
    document.getElementById('edit-modal').classList.remove('hidden');
    document.getElementById('edit-id').value = id;
    document.getElementById('edit-desc').value = t.desc;
    document.getElementById('edit-amount').value = Math.abs(t.amount).toLocaleString("pt-BR", { minimumFractionDigits: 2 });
    document.getElementById('edit-date').value = t.date;
    document.getElementById('edit-category').value = t.category || 'other';
}
window.fecharModal = () => document.getElementById('edit-modal').classList.add('hidden');

document.getElementById('edit-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('edit-id').value;
    const desc = document.getElementById('edit-desc').value;
    const amountVal = limparValorMoeda(document.getElementById('edit-amount').value);
    const dateVal = document.getElementById('edit-date').value;
    
    const original = allTransactions.find(t => t.id === id);
    const categoryVal = document.getElementById('edit-category').value;
    const isExpense = original && original.amount < 0;
    const finalAmount = isExpense ? -Math.abs(amountVal) : Math.abs(amountVal);
    
    try { await updateDoc(doc(db, "transactions", id), { desc: desc, amount: finalAmount, date: dateVal, category: categoryVal }); showToast("Editado!"); fecharModal(); } catch (e) { alert("Erro"); }
});

window.exportarCSV = () => {
    if(!filteredTransactions.length) return showToast("Nada para exportar!");
    let csv = "\uFEFFData;Descrição;Valor;Categoria;Pagamento\n";
    filteredTransactions.forEach(t => {
        let fonte = "Carteira";
        if(t.source && t.source !== 'wallet') {
            const card = allCards.find(c => c.id === t.source);
            fonte = card ? `Cartão ${card.name}` : "Cartão (Removido)";
        }
        csv += `${formatarData(t.date)};${t.desc};${t.amount.toLocaleString('pt-BR')};${categoryConfig[t.category]?.label || t.category};${fonte}\n`;
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    link.download = "extrato.csv";
    link.click();
}

function aplicarFiltro() {
    const mesSelecionado = monthFilter.value;
    let base;
    if (!mesSelecionado) { base = allTransactions; }
    else { base = allTransactions.filter(t => t.date && t.date.startsWith(mesSelecionado)); }
    const searchVal = document.getElementById('search-input')?.value || '';
    const catVal = document.getElementById('category-filter')?.value || '';
    filteredTransactions = filterTransactions(base, { search: searchVal, category: catVal });
    renderList(filteredTransactions);
    renderValues(filteredTransactions);
    renderCharts(filteredTransactions);
    renderMetas();
    renderLembretes();
    renderMonthlySections();
}

function renderCharts(transactions) {
    const chartSig = (transactions || []).map(t => t.id + ':' + t.amount).join(',') + '|' + (document.documentElement.classList.contains('dark') ? 'dark' : 'light');
    if (chartSig === lastChartSig) return;
    lastChartSig = chartSig;
    const isDark = document.documentElement.classList.contains('dark');
    const textColor = isDark ? '#e5e7eb' : '#374151';
    const gridColor = isDark ? '#374151' : '#e5e7eb';

    const ctxDonut = document.getElementById('expenseChart');
    const income = transactions.filter(t => t.amount > 0).reduce((acc, t) => acc + t.amount, 0);
    const expense = Math.abs(transactions.filter(t => t.amount < 0).reduce((acc, t) => acc + t.amount, 0));
    
    if (donutChartInstance) donutChartInstance.destroy();
    if (income === 0 && expense === 0) {
        document.getElementById('no-data-msg').classList.remove('hidden');
        ctxDonut.style.display = 'none';
    } else {
        document.getElementById('no-data-msg').classList.add('hidden');
        ctxDonut.style.display = 'block';
        donutChartInstance = new Chart(ctxDonut, {
            type: 'doughnut',
            data: { labels: ['Entradas', 'Saídas'], datasets: [{ data: [income, expense], backgroundColor: ['#10b981', '#ef4444'], borderWidth: 0, hoverOffset: 4 }] },
            options: { 
                responsive: true, 
                maintainAspectRatio: false, 
                plugins: { 
                    legend: { position: 'bottom', labels: { color: textColor } },
                    // NOVA CONFIGURAÇÃO DO PLUGIN DE DATALABELS
                    datalabels: {
                        color: '#fff',
                        font: { weight: 'bold' },
                        formatter: (value, ctx) => {
                            if(value === 0) return ''; // Se for 0, não mostra nada
                            // Calcula a porcentagem
                            let sum = 0;
                            let dataArr = ctx.chart.data.datasets[0].data;
                            dataArr.map(data => { sum += data; });
                            let percentage = (value*100 / sum).toFixed(0)+"%";
                            return percentage;
                        }
                    }
                }, 
                cutout: '60%' 
            }
        });
    }

    const ctxLine = document.getElementById('lineChart');
    if (lineChartInstance) lineChartInstance.destroy();
    const expensesByDay = {};
    const [ano, mes] = monthFilter.value.split('-');
    const diasNoMes = new Date(ano, mes, 0).getDate();
    for(let i=1; i<=diasNoMes; i++) { expensesByDay[i] = 0; }
    transactions.filter(t => t.amount < 0).forEach(t => {
        const dia = parseInt(t.date.split('-')[2]);
        expensesByDay[dia] += Math.abs(t.amount);
    });
    lineChartInstance = new Chart(ctxLine, {
        type: 'line',
        data: {
            labels: Object.keys(expensesByDay),
            datasets: [{ label: 'Gastos Diários', data: Object.values(expensesByDay), borderColor: '#6366f1', backgroundColor: 'rgba(99, 102, 241, 0.1)', tension: 0.4, fill: true, pointRadius: 2 }]
        },
        options: { 
            responsive: true, 
            maintainAspectRatio: false, 
            scales: { y: { grid: { color: gridColor }, ticks: { color: textColor, callback: (v) => 'R$' + v } }, x: { grid: { display: false }, ticks: { color: textColor } } }, 
            plugins: { 
                legend: { display: false },
                datalabels: { display: false } // Desativa labels no gráfico de linha pra não poluir
            } 
        }
    });
}

function renderList(transactions) {
    listElement.innerHTML = '';
    if (transactions.length === 0) { listElement.innerHTML = '<tr><td colspan="5" class="p-8 text-center text-gray-400">Vazio.</td></tr>'; return; }
    transactions.forEach(t => {
        const conf = categoryConfig[t.category] || categoryConfig['other'];
        const isExpense = t.amount < 0;
        let fonteIcone = '';
        if(t.source && t.source !== 'wallet') fonteIcone = '<i data-lucide="credit-card" class="w-3 h-3 text-indigo-500 ml-1"></i>';

        const row = document.createElement('tr');
        row.className = "hover:bg-gray-50 dark:hover:bg-gray-800 transition border-b border-gray-100 dark:border-gray-700";
        row.innerHTML = `
            <td class="p-4"><div class="flex items-center gap-2"><div class="p-2 rounded ${conf.bg} dark:bg-opacity-20 ${conf.color}"><i data-lucide="${conf.icon}" class="w-4 h-4"></i></div><span class="text-sm dark:text-gray-200">${conf.label}</span></div></td>
            <td class="p-4 text-sm dark:text-gray-300 flex items-center">${t.desc} ${fonteIcone}</td>
            <td class="p-4 text-sm text-gray-500">${formatarData(t.date)}</td>
            <td class="p-4 text-right font-bold text-sm ${isExpense ? 'text-red-500' : 'text-green-500'}">${Math.abs(t.amount).toLocaleString('pt-BR', {style:'currency', currency:'BRL'})}</td>
            <td class="p-4 text-center flex justify-center gap-2">
                <button onclick="prepararEdicao('${t.id}')" aria-label="Editar" class="text-gray-400 hover:text-indigo-500 transition cursor-pointer"><i data-lucide="pencil" class="w-4 h-4"></i></button>
                <button onclick="deletarItem('${t.id}')" aria-label="Excluir" class="text-gray-400 hover:text-red-500 transition cursor-pointer"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
            </td>`;
        listElement.appendChild(row);
    });
    if(window.lucide) lucide.createIcons();
}

function renderValues(transactions) {
    const amounts = transactions.map(t => t.amount);
    const total = amounts.reduce((acc, item) => acc + item, 0);
    const income = amounts.filter(item => item > 0).reduce((acc, item) => acc + item, 0);
    const expense = amounts.filter(item => item < 0).reduce((acc, item) => acc + item, 0);
    const format = (val) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);
    document.getElementById('display-total').innerText = format(total);
    document.getElementById('display-income').innerText = format(income);
    document.getElementById('display-expense').innerText = format(Math.abs(expense));
}

// ==================== MyWallet 2.0 — Fases 1 a 4 ====================
// Fase 1: metas, contas fixas/recorrentes, perfil/plano, exportar PDF.
// Fase 2: lembretes, histórico mensal, evolução, comparativo, busca e filtros.
// Fase 3: compartilhamento de carteira (plano Pro, demonstração).
// Fase 4: funções puras em finance.js (testadas) + cache de gráficos.

function atualizarPlanoUI() {
    const badge = document.getElementById('plan-badge');
    if (badge) badge.textContent = userProfile.plan === 'pro' ? 'Pro (demo)' : 'Gratuito';
    const info = document.getElementById('plan-info');
    if (info) info.textContent = userProfile.plan === 'pro'
        ? 'Plano Pro (demonstração): compartilhamento de carteira liberado. Nada é cobrado.'
        : 'Plano Gratuito: todas as funções de controle, metas e contas fixas. O Pro libera compartilhar a carteira.';
    const btn = document.getElementById('pro-btn');
    if (btn) btn.style.display = userProfile.plan === 'pro' ? 'none' : '';
}

function carregarPerfil(uid) {
    const ref = doc(db, 'users', uid);
    if (unsubscribeProfile) unsubscribeProfile();
    unsubscribeProfile = onSnapshot(ref, async (snap) => {
        if (snap.exists()) { userProfile = snap.data(); }
        else if (!profileCreated) {
            profileCreated = true;
            userProfile = { plan: 'free', email: currentUser.email, displayName: currentUser.displayName };
            try { await setDoc(ref, { ...userProfile, updatedAt: serverTimestamp() }, { merge: true }); } catch (e) { console.error(e); }
        }
        atualizarPlanoUI();
    });
}

window.ativarProDemo = async () => {
    if (!currentUser) return;
    try { await setDoc(doc(db, 'users', currentUser.uid), { plan: 'pro', updatedAt: serverTimestamp() }, { merge: true }); showToast('Plano Pro ativado (demonstração)!'); }
    catch (e) { alert('Erro ao ativar Pro'); }
};

function carregarMetas(uid) {
    const q = query(collection(db, 'goals'), where('uid', '==', uid));
    if (unsubscribeGoals) unsubscribeGoals();
    unsubscribeGoals = onSnapshot(q, (snap) => {
        allGoals = [];
        snap.forEach(d => allGoals.push({ id: d.id, ...d.data() }));
        renderMetas();
    });
}

function renderMetas() {
    const box = document.getElementById('goals-container');
    if (!box) return;
    const month = monthFilter?.value || '';
    const goals = allGoals.filter(g => !g.month || g.month === month);
    if (!goals.length) { box.innerHTML = '<p class="text-sm text-gray-400">Nenhuma meta neste mês. Crie uma para acompanhar seus gastos por categoria.</p>'; return; }
    box.innerHTML = goals.map(g => {
        const spent = Math.abs(filteredTransactions.filter(t => t.category === g.category && t.amount < 0).reduce((a, t) => a + t.amount, 0));
        const p = goalProgress(spent, g.limit);
        const label = categoryConfig[g.category]?.label || g.category;
        return `<div class="mb-3">
            <div class="flex justify-between text-sm"><span class="font-medium dark:text-gray-200">${label}</span><span class="text-gray-500">${formatBRL(spent)} de ${formatBRL(g.limit)}</span></div>
            <div class="h-2 bg-gray-200 dark:bg-gray-700 rounded-full mt-1"><div class="h-2 rounded-full ${p.over ? 'bg-red-500' : 'bg-emerald-500'}" style="width:${p.pct}%"></div></div>
            <div class="flex justify-between text-xs mt-1"><span class="text-gray-400">${p.pct}% usado${p.over ? ' — acima da meta!' : ''}</span>${activeWalletReadOnly ? '' : `<button onclick="deletarMeta('${g.id}')" class="text-gray-400 hover:text-red-500">Excluir</button>`}</div>
        </div>`;
    }).join('');
}

window.deletarMeta = async (id) => { if (confirm('Excluir esta meta?')) await deleteDoc(doc(db, 'goals', id)); };
window.abrirModalMeta = () => document.getElementById('goal-modal')?.classList.remove('hidden');
window.fecharModalMeta = () => document.getElementById('goal-modal')?.classList.add('hidden');

function carregarRecorrentes(uid) {
    const q = query(collection(db, 'recurring'), where('uid', '==', uid));
    if (unsubscribeRecurring) unsubscribeRecurring();
    unsubscribeRecurring = onSnapshot(q, (snap) => {
        allRecurring = [];
        snap.forEach(d => allRecurring.push({ id: d.id, ...d.data() }));
        renderRecorrentes();
        renderLembretes();
    });
}

function renderRecorrentes() {
    const box = document.getElementById('recurring-container');
    if (!box) return;
    if (!allRecurring.length) { box.innerHTML = '<p class="text-sm text-gray-400">Nenhuma conta fixa. Ex.: aluguel, internet, salário.</p>'; return; }
    box.innerHTML = allRecurring.map(r => {
        const label = categoryConfig[r.category]?.label || r.category;
        const signed = (r.type === 'expense' ? -1 : 1) * Math.abs(Number(r.amount) || 0);
        return `<div class="flex justify-between items-center py-2 border-b border-gray-100 dark:border-gray-700 text-sm">
            <div><p class="font-medium dark:text-gray-200">${r.desc}</p><p class="text-xs text-gray-400">Dia ${r.day} · ${label}</p></div>
            <div class="flex items-center gap-2">
                <span class="font-bold ${signed < 0 ? 'text-red-500' : 'text-green-500'}">${formatBRL(Math.abs(signed))}</span>
                ${activeWalletReadOnly ? '' : `<button onclick="gerarRecorrente('${r.id}')" class="text-xs px-2 py-1 bg-indigo-100 dark:bg-indigo-900 text-indigo-600 dark:text-indigo-300 rounded-lg">Gerar no mês</button>
                <button onclick="deletarRecorrente('${r.id}')" class="text-xs text-gray-400 hover:text-red-500">Excluir</button>`}
            </div>
        </div>`;
    }).join('');
}

window.deletarRecorrente = async (id) => { if (confirm('Excluir esta conta fixa?')) await deleteDoc(doc(db, 'recurring', id)); };
window.abrirModalRecorrente = () => document.getElementById('recurring-modal')?.classList.remove('hidden');
window.fecharModalRecorrente = () => document.getElementById('recurring-modal')?.classList.add('hidden');

window.gerarRecorrente = async (id) => {
    const r = allRecurring.find(x => x.id === id);
    if (!r || !activeWalletUid) return;
    const now = new Date();
    const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    if (r.lastGenerated === month) return showToast('Já gerada neste mês.');
    const due = dueDateForMonth(r.day, now.getFullYear(), now.getMonth());
    const dateStr = `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, '0')}-${String(due.getDate()).padStart(2, '0')}`;
    const amount = (r.type === 'expense' ? -1 : 1) * Math.abs(Number(r.amount) || 0);
    try {
        await addDoc(collection(db, 'transactions'), { uid: activeWalletUid, desc: r.desc, amount, date: dateStr, category: r.category, source: 'wallet', recurringId: id, createdAt: new Date() });
        await updateDoc(doc(db, 'recurring', id), { lastGenerated: month });
        showToast('Conta lançada no mês!');
    } catch (e) { alert('Erro ao gerar'); console.error(e); }
};

function renderLembretes() {
    const box = document.getElementById('reminders-container');
    if (!box) return;
    const now = new Date();
    const items = [];
    for (const r of allRecurring.filter(x => x.active !== false)) {
        const due = dueDateForMonth(r.day, now.getFullYear(), now.getMonth());
        const d = daysUntil(due, now);
        const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        if (r.lastGenerated === month) continue;
        if (d < 0) items.push(`<p class="text-sm text-red-500 font-medium">Vencida há ${Math.abs(d)} dia(s): ${r.desc} — ${formatBRL(r.amount)}</p>`);
        else if (d === 0) items.push(`<p class="text-sm text-amber-500 font-medium">Vence hoje: ${r.desc} — ${formatBRL(r.amount)}</p>`);
        else if (d <= 3) items.push(`<p class="text-sm text-amber-500">Vence em ${d} dia(s): ${r.desc} — ${formatBRL(r.amount)}</p>`);
    }
    box.innerHTML = items.length ? items.join('') : '<p class="text-sm text-gray-400">Nada vencendo nos próximos 3 dias.</p>';
}

function renderMonthlySections() {
    const sig = allTransactions.map(t => t.id + ':' + t.amount + ':' + t.date).join(',');
    if (sig === monthlySig) return;
    monthlySig = sig;
    const groups = groupByMonth(allTransactions);
    const last6 = groups.slice(-6);
    const hist = document.getElementById('monthly-history');
    if (hist) {
        hist.innerHTML = last6.length ? [...last6].reverse().map(g => `
            <button onclick="selecionarMes('${g.month}')" class="w-full flex justify-between items-center py-2 border-b border-gray-100 dark:border-gray-700 text-sm hover:bg-gray-50 dark:hover:bg-gray-800 rounded px-1">
                <span class="font-medium dark:text-gray-200">${g.month}</span>
                <span class="text-green-500">+${formatBRL(g.income)}</span>
                <span class="text-red-500">−${formatBRL(g.expense)}</span>
                <span class="font-bold dark:text-gray-100">${formatBRL(g.balance)}</span>
            </button>`).join('') : '<p class="text-sm text-gray-400">Sem histórico ainda.</p>';
    }
    const cmp = compareLastTwo(groups);
    const cmpBody = document.getElementById('compare-body');
    if (cmpBody) {
        if (!cmp) { cmpBody.innerHTML = '<tr><td colspan="4" class="p-3 text-sm text-gray-400">Precisa de pelo menos 2 meses com lançamentos para comparar.</td></tr>'; }
        else {
            const fmtPct = (v) => v === null ? '—' : (v > 0 ? '+' : '') + v.toFixed(0) + '%';
            cmpBody.innerHTML = `
                <tr class="border-b border-gray-100 dark:border-gray-700 text-sm"><td class="p-3 dark:text-gray-200">Entradas</td><td class="p-3">${formatBRL(cmp.prev.income)}</td><td class="p-3">${formatBRL(cmp.cur.income)}</td><td class="p-3 font-bold">${fmtPct(cmp.incomeDelta)}</td></tr>
                <tr class="border-b border-gray-100 dark:border-gray-700 text-sm"><td class="p-3 dark:text-gray-200">Saídas</td><td class="p-3">${formatBRL(cmp.prev.expense)}</td><td class="p-3">${formatBRL(cmp.cur.expense)}</td><td class="p-3 font-bold">${fmtPct(cmp.expenseDelta)}</td></tr>
                <tr class="text-sm"><td class="p-3 dark:text-gray-200">Saldo</td><td class="p-3">${formatBRL(cmp.prev.balance)}</td><td class="p-3">${formatBRL(cmp.cur.balance)}</td><td class="p-3 font-bold">${formatBRL(cmp.balanceDelta)}</td></tr>`;
        }
    }
    const ctx = document.getElementById('evolutionChart');
    if (ctx && window.Chart) {
        if (evolutionChartInstance) evolutionChartInstance.destroy();
        const isDark = document.documentElement.classList.contains('dark');
        evolutionChartInstance = new Chart(ctx, {
            type: 'bar',
            data: { labels: last6.map(g => g.month), datasets: [
                { label: 'Entradas', data: last6.map(g => g.income), backgroundColor: '#10b981' },
                { label: 'Saídas', data: last6.map(g => g.expense), backgroundColor: '#ef4444' },
            ]},
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: isDark ? '#e5e7eb' : '#374151' } }, datalabels: { display: false } }, scales: { y: { ticks: { color: isDark ? '#e5e7eb' : '#374151' } }, x: { ticks: { color: isDark ? '#e5e7eb' : '#374151' } } } },
        });
    }
}

window.selecionarMes = (month) => {
    if (!monthFilter) return;
    const opt = [...monthFilter.options].find(o => o.value === month);
    if (opt) { monthFilter.value = month; aplicarFiltro(); }
    else showToast('Mês fora do filtro (últimos 2 anos).');
};

window.exportarPDF = () => {
    if (!filteredTransactions.length) return showToast('Nada para exportar!');
    const totals = calcTotals(filteredTransactions);
    const area = document.getElementById('print-area');
    area.innerHTML = `<h1>MyWallet — Relatório ${monthFilter?.value || ''}</h1>
        <p>Entradas: ${formatBRL(totals.income)} · Saídas: ${formatBRL(totals.expense)} · Saldo: ${formatBRL(totals.balance)}</p>
        <table border="1" cellspacing="0" cellpadding="6"><thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th>Valor</th></tr></thead><tbody>
        ${filteredTransactions.map(t => `<tr><td>${t.date}</td><td>${(t.desc || '').replace(/</g, '&lt;')}</td><td>${categoryConfig[t.category]?.label || t.category}</td><td>${formatBRL(t.amount)}</td></tr>`).join('')}
        </tbody></table><p>Gerado pelo MyWallet.</p>`;
    area.classList.remove('hidden');
    window.print();
    setTimeout(() => area.classList.add('hidden'), 500);
};

function carregarCompartilhamentos(user) {
    const q1 = query(collection(db, 'shares'), where('guests', 'array-contains', user.email || ''));
    if (unsubscribeShares) unsubscribeShares();
    unsubscribeShares = onSnapshot(q1, (snap) => {
        sharedWithMe = [];
        snap.forEach(d => sharedWithMe.push({ id: d.id, ...d.data() }));
        renderSharedLists();
    });
    const ref = doc(db, 'shares', user.uid);
    if (unsubscribeMyShares) unsubscribeMyShares();
    unsubscribeMyShares = onSnapshot(ref, (snap) => {
        myShares = snap.exists() ? snap.data() : null;
        renderSharedLists();
    });
}

function renderSharedLists() {
    const mine = document.getElementById('my-shares-list');
    if (mine) mine.innerHTML = myShares?.guests?.length
        ? myShares.guests.map(g => `<p class="text-sm dark:text-gray-200">Compartilhado com ${g}</p>`).join('')
        : '<p class="text-sm text-gray-400">Você ainda não compartilhou sua carteira.</p>';
    const theirs = document.getElementById('shared-list');
    if (theirs) {
        theirs.innerHTML = sharedWithMe.length
            ? sharedWithMe.map(s => `<button onclick="trocarCarteira('${s.ownerUid}', '${(s.ownerEmail || '').replace(/'/g, '')}', true)" class="w-full text-left text-sm py-2 px-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 dark:text-gray-200">Carteira de ${s.ownerEmail || s.ownerUid}</button>`).join('')
            : '<p class="text-sm text-gray-400">Ninguém compartilhou uma carteira com você.</p>';
    }
}

window.trocarCarteira = (uid, label, readOnly) => {
    activeWalletUid = uid;
    activeWalletReadOnly = !!readOnly;
    const banner = document.getElementById('shared-banner');
    const bannerName = document.getElementById('shared-banner-name');
    if (banner && bannerName) { bannerName.textContent = label; banner.classList.remove('hidden'); }
    document.querySelectorAll('.owner-only').forEach(el => { el.style.display = readOnly ? 'none' : ''; });
    if (unsubscribeTrans) unsubscribeTrans();
    if (unsubscribeCards) unsubscribeCards();
    if (unsubscribeGoals) unsubscribeGoals();
    if (unsubscribeRecurring) unsubscribeRecurring();
    carregarDados(uid);
    carregarCartoes(uid);
    carregarMetas(uid);
    carregarRecorrentes(uid);
    showToast('Visualizando carteira compartilhada (somente leitura).');
};

window.voltarMinhaCarteira = () => {
    if (!currentUser) return;
    activeWalletUid = currentUser.uid;
    activeWalletReadOnly = false;
    document.getElementById('shared-banner')?.classList.add('hidden');
    document.querySelectorAll('.owner-only').forEach(el => { el.style.display = ''; });
    if (unsubscribeTrans) unsubscribeTrans();
    if (unsubscribeCards) unsubscribeCards();
    if (unsubscribeGoals) unsubscribeGoals();
    if (unsubscribeRecurring) unsubscribeRecurring();
    carregarDados(currentUser.uid);
    carregarCartoes(currentUser.uid);
    carregarMetas(currentUser.uid);
    carregarRecorrentes(currentUser.uid);
};

document.getElementById('goal-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentUser || activeWalletReadOnly) return;
    const category = document.getElementById('goal-category').value;
    const limit = limparValorMoeda(document.getElementById('goal-limit').value);
    if (limit <= 0) return alert('Valor inválido');
    try {
        await addDoc(collection(db, 'goals'), { uid: activeWalletUid, category, limit, month: monthFilter?.value || '', createdAt: new Date() });
        showToast('Meta criada!');
        fecharModalMeta();
        e.target.reset();
    } catch (err) { alert('Erro ao criar meta'); }
});

document.getElementById('recurring-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentUser || activeWalletReadOnly) return;
    const desc = document.getElementById('rec-desc').value;
    const amount = limparValorMoeda(document.getElementById('rec-amount').value);
    const category = document.getElementById('rec-category').value;
    const day = Math.min(31, Math.max(1, parseInt(document.getElementById('rec-day').value, 10) || 1));
    const type = document.getElementById('rec-type').value;
    if (amount <= 0) return alert('Valor inválido');
    try {
        await addDoc(collection(db, 'recurring'), { uid: activeWalletUid, desc, amount, category, day, type, active: true, lastGenerated: null, createdAt: new Date() });
        showToast('Conta fixa criada!');
        fecharModalRecorrente();
        e.target.reset();
    } catch (err) { alert('Erro ao criar conta fixa'); }
});

document.getElementById('share-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentUser) return;
    if (userProfile.plan !== 'pro') return showToast('Compartilhar é um recurso do plano Pro (demonstração). Ative o Pro acima.');
    const email = document.getElementById('share-email').value.trim().toLowerCase();
    if (!email.includes('@')) return alert('E-mail inválido');
    try {
        await setDoc(doc(db, 'shares', currentUser.uid), { ownerUid: currentUser.uid, ownerEmail: currentUser.email, guests: arrayUnion(email), updatedAt: serverTimestamp() }, { merge: true });
        showToast('Carteira compartilhada com ' + email);
        e.target.reset();
    } catch (err) { alert('Erro ao compartilhar'); console.error(err); }
});

document.getElementById('search-input')?.addEventListener('input', aplicarFiltro);
document.getElementById('category-filter')?.addEventListener('change', aplicarFiltro);


function formatarData(d) { try { const p = d.split('-'); return `${p[2]}/${p[1]}/${p[0]}`; } catch { return d; } }
function showToast(msg) { 
    const c = document.getElementById('toast-container');
    const t = document.createElement('div');
    t.className = "bg-emerald-500 text-white px-4 py-3 rounded shadow flex items-center gap-2 toast-enter";
    t.innerHTML = `<i data-lucide="check-circle" class="w-4 h-4"></i> ${msg}`;
    c.appendChild(t); setTimeout(() => t.remove(), 3000);
}

// ==================== MyWallet 3.0 — Abas ====================
// (O aviso de login em navegador interno já existe acima — não duplicado aqui.)
// --- Abas ---
const ABAS = ['overview', 'add', 'transactions', 'cards', 'goals', 'plan'];
let abaAtual = 'overview';
window.mostrarAba = (id) => {
    if (!ABAS.includes(id)) return;
    abaAtual = id;
    document.querySelectorAll('.tab-panel').forEach(p => { p.hidden = (p.id !== 'tab-' + id); });
    document.querySelectorAll('.tab-btn, .bottom-nav-btn').forEach(b => {
        const ativo = b.dataset.tab === id;
        b.classList.toggle('active', ativo);
        b.setAttribute('aria-selected', String(ativo));
    });
    if (window.lucide) lucide.createIcons();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (id === 'overview') {
        // Os gráficos foram desenhados com a aba escondida (largura 0): redesenhar agora.
        lastChartSig = '';
        monthlySig = '';
        renderCharts(filteredTransactions);
        renderMonthlySections();
        if (donutChartInstance) donutChartInstance.resize();
        if (lineChartInstance) lineChartInstance.resize();
        if (evolutionChartInstance) evolutionChartInstance.resize();
    }
};

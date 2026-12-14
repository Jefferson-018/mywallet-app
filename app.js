import { auth, db, provider, signInWithPopup, signOut, onAuthStateChanged, collection, addDoc, query, where, onSnapshot, deleteDoc, doc, updateDoc, setDoc, serverTimestamp, arrayUnion } from "./firebase.js";
import { calcTotals, groupByMonth, compareLastTwo, compareForMonth, expenseByCategory, CATEGORY_COLORS, goalProgress, dueDateForMonth, daysUntil, filterTransactions, formatBRL, autoCategorize, parseCSV, dedupeImport, forecastMonth, topInsights, attentionItems, addMonthsClamped, patrimonyTotal, budgetProgress, answerQuestion, importKey, planDream, simulateBudget, parseValorDigitado, mascararValorReais, projectMonthEnd, rotuloPlano } from "./finance.js";

// 4.5: definido no topo — renderValues/mostrarAba podem rodar antes da
// seção de interações se o Firebase responder muito rápido.
const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Registra o Plugin de Labels do Chart.js
Chart.register(ChartDataLabels);

const categoryConfig = {
    salary: { label: 'Receita', icon: 'banknote', color: 'text-green-600', bg: 'bg-green-100', type: 'income' },
    freelance: { label: 'Freelance', icon: 'laptop', color: 'text-emerald-600', bg: 'bg-emerald-100', type: 'income' },
    food: { label: 'Alimentação', icon: 'utensils', color: 'text-orange-600', bg: 'bg-orange-100', type: 'expense' },
    transport: { label: 'Transporte', icon: 'car', color: 'text-blue-600', bg: 'bg-blue-100', type: 'expense' },
    home: { label: 'Casa', icon: 'home', color: 'text-[#8A6414]', bg: 'bg-[#C9A35C]/20', type: 'expense' },
    education: { label: 'Educação', icon: 'graduation-cap', color: 'text-cyan-600', bg: 'bg-cyan-100', type: 'expense' },
    leisure: { label: 'Lazer', icon: 'gamepad-2', color: 'text-rose-600', bg: 'bg-rose-100', type: 'expense' },
    health: { label: 'Saúde', icon: 'heart', color: 'text-red-600', bg: 'bg-red-100', type: 'expense' },
    invest: { label: 'Investimento', icon: 'trending-up', color: 'text-yellow-600', bg: 'bg-yellow-100', type: 'expense' },
    shopping: { label: 'Compras', icon: 'shopping-bag', color: 'text-pink-600', bg: 'bg-pink-100', type: 'expense' },
    other: { label: 'Outros', icon: 'package', color: 'text-gray-600', bg: 'bg-gray-100', type: 'expense' }
};


// 5.1: visual de cada banco — cor/estilo inspirados na identidade pública,
// nome em texto como o usuário escolheu, sem logotipo oficial.
const bankThemes = {
    santander: { label: 'Santander', bg: 'linear-gradient(140deg,#E30613 0%,#B0000E 58%,#7A0008 100%)', ink: '#FFFFFF', pattern: 'radial-gradient(circle at 88% 8%,rgba(255,255,255,.28),transparent 34%)' },
    inter: { label: 'Banco Inter', bg: 'linear-gradient(140deg,#FF8A00 0%,#FF6A00 55%,#E65100 100%)', ink: '#FFFFFF', pattern: 'radial-gradient(circle at 90% 100%,rgba(255,255,255,.30),transparent 38%)' },
    nubank: { label: 'Nubank', bg: 'linear-gradient(140deg,#9B30D9 0%,#820AD1 55%,#5B078F 100%)', ink: '#FFFFFF', pattern: 'radial-gradient(circle at 88% 10%,rgba(255,255,255,.22),transparent 34%)' },
    itau: { label: 'Itaú', bg: 'linear-gradient(140deg,#FF7A00 0%,#EC7000 48%,#003399 130%)', ink: '#FFFFFF', pattern: 'linear-gradient(115deg,transparent 62%,rgba(0,51,153,.55) 62.2%)' },
    bradesco: { label: 'Bradesco', bg: 'linear-gradient(140deg,#E31B3A 0%,#CC092F 55%,#8F0620 100%)', ink: '#FFFFFF', pattern: 'radial-gradient(circle at 92% 0%,rgba(255,255,255,.24),transparent 36%)' },
    bb: { label: 'Banco do Brasil', bg: 'linear-gradient(140deg,#FCE300 0%,#F5C400 58%,#E0A800 100%)', ink: '#0038A8', pattern: 'linear-gradient(115deg,transparent 66%,rgba(0,56,168,.28) 66.2%)' },
    caixa: { label: 'Caixa', bg: 'linear-gradient(140deg,#0077C8 0%,#005CA9 55%,#003E73 100%)', ink: '#FFFFFF', pattern: 'radial-gradient(circle at 90% 8%,rgba(249,160,27,.5),transparent 30%)' },
    c6: { label: 'C6 Bank', bg: 'linear-gradient(140deg,#2B2B2B 0%,#111111 58%,#000000 100%)', ink: '#F5F5F5', pattern: 'linear-gradient(115deg,transparent 58%,rgba(255,255,255,.10) 58.2%,transparent 72%)' },
    picpay: { label: 'PicPay', bg: 'linear-gradient(140deg,#21C25E 0%,#11A84B 55%,#087A34 100%)', ink: '#FFFFFF', pattern: 'radial-gradient(circle at 90% 100%,rgba(255,255,255,.26),transparent 38%)' },
    mercadopago: { label: 'Mercado Pago', bg: 'linear-gradient(140deg,#2D9CDB 0%,#009EE3 45%,#0067B8 100%)', ink: '#FFFFFF', pattern: 'radial-gradient(circle at 88% 8%,rgba(255,230,0,.42),transparent 30%)' },
    neon: { label: 'Neon', bg: 'linear-gradient(140deg,#00D2C6 0%,#00A8E8 55%,#0077B6 100%)', ink: '#FFFFFF', pattern: 'radial-gradient(circle at 92% 0%,rgba(255,255,255,.28),transparent 34%)' },
    original: { label: 'Original', bg: 'linear-gradient(140deg,#00A859 0%,#008542 55%,#005C2E 100%)', ink: '#FFFFFF', pattern: 'linear-gradient(115deg,transparent 64%,rgba(255,255,255,.14) 64.2%)' },
    safra: { label: 'Safra', bg: 'linear-gradient(140deg,#0A2A5E 0%,#071E42 58%,#04122A 100%)', ink: '#F3EFE3', pattern: 'linear-gradient(115deg,transparent 60%,rgba(201,163,92,.34) 60.2%,transparent 74%)' },
    btg: { label: 'BTG Pactual', bg: 'linear-gradient(140deg,#123A6D 0%,#0A2547 58%,#05162E 100%)', ink: '#FFFFFF', pattern: 'radial-gradient(circle at 90% 8%,rgba(255,255,255,.18),transparent 34%)' },
    xp: { label: 'XP', bg: 'linear-gradient(140deg,#1C1C1C 0%,#0A0A0A 58%,#000000 100%)', ink: '#F3EFE3', pattern: 'linear-gradient(115deg,transparent 60%,rgba(201,163,92,.42) 60.2%,transparent 72%)' },
    mywallet: { label: 'MyWallet', bg: 'linear-gradient(140deg,#1C3125 0%,#14241B 55%,#0C1A13 100%)', ink: '#F3EFE3', pattern: 'radial-gradient(circle at 90% 6%,rgba(201,163,92,.38),transparent 32%)' },
    blue: { label: 'Cartão', bg: 'linear-gradient(140deg,#1C3125 0%,#14241B 55%,#0C1A13 100%)', ink: '#F3EFE3', pattern: 'radial-gradient(circle at 90% 6%,rgba(201,163,92,.38),transparent 32%)' },
    green: { label: 'Cartão', bg: 'linear-gradient(140deg,#1C3125 0%,#14241B 55%,#0C1A13 100%)', ink: '#F3EFE3', pattern: 'radial-gradient(circle at 90% 6%,rgba(201,163,92,.38),transparent 32%)' },
};
const bankAliases = [
    ['santander', /santander/], ['inter', /\binter\b|banco inter/], ['nubank', /nubank|\bnu\b/],
    ['itau', /ita[uú]/], ['bradesco', /bradesco/], ['bb', /banco do brasil|\bbb\b/],
    ['caixa', /caixa/], ['c6', /\bc6\b/], ['picpay', /picpay/],
    ['mercadopago', /mercado\s*pago/], ['neon', /neon/], ['original', /original/],
    ['safra', /safra/], ['btg', /btg/], ['xp', /\bxp\b/],
];
function temaDoCartao(card) {
    if (card && bankThemes[card.bank] && !['blue', 'green'].includes(card.bank)) return { key: card.bank, ...bankThemes[card.bank] };
    const nome = String((card && card.name) || '').toLowerCase();
    for (const [key, rx] of bankAliases) if (rx.test(nome)) return { key, ...bankThemes[key] };
    if (card && bankThemes[card.bank]) return { key: card.bank, ...bankThemes[card.bank] };
    return { key: 'mywallet', ...bankThemes.mywallet };
}
const flagLabels = { visa: 'VISA', master: 'Mastercard', elo: 'elo', hiper: 'Hipercard', amex: 'AMEX' };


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
let allAccounts = [];
let allDreams = [];
let allBudgets = [];
let allInvestments = [];
let unsubscribeAccounts = null;
let unsubscribeDreams = null;
let unsubscribeBudgets = null;
let unsubscribeInvestments = null;
let csvPendingRows = [];
// 5.2: estado da demonstração declarado cedo (handlers e snapshots podem
// consultar antes da seção do tour) e base do mês selecionado separada da
// lista filtrada de Transações.
let modoDemo = false;
let tourAtivo = false;
let passoTour = 0;
let dadosReaisBackup = null;
let transacoesMesSelecionado = [];
let simMesPreenchido = '';
let simEditadoManual = false;
function mesSelecionadoAtual() { return monthFilter?.value || ''; }
function baseDoMesSelecionado() {
    const mes = mesSelecionadoAtual();
    return mes ? allTransactions.filter(t => t.date && String(t.date).startsWith(mes)) : allTransactions.slice();
}
function emDemo() { return modoDemo === true; }
let demoSeq = 0;
function demoId(prefixo) { demoSeq += 1; return `demo-${prefixo}-${Date.now()}-${demoSeq}`; }
function ordenarTransacoes() {
    allTransactions.sort((x, y) => String(y.date || '').localeCompare(String(x.date || '')));
}
// 5.2: redesenha tudo a partir do estado local da demo. Nenhuma escrita
// no Firebase acontece aqui — é só a sessão em memória.
function atualizarTudoLocal() {
    lastChartSig = '';
    monthlySig = '';
    rodarSeguro('aplicarFiltro', aplicarFiltro);
    rodarSeguro('renderCards', () => renderCards(allCards));
    rodarSeguro('popularSelectCartoes', () => popularSelectCartoes(allCards));
    rodarSeguro('renderDreams', renderDreams);
    rodarSeguro('renderRecorrentes', renderRecorrentes);
    rodarSeguro('renderLembretes', renderLembretes);
    rodarSeguro('renderAccounts', renderAccounts);
    rodarSeguro('renderPatrimony', renderPatrimony);
    rodarSeguro('atualizarPlanoUI', atualizarPlanoUI);
    rodarSeguro('renderSharedLists', renderSharedLists);
}

if(window.lucide) lucide.createIcons();
const dateInput = document.getElementById('date');
if(dateInput) definirDataHoje(dateInput);

function updateThemeIcon(isDark) {
    themeIcon.setAttribute('data-lucide', isDark ? 'sun' : 'moon');
    if(window.lucide) lucide.createIcons();
}

// O acesso ao armazenamento pode lançar exceção em navegador interno
// com cookies/armazenamento bloqueado — e isso mataria o módulo inteiro
// antes de qualquer função existir (abas, +, tour e login mortos).
let userTheme = null;
try { userTheme = localStorage.getItem('theme'); } catch (e) { console.error('tema: sem acesso ao armazenamento', e); }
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
        document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
        try { localStorage.setItem('theme', isDark ? 'dark' : 'light'); } catch (e) { console.error('tema: sem acesso ao armazenamento', e); }
        // Força repintura imediata em toda a página (inclusive já rolada):
        // sem isso, no celular o fundo/texto podiam ficar no tema antigo.
        void document.documentElement.offsetHeight;
        document.body.classList.toggle('scrolled', (window.scrollY || 0) > 140);
        updateThemeIcon(isDark);
        try {
            monthlySig = '';
            renderMonthlySections();
            if (document.getElementById('tab-overview') && !document.getElementById('tab-overview').hidden) renderCharts(baseDoMesSelecionado());
        } catch (e) { console.error('tema: falha ao redesenhar', e); }
        void document.documentElement.offsetHeight;
    });
}

function toggleLoading(show) {
    if(show) loadingScreen.classList.remove('opacity-0', 'pointer-events-none');
    else { loadingScreen.classList.add('opacity-0', 'pointer-events-none'); setTimeout(() => loadingScreen.style.display = 'none', 500); }
}

// Máscara em reais (4.4): o que você digita é o valor em reais — "50"
// vira R$ 50,00. A máscara antiga reformatava o próprio "R$ 5,00" a cada
// tecla e o dígito seguinte sumia ("50" virava R$ 5,00, "1000" virava
// R$ 1,00). Agora, enquanto digita, não há ",00" grudado: "5" vira
// "R$ 5" e "50" vira "R$ 50". Ao sair do campo, o valor é completado.
window.formatarMoedaInput = (input) => {
    input.value = mascararValorReais(input.value || '');
};
function formatarMoedaAoSair(input) {
    const v = parseValorDigitado(input.value || '');
    if (input.value && v > 0) input.value = formatBRL(v);
}
// Ao sair do campo o valor é completado com os centavos; vale para
// todos os campos de dinheiro do app (o script roda no fim do body).
document.querySelectorAll('input[onkeyup^="formatarMoedaInput"]').forEach((el) => {
    el.addEventListener('blur', () => formatarMoedaAoSair(el));
});

// Mostra ao vivo o valor que a máscara entendeu, logo abaixo do campo.
// (4.4) A máscara agora lê em reais, então a prévia bate com o campo.
function atualizarHintValor(input, hintId) {
    const hint = document.getElementById(hintId);
    if (!hint || !input) return;
    hint.textContent = `Valor lançado:&nbsp;${formatBRL(limparValorMoeda(input.value))} · digite em reais: 50 = R$ 50,00`;
}
document.getElementById('amount')?.addEventListener('input', (e) => atualizarHintValor(e.target, 'amount-hint'));
document.getElementById('edit-amount')?.addEventListener('input', (e) => atualizarHintValor(e.target, 'edit-amount-hint'));
document.getElementById('guardar-valor')?.addEventListener('input', (e) => atualizarHintValor(e.target, 'guardar-valor-hint'));
document.getElementById('guardar-valor')?.addEventListener('input', () => atualizarHintConfete());
document.getElementById('guardar-valor')?.addEventListener('keyup', () => atualizarHintConfete());

function limparValorMoeda(valorString) {
    if (!valorString) return 0;
    if (typeof valorString === 'number') return valorString;
    // 5.2: mesma leitura da máscara — "R$ 100,000" transitório vale 1000,
    // nunca 100. A leitura antiga salvava 10x menos durante a digitação.
    return parseValorDigitado(valorString);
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

// Data local de hoje (AAAA-MM-DD) para os <input type="date">: o
// `valueAsDate = new Date()` usa UTC, então depois das 21h em São Paulo
// o formulário já abria com "amanhã" (11/12 em vez de 10/12).
function dataHojeLocalISO() {
    const h = new Date();
    return `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')}`;
}
function definirDataHoje(input) { if (input) input.value = dataHojeLocalISO(); }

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
logoutBtn.addEventListener('click', () => { if (modoDemo) { window.sairDemo(); return; } toggleLoading(true); signOut(auth); });

onAuthStateChanged(auth, (user) => {
    // O módulo inicializou e resolveu o estado de login: desarma o
    // watchdog da tela de carregamento (ver index.html).
    window.__mwReady = true;
    if (user) {
        currentUser = user;
        loginScreen.classList.add('hidden');
        loginScreen.classList.remove('flex');
        appScreen.classList.remove('hidden');
        userNameDisplay.textContent = modoDemo ? 'Demonstração' : (user.displayName || user.email || 'Minha conta');
        activeWalletUid = user.uid;
        activeWalletReadOnly = false;
        document.getElementById('shared-banner')?.classList.add('hidden');
        carregarDados(user.uid);
        carregarCartoes(user.uid);
        carregarMetas(user.uid);
        carregarRecorrentes(user.uid);
        carregarContas(user.uid);
        carregarSonhos(user.uid);
        carregarOrcamento(user.uid);
        carregarInvestimentos(user.uid);
        carregarPerfil(user.uid);
        carregarCompartilhamentos(user);
        // Rede de segurança: se o Firestore demorar/falhar, a tela de
        // carregamento some mesmo assim (antes ela só sumia no snapshot).
        setTimeout(() => toggleLoading(false), 5000);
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
        if (unsubscribeAccounts) unsubscribeAccounts();
        if (unsubscribeDreams) unsubscribeDreams();
        if (unsubscribeBudgets) unsubscribeBudgets();
        if (unsubscribeInvestments) unsubscribeInvestments();
        if (unsubscribeProfile) unsubscribeProfile();
        if (unsubscribeShares) unsubscribeShares();
        if (unsubscribeMyShares) unsubscribeMyShares();
        listElement.innerHTML = '';
        cardsContainer.innerHTML = '';
        renderValues([]);
        // 4.4: voltou de Saúde/Testes no meio da demonstração — a demo é
        // estado em memória e se perdia no reload (a tela de login
        // aparecia). Restaura a demo sem tocar nos dados reais.
        try { if (sessionStorage.getItem('mw-demo') === '1') entrarDemo(); } catch (e) {}
    }
});

// --- SALVAR TRANSAÇÃO ---
// Parcelamento: se marcado e a forma de pagamento for um cartão, cria uma
// transação por parcela, com a data no mês certo (sem duplicar: cada parcela
// tem installmentGroup + número). Só a parcela do mês atual entra na fatura.
document.getElementById('installment-check')?.addEventListener('change', (e) => {
    document.getElementById('installment-fields')?.classList.toggle('hidden', !e.target.checked);
});
// 5.2 — demonstração interativa local: criar, editar, excluir, guardar,
// transferir e pagar fatura funcionam na sessão e refletem em saldo,
// listas e gráficos, SEM escrever nada no Firebase e sem tocar nos dados
// reais. Ao sair ou recarregar, volta ao estado inicial da demo.
// (bloquearEmDemo foi removido: nenhum handler recusa mais a demo.)

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentUser && !emDemo()) return;
    const desc = document.getElementById('desc').value;
    const amountVal = limparValorMoeda(document.getElementById('amount').value);
    if(amountVal <= 0) return alert("Valor inválido");
    const dateVal = document.getElementById('date').value;
    const category = document.getElementById('category').value;
    const paymentSource = document.getElementById('transaction-source').value;
    const type = categoryConfig[category].type;
    const finalAmount = type === 'expense' ? -Math.abs(amountVal) : Math.abs(amountVal);
    const parcelar = document.getElementById('installment-check')?.checked;
    const nParcelas = Math.min(24, Math.max(2, parseInt(document.getElementById('installment-count')?.value || '2', 10) || 2));

    if (emDemo()) {
        if (parcelar && paymentSource !== 'wallet' && type === 'expense') {
            const group = 'demo-parc-' + Date.now();
            const totalCents = Math.round(amountVal * 100);
            const per = Math.floor(totalCents / nParcelas);
            const resto = totalCents - per * nParcelas;
            for (let i = 0; i < nParcelas; i++) {
                const cents = per + (i === nParcelas - 1 ? resto : 0);
                allTransactions.push({ id: demoId('tx'), desc: `${desc} (${i + 1}/${nParcelas})`, amount: -cents / 100, date: addMonthsClamped(dateVal, i), category, source: paymentSource, installmentGroup: group, installmentNumber: i + 1, installmentTotal: nParcelas });
                if (i === 0) { const card = allCards.find(c => c.id === paymentSource); if (card) card.bill = (Number(card.bill) || 0) + cents / 100; }
            }
            showToast(`Compra parcelada em ${nParcelas}x na demonstração!`);
        } else {
            allTransactions.push({ id: demoId('tx'), desc, amount: finalAmount, date: dateVal, category, source: paymentSource });
            if (type === 'expense' && paymentSource !== 'wallet') {
                const card = allCards.find(c => c.id === paymentSource);
                if (card) card.bill = (Number(card.bill) || 0) + Math.abs(amountVal);
            }
            showToast('Salvo na demonstração!');
        }
        ordenarTransacoes();
        if (monthFilter && dateVal) monthFilter.value = dateVal.slice(0, 7);
        form.reset();
        atualizarHintValor(document.getElementById('amount'), 'amount-hint');
        const chkDemo = document.getElementById('installment-check');
        if (chkDemo) { chkDemo.checked = false; document.getElementById('installment-fields')?.classList.add('hidden'); }
        definirDataHoje(document.getElementById('date'));
        if (window.fecharSheetAdicionar) window.fecharSheetAdicionar();
        atualizarTudoLocal();
        return;
    }

    try {
        if (parcelar && paymentSource !== 'wallet' && type === 'expense') {
            const group = 'parc_' + Date.now();
            const totalCents = Math.round(amountVal * 100);
            const per = Math.floor(totalCents / nParcelas);
            const resto = totalCents - per * nParcelas;
            for (let i = 0; i < nParcelas; i++) {
                const cents = per + (i === nParcelas - 1 ? resto : 0);
                const pDate = addMonthsClamped(dateVal, i);
                await addDoc(collection(db, "transactions"), {
                    uid: currentUser.uid,
                    desc: `${desc} (${i + 1}/${nParcelas})`,
                    amount: -cents / 100,
                    date: pDate,
                    category: category,
                    source: paymentSource,
                    installmentGroup: group,
                    installmentNumber: i + 1,
                    installmentTotal: nParcelas,
                    createdAt: new Date()
                });
                if (i === 0) {
                    const card = allCards.find(c => c.id === paymentSource);
                    if (card) await updateDoc(doc(db, "cards", paymentSource), { bill: (card.bill || 0) + cents / 100 });
                }
            }
            showToast(`Compra parcelada em ${nParcelas}x!`);
        } else {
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
        }
        if(monthFilter && dateVal && monthFilter.value !== dateVal.slice(0, 7)) {
            monthFilter.value = dateVal.slice(0, 7);
            aplicarFiltro();
        }
        form.reset();
        atualizarHintValor(document.getElementById('amount'), 'amount-hint');
        if (window.fecharSheetAdicionar) window.fecharSheetAdicionar();
        const chk = document.getElementById('installment-check');
        if (chk) { chk.checked = false; document.getElementById('installment-fields')?.classList.add('hidden'); }
        definirDataHoje(document.getElementById('date'));
    } catch (e) { alert("Erro ao salvar"); console.error(e); }
});

// --- FUNÇÕES DE CARTÃO ---
window.abrirModalCartao = () => { document.getElementById('card-modal').classList.remove('hidden'); atualizarPreviaCartao(); };
window.fecharModalCartao = () => document.getElementById('card-modal').classList.add('hidden');

window.prepararEdicaoCartao = (id) => {
    const card = allCards.find(c => c.id === id);
    if (!card) return;
    document.getElementById('edit-card-modal').classList.remove('hidden');
    document.getElementById('edit-card-id').value = id;
    document.getElementById('edit-card-name').value = card.name;
    const eb = document.getElementById('edit-card-bank'); if (eb) eb.value = temaDoCartao(card).key;
    const ef = document.getElementById('edit-card-flag'); if (ef) ef.value = card.flag || 'visa';
    document.getElementById('edit-card-bill').value = (card.bill || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    const lim = document.getElementById('edit-card-limit');
    if (lim) lim.value = (card.limit || 0) ? (card.limit || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : '';
    const clo = document.getElementById('edit-card-closing');
    if (clo) clo.value = card.closingDay || 10;
}
window.fecharModalEdicaoCartao = () => document.getElementById('edit-card-modal').classList.add('hidden');


// 5.1: prévia ao vivo no cadastro — escolheu o banco, já vê a cara do cartão.
function atualizarPreviaCartao() {
    const box = document.getElementById('card-preview');
    if (!box) return;
    const bank = document.getElementById('card-bank')?.value || 'santander';
    const flag = document.getElementById('card-flag')?.value || 'master';
    const name = document.getElementById('card-name')?.value?.trim() || 'Seu cartão';
    const last4 = (document.getElementById('card-last4')?.value || '••••').slice(-4).padStart(4, '•');
    const tema = temaDoCartao({ bank, name });
    box.innerHTML = `<div class="bank-card-wrap" style="display:flex;justify-content:center"><article class="bank-card-3d" data-bank-card style="--card-bg:${tema.bg};--card-ink:${tema.ink};--card-pattern:${tema.pattern};width:min(100%,320px);min-height:190px"><div class="bank-card-shine"></div><div class="bank-card-edge"></div><div class="bank-card-content" style="min-height:150px"><div><p class="bank-card-bank">${esc(tema.label)}</p><p class="bank-card-kind">${esc(name)}</p></div><div class="flex items-center justify-between gap-3"><div class="bank-chip"></div><p class="bank-card-number">••••&nbsp;••••&nbsp;••••&nbsp;${esc(last4)}</p></div><div class="flex justify-between items-end mt-auto"><p class="bank-card-meta font-bold tracking-wider uppercase">${esc(name)}</p><span class="bank-card-flag">${esc(flagLabels[flag] || 'VISA')}</span></div></div></article></div>`;
    const el = box.querySelector('[data-bank-card]');
    if (el) { const keep = cardsContainer; ligarTiltCartoesPreview(el); }
}
function ligarTiltCartoesPreview(el) {
    if (REDUCED_MOTION || !el || el.dataset.tiltLigado) return;
    el.dataset.tiltLigado = '1';
    el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - .5;
        const py = (e.clientY - r.top) / r.height - .5;
        el.style.transition = 'transform .08s linear';
        el.style.transform = `rotateX(${(-py * 10).toFixed(2)}deg) rotateY(${(px * 14).toFixed(2)}deg)`;
        el.style.setProperty('--shine', (-70 + (px + .5) * 140).toFixed(1) + '%');
    });
    const soltar = () => { el.style.transition = 'transform .55s cubic-bezier(.2,1.4,.3,1)'; el.style.transform = 'rotateX(0deg) rotateY(0deg)'; el.style.setProperty('--shine', '-70%'); };
    el.addEventListener('pointerleave', soltar);
    el.addEventListener('pointerup', soltar);
    el.addEventListener('pointercancel', soltar);
}
['card-bank','card-flag','card-name','card-last4'].forEach(id => {
    const el = document.getElementById(id);
    if (el) { el.addEventListener('input', atualizarPreviaCartao); el.addEventListener('change', atualizarPreviaCartao); }
});
atualizarPreviaCartao();

// Salvar NOVO cartão
cardForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if(!currentUser && !emDemo()) return;
    const bank = document.getElementById('card-bank').value;
    const flag = document.getElementById('card-flag').value; // NOVA CAPTURA
    const name = document.getElementById('card-name').value;
    const last4 = document.getElementById('card-last4').value;
    const bill = limparValorMoeda(document.getElementById('card-bill').value);
    const limit = limparValorMoeda(document.getElementById('card-limit')?.value || '');
    const closingDay = Math.min(31, Math.max(1, parseInt(document.getElementById('card-closing')?.value || '10', 10) || 10));
    if (emDemo()) {
        allCards.push({ id: demoId('card'), bank, flag, name, last4, bill, limit, closingDay });
        showToast('Cartão criado na demonstração!');
        fecharModalCartao(); cardForm.reset(); atualizarTudoLocal(); return;
    }
    try {
        await addDoc(collection(db, "cards"), { uid: currentUser.uid, bank, flag, name, last4, bill, limit, closingDay, createdAt: new Date() });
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
    const limit = limparValorMoeda(document.getElementById('edit-card-limit')?.value || '');
    const closingDay = Math.min(31, Math.max(1, parseInt(document.getElementById('edit-card-closing')?.value || '10', 10) || 10));
    const bank = document.getElementById('edit-card-bank')?.value || 'mywallet';
    const flag = document.getElementById('edit-card-flag')?.value || 'visa';
    if (emDemo()) {
        const card = allCards.find(c => c.id === id);
        if (card) Object.assign(card, { name, bill, limit, closingDay, bank, flag });
        showToast('Cartão atualizado na demonstração!');
        fecharModalEdicaoCartao(); atualizarTudoLocal(); return;
    }
    try {
        await updateDoc(doc(db, "cards", id), { name, bill, limit, closingDay, bank, flag });
        showToast("Cartão Atualizado!");
        fecharModalEdicaoCartao();
    } catch(e) { alert("Erro ao editar cartão"); }
});

// --- CARREGAR DADOS ---
function carregarDados(uid) {
    const q = query(collection(db, "transactions"), where("uid", "==", uid));
    unsubscribeTrans = onSnapshot(q, (snapshot) => {
        if (modoDemo) return; // demo interativa: snapshot real não sobrescreve a sessão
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
    }, (err) => { console.error('carregarDados', err); toggleLoading(false); });
}

function carregarCartoes(uid) {
    const q = query(collection(db, "cards"), where("uid", "==", uid));
    unsubscribeCards = onSnapshot(q, (snapshot) => {
        if (modoDemo) return;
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
        options += `<option value="${card.id}">Cartão ${esc(card.name)} (Final ${card.last4})</option>`;
    });
    sourceSelect.innerHTML = options;
    sincronizarParcelamento();
}

function renderCards(cards) {
    cardsContainer.innerHTML = '';
    cards.forEach(card => {
        const tema = temaDoCartao(card);
        const flagLabel = flagLabels[card.flag] || 'VISA';
        const last4 = String(card.last4 || '••••').slice(-4);
        const cardHtml = `
        <div class="bank-card-wrap">
            <article class="bank-card-3d" data-bank-card style="--card-bg:${tema.bg};--card-ink:${tema.ink};--card-pattern:${tema.pattern}" aria-label="Cartão ${esc(tema.label)} final ${esc(last4)}">
                <div class="bank-card-shine"></div><div class="bank-card-edge"></div>
                <div class="bank-card-content">
                    <div class="flex justify-between items-start gap-3">
                        <div>
                            <p class="bank-card-bank">${esc(tema.label)}</p>
                            <p class="bank-card-kind">${esc(card.name || 'Cartão de crédito')}</p>
                        </div>
                        <div class="flex items-center gap-2 shrink-0">
                            <i data-lucide="nfc" class="w-6 h-6 opacity-80" aria-hidden="true"></i>
                            <button onclick="prepararEdicaoCartao('${card.id}')" aria-label="Editar cartão ${esc(card.name || '')}" class="icon-btn icon-btn-oncard"><i data-lucide="pencil" class="w-4 h-4"></i></button>
                        </div>
                    </div>
                    <div class="flex items-center justify-between gap-3">
                        <div class="bank-chip" aria-hidden="true"></div>
                        <p class="bank-card-number">••••&nbsp;••••&nbsp;••••&nbsp;${esc(last4)}</p>
                    </div>
                    <div class="bank-card-bill">
                        <p class="bank-card-meta">Fatura atual${card.closingDay ? ' · fecha dia ' + card.closingDay : ''}</p>
                        <p class="text-2xl font-bold num">${(card.bill || 0).toLocaleString('pt-BR', {style:'currency', currency:'BRL'})}</p>
                        ${card.limit ? `<p class="bank-card-meta mt-1">Limite ${card.limit.toLocaleString('pt-BR', {style:'currency', currency:'BRL'})} · disponível ${(Math.max(0, card.limit - (card.bill || 0))).toLocaleString('pt-BR', {style:'currency', currency:'BRL'})}</p>` : ''}
                        ${!activeWalletReadOnly && (card.bill || 0) > 0 ? `<button onclick="pagarFatura('${card.id}')" class="mt-2 text-xs font-bold bg-white/25 hover:bg-white/35 rounded-lg px-3 py-2 min-h-[44px]">Marcar fatura como paga</button>` : ''}
                    </div>
                    <div class="flex justify-between items-end gap-3 mt-auto">
                        <p class="bank-card-meta font-bold tracking-wider uppercase">${esc(card.name || tema.label)}</p>
                        <div class="flex items-center gap-2 shrink-0">
                            <button onclick="deletarCartao('${card.id}')" aria-label="Excluir cartão ${esc(card.name || '')}" class="icon-btn icon-btn-oncard"><i data-lucide="trash" class="w-4 h-4"></i></button>
                            <span class="bank-card-flag">${esc(flagLabel)}</span>
                        </div>
                    </div>
                </div>
            </article>
        </div>`;
        cardsContainer.innerHTML += cardHtml;
    });

    const addBtnHtml = `
        <button onclick="abrirModalCartao()" class="min-w-[120px] min-h-[212px] bg-gray-100 dark:bg-gray-800 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-[20px] flex flex-col items-center justify-center text-gray-500 cursor-pointer hover:bg-gray-200 dark:hover:bg-gray-700 transition" aria-label="Adicionar Cartão">
            <i data-lucide="plus" class="w-8 h-8 mb-2"></i>
            <span class="text-xs font-bold">Novo cartão</span>
        </button>
    `;
    if (!activeWalletReadOnly) cardsContainer.innerHTML += addBtnHtml;
    // 5.3: abre no primeiro cartão inteiro, sem fatia cortada na esquerda
    cardsContainer.scrollLeft = 0;
    const cardsEmpty = document.getElementById('cards-empty');
    if (cardsEmpty) cardsEmpty.hidden = cards.length > 0;
    if(window.lucide) lucide.createIcons();
    ligarTiltCartoes();
}

// 5.1: inclinação 3D do cartão — acompanha dedo/mouse, brilho atravessa,
// volta com mola. Não captura rolagem nem toque em botão.
function ligarTiltCartoes() {
    if (REDUCED_MOTION) return;
    cardsContainer.querySelectorAll('[data-bank-card]').forEach(el => {
        if (el.dataset.tiltLigado) return;
        el.dataset.tiltLigado = '1';
        let raf = null;
        const aplicar = (rx, ry, shine) => {
            if (raf) cancelAnimationFrame(raf);
            raf = requestAnimationFrame(() => {
                el.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateZ(0)`;
                el.style.setProperty('--shine', shine.toFixed(1) + '%');
            });
        };
        el.addEventListener('pointermove', (e) => {
            if (e.target.closest('button')) return;
            const r = el.getBoundingClientRect();
            const px = (e.clientX - r.left) / r.width - .5;
            const py = (e.clientY - r.top) / r.height - .5;
            el.style.transition = 'transform .08s linear';
            aplicar(-py * 10, px * 14, -70 + (px + .5) * 140);
        });
        const soltar = () => {
            el.style.transition = 'transform .55s cubic-bezier(.2,1.4,.3,1)';
            aplicar(0, 0, -70);
        };
        el.addEventListener('pointerleave', soltar);
        el.addEventListener('pointerup', soltar);
        el.addEventListener('pointercancel', soltar);
    });
}

// Confirmação dentro do app (modal próprio) em vez do `confirm()` nativo:
// o diálogo nativo não aparece em navegador in-app nem em automação, e o
// toque na lixeira parecia não fazer nada. Retorna true só se tocar em Sim.
let confirmarResolver = null;
window.confirmarAcao = (texto, titulo = 'Confirmar', opcoes = {}) => {
    return new Promise((resolve) => {
        confirmarResolver = resolve;
        const modal = document.getElementById('confirm-modal');
        if (!modal) { resolve(window.confirm(texto)); return; }
        document.getElementById('confirm-title').textContent = titulo;
        document.getElementById('confirm-text').textContent = texto;
        // 5.3: o botão de confirmar diz a ação de verdade — pagar fatura
        // não pode aparecer como "Sim, apagar" em vermelho de exclusão.
        const okBtn = document.getElementById('confirm-ok-btn');
        if (okBtn) {
            const perigo = opcoes.perigo !== false;
            okBtn.textContent = opcoes.okTexto || 'Sim, apagar';
            okBtn.style.background = perigo ? 'var(--expense)' : 'var(--brass)';
            okBtn.style.color = perigo ? '#fff' : 'var(--brass-ink)';
        }
        modal.classList.remove('hidden');
        if (window.lucide) lucide.createIcons();
    });
};
window.responderConfirmacao = (sim) => {
    document.getElementById('confirm-modal')?.classList.add('hidden');
    if (confirmarResolver) { confirmarResolver(sim); confirmarResolver = null; }
};

window.deletarItem = async (id) => {
    // O modal de confirmação vem ANTES do bloqueio de demo: antes o bloqueio
    // interceptava o toque e só mostrava um toast, então em demonstração
    // parecia que o Excluir não fazia nada. Agora o modal sempre aparece;
    // confirmar em demo só mostra o aviso e não apaga nada.
    const t = allTransactions.find(x => x.id === id);
    const ok = await confirmarAcao(
        t ? `Apagar "${t.desc}" (${formatBRL(Math.abs(t.amount))})?` : 'Apagar esta transação?',
        'Apagar transação');
    document.querySelectorAll('.tx-row.swiped').forEach(o => { o.classList.remove('swiped'); const b = o.querySelector('.tx-body'); if (b) b.style.transform = ''; });
    if (!ok) return;
    if (emDemo()) { allTransactions = allTransactions.filter(x => x.id !== id); showToast('Transação apagada na demonstração.'); atualizarTudoLocal(); return; }
    try { await deleteDoc(doc(db, "transactions", id)); showToast('Transação apagada.'); }
    catch (e) { alert('Erro ao apagar a transação'); }
}
window.pagarFatura = async (id) => {
    const card = allCards.find(c => c.id === id);
    if (!card) return;
    const ok = await confirmarAcao(`Marcar a fatura de ${card.name} (${formatBRL(card.bill || 0)}) como paga? Isso zera a fatura. Não lança despesa nova — a despesa já foi contada quando você comprou.`, 'Pagar fatura', { okTexto: 'Sim, marcar paga', perigo: false });
    if (!ok) return;
    if (emDemo()) { card.bill = 0; showToast('Fatura paga na demonstração!'); atualizarTudoLocal(); return; }
    try { await updateDoc(doc(db, "cards", id), { bill: 0 }); showToast('Fatura paga!'); }
    catch (e) { alert('Erro ao pagar fatura'); }
};
window.deletarCartao = async (id) => {
    const ok = await confirmarAcao('Remover este cartão?', 'Excluir cartão');
    if (!ok) return;
    if (emDemo()) { allCards = allCards.filter(c => c.id !== id); showToast('Cartão removido na demonstração.'); atualizarTudoLocal(); return; }
    await deleteDoc(doc(db, "cards", id));
};

let editModalOpenedAt = 0;
window.prepararEdicao = (id) => {
    const t = allTransactions.find(item => item.id === id);
    if (!t) return;
    document.getElementById('edit-modal').classList.remove('hidden');
    editModalOpenedAt = Date.now();
    document.getElementById('edit-id').value = id;
    document.getElementById('edit-desc').value = t.desc;
    document.getElementById('edit-amount').value = Math.abs(t.amount).toLocaleString("pt-BR", { minimumFractionDigits: 2 });
    document.getElementById('edit-date').value = t.date;
    document.getElementById('edit-category').value = t.category || 'other';
    // 5.2: na demonstração a edição funciona na sessão — campos ativos,
    // salvar visível e o aviso explica que nada vai para a conta.
    ['edit-desc', 'edit-amount', 'edit-date', 'edit-category'].forEach((fid) => { const el = document.getElementById(fid); if (el) el.disabled = false; });
    const btnSalvar = document.querySelector('#edit-form button[type="submit"]');
    if (btnSalvar) btnSalvar.style.display = '';
    const aviso = document.getElementById('edit-demo-aviso');
    if (aviso) { aviso.hidden = !modoDemo; aviso.textContent = 'Demonstração interativa: a edição vale nesta sessão e não é salva na sua conta.'; }
    atualizarHintValor(document.getElementById('edit-amount'), 'edit-amount-hint');
}
// Cancelar do Editar: o botão só dependia de `click`, que no celular só é
// disparado num toque limpo (sem deslizar o dedo) — o 1º toque era engolido.
// Agora o `pointerup` fecha no 1º toque físico, e o `click` ignora o clique
// fantasma do toque que abriu o modal (o iOS dispara o click desse toque
// sobre o modal que acabou de aparecer).
window.fecharModal = (ev) => { if (ev && ev.type === 'click' && Date.now() - editModalOpenedAt < 350) return; document.getElementById('edit-modal').classList.add('hidden'); document.querySelectorAll('.tx-row.swiped').forEach(o => { o.classList.remove('swiped'); const b = o.querySelector('.tx-body'); if (b) b.style.transform = ''; }); };
document.getElementById('edit-cancel-btn')?.addEventListener('pointerup', (e) => { const b = e.currentTarget, r = b.getBoundingClientRect(); if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) window.fecharModal(); });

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
    if (emDemo()) {
        if (original) Object.assign(original, { desc, amount: finalAmount, date: dateVal, category: categoryVal });
        ordenarTransacoes();
        if (monthFilter && dateVal) monthFilter.value = dateVal.slice(0, 7);
        showToast('Editado na demonstração!'); fecharModal(); atualizarTudoLocal(); return;
    }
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

// Um widget quebrado não pode deixar a tela vazia: cada render roda
// isolado e o erro vai só para o console. Antes, uma exceção em qualquer
// render no meio da lista travava todos os renders seguintes (saldo em
// R$ 0,00, "Carregando..." preso, rosca vazia).
function rodarSeguro(nome, fn) {
    try { fn(); } catch (e) { console.error('render:' + nome, e); }
}

function aplicarFiltro() {
    const mesSelecionado = monthFilter.value;
    let base;
    if (!mesSelecionado) { base = allTransactions; }
    else { base = allTransactions.filter(t => t.date && t.date.startsWith(mesSelecionado)); }
    const searchVal = document.getElementById('search-input')?.value || '';
    const catVal = document.getElementById('category-filter')?.value || '';
    transacoesMesSelecionado = base;
    // 5.2: busca/categoria filtram SÓ a lista de Transações. Visão geral,
    // metas, orçamento, previsão, insights e simulador usam a base do mês.
    filteredTransactions = filterTransactions(base, { search: searchVal, category: catVal });
    rodarSeguro('renderList', () => renderList(filteredTransactions, { mesSemDados: base.length === 0 }));
    rodarSeguro('renderValues', () => renderValues(base));
    rodarSeguro('renderCharts', () => renderCharts(base));
    rodarSeguro('renderMetas', renderMetas);
    rodarSeguro('renderLembretes', renderLembretes);
    rodarSeguro('renderMonthlySections', renderMonthlySections);
    rodarSeguro('renderAttention', renderAttention);
    rodarSeguro('renderForecastInsights', renderForecastInsights);
    rodarSeguro('renderBudget', renderBudget);
    rodarSeguro('renderSubscriptions', renderSubscriptions);
    rodarSeguro('renderPatrimony', renderPatrimony);
    // 5.2: simulador acompanha o mês selecionado. Ao trocar de mês ele
    // recarrega daquele mês; dentro do mesmo mês, só recarrega se a pessoa
    // ainda não mexeu nos controles (não apaga a simulação manual).
    if (simMesPreenchido !== mesSelecionado || !simEditadoManual) {
        window.preencherSimuladorComMesAtual(true);
    }
}

function renderCharts(transactions) {
    // Aba Visão geral oculta => canvas tem tamanho 0: adiar (mostrarAba
    // redesenha ao abrir a aba). Criar gráfico aqui travava/quebrava o app.
    const painelOverview = document.getElementById('tab-overview');
    if (painelOverview && painelOverview.hidden) { lastChartSig = ''; return; }
    const chartSig = (transactions || []).map(t => t.id + ':' + t.amount).join(',') + '|' + (document.documentElement.classList.contains('dark') ? 'dark' : 'light');
    if (chartSig === lastChartSig) return;
    lastChartSig = chartSig;
    try { renderChartsInner(transactions); } catch (e) { console.error('renderCharts', e); lastChartSig = ''; }
}
function renderChartsInner(transactions) {
    const isDark = document.documentElement.classList.contains('dark');
    const textColor = isDark ? '#E8DFC8' : '#5B6068';
    const gridColor = isDark ? '#1B1F26' : '#E3E1D8';

    const ctxDonut = document.getElementById('expenseChart');
    const byCat = expenseByCategory(transactions);
    const expense = byCat.reduce((acc, c) => acc + c.amount, 0);
    // 4.3: total no centro da rosca (antes ficava vazio).
    const donutCenter = document.getElementById('donut-center');
    const donutTotal = document.getElementById('donut-total');
    const donutCenterLabel = document.getElementById('donut-center-label');
    if (donutTotal) donutTotal.textContent = formatBRL(expense);
    if (donutCenterLabel) donutCenterLabel.textContent = 'saídas no mês';
    if (donutCenter) donutCenter.hidden = expense === 0;
    const selecionarFatia = (c) => {
        if (!c) return;
        const total = byCat.reduce((acc, x) => acc + x.amount, 0);
        const pct = total > 0 ? Math.round(c.amount / total * 100) : 0;
        const label = categoryConfig[c.category]?.label || c.category;
        if (donutTotal) donutTotal.textContent = formatBRL(c.amount);
        if (donutCenterLabel) donutCenterLabel.textContent = label;
        const det = document.getElementById('donut-detail');
        if (det) det.innerHTML = `<b style="color:var(--text)">${esc(label)}:&nbsp;${formatBRL(c.amount)}</b> — ${pct}% das saídas deste mês.`;
        document.querySelectorAll('#donut-legend .donut-legend-btn').forEach(b => b.classList.toggle('active', b.dataset.cat === c.category));
    };
    const legendBox = document.getElementById('donut-legend');
    if (legendBox) {
        legendBox.innerHTML = byCat.map((c, i) => `<button type="button" class="donut-legend-btn" data-cat="${esc(c.category)}" aria-label="Ver ${esc(categoryConfig[c.category]?.label || c.category)}:&nbsp;${formatBRL(c.amount)}"><span class="donut-dot" style="background:${CATEGORY_COLORS[i % CATEGORY_COLORS.length]}"></span>${esc(categoryConfig[c.category]?.label || c.category)} · ${formatBRL(c.amount)}</button>`).join('');
        legendBox.querySelectorAll('.donut-legend-btn').forEach(btn => btn.addEventListener('click', () => selecionarFatia(byCat.find(c => c.category === btn.dataset.cat))));
    }
    const detInicial = document.getElementById('donut-detail');
    if (detInicial && expense > 0) detInicial.textContent = 'Toque numa fatia ou numa categoria abaixo para ver o valor no centro.';

    if (donutChartInstance) donutChartInstance.destroy();
    if (expense === 0) {
        document.getElementById('no-data-msg').classList.remove('hidden');
        ctxDonut.style.display = 'none';
    } else {
        document.getElementById('no-data-msg').classList.add('hidden');
        ctxDonut.style.display = 'block';
        donutChartInstance = new Chart(ctxDonut, {
            type: 'doughnut',
            data: { labels: byCat.map(c => categoryConfig[c.category]?.label || c.category), datasets: [{ data: byCat.map(c => c.amount), backgroundColor: byCat.map((_, i) => CATEGORY_COLORS[i % CATEGORY_COLORS.length]), borderWidth: 0, hoverOffset: 16, hoverBorderWidth: 2, hoverBorderColor: isDark ? '#14171C' : '#F6F4EF' }] },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                // 5.2: toque generoso — nearest sem exigir acertar a fatia
                // em cheio; mostra categoria e valor no centro da rosca.
                interaction: { mode: 'nearest', intersect: false },
                events: ['click', 'touchstart', 'touchmove', 'mousemove', 'mouseout'],
                onClick: (evt, elements) => {
                    let els = elements;
                    if ((!els || !els.length) && donutChartInstance) {
                        els = donutChartInstance.getElementsAtEventForMode(evt, 'nearest', { intersect: false }, false);
                    }
                    if (els && els.length) selecionarFatia(byCat[els[0].index]);
                },
                onHover: (evt, elements) => {
                    let els = elements;
                    if ((!els || !els.length) && donutChartInstance && evt && evt.type === 'mousemove') {
                        els = donutChartInstance.getElementsAtEventForMode(evt, 'nearest', { intersect: false }, false);
                    }
                    if (els && els.length) selecionarFatia(byCat[els[0].index]);
                },
                plugins: { 
                    legend: { display: false }, // legenda própria em botões abaixo (tocável)
                    // NOVA CONFIGURAÇÃO DO PLUGIN DE DATALABELS
                    datalabels: {
                        color: '#fff',
                        font: { weight: 'bold' },
                        clip: false,
                        formatter: (value, ctx) => {
                            if(value === 0) return '';
                            let sum = 0;
                            let dataArr = ctx.chart.data.datasets[0].data;
                            dataArr.map(data => { sum += data; });
                            const pct = Math.round(value * 100 / sum);
                            // Fatias pequenas (<12%) nao cabem no rotulo: o
                            // "8%" era cortado na borda do grafico.
                            if (pct < 12) return '';
                            return pct + '%';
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
            datasets: [{ label: 'Gastos Diários', data: Object.values(expensesByDay), borderColor: '#C9A35C', backgroundColor: 'rgba(201, 163, 92, 0.12)', tension: 0.4, fill: true, pointRadius: 2, pointHoverRadius: 6, pointHitRadius: 14 }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            // Toque num ponto mostra o gasto daquele dia na hora. Antes o
            // clique só contava se acertasse o pontinho (raio 2) em cheio —
            // no celular o toque nunca registrava. Com modo `index` sem
            // exigir interseção e raio de toque 14, tocar perto do ponto
            // já mostra o detalhe daquele dia.
            interaction: { mode: 'index', intersect: false },
            onClick: (evt, elements) => {
                const det = document.getElementById('line-detail');
                if (!det) return;
                if (!elements.length && lineChartInstance) {
                    elements = lineChartInstance.getElementsAtEventForMode(evt, 'index', { intersect: false }, false);
                }
                if (!elements.length) return;
                const i = elements[0].index;
                const dia = Number(Object.keys(expensesByDay)[i] || 0);
                const valor = expensesByDay[dia] || 0;
                const mes = formatMonthLabel(monthFilter.value);
                det.innerHTML = dia > 0
                    ? `<b style="color:var(--text)">Dia ${dia} de ${mes}:&nbsp;${formatBRL(valor)} em gastos.</b>`
                    : 'Toque num ponto do gráfico para ver o gasto daquele dia.';
            },
            scales: { y: { grid: { color: gridColor }, suggestedMax: Math.max(100, Math.max(...Object.values(expensesByDay)) * 1.25), ticks: { color: textColor, callback: (v) => 'R$ ' + Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 0 }) } }, x: { grid: { display: false }, ticks: { color: textColor, autoSkip: false, maxRotation: 0, callback: (v, i) => (i % 5 === 0 || i === diasNoMes - 1) ? String(i + 1) : '' } } },
            plugins: {
                legend: { display: false },
                datalabels: { display: false }, // Desativa labels no gráfico de linha pra não poluir
                tooltip: { callbacks: { label: (ctx) => ` Dia ${ctx.label}:&nbsp;${formatBRL(ctx.parsed.y)} em gastos` } }
            } 
        }
    });
}

function renderList(transactions, opts = {}) {
    listElement.innerHTML = '';
    if (transactions.length === 0) {
        // 4.4: mês selecionado sem lançamentos, mas com dados em outros
        // meses — antes a lista sumia e parecia que tudo tinha apagado.
        if (opts.mesSemDados && allTransactions.length) {
            const rotuloMes = monthFilter?.value ? formatMonthLabel(monthFilter.value) : 'este mês';
            listElement.innerHTML = `<div class="empty-state"><i data-lucide="calendar"></i><p class="font-bold" style="color:var(--text)">Sem lançamentos em ${esc(rotuloMes)}</p><p class="text-sm">Nada neste mês — os seus lançamentos estão em outros meses e continuam salvos.</p><button type="button" onclick="irParaUltimoMesComDados()" class="mt-3 px-4 py-2 btn-brand text-sm">Ver último mês com dados</button></div>`;
        } else {
            listElement.innerHTML = `<div class="empty-state"><i data-lucide="wallet"></i><p class="font-bold" style="color:var(--text)">Nenhuma transação ainda</p><p class="text-sm">Adicione a primeira e ela aparece aqui.</p><button type="button" onclick="abrirSheetAdicionar()" class="mt-3 px-4 py-2 btn-brand text-sm">Adicionar a primeira</button></div>`;
        }
        if (window.lucide) lucide.createIcons();
        return;
    }
    transactions.forEach(t => {
        const conf = categoryConfig[t.category] || categoryConfig['other'];
        const isExpense = t.amount < 0;
        let fonteIcone = '';
        if (t.source && t.source !== 'wallet') fonteIcone = '<i data-lucide="credit-card" class="w-3 h-3 ml-1" style="color:var(--lime-ink)"></i>';
        const row = document.createElement('div');
        row.className = "tx-row";
        row.dataset.id = t.id;
        row.innerHTML = `
            <div class="tx-actions" aria-hidden="true">
                <button type="button" onclick="prepararEdicao('${t.id}')" class="tx-edit">Editar</button>
                <button type="button" onclick="deletarItem('${t.id}')" class="tx-del">Excluir</button>
            </div>
            <div class="tx-body">
                <div class="p-2 rounded-xl ${conf.bg} ${conf.color} shrink-0"><i data-lucide="${conf.icon}" class="w-4 h-4"></i></div>
                <div class="flex-1 min-w-0">
                    <p class="text-sm font-semibold tx-desc" style="color:var(--text)">${esc(t.desc)} ${fonteIcone}</p>
                    <p class="text-xs" style="color:var(--muted)">${(conf.label.toLowerCase() === (t.desc || '').trim().toLowerCase() ? '' : conf.label + ' · ')}${formatarData(t.date)} · ${isExpense ? 'Saída' : 'Entrada'}</p>
                </div>
                <p class="text-sm font-bold num whitespace-nowrap" style="color:${isExpense ? 'var(--expense)' : 'var(--income)'}">${isExpense ? '−' : '+'}${Math.abs(t.amount).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>
                <div class="flex gap-2 shrink-0">
                    <button onclick="prepararEdicao('${t.id}')" aria-label="Editar" class="icon-btn"><i data-lucide="pencil" class="w-4 h-4"></i></button>
                    <button onclick="deletarItem('${t.id}')" aria-label="Excluir" class="icon-btn icon-btn-danger"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
                </div>
            </div>`;
        listElement.appendChild(row);
    });
    if (window.lucide) lucide.createIcons();
}

function renderValues(transactions) {
    const amounts = transactions.map(t => t.amount);
    const total = amounts.reduce((acc, item) => acc + item, 0);
    const income = amounts.filter(item => item > 0).reduce((acc, item) => acc + item, 0);
    const expense = amounts.filter(item => item < 0).reduce((acc, item) => acc + item, 0);
    const format = (val) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);
    animarNumero(document.getElementById('display-total'), total, format);
    animarNumero(document.getElementById('display-income'), income, format);
    animarNumero(document.getElementById('display-expense'), Math.abs(expense), format);
    const compacto = document.getElementById('compact-saldo');
    if (compacto) compacto.textContent = format(total);
    // 4.2 — anel do herói: % da renda guardado no mês (nunca inventa valor,
    // usa só entradas e saídas já calculadas aqui).
    const guardado = income > 0 ? Math.max(0, Math.min(100, Math.round((income + expense) / income * 100))) : 0;
    const ringFg = document.getElementById('hero-ring-fg');
    const ringPct = document.getElementById('hero-ring-pct');
    const savedPct = document.getElementById('hero-saved-pct');
    const CIRC = 527.79; // anel heroi 4.3: raio 84
    if (ringFg) ringFg.style.strokeDashoffset = String(CIRC * (1 - guardado / 100));
    if (ringPct) ringPct.textContent = guardado + '%';
    if (savedPct) savedPct.textContent = guardado + '%';
    iniciarEntradaGSAP();
    const rotuloMes = document.getElementById('hero-month-label');
    if (rotuloMes && monthFilter?.value) rotuloMes.textContent = formatMonthLabel(monthFilter.value);
}

// ==================== MyWallet 2.0 — Fases 1 a 4 ====================
// Fase 1: metas, contas fixas/recorrentes, perfil/plano, exportar PDF.
// Fase 2: lembretes, histórico mensal, evolução, comparativo, busca e filtros.
// Fase 3: compartilhamento de carteira (plano Pro, demonstração).
// Fase 4: funções puras em finance.js (testadas) + cache de gráficos.

// 4.3: micro-interacao do anel heroi - tocar no anel alterna entre o
// valor e o percentual guardado, com um pulso do GSAP. Sem GSAP ou com
// movimento reduzido, so alterna, sem animacao.
let anelMostraPct = false;
function inicializarAnelHeroi() {
    const anel = document.getElementById('hero-ring-big');
    if (!anel || anel.dataset.init) return;
    anel.dataset.init = '1';
    const alternar = () => {
        anelMostraPct = !anelMostraPct;
        const val = document.getElementById('display-total');
        const pct = document.getElementById('hero-ring-pct');
        if (val) val.hidden = anelMostraPct;
        if (pct) pct.hidden = !anelMostraPct;
        if (window.gsap && !REDUCED_MOTION) window.gsap.fromTo(anel, { scale: 1 }, { scale: 1.05, duration: 0.18, yoyo: true, repeat: 1, ease: 'power2.out', clearProps: 'transform' });
    };
    anel.addEventListener('click', alternar);
    anel.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alternar(); } });
}
inicializarAnelHeroi();

function atualizarPlanoUI() {
    const badge = document.getElementById('plan-badge');
    // O selo "(demo)" só aparece no modo demonstração: antes, qualquer
    // conta real com plano Pro também mostrava "Pro (demo)" — e uma conta
    // real logada foi confundida com a demo na verificação.
    if (badge) badge.textContent = rotuloPlano(userProfile.plan, typeof modoDemo !== 'undefined' && modoDemo);
    const info = document.getElementById('plan-info');
    const proAtivo = modoDemo || userProfile.plan === 'pro';
    if (info) info.textContent = proAtivo
        ? 'Plano Pro (demonstração) ativo: compartilhamento de carteira liberado nesta sessão. Nada é cobrado e nada é salvo na conta.'
        : 'Plano Gratuito: todas as funções de controle, metas e contas fixas. O Pro libera compartilhar a carteira.';
    const btn = document.getElementById('pro-btn');
    if (btn) btn.style.display = proAtivo ? 'none' : '';
    // 5.3: com o Pro já ativo (demo), o passo 1 não manda tocar num
    // botão de ativação que nem aparece.
    const passo1 = document.getElementById('share-step-1');
    if (passo1) passo1.textContent = proAtivo
        ? 'O Pro (demonstração) já está ativo: o compartilhamento está liberado, nada é cobrado.'
        : 'Ative o Pro (demonstração — nada é cobrado) no botão acima.';
}

function carregarPerfil(uid) {
    const ref = doc(db, 'users', uid);
    if (unsubscribeProfile) unsubscribeProfile();
    unsubscribeProfile = onSnapshot(ref, async (snap) => {
        if (modoDemo) return;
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
    if (emDemo()) { userProfile = { ...userProfile, plan: 'pro' }; atualizarPlanoUI(); showToast('Plano Pro ativo na demonstração!'); return; }
    if (!currentUser) return;
    try { await setDoc(doc(db, 'users', currentUser.uid), { plan: 'pro', updatedAt: serverTimestamp() }, { merge: true }); showToast('Plano Pro ativado (demonstração)!'); }
    catch (e) { alert('Erro ao ativar Pro'); }
};

function carregarMetas(uid) {
    const q = query(collection(db, 'goals'), where('uid', '==', uid));
    if (unsubscribeGoals) unsubscribeGoals();
    unsubscribeGoals = onSnapshot(q, (snap) => {
        if (modoDemo) return;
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
        const spent = Math.abs(baseDoMesSelecionado().filter(t => t.category === g.category && t.amount < 0).reduce((a, t) => a + t.amount, 0));
        const p = goalProgress(spent, g.limit);
        const label = categoryConfig[g.category]?.label || g.category;
        return `<div class="mb-3">
            <div class="flex justify-between text-sm"><span class="font-medium dark:text-gray-200">${label}</span><span class="text-gray-500">${formatBRL(spent)} de ${formatBRL(g.limit)}</span></div>
            <div class="h-2 bg-gray-200 dark:bg-gray-700 rounded-full mt-1"><div class="h-2 rounded-full ${p.over ? 'bg-red-500' : 'bg-emerald-500'}" style="width:${p.pct}%"></div></div>
            <div class="flex justify-between text-xs mt-1"><span class="text-gray-400">${p.pct}% usado${p.over ? ' — acima da meta!' : ''}</span>${activeWalletReadOnly ? '' : `<button onclick="deletarMeta('${g.id}')" class="mini-btn mini-btn-danger">Excluir</button>`}</div>
        </div>`;
    }).join('');
}

window.deletarMeta = async (id) => { const ok = await confirmarAcao('Excluir esta meta?', 'Excluir meta'); if (!ok) return; if (emDemo()) { allGoals = allGoals.filter(g => g.id !== id); showToast('Meta excluída na demonstração.'); atualizarTudoLocal(); return; } await deleteDoc(doc(db, 'goals', id)); };
window.abrirModalMeta = () => document.getElementById('goal-modal')?.classList.remove('hidden');
window.fecharModalMeta = () => document.getElementById('goal-modal')?.classList.add('hidden');

function carregarRecorrentes(uid) {
    const q = query(collection(db, 'recurring'), where('uid', '==', uid));
    if (unsubscribeRecurring) unsubscribeRecurring();
    unsubscribeRecurring = onSnapshot(q, (snap) => {
        if (modoDemo) return;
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
            <div><p class="font-medium dark:text-gray-200">${esc(r.desc)}</p><p class="text-xs text-gray-400">Dia ${r.day} · ${label}</p></div>
            <div class="flex items-center gap-2">
                <span class="font-bold ${signed < 0 ? 'text-red-500' : 'text-green-500'}">${formatBRL(Math.abs(signed))}</span>
                ${activeWalletReadOnly ? '' : `<button onclick="gerarRecorrente('${r.id}')" class="mini-btn">Gerar no mês</button>
                <button onclick="deletarRecorrente('${r.id}')" class="mini-btn mini-btn-danger">Excluir</button>`}
            </div>
        </div>`;
    }).join('');
}

window.deletarRecorrente = async (id) => { const ok = await confirmarAcao('Excluir esta conta fixa?', 'Excluir conta fixa'); if (!ok) return; if (emDemo()) { allRecurring = allRecurring.filter(r => r.id !== id); showToast('Conta fixa excluída na demonstração.'); atualizarTudoLocal(); return; } await deleteDoc(doc(db, 'recurring', id)); };
window.abrirModalRecorrente = () => document.getElementById('recurring-modal')?.classList.remove('hidden');
window.fecharModalRecorrente = () => document.getElementById('recurring-modal')?.classList.add('hidden');

window.gerarRecorrente = async (id) => {
    const r = allRecurring.find(x => x.id === id);
    if (!r || (!activeWalletUid && !emDemo())) return;
    // 5.2: gera no mês selecionado, não sempre no mês de hoje.
    const month = mesSelecionadoAtual() || (() => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`; })();
    if (r.lastGenerated === month) return showToast('Já gerada neste mês.');
    const due = dueDateForMonth(r.day, Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1);
    const dateStr = `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, '0')}-${String(due.getDate()).padStart(2, '0')}`;
    const amount = (r.type === 'expense' ? -1 : 1) * Math.abs(Number(r.amount) || 0);
    if (emDemo()) {
        allTransactions.push({ id: demoId('tx'), desc: r.desc, amount, date: dateStr, category: r.category, source: 'wallet', recurringId: id });
        r.lastGenerated = month;
        ordenarTransacoes();
        showToast('Conta lançada no mês (demonstração)!');
        atualizarTudoLocal(); return;
    }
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
    const mesSel = mesSelecionadoAtual();
    const mesAtualStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    if (mesSel && mesSel !== mesAtualStr) {
        const lista = allRecurring.filter(x => x.active !== false).slice().sort((x, y) => (x.day || 1) - (y.day || 1));
        box.innerHTML = lista.length
            ? `<p class="text-xs text-gray-400 mb-2">Vencimentos de ${esc(formatMonthLabel(mesSel))} (mês selecionado):</p>` + lista.map(r => `<p class="text-sm dark:text-gray-200 py-0.5">Dia ${r.day} de ${esc(formatMonthLabel(mesSel))}: ${esc(r.desc)} — ${formatBRL(r.amount)}${r.lastGenerated === mesSel ? ' · já lançada' : ''}</p>`).join('')
            : '<p class="text-sm text-gray-400">Nenhuma conta fixa cadastrada.</p>';
        return;
    }
    const items = [];
    for (const r of allRecurring.filter(x => x.active !== false)) {
        const due = dueDateForMonth(r.day, now.getFullYear(), now.getMonth());
        const d = daysUntil(due, now);
        const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        if (r.lastGenerated === month) continue;
        if (d < 0) items.push(`<p class="text-sm text-red-500 font-medium">Vencida há ${Math.abs(d)} dia(s): ${esc(r.desc)} — ${formatBRL(r.amount)}</p>`);
        else if (d === 0) items.push(`<p class="text-sm text-amber-500 font-medium">Vence hoje: ${esc(r.desc)} — ${formatBRL(r.amount)}</p>`);
        else if (d <= 3) items.push(`<p class="text-sm text-amber-500">Vence em ${d} dia(s): ${esc(r.desc)} — ${formatBRL(r.amount)}</p>`);
    }
    box.innerHTML = items.length ? items.join('') : '<div class="empty-state"><i data-lucide="bell"></i><p class="font-bold" style="color:var(--text)">Nada vencendo nos próximos 3 dias</p><p class="text-sm">Suas contas fixas aparecem aqui quando estiverem perto do vencimento.</p></div>';
    if (window.lucide) lucide.createIcons();
}

const NOMES_MESES_CURTO = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
function formatMonthLabel(monthKey) {
    const m = String(monthKey || '').match(/^(\d{4})-(\d{2})$/);
    if (!m) return monthKey;
    return `${NOMES_MESES_CURTO[Number(m[2]) - 1]} ${m[1]}`;
}

function renderMonthlySections() {
    const selectedMonth = monthFilter?.value || '';
    const themeSig = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
    const sig = selectedMonth + '|' + themeSig + '|' + allTransactions.map(t => t.id + ':' + t.amount + ':' + t.date).join(',');
    if (sig === monthlySig) return;
    monthlySig = sig;
    const groups = groupByMonth(allTransactions);
    // 4.4: o histórico mostra os meses COM dados — antes, ao trocar para
    // um mês sem dados, a lista sumia ("Sem histórico ainda").
    const last6 = groups.slice(-6);
    const hist = document.getElementById('monthly-history');
    if (hist) {
        hist.innerHTML = last6.length ? [...last6].reverse().map(g => `
            <button onclick="selecionarMes('${g.month}')" class="hist-row w-full py-2 border rounded-xl px-3 text-sm hover:bg-gray-50 dark:hover:bg-gray-800" style="background:var(--surface2);border-color:var(--line)">
                <span class="hist-main"><span class="font-medium dark:text-gray-200 whitespace-nowrap">${formatMonthLabel(g.month)}</span>
                <span class="hist-vals"><span class="text-green-500 whitespace-nowrap">+${formatBRL(g.income)}</span>
                <span class="text-red-500 whitespace-nowrap">−${formatBRL(g.expense)}</span>
                <span class="font-bold dark:text-gray-100 whitespace-nowrap">${formatBRL(g.balance)}</span></span></span>
                <span class="row-chev" aria-hidden="true">›</span>
            </button>`).join('') : '<p class="text-sm text-gray-400">Sem histórico ainda.</p>';
    }
    const cmp = compareForMonth(groups, selectedMonth || (groups.length ? groups[groups.length - 1].month : ''));
    const cmpBody = document.getElementById('compare-body');
    if (cmpBody) {
        const semDados = cmp.prev.income === 0 && cmp.prev.expense === 0 && cmp.prev.balance === 0
            && cmp.cur.income === 0 && cmp.cur.expense === 0 && cmp.cur.balance === 0;
        if (semDados) { cmpBody.innerHTML = '<p class="text-sm text-gray-400">Sem lançamentos neste mês nem no anterior para comparar.</p>'; }
        else {
            const fmtPct = (v) => v === null ? '—' : (v > 0 ? '+' : '') + v.toFixed(0) + '%';
            const row = (label, prev, cur, delta) => `
                <div class="cmp-row">
                    <div class="cmp-label">${label}</div>
                    <div class="cmp-vals"><span class="text-gray-400">Ant.</span><span>${formatBRL(prev)}</span><span class="cmp-arrow">→</span><span class="cmp-cur">${formatBRL(cur)}</span><span class="cmp-delta">${delta}</span></div>
                </div>`;
            // 4.3: sem a linha "Saldo" - o saldo aparece uma so vez, no
            // anel do heroi; aqui ficam so as variacoes de entradas/saidas.
            cmpBody.innerHTML =
                row('Entradas', cmp.prev.income, cmp.cur.income, fmtPct(cmp.incomeDelta)) +
                row('Saídas', cmp.prev.expense, cmp.cur.expense, fmtPct(cmp.expenseDelta));
        }
    }
    evoLast6 = last6;
    desenharEvolucao();
}

// ==================== MyWallet 4.2 — GSAP, anel, toggle da evolução ====================
// Entrada orquestrada (GSAP + motion-design): UMA sequência curta na abertura,
// só nos cartões visíveis da aba Visão geral, stagger de 0,06s, 0,35s, ease
// power3.out. Nunca esconde nada com opacity:0 no CSS (o bug da 4.0 era esse:
// cartões em abas ocultas ficavam invisíveis no celular). Sem GSAP, sem rede
// ou com prefers-reduced-motion, a tela nasce normal e nada fica escondido.
let evoMode = 'both';
let evoLast6 = [];
function desenharEvolucao() {
    // 4.3: estado vazio honesto - com dados de um so mes, o grafico enorme
    // com uma barra so mente sobre a evolucao; mostra o resumo do mes.
    const emptyEl = document.getElementById('evolution-empty');
    const wrapEl = document.getElementById('evolution-wrap');
    if (evoLast6.length <= 1) {
        if (evolutionChartInstance) { evolutionChartInstance.destroy(); evolutionChartInstance = null; }
        if (wrapEl) wrapEl.hidden = true;
        if (emptyEl) {
            emptyEl.hidden = false;
            const vals = document.getElementById('evolution-empty-vals');
            if (vals && evoLast6.length === 1) {
                const g = evoLast6[0];
                vals.textContent = `${formatMonthLabel(g.month)}: entradas ${formatBRL(g.income)} · saídas ${formatBRL(g.expense)} · saldo ${formatBRL(g.balance)}.`;
            } else if (vals) vals.textContent = '';
            if (window.lucide) lucide.createIcons();
        }
        return;
    }
    if (wrapEl) wrapEl.hidden = false;
    if (emptyEl) emptyEl.hidden = true;
    const ctx = document.getElementById('evolutionChart');
    if (!ctx || !window.Chart || ctx.offsetParent === null) return;
    if (evolutionChartInstance) evolutionChartInstance.destroy();
    const isDark = document.documentElement.classList.contains('dark');
    const sets = [];
    if (evoMode !== 'expense') sets.push({ label: 'Entradas', data: evoLast6.map(g => g.income), backgroundColor: '#5FC98B' });
    if (evoMode !== 'income') sets.push({ label: 'Saídas', data: evoLast6.map(g => g.expense), backgroundColor: '#E8836B' });
    try { evolutionChartInstance = new Chart(ctx, {
        type: 'bar',
        data: { labels: evoLast6.map(g => formatMonthLabel(g.month)), datasets: sets },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: isDark ? '#E8DFC8' : '#5B6068', boxWidth: 12 } }, datalabels: { display: false } }, scales: { y: { ticks: { color: isDark ? '#E8DFC8' : '#5B6068', callback: (v) => 'R$ ' + Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 0 }) } }, x: { ticks: { color: isDark ? '#E8DFC8' : '#5B6068' } } } },
    }); } catch (e) { console.error('evolutionChart', e); }
}
window.setEvoMode = (mode) => {
    evoMode = mode;
    document.querySelectorAll('.evo-toggle-btn').forEach(b => b.classList.toggle('active', b.dataset.evo === mode));
    desenharEvolucao();
};
function iniciarEntradaGSAP() {
    if (window.__mwEntrada42 || REDUCED_MOTION || !window.gsap) return;
    const painel = document.getElementById('tab-overview');
    if (!painel || painel.hidden) return;
    const alvos = [...painel.querySelectorAll('.bento-hero, .bento-tile, .mw-card')].filter(el => el.offsetParent !== null).slice(0, 8);
    if (!alvos.length) return;
    window.__mwEntrada42 = true;
    const mm = window.gsap.matchMedia ? window.gsap.matchMedia() : null;
    const rodar = () => {
        window.gsap.fromTo(alvos, { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, ease: 'power3.out', stagger: 0.06, overwrite: 'auto', clearProps: 'transform,opacity' });
        const fg = document.getElementById('hero-ring-fg');
        if (fg) window.gsap.fromTo(fg, { strokeDashoffset: 527.79 }, { strokeDashoffset: Number(fg.style.strokeDashoffset) || 0, duration: 0.7, ease: 'power3.out' });
    };
    if (mm) mm.add('(min-width: 768px)', rodar, painel);
    else rodar();
    // Rede de segurança: se o GSAP travar no meio, nada fica invisível.
    setTimeout(() => { alvos.forEach(el => { el.style.opacity = ''; el.style.transform = ''; }); }, 2000);
}

// 4.4: atalho do estado vazio de mês sem dados.
window.irParaUltimoMesComDados = () => {
    const groups = groupByMonth(allTransactions);
    if (!groups.length || !monthFilter) return;
    monthFilter.value = groups[groups.length - 1].month;
    aplicarFiltro();
};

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
        <p>Entradas:&nbsp;${formatBRL(totals.income)} · Saídas:&nbsp;${formatBRL(totals.expense)} · Saldo:&nbsp;${formatBRL(totals.balance)}</p>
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
        if (modoDemo) return;
        sharedWithMe = [];
        snap.forEach(d => sharedWithMe.push({ id: d.id, ...d.data() }));
        renderSharedLists();
    });
    const ref = doc(db, 'shares', user.uid);
    if (unsubscribeMyShares) unsubscribeMyShares();
    unsubscribeMyShares = onSnapshot(ref, (snap) => {
        if (modoDemo) return;
        myShares = snap.exists() ? snap.data() : null;
        renderSharedLists();
    });
}

function renderSharedLists() {
    const mine = document.getElementById('my-shares-list');
    if (mine) mine.innerHTML = myShares?.guests?.length
        ? myShares.guests.map(g => `<p class="text-sm dark:text-gray-200">Compartilhado com ${esc(g)}</p>`).join('')
        : '<p class="text-sm text-gray-400">Você ainda não compartilhou sua carteira.</p>';
    const theirs = document.getElementById('shared-list');
    if (theirs) {
        theirs.innerHTML = sharedWithMe.length
            ? sharedWithMe.map(s => `<button onclick="trocarCarteira('${s.ownerUid}', '${(s.ownerEmail || '').replace(/['\\]/g, '')}', true)" class="w-full text-left text-sm py-2.5 px-3 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 dark:text-gray-200 flex items-center justify-between gap-2" style="background:var(--surface2);border:1px solid var(--line)"><span>Carteira de ${esc(s.ownerEmail || s.ownerUid)}</span><span class="row-chev" aria-hidden="true">›</span></button>`).join('')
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
    if (unsubscribeAccounts) unsubscribeAccounts();
    if (unsubscribeDreams) unsubscribeDreams();
    if (unsubscribeBudgets) unsubscribeBudgets();
    if (unsubscribeInvestments) unsubscribeInvestments();
    carregarDados(uid);
    carregarCartoes(uid);
    carregarMetas(uid);
    carregarRecorrentes(uid);
    carregarContas(uid);
    carregarSonhos(uid);
    carregarOrcamento(uid);
    carregarInvestimentos(uid);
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
    if (unsubscribeAccounts) unsubscribeAccounts();
    if (unsubscribeDreams) unsubscribeDreams();
    if (unsubscribeBudgets) unsubscribeBudgets();
    if (unsubscribeInvestments) unsubscribeInvestments();
    carregarDados(currentUser.uid);
    carregarCartoes(currentUser.uid);
    carregarMetas(currentUser.uid);
    carregarRecorrentes(currentUser.uid);
    carregarContas(currentUser.uid);
    carregarSonhos(currentUser.uid);
    carregarOrcamento(currentUser.uid);
    carregarInvestimentos(currentUser.uid);
};

document.getElementById('goal-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if ((!currentUser && !emDemo()) || activeWalletReadOnly) return;
    const category = document.getElementById('goal-category').value;
    const limit = limparValorMoeda(document.getElementById('goal-limit').value);
    if (limit <= 0) return alert('Valor inválido');
    if (emDemo()) { allGoals.push({ id: demoId('meta'), category, limit, month: monthFilter?.value || '' }); showToast('Meta criada na demonstração!'); fecharModalMeta(); e.target.reset(); atualizarTudoLocal(); return; }
    try {
        await addDoc(collection(db, 'goals'), { uid: activeWalletUid, category, limit, month: monthFilter?.value || '', createdAt: new Date() });
        showToast('Meta criada!');
        fecharModalMeta();
        e.target.reset();
    } catch (err) { alert('Erro ao criar meta'); }
});

document.getElementById('recurring-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if ((!currentUser && !emDemo()) || activeWalletReadOnly) return;
    const desc = document.getElementById('rec-desc').value;
    const amount = limparValorMoeda(document.getElementById('rec-amount').value);
    const category = document.getElementById('rec-category').value;
    const day = Math.min(31, Math.max(1, parseInt(document.getElementById('rec-day').value, 10) || 1));
    const type = document.getElementById('rec-type').value;
    if (amount <= 0) return alert('Valor inválido');
    if (emDemo()) { allRecurring.push({ id: demoId('rec'), desc, amount, category, day, type, active: true, lastGenerated: null }); showToast('Conta fixa criada na demonstração!'); fecharModalRecorrente(); e.target.reset(); atualizarTudoLocal(); return; }
    try {
        await addDoc(collection(db, 'recurring'), { uid: activeWalletUid, desc, amount, category, day, type, active: true, lastGenerated: null, createdAt: new Date() });
        showToast('Conta fixa criada!');
        fecharModalRecorrente();
        e.target.reset();
    } catch (err) { alert('Erro ao criar conta fixa'); }
});

document.getElementById('share-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentUser && !emDemo()) return;
    if (!emDemo() && userProfile.plan !== 'pro') return showToast('Compartilhar é um recurso do plano Pro (demonstração). Ative o Pro acima.');
    const email = document.getElementById('share-email').value.trim().toLowerCase();
    if (!email.includes('@')) return alert('E-mail inválido');
    if (emDemo()) {
        if (!myShares) myShares = { guests: [] };
        if (!myShares.guests.includes(email)) myShares.guests.push(email);
        showToast('Compartilhado na demonstração com ' + email);
        e.target.reset(); atualizarTudoLocal(); return;
    }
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
    if (!c) return;
    // 5.2: nada de pilha de avisos cobrindo a faixa da demo — no máximo
    // dois, sem repetir a mesma mensagem, e somem em 2,6s.
    [...c.children].forEach(el => { if (el.dataset.msg === msg) el.remove(); });
    while (c.children.length >= 2) c.firstElementChild.remove();
    const t = document.createElement('div');
    t.dataset.msg = msg;
    t.className = "mw-toast bg-[#C9A35C] text-[#0B0D10] font-semibold px-4 py-3 rounded shadow flex items-center gap-2 toast-enter";
    t.innerHTML = `<i data-lucide="check-circle" class="w-4 h-4"></i> <span>${esc(msg)}</span>`;
    c.appendChild(t);
    if (window.lucide) lucide.createIcons();
    setTimeout(() => t.remove(), 2600);
}


// ==================== Pacotes 1-3 + camada local ====================
// Pacote 1: contas bancárias, transferência, fatura completa, parcelamento
//   (o parcelamento em si está no submit da transação, acima).
// Pacote 2: orçamento do mês, metas de sonho, previsão e insights.
// Pacote 3: importação de extrato por CSV (manual) + assinaturas.
// Camada local: "O que merece atenção", pergunta em linguagem natural e
//   patrimônio — tudo calculado sobre os dados do usuário, sem API externa,
//   sem Open Finance e sem nenhuma conexão com banco.

function esc(s) { return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

function carregarContas(uid) {
    const q = query(collection(db, 'accounts'), where('uid', '==', uid));
    if (unsubscribeAccounts) unsubscribeAccounts();
    unsubscribeAccounts = onSnapshot(q, (snap) => {
        if (modoDemo) return;
        allAccounts = [];
        snap.forEach(d => allAccounts.push({ id: d.id, ...d.data() }));
        renderAccounts();
        renderPatrimony();
    });
}

// 5.3: Transferir só parece ação quando dá para transferir. Com menos
// de duas contas fica opaco, desabilitado e dizendo o que falta.
function atualizarBotaoTransferencia() {
    const entry = document.getElementById('transfer-entry-btn');
    if (!entry) return;
    const pode = allAccounts.length >= 2;
    entry.disabled = !pode;
    entry.textContent = pode ? 'Transferir entre contas' : 'Crie outra conta para transferir';
    entry.setAttribute('aria-disabled', String(!pode));
    entry.title = pode ? '' : 'É preciso ter pelo menos duas contas para transferir. Crie outra conta no botão Nova conta.';
}

function renderAccounts() {
    atualizarBotaoTransferencia();
    const box = document.getElementById('accounts-container');
    const totalEl = document.getElementById('accounts-total');
    const total = allAccounts.reduce((s, x) => s + (Number(x.balance) || 0), 0);
    if (totalEl) totalEl.textContent = formatBRL(total);
    if (!box) return;
    if (!allAccounts.length) { box.innerHTML = '<p class="text-sm text-gray-400">Nenhuma conta ainda. Crie uma com o saldo que ela tem hoje.</p>'; return; }
    const typeLabel = { corrente: 'Conta corrente', poupanca: 'Poupança', carteira: 'Carteira', outra: 'Outra' };
    box.innerHTML = allAccounts.map(c => `
        <div class="flex justify-between items-center py-2 border-b border-gray-100 dark:border-gray-700 text-sm">
            <div><p class="font-medium dark:text-gray-200">${esc(c.name)}</p><p class="text-xs text-gray-400">${typeLabel[c.type] || c.type || ''}</p></div>
            <div class="flex items-center gap-2">
                <span class="font-bold dark:text-gray-100">${formatBRL(c.balance || 0)}</span>
                ${activeWalletReadOnly ? '' : `<button onclick="deletarConta('${c.id}')" class="mini-btn mini-btn-danger">Excluir</button>`}
            </div>
        </div>`).join('');
}

window.deletarConta = async (id) => { const ok = await confirmarAcao('Excluir esta conta? As transferências dela continuam no histórico.', 'Excluir conta'); if (!ok) return; if (emDemo()) { allAccounts = allAccounts.filter(c => c.id !== id); showToast('Conta excluída na demonstração.'); atualizarTudoLocal(); return; } await deleteDoc(doc(db, 'accounts', id)); };
window.abrirModalConta = () => document.getElementById('account-modal')?.classList.remove('hidden');
window.fecharModalConta = () => document.getElementById('account-modal')?.classList.add('hidden');
window.abrirModalTransferencia = () => {
    const from = document.getElementById('transfer-from');
    const to = document.getElementById('transfer-to');
    if (!from || !to) return;
    const opts = allAccounts.map(c => `<option value="${c.id}">${esc(c.name)} — ${formatBRL(c.balance || 0)}</option>`).join('');
    from.innerHTML = opts; to.innerHTML = opts;
    if (allAccounts.length > 1) to.value = allAccounts[1].id;
    // 4.4: com uma só conta não há para onde transferir — antes o
    // formulário deixava escolher a mesma conta nos dois campos e só
    // reclamava no envio. Com 2+ contas, trocar a origem nunca deixa
    // origem e destino iguais (o outro campo troca sozinho).
    const avisoTransfer = document.getElementById('transfer-aviso');
    const btnTransfer = document.querySelector('#transfer-form button[type="submit"]');
    if (avisoTransfer) { avisoTransfer.hidden = allAccounts.length >= 2; avisoTransfer.textContent = 'Você só tem uma conta. Crie outra conta (botão Nova conta) para poder transferir entre elas.'; }
    if (btnTransfer) {
        btnTransfer.disabled = allAccounts.length < 2;
        btnTransfer.textContent = allAccounts.length < 2 ? 'Crie outra conta para transferir' : 'Transferir';
        btnTransfer.setAttribute('aria-disabled', String(allAccounts.length < 2));
        btnTransfer.title = allAccounts.length < 2 ? 'É preciso ter pelo menos duas contas para transferir.' : '';
    }
    from.onchange = () => { if (allAccounts.length > 1 && from.value === to.value) to.value = allAccounts.find(c => c.id !== from.value)?.id || to.value; };
    to.onchange = () => { if (allAccounts.length > 1 && from.value === to.value) from.value = allAccounts.find(c => c.id !== to.value)?.id || from.value; };
    const d = document.getElementById('transfer-date');
    if (d) definirDataHoje(d);
    document.getElementById('transfer-modal')?.classList.remove('hidden');
};
window.fecharModalTransferencia = () => document.getElementById('transfer-modal')?.classList.add('hidden');

document.getElementById('account-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if ((!currentUser && !emDemo()) || activeWalletReadOnly) return;
    const name = document.getElementById('account-name').value.trim();
    const type = document.getElementById('account-type').value;
    const balance = limparValorMoeda(document.getElementById('account-balance').value);
    if (!name) return alert('Dê um nome para a conta');
    if (emDemo()) { allAccounts.push({ id: demoId('acc'), name, type, balance }); showToast('Conta criada na demonstração!'); fecharModalConta(); e.target.reset(); atualizarTudoLocal(); return; }
    try {
        await addDoc(collection(db, 'accounts'), { uid: activeWalletUid, name, type, balance, createdAt: new Date() });
        showToast('Conta criada!');
        fecharModalConta();
        e.target.reset();
    } catch (err) { alert('Erro ao criar conta'); }
});

document.getElementById('transfer-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if ((!currentUser && !emDemo()) || activeWalletReadOnly) return;
    const fromId = document.getElementById('transfer-from').value;
    const toId = document.getElementById('transfer-to').value;
    const amount = limparValorMoeda(document.getElementById('transfer-amount').value);
    const dateVal = document.getElementById('transfer-date').value;
    if (!fromId || !toId || fromId === toId) return alert('Escolha duas contas diferentes');
    if (amount <= 0) return alert('Valor inválido');
    const from = allAccounts.find(c => c.id === fromId);
    const to = allAccounts.find(c => c.id === toId);
    if (!from || !to) return alert('Conta não encontrada');
    if ((Number(from.balance) || 0) < amount) return alert('Saldo insuficiente na conta de origem');
    if (emDemo()) {
        from.balance = (Number(from.balance) || 0) - amount;
        to.balance = (Number(to.balance) || 0) + amount;
        showToast('Transferência feita na demonstração! (Não conta como gasto nem receita.)');
        fecharModalTransferencia(); e.target.reset(); atualizarTudoLocal(); return;
    }
    try {
        await updateDoc(doc(db, 'accounts', fromId), { balance: (Number(from.balance) || 0) - amount });
        await updateDoc(doc(db, 'accounts', toId), { balance: (Number(to.balance) || 0) + amount });
        await addDoc(collection(db, 'transfers'), { uid: activeWalletUid, fromAccountId: fromId, toAccountId: toId, fromName: from.name, toName: to.name, amount, date: dateVal, createdAt: new Date() });
        showToast('Transferência feita! (Não conta como gasto nem receita.)');
        fecharModalTransferencia();
        e.target.reset();
    } catch (err) { alert('Erro ao transferir'); console.error(err); }
});

// --- Pacote 2: orçamento do mês ---
function carregarOrcamento(uid) {
    const q = query(collection(db, 'budgets'), where('uid', '==', uid));
    if (unsubscribeBudgets) unsubscribeBudgets();
    unsubscribeBudgets = onSnapshot(q, (snap) => {
        if (modoDemo) return;
        allBudgets = [];
        snap.forEach(d => allBudgets.push({ id: d.id, ...d.data() }));
        renderBudget();
    });
}

function renderBudget() {
    const box = document.getElementById('budget-box');
    if (!box) return;
    const month = monthFilter?.value || '';
    const b = allBudgets.find(x => x.month === month);
    if (!b) { box.innerHTML = '<p class="text-sm text-gray-400">Sem orçamento para este mês. Toque em "Editar orçamento" e planeje quanto vai gastar.</p>'; return; }
    const spentByCat = {};
    for (const t of baseDoMesSelecionado().filter(x => Number(x.amount) < 0)) spentByCat[t.category] = (spentByCat[t.category] || 0) + Math.abs(Number(t.amount) || 0);
    const p = budgetProgress(b, spentByCat);
    const cats = Object.entries(p.perCat).filter(([, v]) => v.planned > 0);
    // Medidor de uso (ideia do medidor do Lucian UX/UI, 299): a barra
    // anima de 0 até o valor, fica âmbar a partir de 80% e vermelha ao
    // estourar; a faixa tracejada mostra a projeção de fim de mês pelo
    // ritmo dos dias já passados (só no mês atual).
    const hoje = new Date();
    const mesAtual = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;
    const ehMesAtual = month === mesAtual;
    const diasNoMes = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0).getDate();
    const corBarra = (pct) => pct >= 100 ? '#EF4444' : pct >= 80 ? '#F59E0B' : '#C9A35C';
    const totalPct = p.total > 0 ? Math.min(100, Math.round(p.spent / p.total * 100)) : 0;
    const perto = cats.filter(([, v]) => v.planned > 0 && (v.spent / v.planned) >= 0.8);
    box.innerHTML = `
        ${perto.length ? `<div class="budget-warn" role="status">Perto do limite em ${perto.map(([c, v]) => `${categoryConfig[c]?.label || c} (${Math.round(v.spent / v.planned * 100)}%)`).join(', ')} — no ritmo atual o orçamento pode estourar.</div>` : ''}
        <div class="flex justify-between text-sm mb-1"><span class="dark:text-gray-200">Total planejado:&nbsp;<b>${formatBRL(p.total)}</b></span><span class="${p.remaining < 0 ? 'text-red-500 font-bold' : 'text-emerald-600 font-bold'}">${p.remaining < 0 ? 'Acima do orçamento:\u00a0' + formatBRL(Math.abs(p.remaining)) : 'Ainda resta:\u00a0' + formatBRL(p.remaining)}</span></div>
        <div class="h-2 bg-gray-200 dark:bg-gray-700 rounded-full mb-3 relative"><div class="h-2 rounded-full budget-fill" data-w="${totalPct}" style="width:0%;background:${corBarra(totalPct)}"></div></div>
        ${cats.length ? cats.map(([cat, v]) => {
            const pct = v.planned > 0 ? Math.min(100, Math.round(v.spent / v.planned * 100)) : 0;
            const proj = ehMesAtual ? projectMonthEnd(v.spent, hoje.getDate(), diasNoMes) : null;
            const projPct = proj != null && v.planned > 0 ? Math.min(100, Math.round(proj / v.planned * 100)) : 0;
            const faixa = projPct > pct ? `<span class="budget-forecast" style="left:${pct}%;width:${projPct - pct}%;border-color:${proj > v.planned ? 'rgba(239,68,68,.6)' : 'rgba(201,163,92,.7)'}"></span>` : '';
            return `
            <div class="mb-2">
                <div class="flex justify-between text-xs"><span class="dark:text-gray-200">${categoryConfig[cat]?.label || cat}</span><span class="text-gray-500">${formatBRL(v.spent)} de ${formatBRL(v.planned)}</span></div>
                <div class="h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full mt-0.5 relative"><div class="h-1.5 rounded-full budget-fill" data-w="${pct}" style="width:0%;background:${corBarra(pct)}"></div>${faixa}</div>
                ${proj != null && proj > v.planned ? `<p class="text-[11px] mt-1 font-bold" style="color:#EF4444">No ritmo atual, passa do limite em ${formatBRL(proj - v.planned)} até o fim do mês.</p>` : ''}
            </div>`;
        }).join('') : '<p class="text-xs text-gray-400">Sem limites por categoria — só o total do mês.</p>'}`;
    // As barras nascem em 0 e animam até o valor — sem animação quando o
    // usuário prefere movimento reduzido (a transição já é zerada no CSS).
    requestAnimationFrame(() => requestAnimationFrame(() => {
        box.querySelectorAll('.budget-fill').forEach(el => { el.style.width = el.dataset.w + '%'; });
    }));
}

window.abrirModalOrcamento = () => {
    const box = document.getElementById('budget-cats');
    if (box && !box.children.length) {
        const cats = ['food', 'transport', 'home', 'education', 'leisure', 'health', 'invest', 'shopping', 'other'];
        box.innerHTML = cats.map(c => `
            <div>
                <label for="budget-cat-${c}" class="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">${categoryConfig[c]?.label || c}</label>
                <input type="text" id="budget-cat-${c}" placeholder="R$ 0,00" onkeyup="formatarMoedaInput(this)" class="w-full p-2 bg-gray-50 dark:bg-gray-700 border dark:border-gray-600 rounded-xl dark:text-white text-sm">
            </div>`).join('');
    }
    const month = monthFilter?.value || '';
    const b = allBudgets.find(x => x.month === month);
    if (b) {
        document.getElementById('budget-total').value = (Number(b.total) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
        for (const [cat, v] of Object.entries(b.perCategory || {})) {
            const el = document.getElementById('budget-cat-' + cat);
            if (el && Number(v) > 0) el.value = Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
        }
    }
    document.getElementById('budget-modal')?.classList.remove('hidden');
};
window.fecharModalOrcamento = () => document.getElementById('budget-modal')?.classList.add('hidden');

document.getElementById('budget-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if ((!currentUser && !emDemo()) || activeWalletReadOnly) return;
    const month = monthFilter?.value || '';
    const total = limparValorMoeda(document.getElementById('budget-total').value);
    if (total <= 0) return alert('Informe o total planejado');
    const perCategory = {};
    for (const c of ['food', 'transport', 'home', 'education', 'leisure', 'health', 'invest', 'shopping', 'other']) {
        const v = limparValorMoeda(document.getElementById('budget-cat-' + c)?.value || '');
        if (v > 0) perCategory[c] = v;
    }
    if (emDemo()) {
        const existente = allBudgets.find(x => x.month === month);
        if (existente) Object.assign(existente, { total, perCategory });
        else allBudgets.push({ id: 'demo-budget-' + month, month, total, perCategory });
        showToast('Orçamento salvo na demonstração!'); fecharModalOrcamento(); atualizarTudoLocal(); return;
    }
    try {
        await setDoc(doc(db, 'budgets', activeWalletUid + '_' + month), { uid: activeWalletUid, month, total, perCategory, updatedAt: serverTimestamp() }, { merge: true });
        showToast('Orçamento salvo!');
        fecharModalOrcamento();
    } catch (err) { alert('Erro ao salvar orçamento'); }
});

// --- Pacote 2: metas de sonho ---
function carregarSonhos(uid) {
    const q = query(collection(db, 'dreams'), where('uid', '==', uid));
    if (unsubscribeDreams) unsubscribeDreams();
    unsubscribeDreams = onSnapshot(q, (snap) => {
        if (modoDemo) return;
        allDreams = [];
        snap.forEach(d => allDreams.push({ id: d.id, ...d.data() }));
        renderDreams();
    });
}

function renderDreams() {
    const box = document.getElementById('dreams-container');
    if (!box) return;
    if (!allDreams.length) { box.innerHTML = '<p class="text-sm text-gray-400">Nenhuma meta de sonho. Ex.: viagem, reserva de emergência, carro.</p>'; return; }
    box.innerHTML = allDreams.map(d => {
        const target = Number(d.target) || 0;
        const saved = Number(d.saved) || 0;
        const pct = target > 0 ? Math.min(100, Math.round(saved / target * 100)) : 0;
        return `<div class="mb-4">
            <div class="flex justify-between items-start gap-3">
                <div class="flex-1 min-w-0">
                    <div class="flex justify-between flex-wrap text-sm gap-2"><span class="font-medium dark:text-gray-200">${esc(d.name)}</span><span class="text-gray-500 whitespace-nowrap">${formatBRL(saved)} de ${formatBRL(target)}</span></div>
                    <div class="h-2 bg-gray-200 dark:bg-gray-700 rounded-full mt-1"><div class="h-2 rounded-full bg-[#C9A35C]" style="width:${pct}%"></div></div>
                </div>
                <div class="dream-ring" data-pct="${pct}" role="img" aria-label="${pct}% da meta ${esc(d.name)}"><svg viewBox="0 0 54 54" width="54" height="54" aria-hidden="true"><circle class="ring-track" cx="27" cy="27" r="23"/><circle class="ring-fg" cx="27" cy="27" r="23"/></svg><b class="ring-pct">0%</b></div>
            </div>
            <div class="flex justify-between items-center text-xs mt-1">
                <span class="text-gray-400">${pct}% — faltam ${formatBRL(Math.max(0, target - saved))}</span>
                ${activeWalletReadOnly ? '' : `<span class="flex gap-2">
                    <button onclick="guardarSonho('${d.id}')" class="mini-btn">Guardar</button>
                    <button onclick="deletarSonho('${d.id}')" class="mini-btn mini-btn-danger">Excluir</button>
                </span>`}
            </div>
        </div>`;
    }).join('');
    // Anel de progresso com contagem animada (ideia do progresso circular
    // do Lucian UX/UI, 082): o anel se desenha e o % conta de 0 até o valor.
    box.querySelectorAll('.dream-ring').forEach(ring => {
        const pct = Number(ring.dataset.pct) || 0;
        const fg = ring.querySelector('.ring-fg');
        const txt = ring.querySelector('.ring-pct');
        const C = 2 * Math.PI * 23;
        if (REDUCED_MOTION) { fg.style.strokeDashoffset = C * (1 - pct / 100); txt.textContent = pct + '%'; return; }
        const t0 = performance.now();
        const passo = (t) => {
            const k = Math.min(1, (t - t0) / 700);
            const e = 1 - Math.pow(1 - k, 3);
            fg.style.strokeDashoffset = C * (1 - (pct / 100) * e);
            txt.textContent = Math.round(pct * e) + '%';
            if (k < 1) requestAnimationFrame(passo);
        };
        requestAnimationFrame(passo);
    });
    allDreams.forEach(d => {
        const target = Number(d.target) || 0, saved = Number(d.saved) || 0;
        if (target > 0 && saved >= target) {
            // sessionStorage pode lançar exceção com armazenamento
            // bloqueado: isola para não quebrar o render da meta.
            let jaComemorou = false;
            try { jaComemorou = !!sessionStorage.getItem('confete-' + d.id); if (!jaComemorou) sessionStorage.setItem('confete-' + d.id, '1'); }
            catch (e) { console.error('confete: sem acesso ao armazenamento', e); }
            if (!jaComemorou) { lancarConfete(); showToast('Meta batida: ' + d.name + '!'); }
        }
    });
}

// Guardar valor numa meta de sonho: modal próprio dentro do app em vez do
// `prompt()` nativo — o diálogo nativo não aparece em navegador in-app, e o
// toque em "Guardar" parecia não fazer nada. O modal abre sempre (inclusive
// na demonstração); confirmar em demo só mostra o aviso e não salva nada,
// no mesmo padrão do Excluir com modal de confirmação.
let guardarSonhoId = null;
// 4.3: previa do confete - mostra no dialogo quando o valor digitado
// bate a meta (antes nao havia nenhuma indicacao de que o confete existe).
function atualizarHintConfete() {
    const hint = document.getElementById('guardar-confete-hint');
    const d = allDreams.find(x => x.id === guardarSonhoId);
    if (!hint || !d) return;
    const v = parseValorDigitado(document.getElementById('guardar-valor')?.value || '');
    hint.hidden = !(Number(d.target) > 0 && (Number(d.saved) || 0) + v >= Number(d.target));
}
window.guardarSonho = (id) => {
    const d = allDreams.find(x => x.id === id);
    if (!d) return;
    guardarSonhoId = id;
    document.getElementById('guardar-title').textContent = `Guardar em "${d.name}"`;
    document.getElementById('guardar-text').textContent = `Você já guardou ${formatBRL(Number(d.saved) || 0)} de ${formatBRL(Number(d.target) || 0)}.`;
    const input = document.getElementById('guardar-valor');
    if (input) { input.value = ''; atualizarHintValor(input, 'guardar-valor-hint'); }
    atualizarHintConfete();
    document.getElementById('guardar-modal')?.classList.remove('hidden');
    setTimeout(() => input?.focus(), 50);
};
window.fecharGuardar = () => {
    document.getElementById('guardar-modal')?.classList.add('hidden');
    guardarSonhoId = null;
};
window.confirmarGuardar = async () => {
    const id = guardarSonhoId;
    const d = allDreams.find(x => x.id === id);
    if (!d) { fecharGuardar(); return; }
    const v = parseValorDigitado(document.getElementById('guardar-valor')?.value || '');
    if (!(v > 0)) { showToast('Digite um valor maior que zero.'); return; }
    fecharGuardar();
    if (emDemo()) {
        d.saved = (Number(d.saved) || 0) + v;
        if (Number(d.target) > 0 && d.saved >= Number(d.target)) { lancarConfete(); showToast('Meta batida: ' + d.name + '!'); }
        else showToast('Valor guardado na demonstração!');
        atualizarTudoLocal(); return;
    }
    try {
        const novo = (Number(d.saved) || 0) + v;
        await updateDoc(doc(db, 'dreams', id), { saved: novo });
        if (Number(d.target) > 0 && novo >= Number(d.target)) {
            try { sessionStorage.setItem('confete-' + id, '1'); } catch (e) { /* sem armazenamento, ignora */ }
            lancarConfete();
            showToast('Meta batida: ' + d.name + '!');
        } else showToast('Valor guardado!');
    }
    catch (e) { alert('Erro ao guardar'); }
};
window.deletarSonho = async (id) => { const ok = await confirmarAcao('Excluir esta meta de sonho?', 'Excluir meta'); if (!ok) return; if (emDemo()) { allDreams = allDreams.filter(d => d.id !== id); showToast('Meta excluída na demonstração.'); atualizarTudoLocal(); return; } await deleteDoc(doc(db, 'dreams', id)); };
window.abrirModalSonho = () => document.getElementById('dream-modal')?.classList.remove('hidden');
window.fecharModalSonho = () => document.getElementById('dream-modal')?.classList.add('hidden');

document.getElementById('dream-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if ((!currentUser && !emDemo()) || activeWalletReadOnly) return;
    const name = document.getElementById('dream-name').value.trim();
    const target = limparValorMoeda(document.getElementById('dream-target').value);
    const saved = limparValorMoeda(document.getElementById('dream-saved')?.value || '');
    if (!name || target <= 0) return alert('Informe o nome e o valor alvo');
    if (emDemo()) { allDreams.push({ id: demoId('sonho'), name, target, saved }); showToast('Meta de sonho criada na demonstração!'); fecharModalSonho(); e.target.reset(); atualizarTudoLocal(); return; }
    try {
        await addDoc(collection(db, 'dreams'), { uid: activeWalletUid, name, target, saved, createdAt: new Date() });
        showToast('Meta de sonho criada!');
        fecharModalSonho();
        e.target.reset();
    } catch (err) { alert('Erro ao criar meta de sonho'); }
});

// --- Pacote 3: assinaturas (a partir das contas fixas de saída) ---
function renderSubscriptions() {
    const box = document.getElementById('subscriptions-box');
    const totalEl = document.getElementById('subscriptions-total');
    if (!box && !totalEl) return;
    const subs = allRecurring.filter(r => r.type === 'expense' && r.active !== false);
    const total = subs.reduce((s, r) => s + (Number(r.amount) || 0), 0);
    if (totalEl) totalEl.textContent = formatBRL(total);
    // 4.3: so o resumo - a lista completa ja existe no cartao Contas fixas
    // e repetia cada item aqui (Aluguel, Internet, Energia...).
    if (box) box.innerHTML = subs.length
        ? `<p class="text-sm dark:text-gray-200">${subs.length} ${subs.length === 1 ? 'conta fixa' : 'contas fixas'} de saída · custo total no mês:&nbsp;<b>${formatBRL(total)}</b></p><button type="button" onclick="document.getElementById('recurring-card')?.scrollIntoView({behavior:'smooth',block:'start'})" class="mini-btn mt-3">Ver contas fixas</button>`
        : '<p class="text-sm text-gray-400">Nenhuma assinatura ou conta fixa de saída. Crie uma conta fixa na aba Metas e contas.</p>';
}

// ==================== Pacote interativo 4.1 ====================
// Simulador de gastos: controles deslizantes com resultado ao vivo.
// Tudo local: nada é salvo, nada vai para o Firebase.
const SIM_CATS = ['food', 'transport', 'home', 'education', 'leisure', 'health', 'shopping', 'invest', 'other'];
// 4.3: na primeira abertura o simulador ja nasce com os valores do mes
// real (antes vinha com renda R$ 5.000 / gastos R$ 2.600 inventados).
// (5.2: controle de preenchimento em simMesPreenchido/simEditadoManual)
function lerSimulador() {
    const v = (id) => Number(document.getElementById(id)?.value || 0);
    return { renda: v('sim-renda'), gastos: { food: v('sim-food'), transport: v('sim-transport'), home: v('sim-home'), education: v('sim-education'), leisure: v('sim-leisure'), health: v('sim-health'), shopping: v('sim-shopping'), invest: v('sim-invest'), other: v('sim-other') } };
}
// Dígitos que rolam (ideia do KPI count-up do Lucian UX/UI, 098): cada
// dígito é uma coluna 0–9 e só os dígitos que mudam giram para o novo
// valor; símbolos (R$, pontos, vírgula, sinal) ficam parados.
function atualizarOdometro(el, texto) {
    if (!el) return;
    if (REDUCED_MOTION) { el.textContent = texto; return; }
    try {
        // Reconstrói as colunas sempre que o padrão OU a quantidade de
        // dígitos divergir do DOM: sem isso, qualquer dessincronismo
        // (restauração de página, texto trocado por fora) deixava
        // cols[j] undefined e a exceção travava o resto do simulador.
        const digitos = [...texto].filter(ch => /\d/.test(ch)).length;
        const padrao = texto.replace(/\d/g, '0');
        let cols = el.querySelectorAll('.odo-col');
        if (el.dataset.padrao !== padrao || cols.length !== digitos) {
            el.innerHTML = '';
            texto.split('').forEach((ch, i) => {
                const s = document.createElement('span');
                if (/\d/.test(ch)) {
                    s.className = 'odo-col'; s.style.setProperty('--i', i);
                    s.innerHTML = '<span>0</span><span>1</span><span>2</span><span>3</span><span>4</span><span>5</span><span>6</span><span>7</span><span>8</span><span>9</span>';
                } else { s.className = 'odo-sym'; s.textContent = ch; }
                el.appendChild(s);
            });
            el.dataset.padrao = padrao;
            cols = el.querySelectorAll('.odo-col');
        }
        let j = 0;
        texto.split('').forEach(ch => { if (/\d/.test(ch)) { const col = cols[j++]; if (col) col.style.setProperty('--d', ch); } });
        el.setAttribute('aria-label', texto);
    } catch (e) { console.error('atualizarOdometro', e); el.textContent = texto; }
}
function atualizarSimulador() {
    const { renda, gastos } = lerSimulador();
    const r = simulateBudget(renda, gastos);
    const set = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    set('sim-renda-val', formatBRL(r.income));
    for (const c of SIM_CATS) set(`sim-${c}-val`, formatBRL(r.expenses[c]));
    set('sim-gastos', formatBRL(r.totalExpenses));
    // % guardada, 12 meses, barra e cor vêm ANTES do odômetro e nunca mais
    // dependem dele: antes, uma exceção no odômetro congelava tudo isso.
    set('sim-pct', r.income > 0 ? `${r.leftoverPct}% da renda guardada` : 'defina uma renda para ver a % guardada');
    set('sim-12m', formatBRL(r.yearly));
    const barra = document.getElementById('sim-barra');
    if (barra) barra.style.width = Math.max(0, Math.min(100, r.leftoverPct)) + '%';
    const sobraEl = document.getElementById('sim-sobra');
    if (sobraEl) sobraEl.style.color = r.leftover < 0 ? 'var(--expense)' : 'var(--lime-ink)';
    try { atualizarOdometro(sobraEl, formatBRL(r.leftover)); }
    catch (e) { console.error('atualizarSimulador: odômetro', e); if (sobraEl) sobraEl.textContent = formatBRL(r.leftover); }
}
window.preencherSimuladorComMesAtual = (silencioso) => {
    // Fonte única: o mês selecionado — a mesma base do saldo do herói.
    // Antes usava a lista filtrada (busca/categoria) e o simulador não
    // tinha a categoria Saúde: somava R$ 2.455 quando as saídas do mês
    // eram R$ 2.674 na demonstração.
    const mes = monthFilter?.value || '';
    const baseMes = mes ? allTransactions.filter(t => t.date && t.date.startsWith(mes)) : allTransactions;
    const totals = calcTotals(baseMes);
    const byCat = {};
    expenseByCategory(baseMes).forEach(c => { byCat[c.category] = c.amount; });
    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = String(Math.round(Math.max(0, Math.min(Number(el.max || 20000), v || 0)))); };
    setVal('sim-renda', totals.income);
    for (const c of SIM_CATS) setVal('sim-' + c, byCat[c] || 0);
    simMesPreenchido = mes;
    simEditadoManual = false;
    atualizarSimulador();
    if (!silencioso) showToast('Simulador preenchido com os valores do mês selecionado.');
};
SIM_CATS.forEach(c => document.getElementById('sim-' + c)?.addEventListener('input', () => { simEditadoManual = true; atualizarSimulador(); }));
document.getElementById('sim-renda')?.addEventListener('input', () => { simEditadoManual = true; atualizarSimulador(); });
atualizarSimulador();

// Configurador de metas de sonho: o plano aparece ao vivo, antes de salvar.
// Lê os campos com parseValorDigitado (dígitos = centavos): o evento `input`
// dispara antes da máscara do `keyup`, e limparValorMoeda lia o valor
// transitório 10x menor ("R$ 100,000" -> 100 em vez de 1000).
function atualizarConfigurador() {
    const alvo = parseValorDigitado(document.getElementById('cfg-alvo')?.value || '');
    const guardado = parseValorDigitado(document.getElementById('cfg-guardado')?.value || '');
    const prazo = Number(document.getElementById('cfg-prazo')?.value || 12);
    const p = planDream(alvo, guardado, prazo);
    const set = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    set('cfg-prazo-label', `${p.months} ${p.months === 1 ? 'mês' : 'meses'}`);
    // 4.3: sem alvo, o plano e vazio - nao mostra "R$ 0,00 por mes" nem
    // "Voce chega la em ja alcancada" (era o finishLabel do planDream).
    if (alvo <= 0) {
        set('cfg-falta', '—');
        set('cfg-mes', '—');
        set('cfg-semana', '—');
        set('cfg-data', '—');
    } else {
        set('cfg-falta', formatBRL(p.remaining));
        set('cfg-mes', formatBRL(p.monthly));
        set('cfg-semana', formatBRL(p.weekly));
        set('cfg-data', p.finishLabel || '—');
    }
    const alc = document.getElementById('cfg-alcancada');
    if (alc) alc.hidden = !p.reached;
    const semAlvo = document.getElementById('cfg-sem-alvo');
    if (semAlvo) semAlvo.hidden = alvo > 0;
    const linhaData = document.getElementById('cfg-data-line');
    if (linhaData) linhaData.hidden = p.reached || alvo <= 0;
}
['cfg-alvo', 'cfg-guardado'].forEach(id => document.getElementById(id)?.addEventListener('input', atualizarConfigurador));
// A máscara roda no `keyup`: sem isso o plano só atualizava com o valor
// transitório de antes da máscara.
['cfg-alvo', 'cfg-guardado'].forEach(id => document.getElementById(id)?.addEventListener('keyup', atualizarConfigurador));
document.getElementById('cfg-prazo')?.addEventListener('input', atualizarConfigurador);
atualizarConfigurador();
window.criarSonhoDoConfigurador = () => {
    const nome = document.getElementById('cfg-nome')?.value.trim() || '';
    const alvo = document.getElementById('cfg-alvo')?.value || '';
    const guardado = document.getElementById('cfg-guardado')?.value || '';
    if (!nome) return alert('Dê um nome para a sua meta de sonho');
    if (parseValorDigitado(alvo) <= 0) return alert('Informe o valor alvo da meta');
    const n = document.getElementById('dream-name'); if (n) n.value = nome;
    const t = document.getElementById('dream-target'); if (t) t.value = alvo;
    const s = document.getElementById('dream-saved'); if (s) s.value = guardado;
    abrirModalSonho();
};

// --- Pacote 3: importar extrato CSV (manual, sem conexão com banco) ---
function mostrarPreviewCSV(rows, duplicates, errors) {
    const box = document.getElementById('csv-preview');
    const btn = document.getElementById('csv-confirm-btn');
    if (!box) return;
    let html = '';
    if (errors.length) html += `<p class="text-xs text-amber-600 dark:text-amber-400 mb-2">${esc(errors.slice(0, 3).join(' '))}</p>`;
    if (!rows.length) { html += '<p class="text-sm text-gray-400">Nenhum lançamento válido no arquivo.</p>'; }
    else {
        html += `<p class="text-sm dark:text-gray-200 mb-2">${rows.length} lançamento(s) novo(s) para importar${duplicates ? ` · ${duplicates} já existente(s) ignorado(s)` : ''}.</p>`;
        html += `<div class="max-h-48 overflow-y-auto text-xs"><table class="w-full text-left"><thead><tr class="text-gray-400"><th class="p-1">Data</th><th class="p-1">Descrição</th><th class="p-1">Valor</th><th class="p-1">Categoria</th></tr></thead><tbody>
            ${rows.slice(0, 10).map(r => `<tr class="border-t border-gray-100 dark:border-gray-700"><td class="p-1">${r.date}</td><td class="p-1">${esc(r.desc)}</td><td class="p-1 ${r.amount < 0 ? 'text-red-500' : 'text-green-500'}">${formatBRL(r.amount)}</td><td class="p-1">${categoryConfig[r.category]?.label || r.category}</td></tr>`).join('')}
            </tbody></table>${rows.length > 10 ? `<p class="text-gray-400 mt-1">... e mais ${rows.length - 10}.</p>` : ''}</div>`;
    }
    box.innerHTML = html;
    if (btn) btn.classList.toggle('hidden', !rows.length);
}

async function processarArquivoCSV(file) {
    if (!file) return;
    const text = await file.text();
    const { rows, errors } = parseCSV(text);
    const { toImport, duplicates } = dedupeImport(rows, allTransactions);
    csvPendingRows = toImport;
    mostrarPreviewCSV(toImport, duplicates.length, errors);
    if (!toImport.length && !errors.length) showToast('Nada novo para importar.');
}

document.getElementById('csv-file')?.addEventListener('change', (e) => processarArquivoCSV(e.target.files[0]));
document.getElementById('csv-drop')?.addEventListener('dragover', (e) => { e.preventDefault(); });
document.getElementById('csv-drop')?.addEventListener('drop', (e) => {
    e.preventDefault();
    processarArquivoCSV(e.dataTransfer.files[0]);
});

window.confirmarImportacaoCSV = async () => {
    if ((!currentUser && !emDemo()) || activeWalletReadOnly) return;
    if (!csvPendingRows.length) return showToast('Nada para importar.');
    const rows = csvPendingRows;
    csvPendingRows = [];
    if (emDemo()) {
        rows.forEach(r => allTransactions.push({ id: demoId('tx'), desc: r.desc, amount: r.amount, date: r.date, category: r.category, source: 'csv' }));
        ordenarTransacoes();
        showToast(`${rows.length} lançamento(s) importado(s) na demonstração!`);
        document.getElementById('csv-preview').innerHTML = '';
        document.getElementById('csv-confirm-btn')?.classList.add('hidden');
        const inputDemo = document.getElementById('csv-file'); if (inputDemo) inputDemo.value = '';
        atualizarTudoLocal(); return;
    }
    let ok = 0;
    try {
        for (const r of rows) {
            await addDoc(collection(db, 'transactions'), { uid: activeWalletUid, desc: r.desc, amount: r.amount, date: r.date, category: r.category, source: 'csv', createdAt: new Date() });
            ok++;
        }
        showToast(`${ok} lançamento(s) importado(s)!`);
        document.getElementById('csv-preview').innerHTML = '';
        document.getElementById('csv-confirm-btn')?.classList.add('hidden');
        const input = document.getElementById('csv-file');
        if (input) input.value = '';
    } catch (e) { alert('Erro ao importar'); console.error(e); }
};

window.baixarCSVExemplo = () => {
    const csv = 'Data;Descrição;Valor\n05/12/2026;Mercado Assai;-250,00\n06/12/2026;Uber;-22,50\n07/12/2026;Netflix;-39,90\n10/12/2026;Salário;3000,00\n';
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' }));
    link.download = 'extrato-exemplo.csv';
    link.click();
};

// --- Camada local: atenção, previsão, insights, patrimônio, pergunta ---
function renderAttention() {
    const box = document.getElementById('attention-box');
    if (!box) return;
    const mesSel = mesSelecionadoAtual();
    const labels = Object.fromEntries(Object.entries(categoryConfig).map(([k, v]) => [k, v.label]));
    const items = attentionItems({ transactions: allTransactions, goals: allGoals, recurring: allRecurring, month: mesSel, categoryLabels: labels });
    const hoje = new Date();
    const ehMesAtual = !mesSel || mesSel === `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;
    box.innerHTML = items.length
        ? items.map(i => `<p class="text-sm py-1 border-b border-gray-100 dark:border-gray-700 last:border-0"><b class="dark:text-gray-100">${esc(i.title)}:</b> <span class="text-gray-600 dark:text-gray-300">${esc(i.detail)}</span></p>`).join('')
        : `<p class="text-sm text-gray-400">Tudo certo em ${esc(mesSel ? formatMonthLabel(mesSel) : 'este mês')}: nenhuma cobrança duplicada nem meta estourada${ehMesAtual ? ', e nenhuma conta vencendo nos próximos 3 dias' : ''}.</p>`;
}

function renderForecastInsights() {
    const fbox = document.getElementById('forecast-box');
    const ibox = document.getElementById('insights-box');
    if (!fbox && !ibox) return;
    const groups = groupByMonth(allTransactions);
    const selectedMonth = monthFilter?.value || '';
    const hoje = new Date();
    const mesAtualStr = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;
    // Mês passado: a previsão usa o último dia dele (projetado = realizado).
    // Mês atual: usa o dia de hoje.
    const forecastDate = selectedMonth && selectedMonth !== mesAtualStr
        ? new Date(Number(selectedMonth.slice(0, 4)), Number(selectedMonth.slice(5, 7)), 0)
        : hoje;
    const baseMes = baseDoMesSelecionado();
    const f = forecastMonth(baseMes, forecastDate);
    const cmpMes = selectedMonth ? compareForMonth(groups, selectedMonth) : null;
    if (fbox) {
        const rotuloMes = selectedMonth ? formatMonthLabel(selectedMonth) : 'este mês';
        if (selectedMonth && selectedMonth < mesAtualStr) {
            fbox.innerHTML = `
            <p class="text-sm dark:text-gray-200">Gasto em ${esc(rotuloMes)}:&nbsp;<b>${formatBRL(f.spent)}</b> (mês fechado, ${f.daysInMonth} dias)</p>
            <p class="text-sm dark:text-gray-200">Entradas no mês:&nbsp;<b>${formatBRL(f.income)}</b></p>
            <p class="text-sm dark:text-gray-200">Saldo do mês: <b class="${f.projectedBalance < 0 ? 'text-red-500' : 'text-emerald-600'}">${formatBRL(f.projectedBalance)}</b></p>`;
        } else if (selectedMonth && selectedMonth > mesAtualStr) {
            fbox.innerHTML = `
            <p class="text-sm dark:text-gray-200">Gasto já lançado para ${esc(rotuloMes)}:&nbsp;<b>${formatBRL(f.spent)}</b></p>
            <p class="text-sm dark:text-gray-200">Entradas já lançadas:&nbsp;<b>${formatBRL(f.income)}</b></p>
            <p class="text-sm dark:text-gray-200">Saldo lançado: <b class="${f.projectedBalance < 0 ? 'text-red-500' : 'text-emerald-600'}">${formatBRL(f.projectedBalance)}</b></p>`;
        } else {
            fbox.innerHTML = `
            <p class="text-sm dark:text-gray-200">Gasto até hoje:&nbsp;<b>${formatBRL(f.spent)}</b> (${f.daysElapsed} de ${f.daysInMonth} dias)</p>
            <p class="text-sm dark:text-gray-200">Previsão de gasto no fim do mês:&nbsp;<b>${formatBRL(f.projectedExpense)}</b> (média de ${formatBRL(f.dailyAvg)}/dia)</p>
            <p class="text-sm dark:text-gray-200">Saldo previsto: <b class="${f.projectedBalance < 0 ? 'text-red-500' : 'text-emerald-600'}">${formatBRL(f.projectedBalance)}</b></p>`;
        }
    }
    if (ibox) {
        const ins = topInsights(baseMes, groups);
        const lines = [];
        if (ins.biggest) lines.push(`Maior gasto do mês:&nbsp;<b>${esc(ins.biggest.desc)}</b> — ${formatBRL(Math.abs(ins.biggest.amount))}.`);
        if (ins.biggestCategory) lines.push(`Categoria que mais pesa:&nbsp;<b>${categoryConfig[ins.biggestCategory[0]]?.label || ins.biggestCategory[0]}</b> — ${formatBRL(ins.biggestCategory[1])}.`);
        const risingPct = cmpMes ? cmpMes.expenseDelta : (ins.rising ? ins.rising.pct : null);
        if (risingPct !== null && risingPct !== undefined) lines.push(risingPct > 0 ? `Você gastou <b>${risingPct}% a mais</b> que no mês anterior.` : `Você gastou <b>${Math.abs(risingPct)}% a menos</b> que no mês anterior.`);
        ibox.innerHTML = lines.length ? lines.map(l => `<p class="text-sm text-gray-600 dark:text-gray-300 py-0.5">${l}</p>`).join('') : '<p class="text-sm text-gray-400">Sem dados suficientes para insights ainda.</p>';
    }
}

function carregarInvestimentos(uid) {
    const q = query(collection(db, 'investments'), where('uid', '==', uid));
    if (unsubscribeInvestments) unsubscribeInvestments();
    unsubscribeInvestments = onSnapshot(q, (snap) => {
        if (modoDemo) return;
        allInvestments = [];
        snap.forEach(d => allInvestments.push({ id: d.id, ...d.data() }));
        renderPatrimony();
    });
}

function renderPatrimony() {
    const p = patrimonyTotal(allAccounts, allInvestments);
    const totalEl = document.getElementById('patrimony-total');
    const accEl = document.getElementById('patrimony-accounts');
    const invEl = document.getElementById('patrimony-investments');
    if (totalEl) totalEl.textContent = formatBRL(p.total);
    if (accEl) accEl.textContent = formatBRL(p.accounts);
    if (invEl) invEl.textContent = formatBRL(p.investments);
    const box = document.getElementById('investments-container');
    if (!box) return;
    box.innerHTML = allInvestments.length
        ? allInvestments.map(inv => `
            <div class="flex justify-between items-center py-1 border-b border-gray-100 dark:border-gray-700 text-sm">
                <div><p class="font-medium dark:text-gray-200">${esc(inv.name)}</p><p class="text-xs text-gray-400">${inv.yieldPct ? `Rendimento informado: ${inv.yieldPct}% ao ano` : 'Sem rendimento informado'}</p></div>
                <div class="flex items-center gap-2"><span class="font-bold dark:text-gray-100">${formatBRL(inv.amount)}</span>
                ${activeWalletReadOnly ? '' : `<button onclick="deletarInvestimento('${inv.id}')" class="mini-btn mini-btn-danger">Excluir</button>`}</div>
            </div>`).join('')
        : '<p class="text-sm text-gray-400">Nenhum investimento registrado.</p>';
}

window.deletarInvestimento = async (id) => { const ok = await confirmarAcao('Excluir este investimento?', 'Excluir investimento'); if (!ok) return; if (emDemo()) { allInvestments = allInvestments.filter(i => i.id !== id); showToast('Investimento excluído na demonstração.'); atualizarTudoLocal(); return; } await deleteDoc(doc(db, 'investments', id)); };
window.abrirModalInvestimento = () => document.getElementById('investment-modal')?.classList.remove('hidden');
window.fecharModalInvestimento = () => document.getElementById('investment-modal')?.classList.add('hidden');

document.getElementById('investment-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if ((!currentUser && !emDemo()) || activeWalletReadOnly) return;
    const name = document.getElementById('investment-name').value.trim();
    const amount = limparValorMoeda(document.getElementById('investment-amount').value);
    const yieldPct = parseFloat(document.getElementById('investment-yield')?.value || '') || null;
    if (!name || amount <= 0) return alert('Informe o nome e o valor');
    if (emDemo()) { allInvestments.push({ id: demoId('inv'), name, amount, yieldPct }); showToast('Investimento registrado na demonstração!'); fecharModalInvestimento(); e.target.reset(); atualizarTudoLocal(); return; }
    try {
        await addDoc(collection(db, 'investments'), { uid: activeWalletUid, name, amount, yieldPct, createdAt: new Date() });
        showToast('Investimento registrado!');
        fecharModalInvestimento();
        e.target.reset();
    } catch (err) { alert('Erro ao salvar investimento'); }
});

window.perguntarPronto = (q) => {
    const input = document.getElementById('ask-input');
    if (input) input.value = q;
    responderPergunta(q);
};

function responderPergunta(q) {
    const ans = document.getElementById('ask-answer');
    if (!ans) return;
    const groups = groupByMonth(allTransactions);
    ans.textContent = answerQuestion(q, { transactions: baseDoMesSelecionado(), groups, dreams: allDreams, today: new Date() });
    ans.classList.remove('hidden');
}

document.getElementById('ask-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    responderPergunta(document.getElementById('ask-input')?.value || '');
});

// ==================== MyWallet 3.0 — Abas ====================
// (O aviso de login em navegador interno já existe acima — não duplicado aqui.)
// --- Abas ---
const ABAS = ['overview', 'add', 'transactions', 'cards', 'goals', 'plan'];
let abaAtual = 'overview';
window.mostrarAba = (id) => {
    if (!ABAS.includes(id)) return;
    if (id === 'add') { abrirSheetAdicionar(); return; }
    fecharSheetAdicionar(true);
    abaAtual = id;
    document.querySelectorAll('.tab-panel').forEach(p => { p.hidden = (p.id !== 'tab-' + id); });
    // Sem animação de entrada com opacity:0 (era ela que deixava a aba preta/
    // branca no celular). O painel ativo já nasce visível; só força um reflow.
    const painelAtivo = document.getElementById('tab-' + id);
    if (painelAtivo) {
        painelAtivo.style.opacity = '1';
        painelAtivo.style.transform = 'none';
        // 4.5 (emil): entrada curta da aba, sem opacity:0 preso — a
        // animação parte de .35 e o painel já nasce visível.
        if (!REDUCED_MOTION) {
            painelAtivo.classList.remove('tab-in');
            void painelAtivo.offsetHeight;
            painelAtivo.classList.add('tab-in');
        }
    }
    document.querySelectorAll('.tab-btn, .bottom-nav-btn, .rail-btn').forEach(b => {
        const ativo = b.dataset.tab === id;
        b.classList.toggle('active', ativo);
        b.setAttribute('aria-selected', String(ativo));
    });
    if (window.lucide) lucide.createIcons();
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (id === 'overview') {
        lastChartSig = '';
        monthlySig = '';
        try {
            renderCharts(baseDoMesSelecionado());
            renderMonthlySections();
            if (donutChartInstance) donutChartInstance.resize();
            if (lineChartInstance) lineChartInstance.resize();
            if (evolutionChartInstance) evolutionChartInstance.resize();
        } catch (e) { console.error('mostrarAba overview', e); }
    }
};

// ==================== MyWallet 4.0 — interações nativas ====================
// Onda de tinta no toque (ideia do botão ripple do Lucian UX/UI, 006): um
// círculo escuro nasce no ponto exato do toque e se expande pelo botão.
if (!REDUCED_MOTION) {
    document.addEventListener('pointerdown', (e) => {
        const b = e.target.closest('.btn-brand, .btn-action-pill, .fab-add');
        if (!b) return;
        const r = b.getBoundingClientRect();
        const x = e.clientX - r.left, y = e.clientY - r.top;
        const far = Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y));
        const ink = document.createElement('span');
        ink.className = 'ink-ripple';
        ink.style.width = ink.style.height = (far * 2) + 'px';
        ink.style.left = (x - far) + 'px';
        ink.style.top = (y - far) + 'px';
        b.appendChild(ink);
        setTimeout(() => ink.remove(), 700);
    });
}
function animarNumero(el, valorFinal, format) {
    if (!el) return;
    if (el._mwRaf) cancelAnimationFrame(el._mwRaf);
    if (REDUCED_MOTION) { el.textContent = format(valorFinal); el.dataset.valor = String(valorFinal); return; }
    const inicio = Number(el.dataset.valor || 0);
    el.dataset.valor = String(valorFinal);
    if (inicio === valorFinal) { el.textContent = format(valorFinal); return; }
    // 5.2: contagem curta (320ms) — na troca de mês o número assenta
    // rápido e não parece um valor errado parado no meio do caminho.
    const t0 = performance.now(), dur = 320;
    const passo = (t) => {
        const p = Math.min(1, (t - t0) / dur);
        const e = 1 - Math.pow(1 - p, 3);
        el.textContent = format(inicio + (valorFinal - inicio) * e);
        if (p < 1) el._mwRaf = requestAnimationFrame(passo);
        else { el.textContent = format(valorFinal); el._mwRaf = null; }
    };
    el._mwRaf = requestAnimationFrame(passo);
}
// Bottom sheet (Adicionar)
let abaAntesSheet = 'overview';
// 4.3: parcelar so existe quando ha cartao cadastrado - sem cartao, o
// checkbox fica desabilitado e explica o motivo (antes podia ser marcado
// e o texto dizia que so funciona com cartao, sem haver cartao nenhum).
function sincronizarParcelamento() {
    const chk = document.getElementById('installment-check');
    const note = document.getElementById('installment-note');
    const fields = document.getElementById('installment-fields');
    const temCartao = allCards.length > 0;
    if (chk) {
        chk.disabled = !temCartao;
        if (!temCartao) { chk.checked = false; fields?.classList.add('hidden'); }
    }
    if (note) note.textContent = temCartao
        ? 'Só funciona quando a forma de pagamento é um cartão. As parcelas são lançadas nos meses certos, uma por mês.'
        : 'Sem cartão cadastrado — cadastre um cartão na aba Cartões para parcelar.';
}
window.abrirSheetAdicionar = () => {
    if (abaAtual && abaAtual !== 'add') abaAntesSheet = abaAtual;
    const sheet = document.getElementById('add-sheet');
    const back = document.getElementById('add-backdrop');
    if (!sheet) return;
    // 4.3: a data volta a ser hoje toda vez que a ficha abre.
    const dataInput = document.getElementById('date');
    if (dataInput) definirDataHoje(dataInput);
    sincronizarParcelamento();
    sheet.hidden = false;
    requestAnimationFrame(() => { sheet.classList.add('open'); back?.classList.add('open'); });
    if (window.gsap && !REDUCED_MOTION) {
        const panel = sheet.querySelector('.sheet-panel');
        if (panel) window.gsap.fromTo(panel, { y: 48, opacity: 0.6 }, { y: 0, opacity: 1, duration: 0.38, ease: 'power3.out', clearProps: 'transform,opacity' });
    }
    document.body.style.overflow = 'hidden';
    document.querySelectorAll('.bottom-nav-btn, .rail-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === 'add'));
    setTimeout(() => document.getElementById('desc')?.focus({ preventScroll: true }), 380);
};
window.fecharSheetAdicionar = (silencioso) => {
    const sheet = document.getElementById('add-sheet');
    const back = document.getElementById('add-backdrop');
    if (!sheet || sheet.hidden) return;
    sheet.classList.remove('open'); back?.classList.remove('open');
    document.body.style.overflow = '';
    setTimeout(() => { sheet.hidden = true; }, 380);
    if (!silencioso) {
        document.querySelectorAll('.bottom-nav-btn, .rail-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === abaAntesSheet));
    }
};
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fecharSheetAdicionar(); });
// Arrastar o sheet para baixo fecha (alça)
(() => {
    const handle = document.getElementById('sheet-handle');
    const sheet = document.getElementById('add-sheet');
    if (!handle || !sheet) return;
    // 4.5 (apple-design): acompanha o dedo 1:1, resistência ao puxar para
    // cima do limite e momentum decide o destino ao soltar.
    let y0 = null, dy = 0, ultimoY = 0, ultimoT = 0, velocidade = 0;
    handle.addEventListener('pointerdown', (e) => {
        y0 = e.clientY; dy = 0; velocidade = 0;
        ultimoY = e.clientY; ultimoT = performance.now();
        sheet.classList.add('dragging');
        handle.setPointerCapture(e.pointerId);
    });
    handle.addEventListener('pointermove', (e) => {
        if (y0 === null) return;
        const bruto = e.clientY - y0;
        dy = bruto >= 0 ? bruto : bruto * 0.25; // rubber-band para cima
        sheet.style.transform = `translateY(${dy}px)`;
        const agora = performance.now();
        if (agora > ultimoT) velocidade = (e.clientY - ultimoY) / (agora - ultimoT); // px/ms
        ultimoY = e.clientY; ultimoT = agora;
    });
    const soltarSheet = () => {
        if (y0 === null) return;
        sheet.classList.remove('dragging');
        sheet.style.transform = '';
        // Jogou para baixo (momentum) ou arrastou longe: fecha.
        if (dy > 110 || velocidade > 0.55) fecharSheetAdicionar();
        y0 = null; dy = 0; velocidade = 0;
    };
    handle.addEventListener('pointerup', soltarSheet);
    handle.addEventListener('pointercancel', soltarSheet);
})();
// Swipe nas transações: arrastar para a esquerda revela Editar/Excluir
(() => {
    const lista = document.getElementById('transaction-list');
    if (!lista) return;
    // 4.5 (apple-design): 1:1 com o dedo, resistência além do limite e
    // momentum ao soltar. A base é a posição atual (aberta ou fechada),
    // então dá para agarrar no meio e reverter sem salto.
    let x0 = null, y0 = null, t0 = 0, row = null, dx = 0, dy = 0;
    let baseX = 0, ultimoX = 0, ultimoT = 0, velocidadeX = 0;
    lista.addEventListener('pointerdown', (e) => {
        row = e.target.closest('.tx-row');
        if (!row || e.target.closest('button')) { row = null; return; }
        x0 = e.clientX; y0 = e.clientY; t0 = Date.now(); dx = 0; dy = 0;
        baseX = row.classList.contains('swiped') ? -148 : 0;
        ultimoX = e.clientX; ultimoT = performance.now(); velocidadeX = 0;
    });
    lista.addEventListener('pointermove', (e) => {
        if (!row || x0 === null) return;
        dx = e.clientX - x0;
        dy = e.clientY - (y0 ?? e.clientY);
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        row.classList.add('dragging');
        let pos = baseX + dx;
        if (pos < -148) pos = -148 + (pos + 148) * 0.3; // rubber-band no fim
        if (pos > 0) pos = pos * 0.3; // e para a direita do fechado
        row.querySelector('.tx-body').style.transform = `translateX(${pos}px)`;
        const agora = performance.now();
        if (agora > ultimoT) velocidadeX = (e.clientX - ultimoX) / (agora - ultimoT);
        ultimoX = e.clientX; ultimoT = agora;
    });
    const fim = (cancelado) => {
        if (!row) return;
        const body = row.querySelector('.tx-body');
        const eraSwiped = row.classList.contains('swiped');
        // Toque simples (sem arrastar e sem rolar) abre o Editar: antes o toque
        // só destacava a linha e o Editar nunca abria no celular.
        if (!cancelado && !eraSwiped && Math.abs(dx) < 10 && Math.abs(dy) < 10 && (Date.now() - t0) < 500) {
            const id = row.dataset.id;
            row = null; x0 = null; y0 = null; dx = 0; dy = 0;
            if (id) window.prepararEdicao(id);
            return;
        }
        row.classList.remove('dragging');
        const posFinal = baseX + dx;
        // Momentum manda: jogou para a esquerda abre, para a direita fecha,
        // mesmo sem passar da metade. Sem impulso, vale a posição.
        const abrir = velocidadeX < -0.35 || (velocidadeX <= 0.35 && posFinal < -74);
        if (abrir) { row.classList.add('swiped'); body.style.transform = ''; }
        else { row.classList.remove('swiped'); body.style.transform = ''; }
        row = null; x0 = null; y0 = null; dx = 0; dy = 0; baseX = 0; velocidadeX = 0;
    };
    lista.addEventListener('pointerup', () => fim(false));
    lista.addEventListener('pointercancel', () => fim(true));
    lista.addEventListener('click', (e) => {
        const r = e.target.closest('.tx-row');
        document.querySelectorAll('.tx-row.swiped').forEach(o => { if (o !== r) o.classList.remove('swiped'); });
    });
})();
// Saldo encolhe e fixa no topo ao rolar + parallax leve do brilho
(() => {
    let ticking = false;
    window.addEventListener('scroll', () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
            const y = window.scrollY || 0;
            document.body.classList.toggle('scrolled', y > 140);
            ticking = false;
        });
    }, { passive: true });
})();
// Entrada em cascata REMOVIDA (MyWallet 4.0 fix): o IntersectionObserver
// deixava cartões com opacity:0 em abas ocultas e a tela ficava preta/branca
// no celular. O conteúdo agora nasce sempre visível (.reveal sem opacity:0).
// Confete discreto ao bater uma meta
window.lancarConfete = () => {
    if (REDUCED_MOTION) return;
    const cores = ['#C9A35C', '#5FC98B', '#E8836B', '#F5B544', '#E8DFC8'];
    for (let i = 0; i < 28; i++) {
        const p = document.createElement('div');
        p.className = 'confetti-piece';
        p.style.left = Math.random() * 100 + 'vw';
        p.style.background = cores[i % cores.length];
        p.style.animationDuration = (1.6 + Math.random() * 1.4) + 's';
        p.style.animationDelay = (Math.random() * 0.4) + 's';
        document.body.appendChild(p);
        setTimeout(() => p.remove(), 3600);
    }
};

// ==================== Tour guiado / demonstração interativa (5.2) ====================
// "Ver como funciona": dados de exemplo sem login e sem tocar nos dados
// reais. A demo é interativa na sessão (criar/editar/excluir funcionam),
// mas nada é escrito no Firebase; ao sair ou recarregar, volta ao estado
// inicial e os dados reais retornam exatamente como estavam.
// FONTE ÚNICA DOS DADOS DE EXEMPLO: gerarDadosDemo() é o único lugar que
// cria dados de demo, e entrarDemo() é a única entrada no modo demo
// (chamada só por iniciarTour). Não existe abertura automática da demo na
// carga da página: se o app abre direto no conteúdo sem login, é a sessão
// real logada (Firebase Auth persistido) — não é demonstração.

const TOUR_STEPS = [
    { tab: 'overview', sel: '#hero-saldo', title: 'Seu saldo, ao vivo', text: 'Este é o saldo do mês selecionado. Troque o mês no seletor acima e veja o valor contar até o novo total — tudo anima na hora.' },
    { tab: 'overview', sel: '#simulador-card', title: 'Simulador de gastos', text: 'Arraste os controles e veja a sobra do mês mudar na hora. Dá para preencher com os valores do seu mês atual.' },
    { tab: 'overview', sel: '#lineChart', title: 'Gráficos que respondem ao toque', text: 'Toque num ponto do gráfico para ver o gasto daquele dia. Na rosca ao lado, toque numa fatia para ver o total da categoria.' },
    { tab: 'overview', sel: '#fab-add-nav, #fab-add-rail', title: 'Adicionar movimentação', text: 'O botão + abre a ficha para adicionar uma entrada ou saída em 3 passos, com parcelamento no cartão quando for o caso.' },
    { tab: 'goals', sel: '#configurador-sonho', title: 'Monte o plano da sua meta', text: 'Escolha o sonho, o valor e o prazo — o app mostra quanto guardar por mês e por semana, antes de salvar.' },
    { tab: 'plan', sel: '#pro-btn', title: 'Plano e compartilhamento', text: 'Aqui fica o plano e com quem você compartilha a carteira. O Pro é só demonstração, nada é cobrado. Toque em Concluir para voltar à Visão geral e explorar a demonstração interativa à vontade.' },
];

function gerarDadosDemo() {
    const mes = monthFilter?.value || (() => { const h = new Date(); return `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}`; })();
    const mk = (id, desc, amount, dia, category) => ({ id, desc, amount, date: `${mes}-${String(dia).padStart(2, '0')}`, category, source: 'wallet' });
    // Mês anterior com dados próprios: trocar de mês mostra valores
    // daquele mês em todas as abas (atenção, simulador, previsão...).
    const [anoSel, mesSelNum] = mes.split('-').map(Number);
    const ant = new Date(anoSel, mesSelNum - 2, 1);
    const mesAnt = `${ant.getFullYear()}-${String(ant.getMonth() + 1).padStart(2, '0')}`;
    const mkAnt = (id, desc, amount, dia, category) => ({ id, desc, amount, date: `${mesAnt}-${String(dia).padStart(2, '0')}`, category, source: 'wallet' });
    return {
        tx: [
            mk('demo-t1', 'Salário', 5200, 1, 'salary'),
            mk('demo-t2', 'Freelance', 800, 2, 'freelance'),
            mk('demo-t3', 'Mercado Assaí', -620, 3, 'food'),
            mk('demo-t4', 'Aluguel', -1200, 5, 'home'),
            mk('demo-t5', 'Uber', -180, 6, 'transport'),
            mk('demo-t6', 'Netflix', -55, 8, 'leisure'),
            mk('demo-t7', 'Farmácia', -120, 10, 'health'),
            mk('demo-t8', 'Restaurante', -240, 12, 'food'),
            mk('demo-t9', 'Energia elétrica', -160, 14, 'home'),
            mk('demo-t10', 'Academia', -99, 15, 'health'),
            mkAnt('demo-ant1', 'Salário', 5200, 1, 'salary'),
            mkAnt('demo-ant2', 'Mercado Assaí', -540, 4, 'food'),
            mkAnt('demo-ant3', 'Aluguel', -1200, 5, 'home'),
            mkAnt('demo-ant4', 'Uber', -140, 9, 'transport'),
            mkAnt('demo-ant5', 'Netflix', -55, 8, 'leisure'),
        ],
        budgets: [{ id: 'demo-budget-1', month: mes, total: 3000, perCategory: { food: 1000, transport: 300, home: 1500, leisure: 200, health: 300 } }],
        investments: [{ id: 'demo-inv-1', name: 'Reserva de emergência', amount: 2500, yieldPct: 10.5 }],
        dreams: [{ id: 'demo-sonho-1', name: 'Viagem para a praia', target: 3000, saved: 1250 }],
        goals: [{ id: 'demo-meta-1', category: 'food', limit: 1000 }],
        // Contas fixas na demonstração: antes a demo zerava as recorrentes,
        // então a seção "Contas fixas" ficava vazia e o botão "Gerar no mês"
        // nunca aparecia na tela — parecia não existir.
        recurring: [
            { id: 'demo-rec-1', desc: 'Aluguel', amount: 1200, day: 5, type: 'expense', category: 'home', active: true },
            { id: 'demo-rec-2', desc: 'Internet', amount: 99, day: 10, type: 'expense', category: 'home', active: true },
            { id: 'demo-rec-3', desc: 'Energia elétrica', amount: 160, day: 14, type: 'expense', category: 'home', active: true },
        ],
    };
}

function entrarDemo() {
    if (modoDemo) return;
    modoDemo = true;
    // 4.4: lembra que a demo estava aberta — voltar de Saúde/Testes
    // recarrega a página e a demo (estado em memória) se perdia.
    try { sessionStorage.setItem('mw-demo', '1'); } catch (e) {}
    atualizarPlanoUI(); // selo vira "Pro (demo)" enquanto durar a demo
    dadosReaisBackup = {
        tx: allTransactions.slice(), dreams: allDreams.slice(), goals: allGoals.slice(),
        recurring: allRecurring.slice(), accounts: allAccounts.slice(), investments: allInvestments.slice(),
        budgets: allBudgets.slice(), cards: allCards.slice(),
        profile: { ...userProfile }, myShares: myShares ? JSON.parse(JSON.stringify(myShares)) : null,
        sharedWithMe: sharedWithMe.slice(),
        userName: userNameDisplay?.textContent || '',
    };
    // Pro ativo na demo (só na sessão): compartilhar funciona localmente.
    userProfile = { plan: 'pro', displayName: 'Demonstração' };
    myShares = { guests: [] };
    sharedWithMe = [];
    if (userNameDisplay) userNameDisplay.textContent = 'Demonstração';
    const demo = gerarDadosDemo();
    allTransactions = demo.tx;
    allDreams = demo.dreams;
    allGoals = demo.goals;
    allRecurring = demo.recurring;
    // 4.3: conta de exemplo com o saldo da demonstracao - antes o saldo
    // das contas era R$ 0,00 e contradizia o saldo total de R$ 3.326,00.
    const totalDemo = demo.tx.reduce((s, t) => s + (Number(t.amount) || 0), 0);
    allAccounts = [{ id: 'demo-acc-1', name: 'Carteira', type: 'carteira', balance: totalDemo }];
    allInvestments = demo.investments || [];
    allBudgets = demo.budgets || [];
    allCards = [
        { id: 'demo-card-1', bank: 'santander', flag: 'visa', name: 'Santander', last4: '4821', bill: 842.35, limit: 4000, closingDay: 8 },
        { id: 'demo-card-2', bank: 'inter', flag: 'master', name: 'Banco Inter', last4: '9074', bill: 318.90, limit: 2500, closingDay: 15 },
        { id: 'demo-card-3', bank: 'nubank', flag: 'master', name: 'Nubank', last4: '2210', bill: 0, limit: 3000, closingDay: 20 },
    ];
    fecharSheetAdicionar(true);
    toggleLoading(false);
    if (loadingScreen) loadingScreen.style.display = 'none';
    loginScreen.classList.add('hidden');
    loginScreen.classList.remove('flex');
    appScreen.classList.remove('hidden');
    document.getElementById('demo-banner')?.classList.remove('hidden');
    lastChartSig = '';
    monthlySig = '';
    rodarSeguro('mostrarAba', () => mostrarAba('overview'));
    rodarSeguro('aplicarFiltro', aplicarFiltro);
    rodarSeguro('renderDreams', renderDreams);
    rodarSeguro('renderRecorrentes', renderRecorrentes);
    rodarSeguro('renderLembretes', renderLembretes);
    rodarSeguro('renderAccounts', renderAccounts);
    rodarSeguro('renderSharedLists', renderSharedLists);
    rodarSeguro('atualizarPlanoUI', atualizarPlanoUI);
    rodarSeguro('renderCards', () => renderCards(allCards));
    rodarSeguro('popularSelectCartoes', () => popularSelectCartoes(allCards));
}

window.sairDemo = () => {
    if (!modoDemo && !tourAtivo) return;
    tourAtivo = false;
    modoDemo = false;
    try { sessionStorage.removeItem('mw-demo'); } catch (e) {}
    atualizarPlanoUI(); // selo volta ao plano real da conta ("Pro" ou "Gratuito")
    document.getElementById('tour-overlay')?.classList.add('hidden');
    document.getElementById('demo-banner')?.classList.add('hidden');
    if (dadosReaisBackup) {
        allTransactions = dadosReaisBackup.tx;
        allDreams = dadosReaisBackup.dreams;
        allGoals = dadosReaisBackup.goals;
        allRecurring = dadosReaisBackup.recurring;
        allAccounts = dadosReaisBackup.accounts;
        allInvestments = dadosReaisBackup.investments;
        allBudgets = dadosReaisBackup.budgets;
        allCards = dadosReaisBackup.cards;
        userProfile = dadosReaisBackup.profile || { plan: 'free' };
        myShares = dadosReaisBackup.myShares;
        sharedWithMe = dadosReaisBackup.sharedWithMe || [];
        if (userNameDisplay) userNameDisplay.textContent = dadosReaisBackup.userName || (currentUser ? (currentUser.displayName || currentUser.email || 'Minha conta') : 'Minha conta');
        dadosReaisBackup = null;
    }
    atualizarPlanoUI();
    if (!currentUser) {
        appScreen.classList.add('hidden');
        loginScreen.classList.remove('hidden');
        loginScreen.classList.add('flex');
        listElement.innerHTML = '';
        cardsContainer.innerHTML = '';
        renderValues([]);
    } else {
        lastChartSig = '';
        monthlySig = '';
        rodarSeguro('mostrarAba', () => mostrarAba('overview'));
        atualizarTudoLocal();
        // Snapshots foram ignorados durante a demo: recarrega do Firebase
        // para a tela voltar exatamente aos dados reais atuais.
        carregarDados(currentUser.uid);
        carregarCartoes(currentUser.uid);
        carregarMetas(currentUser.uid);
        carregarRecorrentes(currentUser.uid);
        carregarContas(currentUser.uid);
        carregarSonhos(currentUser.uid);
        carregarOrcamento(currentUser.uid);
        carregarInvestimentos(currentUser.uid);
        carregarPerfil(currentUser.uid);
        carregarCompartilhamentos(currentUser);
    }
};

function alvoVisivel(seletor) {
    // 4.3: offsetParent e null em elementos com position:fixed (o botao +
    // da barra inferior), entao o anel do tour caia no elemento errado.
    const els = [...document.querySelectorAll(seletor)];
    return els.find(el => {
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') return false;
        const r = el.getBoundingClientRect();
        // 4.4: tem que estar dentro da janela — um alvo fora da tela não serve.
        if (r.width <= 0 || r.height <= 0) return false;
        return r.left < window.innerWidth && r.top < window.innerHeight && r.right > 0 && r.bottom > 0;
    }) || null;
}

function posicionarTour() {
    if (!tourAtivo) return;
    const step = TOUR_STEPS[passoTour];
    if (!step) return;
    const alvo = alvoVisivel(step.sel) || document.getElementById('tab-' + step.tab);
    const ring = document.getElementById('tour-ring');
    if (!alvo || !ring) return;
    const r = alvo.getBoundingClientRect();
    const pad = 8;
    ring.style.left = Math.max(4, r.left - pad) + 'px';
    ring.style.top = Math.max(4, r.top - pad) + 'px';
    ring.style.width = Math.min(window.innerWidth - 8, r.width + pad * 2) + 'px';
    ring.style.height = Math.min(window.innerHeight - 8, r.height + pad * 2) + 'px';
    // Se o alvo está na metade de baixo da tela (ex.: botão + da barra
    // inferior, passo 4), o cartão do tour vai para o topo: antes ele ficava
    // embaixo e cobria o próprio botão destacado, só aparecendo um arco verde.
    const card = document.getElementById('tour-card');
    if (card) card.classList.toggle('tour-card-top', r.top + r.height / 2 > window.innerHeight * 0.55);
}

function encerrarTour(concluido) {
    // Fim do tour: esconde o guia, mas a demonstração continua ativa para
    // explorar os dados de exemplo. Ao concluir, volta para a Visão geral.
    tourAtivo = false;
    document.getElementById('tour-overlay')?.classList.add('hidden');
    if (concluido) mostrarAba('overview');
}
window.pularTour = () => encerrarTour();

function mostrarPassoTour() {
    const step = TOUR_STEPS[passoTour];
    if (!step) return encerrarTour();
    if (abaAtual !== step.tab) mostrarAba(step.tab);
    document.getElementById('tour-step-label').textContent = `Passo ${passoTour + 1} de ${TOUR_STEPS.length}`;
    document.getElementById('tour-title').textContent = step.title;
    document.getElementById('tour-text').textContent = step.text;
    document.getElementById('tour-prev').style.visibility = passoTour === 0 ? 'hidden' : 'visible';
    document.getElementById('tour-next').textContent = passoTour === TOUR_STEPS.length - 1 ? 'Concluir' : 'Próximo';
    // Rola até o elemento antes de posicionar o anel: antes o anel era
    // desenhado na posição do elemento fora da tela (passos 2, 3 e 5) e
    // ficava invisível. Espera a rolagem suave terminar antes de medir.
    const alvo = alvoVisivel(step.sel);
    // 4.4: não rola a página para alvos fixos (o botão + da barra/sidebar):
    // o scrollIntoView rolava o documento e o anel do passo 4 ficava
    // parado no gráfico do passo 3. Posiciona o anel na hora e de novo
    // depois da animação, para ele nunca ficar no passo anterior.
    if (alvo && getComputedStyle(alvo).position !== 'fixed') alvo.scrollIntoView({ behavior: REDUCED_MOTION ? 'auto' : 'smooth', block: 'center' });
    posicionarTour();
    setTimeout(posicionarTour, REDUCED_MOTION ? 80 : 550);
}

window.tourPasso = (dir) => {
    if (!tourAtivo) return;
    passoTour += dir;
    if (passoTour < 0) passoTour = 0;
    if (passoTour >= TOUR_STEPS.length) return encerrarTour(true);
    mostrarPassoTour();
};

window.iniciarTour = () => {
    // Idempotente: se o tour já está ativo, só reexibe o passo atual
    // (antes, um segundo toque não fazia nada visível e parecia morto).
    const overlay = document.getElementById('tour-overlay');
    if (tourAtivo) {
        overlay?.classList.remove('hidden');
        if (overlay && overlay.querySelector('#tour-card')?.offsetParent !== null) mostrarPassoTour();
        return;
    }
    entrarDemo();
    tourAtivo = true;
    passoTour = 0;
    overlay?.classList.remove('hidden');
    mostrarPassoTour();
};

// Toque na cortina do tour encerra o guia (a demo continua ativa): antes
// o backdrop cobria a tela inteira e roubava todos os toques — abas e o
// botão + pareciam mortos durante o tour.
document.querySelector('.tour-backdrop')?.addEventListener('click', () => { if (tourAtivo) encerrarTour(); });

window.addEventListener('resize', () => { if (tourAtivo) posicionarTour(); });
window.addEventListener('scroll', () => { if (tourAtivo) posicionarTour(); }, { passive: true });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && tourAtivo) encerrarTour(); });

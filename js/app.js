import { initializeApp } from "https://www.gstatic.com/firebasejs/10.4.0/firebase-app.js";
import { 
    getFirestore, collection, addDoc, onSnapshot, deleteDoc, doc, query, where 
} from "https://www.gstatic.com/firebasejs/10.4.0/firebase-firestore.js";
import { 
    getAuth, signInAnonymously 
} from "https://www.gstatic.com/firebasejs/10.4.0/firebase-auth.js";

// ==========================================
// 1. FIREBASE CONFIGURATION
// ==========================================
const firebaseConfig = {
  apiKey: "AIzaSyD0qkv3zCDzJ2Yopk_TUNn28y7HwcJLiZo",
  authDomain: "hillclimbracing-63f82.firebaseapp.com",
  projectId: "hillclimbracing-63f82",
  storageBucket: "hillclimbracing-63f82.firebasestorage.app",
  messagingSenderId: "871928296686",
  appId: "1:871928296686:web:a18f13b289c4b3aecf6fff",
  measurementId: "G-P7LRFNNFDY"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app); 

// ==========================================
// 2. STATE MANAGEMENT & CONSTANTS
// ==========================================
const MEMBERS = [
    { id: 'm1', name: 'Arafat' },
    { id: 'm2', name: 'Rahat' },
    { id: 'm3', name: 'Mahir' },
    { id: 'm4', name: 'Anas' },
    { id: 'm5', name: 'Rifad' },
    { id: 'm6', name: 'Rajib' }
];

let state = {
    currentUser: null,
    currentDate: new Date(2026, 7, 17), 
    expenses: [],
    settlements: []
};
let firestoreListener = null; 

// ==========================================
// 3. AUTHENTICATION & PIN LAYER
// ==========================================
let enteredPin = "";

const MEMBER_PINS = {
    "2010178": MEMBERS[0], 
    "2010177": MEMBERS[1], 
    "2010179": MEMBERS[2], 
    "2010133": MEMBERS[3], 
    "2010068": MEMBERS[4], 
    "2010062": MEMBERS[5]  
};

window.enterPin = (num) => {
    if (enteredPin.length < 7) {
        enteredPin += num;
        updatePinDots();
        
        if (enteredPin.length === 7) {
            setTimeout(() => window.submitPin(), 200); 
        }
    }
};

window.clearPin = () => {
    enteredPin = enteredPin.slice(0, -1);
    updatePinDots();
    document.getElementById('pin-error').classList.add('hidden');
};

function updatePinDots() {
    const dots = document.querySelectorAll('.dot');
    dots.forEach((dot, index) => {
        if (index < enteredPin.length) dot.classList.add('filled');
        else dot.classList.remove('filled');
    });
}

window.submitPin = async () => {
    const identifiedMember = MEMBER_PINS[enteredPin];
    const errorEl = document.getElementById('pin-error');

    if (identifiedMember) {
        try {
            await signInAnonymously(auth); 
            
            document.getElementById('view-pin').classList.remove('active');
            document.getElementById('view-pin').classList.add('hidden');
            
            loginAs(identifiedMember);
        } catch (error) {
            console.error("Firebase Auth Error: ", error);
            errorEl.innerText = "Connection error. Please check your internet.";
            errorEl.classList.remove('hidden');
            enteredPin = "";
            updatePinDots();
        }
    } else {
        errorEl.innerText = "Incorrect PIN. Try again.";
        errorEl.classList.remove('hidden');
        enteredPin = "";
        updatePinDots();
    }
};

function loginAs(member) {
    state.currentUser = member;
    document.getElementById('view-app').classList.remove('hidden');
    document.getElementById('view-app').classList.add('active');
    
    document.getElementById('current-user-display').innerText = `Hello, ${member.name} 👋`;
    
    populateDropdowns();
    loadMonthData();
}

window.logout = () => {
    if (firestoreListener) firestoreListener(); 
    
    state.currentUser = null;
    document.getElementById('view-app').classList.remove('active');
    document.getElementById('view-app').classList.add('hidden');
    
    document.getElementById('view-pin').classList.remove('hidden');
    document.getElementById('view-pin').classList.add('active');
    
    enteredPin = "";
    updatePinDots();
};

// ==========================================
// 4. NAVIGATION & UI ROUTING
// ==========================================
window.navigateTo = (pageId) => {
    document.querySelectorAll('.page').forEach(p => p.classList.add('hidden'));
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    
    document.getElementById(`page-${pageId}`).classList.remove('hidden');
    document.getElementById(`page-${pageId}`).classList.add('active');
    event.currentTarget.classList.add('active');
};

window.changeMonth = (offset) => {
    state.currentDate.setMonth(state.currentDate.getMonth() + offset);
    loadMonthData();
};

function updateMonthDisplay() {
    const options = { month: 'long', year: 'numeric' };
    const monthStr = state.currentDate.toLocaleDateString('en-US', options);
    document.getElementById('current-month-display').innerText = monthStr;
}

function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = 'toast';
    if(type === 'error') toast.style.borderLeftColor = 'var(--danger)';
    toast.innerText = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

// ==========================================
// 5. DATABASE & CRUD OPERATIONS (FIRESTORE)
// ==========================================
function getMonthKey() {
    const y = state.currentDate.getFullYear();
    const m = String(state.currentDate.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
}

function loadMonthData() {
    updateMonthDisplay();
    const monthKey = getMonthKey();
    
    if (firestoreListener) firestoreListener();

    const q = query(collection(db, "expenses"), where("monthKey", "==", monthKey));
    
    firestoreListener = onSnapshot(q, (snapshot) => {
        state.expenses = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        
        state.expenses.sort((a, b) => a.timestamp - b.timestamp);
        updateAllViews();
    });
}

window.saveExpense = async (e) => {
    e.preventDefault();
    const btn = document.getElementById('save-exp-btn');
    btn.disabled = true;

    try {
        const name = document.getElementById('exp-name').value;
        const category = document.getElementById('exp-category').value;
        const amount = parseFloat(document.getElementById('exp-amount').value);
        const paidBy = document.getElementById('exp-paidby').value;
        const date = document.getElementById('exp-date').value;
        const splitMethod = document.getElementById('exp-split').value;

        if (amount <= 0) throw new Error("Amount must be greater than zero");

        let participants = [];
        let shares = {};

        if (splitMethod === 'equal') {
            participants = MEMBERS.map(m => m.id);
            const fairShare = amount / participants.length;
            participants.forEach(p => shares[p] = fairShare);
        } else if (splitMethod === 'select') {
            document.querySelectorAll('.split-check:checked').forEach(cb => participants.push(cb.value));
            if (participants.length === 0) throw new Error("Select at least one participant");
            const fairShare = amount / participants.length;
            participants.forEach(p => shares[p] = fairShare);
        } else if (splitMethod === 'custom') {
            let totalCustom = 0;
            document.querySelectorAll('.custom-share-input').forEach(input => {
                const val = parseFloat(input.value) || 0;
                if(val > 0) {
                    participants.push(input.dataset.id);
                    shares[input.dataset.id] = val;
                    totalCustom += val;
                }
            });
            if (Math.abs(totalCustom - amount) > 0.1) throw new Error(`Custom amounts must equal total (৳${amount})`);
        }

        const expDate = new Date(date);
        const expMonthKey = `${expDate.getFullYear()}-${String(expDate.getMonth() + 1).padStart(2, '0')}`;
        
        const expData = {
            title: name, category, amount, paidBy, date, splitMethod, participants, shares,
            createdBy: state.currentUser.id, timestamp: Date.now(), monthKey: expMonthKey
        };

        await addDoc(collection(db, "expenses"), expData);
        
        showToast("✓ Expense added successfully");
        closeExpenseModal();

        if(expMonthKey !== getMonthKey()) {
            state.currentDate = new Date(date);
            loadMonthData();
        }

    } catch (err) {
        showToast("✕ " + err.message, 'error');
    } finally {
        btn.disabled = false;
    }
};

window.deleteExpense = async (id, title) => {
    if(confirm(`Are you sure you want to delete "${title}"?`)) {
        await deleteDoc(doc(db, "expenses", id));
        showToast("✓ Expense deleted");
    }
};

window.markAsPaid = async (fromId, fromName, toId, amount) => {
    if(confirm(`Are you sure ${fromName} has paid ৳${amount}?`)) {
        try {
            const date = new Date();
            const expMonthKey = getMonthKey(); 
            
            const settlementData = {
                title: "Debt Settlement",
                category: "📦 Other", 
                amount: amount,
                paidBy: fromId,
                date: date.toISOString().split('T')[0],
                splitMethod: 'custom',
                participants: [toId],
                shares: { [toId]: amount }, 
                createdBy: state.currentUser.id,
                timestamp: Date.now(),
                monthKey: expMonthKey,
                isSettlement: true 
            };

            await addDoc(collection(db, "expenses"), settlementData);
            showToast("✓ Payment settled successfully");
            
        } catch (err) {
            showToast("✕ Failed to settle: " + err.message, 'error');
        }
    }
};

// ==========================================
// 6. CORE MATHEMATICS & ALGORITHMS
// ==========================================
function calculateFinancials() {
    let totalExpense = 0;
    const balances = {}; 
    const paidTotal = {};
    const shareTotal = {};

    MEMBERS.forEach(m => {
        balances[m.id] = 0;
        paidTotal[m.id] = 0;
        shareTotal[m.id] = 0;
    });

    state.expenses.forEach(exp => {
        // Exclude settlement transfers from the total house expense visualization
        if (!exp.isSettlement) {
            totalExpense += exp.amount;
        }
        
        paidTotal[exp.paidBy] += exp.amount;
        balances[exp.paidBy] += exp.amount; 

        Object.keys(exp.shares).forEach(memberId => {
            balances[memberId] -= exp.shares[memberId];
            shareTotal[memberId] += exp.shares[memberId];
        });
    });

    return { totalExpense, balances, paidTotal, shareTotal };
}

function calculateSettlement(balances) {
    let debtors = [];
    let creditors = [];
    let settlements = [];
    const EPSILON = 0.01; 

    Object.keys(balances).forEach(id => {
        const amt = balances[id];
        if (amt < -EPSILON) debtors.push({ id, amount: Math.abs(amt) });
        else if (amt > EPSILON) creditors.push({ id, amount: amt });
    });

    debtors.sort((a, b) => b.amount - a.amount);
    creditors.sort((a, b) => b.amount - a.amount);

    let d = 0, c = 0;
    while (d < debtors.length && c < creditors.length) {
        let debtor = debtors[d];
        let creditor = creditors[c];
        
        let exactAmount = Math.min(debtor.amount, creditor.amount);
        let displayAmount = Math.round(exactAmount); 
        
        if (displayAmount > 0) {
            settlements.push({
                from: MEMBERS.find(m => m.id === debtor.id),
                to: MEMBERS.find(m => m.id === creditor.id),
                amount: displayAmount
            });
        }

        debtor.amount -= exactAmount;
        creditor.amount -= exactAmount;

        if (debtor.amount <= EPSILON) d++;
        if (creditor.amount <= EPSILON) c++;
    }

    return settlements;
}

// ==========================================
// 7. UI RENDER FUNCTIONS
// ==========================================
function updateAllViews() {
    const fin = calculateFinancials();
    renderDashboard(fin);
    renderExpenses();
    renderMembers(fin);
    renderSettlements(fin);
    renderCharts();
}

function formatCurrency(amount) {
    return `৳${Math.round(amount).toLocaleString('en-IN')}`;
}

function renderDashboard(fin) {
    document.getElementById('dash-total').innerText = formatCurrency(fin.totalExpense);
    document.getElementById('dash-share').innerText = formatCurrency(fin.shareTotal[state.currentUser.id]);
    document.getElementById('dash-paid').innerText = formatCurrency(fin.paidTotal[state.currentUser.id]);
    
    const bal = fin.balances[state.currentUser.id];
    const balEl = document.getElementById('dash-balance');
    const balText = document.getElementById('dash-balance-text');
    const balCard = document.getElementById('dash-balance-card');

    balEl.innerText = formatCurrency(Math.abs(bal));
    
    if (bal > 0.5) {
        balEl.className = 'text-success';
        balText.innerText = "You should receive";
        balCard.style.borderColor = 'var(--success)';
    } else if (bal < -0.5) {
        balEl.className = 'text-danger';
        balText.innerText = "You need to pay";
        balCard.style.borderColor = 'var(--danger)';
    } else {
        balEl.className = '';
        balText.innerText = "Settled";
        balCard.style.borderColor = 'var(--surface-border)';
    }

    const recentList = document.getElementById('recent-expenses-list');
    recentList.innerHTML = state.expenses.filter(e => !e.isSettlement).slice(-5).reverse().map(exp => `
        <div class="list-item">
            <div>
                <strong>${exp.category.split(' ')[0]} ${exp.title}</strong>
                <div style="font-size:0.8rem;color:var(--text-muted)">Paid by ${MEMBERS.find(m=>m.id===exp.paidBy).name}</div>
            </div>
            <strong>${formatCurrency(exp.amount)}</strong>
        </div>
    `).join('') || '<p style="color:var(--text-muted)">No expenses yet.</p>';
}

function renderExpenses() {
    const tbody = document.getElementById('expenses-tbody');
    tbody.innerHTML = state.expenses.slice().reverse().map(exp => {
        const paidByName = MEMBERS.find(m => m.id === exp.paidBy).name;
        const rowClass = exp.isSettlement ? 'style="color: var(--warning);"' : '';
        return `
        <tr ${rowClass}>
            <td>${new Date(exp.date).toLocaleDateString('en-GB', {day:'numeric', month:'short', year:'numeric'})}</td>
            <td>${exp.category}</td>
            <td>${exp.title}</td>
            <td>${paidByName}</td>
            <td><strong>${formatCurrency(exp.amount)}</strong></td>
            <td>
                <button class="nav-btn text-danger" style="padding:0;" onclick="deleteExpense('${exp.id}', '${exp.title}')">Delete</button>
            </td>
        </tr>
    `}).join('');
}

function renderMembers(fin) {
    const grid = document.getElementById('members-overview-grid');
    grid.innerHTML = MEMBERS.map(m => {
        const bal = fin.balances[m.id];
        let balHtml = `<span class="${bal > 0 ? 'text-success' : bal < 0 ? 'text-danger' : ''}">${bal > 0 ? '+' : ''}${formatCurrency(bal)}</span>`;
        
        return `
        <div class="glass-card">
            <h3>${m.name}</h3>
            <div class="mt-2">
                <div class="flex-between"><span class="text-muted">Paid:</span> <strong>${formatCurrency(fin.paidTotal[m.id])}</strong></div>
                <div class="flex-between"><span class="text-muted">Share:</span> <strong>${formatCurrency(fin.shareTotal[m.id])}</strong></div>
                <div class="flex-between mt-2"><span class="text-muted">Balance:</span> <strong>${balHtml}</strong></div>
            </div>
        </div>
    `}).join('');
}

function renderSettlements(fin) {
    const settlements = calculateSettlement(fin.balances);
    const container = document.getElementById('settlement-container');
    const quickList = document.getElementById('quick-settlement-list');
    
    if(settlements.length === 0) {
        container.innerHTML = `<div class="glass-card" style="text-align:center"><h3 class="text-success">Everyone is settled 🎉</h3><p>No pending payments.</p></div>`;
        quickList.innerHTML = `<p style="color:var(--text-muted)">All settled!</p>`;
        return;
    }

    let html = '';
    let quickHtml = '';

    settlements.forEach(s => {
        const text = `${s.from.name} → ${s.to.name}`;
        html += `
            <div class="settlement-card">
                <div class="settlement-info">
                    <h3>${text}</h3>
                    <p>Status: <span class="text-warning">Pending</span></p>
                </div>
                <div>
                    <h2 class="text-danger" style="margin-bottom:0.5rem">${formatCurrency(s.amount)}</h2>
                    <button class="btn-primary" onclick="markAsPaid('${s.from.id}', '${s.from.name}', '${s.to.id}', ${s.amount})">Mark Paid</button>
                </div>
            </div>
        `;
        quickHtml += `
            <div class="list-item">
                <span>${text}</span>
                <strong class="text-danger">${formatCurrency(s.amount)}</strong>
            </div>
        `;
    });

    container.innerHTML = html;
    quickList.innerHTML = quickHtml;
}

// ==========================================
// 8. CHARTS & ANALYTICS
// ==========================================
let categoryChartIns, dailyChartIns;

function renderCharts() {
    const catData = {};
    const dailyData = {};

    state.expenses.forEach(exp => {
        if (!exp.isSettlement) {
            catData[exp.category] = (catData[exp.category] || 0) + exp.amount;
            const day = new Date(exp.date).getDate();
            dailyData[day] = (dailyData[day] || 0) + exp.amount;
        }
    });

    if(categoryChartIns) categoryChartIns.destroy();
    if(dailyChartIns) dailyChartIns.destroy();

    const ctxCat = document.getElementById('categoryChart').getContext('2d');
    categoryChartIns = new Chart(ctxCat, {
        type: 'doughnut',
        data: {
            labels: Object.keys(catData).map(k => k.split(' ')[1]),
            datasets: [{
                data: Object.values(catData),
                backgroundColor: ['#6366f1', '#22c55e', '#ef4444', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4'],
                borderWidth: 0
            }]
        },
        options: { plugins: { legend: { position: 'right', labels: { color: 'white' } } } }
    });

    const daysInMonth = new Date(state.currentDate.getFullYear(), state.currentDate.getMonth()+1, 0).getDate();
    const labels = Array.from({length: daysInMonth}, (_, i) => i + 1);
    const data = labels.map(day => dailyData[day] || 0);

    const ctxDaily = document.getElementById('dailyChart').getContext('2d');
    dailyChartIns = new Chart(ctxDaily, {
        type: 'line',
        data: {
            labels,
            datasets: [{
                label: 'Daily Expense',
                data,
                borderColor: '#6366f1',
                tension: 0.3,
                fill: true,
                backgroundColor: 'rgba(99, 102, 241, 0.1)'
            }]
        },
        options: { scales: { y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.1)' }, ticks:{color:'#fff'} }, x: { grid:{display:false}, ticks:{color:'#fff'} } }, plugins:{legend:{display:false}} }
    });
}

// ==========================================
// 9. MODALS & FORMS
// ==========================================
window.openExpenseModal = () => {
    document.getElementById('expense-form').reset();
    document.getElementById('exp-date').valueAsDate = new Date(); 
    document.getElementById('expense-modal').classList.remove('hidden');
    toggleSplitOptions();
};

window.closeExpenseModal = () => {
    document.getElementById('expense-modal').classList.add('hidden');
};

function populateDropdowns() {
    const pb = document.getElementById('exp-paidby');
    pb.innerHTML = MEMBERS.map(m => `<option value="${m.id}" ${m.id === state.currentUser.id ? 'selected' : ''}>${m.name}</option>`).join('');
}

window.toggleSplitOptions = () => {
    const method = document.getElementById('exp-split').value;
    const container = document.getElementById('split-options-container');
    container.innerHTML = '';
    
    if (method === 'equal') {
        container.classList.add('hidden');
    } else if (method === 'select') {
        container.classList.remove('hidden');
        container.innerHTML = MEMBERS.map(m => `
            <label style="display:flex;align-items:center;gap:10px;color:white;cursor:pointer">
                <input type="checkbox" class="split-check" value="${m.id}" checked> ${m.name}
            </label>
        `).join('');
    } else if (method === 'custom') {
        container.classList.remove('hidden');
        container.innerHTML = MEMBERS.map(m => `
            <div class="form-group" style="margin-bottom:0.5rem">
                <label style="color:white">${m.name}</label>
                <input type="number" class="custom-share-input" data-id="${m.id}" placeholder="Amount" min="0">
            </div>
        `).join('');
    }
};

// ==========================================
// 10. PROGRESSIVE WEB APP (PWA) REGISTRATION
// ==========================================
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js')
            .then(registration => {
                console.log('ServiceWorker registration successful with scope: ', registration.scope);
            })
            .catch(error => {
                console.error('ServiceWorker registration failed: ', error);
            });
    });
}
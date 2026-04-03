// app.js — バーンレート計算機
const STORAGE_KEY = 'burn-rate-calc';
let state = {
  theme: 'dark',
  cash: 10000000,
  revenue: 0,
  expenses: [
    { id: 'e1', name: '人件費', amount: 500000 },
    { id: 'e2', name: 'オフィス・家賃', amount: 150000 },
    { id: 'e3', name: 'サーバー・ツール', amount: 50000 },
    { id: 'e4', name: '広告宣伝費', amount: 100000 }
  ]
};

const COLORS = ['#f43f5e', '#ec4899', '#d946ef', '#a855f7', '#8b5cf6', '#6366f1', '#3b82f6', '#0ea5e9'];

function init() { loadState(); applyTheme(); bindEvents(); renderAll(); }
function loadState() { try { const s = JSON.parse(localStorage.getItem(STORAGE_KEY)); if (s) state = { ...state, ...s }; } catch {} }
function saveState() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
function applyTheme() {
  document.documentElement.setAttribute('data-theme', state.theme);
  document.getElementById('theme-toggle').textContent = state.theme === 'dark' ? '☀️' : '🌙';
}

function bindEvents() {
  document.getElementById('theme-toggle').addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark'; applyTheme(); renderChart(); saveState();
  });
  
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn, .tab-content').forEach(e => e.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
    });
  });

  // Data inputs
  document.getElementById('cash-input').addEventListener('input', e => { state.cash = Number(e.target.value)||0; renderDash(); saveState(); });
  document.getElementById('setting-revenue').addEventListener('input', e => { state.revenue = Number(e.target.value)||0; renderDash(); renderSim(); saveState(); });
  document.getElementById('add-exp-btn').addEventListener('click', addExpense);

  // Sim
  document.getElementById('sim-rev').addEventListener('input', handleSim);
  document.getElementById('sim-exp').addEventListener('input', handleSim);
  document.getElementById('sim-reset').addEventListener('click', () => {
    document.getElementById('sim-rev').value = 0;
    document.getElementById('sim-exp').value = 0;
    handleSim();
  });
}

function renderAll() {
  document.getElementById('cash-input').value = state.cash;
  document.getElementById('setting-revenue').value = state.revenue;
  renderExpensesForm();
  renderDash();
  handleSim();
}

function renderExpensesForm() {
  const list = document.getElementById('expense-list');
  list.innerHTML = state.expenses.map((e, i) => `
    <div class="expense-item" data-id="${e.id}">
      <input type="text" value="${escapeHTML(e.name)}" placeholder="項目名" onchange="updateExp('${e.id}', 'name', this.value)">
      <input type="number" value="${e.amount}" placeholder="金額" step="1000" oninput="updateExp('${e.id}', 'amount', this.value)">
      <button class="del-btn" onclick="delExp('${e.id}')">×</button>
    </div>
  `).join('');
}

function addExpense() {
  state.expenses.push({ id: 'e'+Date.now(), name: '', amount: 0 });
  renderExpensesForm();
}

window.updateExp = function(id, field, val) {
  const ex = state.expenses.find(e => e.id === id);
  if (ex) {
    if (field === 'amount') ex.amount = Number(val) || 0;
    else ex.name = val;
    renderDash(); renderSim(); saveState();
  }
};

window.delExp = function(id) {
  state.expenses = state.expenses.filter(e => e.id !== id);
  renderExpensesForm(); renderDash(); renderSim(); saveState();
};

function renderDash() {
  const gross = state.expenses.reduce((sum, e) => sum + e.amount, 0);
  const net = gross - state.revenue;
  
  document.getElementById('gross-burn').textContent = formatCurrency(gross);
  document.getElementById('revenue').textContent = formatCurrency(state.revenue);
  
  const netEl = document.getElementById('net-burn');
  if (net > 0) {
    netEl.textContent = `-${formatCurrency(net)}`;
    netEl.className = 'kpi-value danger';
  } else {
    netEl.textContent = `+${formatCurrency(Math.abs(net))}`;
    netEl.className = 'kpi-value safe';
  }
  
  updateRunwayDisplay(state.cash, net, document.getElementById('runway-val'), document.getElementById('exhaust-date'));
  renderChart();
}

function updateRunwayDisplay(cash, netBurn, valEl, dateEl) {
  if (netBurn <= 0) {
    valEl.textContent = '∞ ヶ月';
    valEl.style.fontSize = '3.5rem';
    dateEl.textContent = '資金ショートのリスクなし (黒字)';
    return;
  }
  
  const months = cash / netBurn;
  valEl.textContent = `${months.toFixed(1)} ヶ月`;
  
  if (months > 99) valEl.style.fontSize = '2.5rem';
  else valEl.style.fontSize = '3.5rem';
  
  const d = new Date();
  d.setMonth(d.getMonth() + months);
  dateEl.textContent = `${d.getFullYear()}年 ${d.getMonth()+1}月頃`;
}

function renderChart() {
  const canvas = document.getElementById('expense-chart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  canvas.width = 300 * dpr; canvas.height = 300 * dpr;
  ctx.scale(dpr, dpr);
  ctx.clearRect(0,0,300,300);
  
  const gross = state.expenses.reduce((sum, e) => sum + e.amount, 0);
  if (gross === 0) return;
  
  let startAngle = -Math.PI/2;
  const cx = 150, cy = 150, r = 110, innerR = 70;
  
  state.expenses.forEach((e, i) => {
    if (e.amount <= 0) return;
    const sliceAngle = (e.amount / gross) * 2 * Math.PI;
    
    ctx.beginPath(); ctx.arc(cx, cy, r, startAngle, startAngle + sliceAngle);
    ctx.arc(cx, cy, innerR, startAngle + sliceAngle, startAngle, true);
    ctx.closePath();
    ctx.fillStyle = COLORS[i % COLORS.length]; ctx.fill();
    startAngle += sliceAngle;
  });
}

function handleSim() {
  const rRev = Number(document.getElementById('sim-rev').value);
  const rExp = Number(document.getElementById('sim-exp').value);
  
  document.getElementById('sim-rev-val').textContent = (rRev>0?'+':'')+rRev+'%';
  document.getElementById('sim-exp-val').textContent = (rExp>0?'+':'')+rExp+'%';
  
  const gross = state.expenses.reduce((sum, e) => sum + e.amount, 0);
  
  const simRev = Math.max(0, state.revenue * (1 + rRev/100));
  const simExp = Math.max(0, gross * (1 + rExp/100));
  const simNet = simExp - simRev;
  
  const baseNet = gross - state.revenue;
  const baseMonths = baseNet > 0 ? state.cash / baseNet : Infinity;
  const simMonths = simNet > 0 ? state.cash / simNet : Infinity;
  
  const valEl = document.getElementById('sim-runway');
  const diffEl = document.getElementById('sim-diff');
  
  if (simNet <= 0) {
    valEl.textContent = '∞ ヶ月 (黒字化)';
    valEl.className = 'kpi-value safe';
    diffEl.textContent = '';
  } else {
    valEl.textContent = `${simMonths.toFixed(1)} ヶ月`;
    if (simMonths > baseMonths) {
      valEl.className = 'kpi-value safe';
      diffEl.textContent = `現在より +${(simMonths - baseMonths).toFixed(1)}ヶ月 延命`;
      diffEl.className = 'kpi-sub safe';
    } else if (simMonths < baseMonths) {
      valEl.className = 'kpi-value danger';
      diffEl.textContent = `現在より ${(baseMonths - simMonths).toFixed(1)}ヶ月 短縮`;
      diffEl.className = 'kpi-sub danger';
    } else {
      valEl.className = 'kpi-value';
      diffEl.textContent = '変化なし';
      diffEl.className = 'kpi-sub';
    }
  }
}

function escapeHTML(str) { return (str||'').replace(/[&<>'"]/g, t => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[t]||t)); }
function formatCurrency(val) { return '¥' + Math.floor(val).toLocaleString(); }
document.addEventListener('DOMContentLoaded', init);

// FinSphere Main Client App Logic
document.addEventListener('DOMContentLoaded', () => {
  let allMonthsData = [];
  let currentMonthId = null;

  // Standard recurring items for Add Month form
  const defaultRecurringItems = [
    { category: 'Housing & Maid', item: 'Rent', amount: 17000 },
    { category: 'Housing & Maid', item: 'Maid', amount: 2000 },
    { category: 'Housing & Maid', item: 'Washing m rent', amount: 960 },
    { category: 'Utilities & Bills', item: 'Electricity', amount: 3000 },
    { category: 'Utilities & Bills', item: 'Wifi + postpaid', amount: 1700 },
    { category: 'Groceries & Household', item: 'Ration', amount: 3000 },
    { category: 'Groceries & Household', item: 'Vegetables', amount: 2000 },
    { category: 'Loans & EMIs', item: 'Axis EMI', amount: 5830 },
    { category: 'Loans & EMIs', item: 'Bajaj EMI', amount: 2904 },
    { category: 'Loans & EMIs', item: 'Bike EMI', amount: 7175 },
    { category: 'Savings & Investments', item: 'SIP Investment', amount: 15000 },
    { category: 'Lifestyle & Personal', item: 'Petrol', amount: 4000 },
    { category: 'Lifestyle & Personal', item: 'Weekend & Outings', amount: 2000 },
    { category: 'Transfers & Settlement', item: 'Mom Support', amount: 4000 }
  ];

  // DOM Elements
  const themeToggleBtn = document.getElementById('theme-toggle');
  const tabButtons = document.querySelectorAll('.tab-btn');
  const tabContents = document.querySelectorAll('.tab-content');
  const monthSelect = document.getElementById('month-select');
  const expenseSearch = document.getElementById('expense-search');
  const categoryFilter = document.getElementById('category-filter');
  const expenseTableBody = document.getElementById('expense-table-body');
  const tableTotalAmount = document.getElementById('table-total-amount');
  const addMonthForm = document.getElementById('add-month-form');
  const formExpenseRows = document.getElementById('form-expense-rows');
  const addRowBtn = document.getElementById('add-row-btn');
  const editMonthBtn = document.getElementById('edit-month-btn');
  const cancelEditBtn = document.getElementById('cancel-edit-btn');
  const submitFormBtn = document.getElementById('submit-form-btn');

  // Helper: Filter data for January 2026 Onwards ONLY
  function get2026PlusData() {
    return allMonthsData.filter(m => {
      const match = (m.month || '').match(/\b(20\d{2})\b/);
      if (match) {
        return parseInt(match[1], 10) >= 2026;
      }
      const idMatch = (m.id || '').match(/\b(20\d{2})\b/);
      if (idMatch) {
        return parseInt(idMatch[1], 10) >= 2026;
      }
      // If no explicit year in string, check if it's not 2024 or 2025
      return !(m.month || '').includes('2024') && !(m.month || '').includes('2025');
    });
  }

  // Theme Toggle
  themeToggleBtn.addEventListener('click', () => {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', newTheme);
    themeToggleBtn.innerHTML = newTheme === 'light' ? '<i class="fa-solid fa-sun"></i>' : '<i class="fa-solid fa-moon"></i>';
    if (window.DashboardCharts) window.DashboardCharts.renderAll(getFilteredDashboardData());
  });

  // Tab Switching
  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      tabButtons.forEach(b => b.classList.remove('active'));
      tabContents.forEach(c => c.classList.remove('active'));

      btn.classList.add('active');
      const targetId = btn.getAttribute('data-target');
      document.getElementById(targetId)?.classList.add('active');

      if (targetId === 'tab-dashboard' && window.DashboardCharts) {
        window.DashboardCharts.renderAll(getFilteredDashboardData());
      } else if (targetId === 'tab-savings') {
        renderSavingsTracker();
      }
    });
  });

  // Helper to check if an item is a Saving/Investment
  function isSavingElement(item) {
    const cat = (item.category || '').toLowerCase();
    const desc = (item.item || '').toLowerCase();
    return cat.includes('saving') || cat.includes('invest') ||
           desc.includes('sip') || desc.includes('mutual') ||
           desc.includes('ppf') || desc.includes('gold') ||
           desc.includes('deposit') || desc.includes('emergency fund') ||
           desc.includes('stock') || desc.includes('crypto') || desc.includes('fd');
  }

  // Helper to compute summary separating regular expenses from savings
  function computeMonthSummary(m) {
    const totalIncome = (m.income?.Abhishek || 0) + (m.income?.Shrasti || 0);
    let totalExpenses = 0;
    let totalSavings = 0;
    (m.expenses || []).forEach(item => {
      const amt = Number(item.amount) || 0;
      if (isSavingElement(item)) {
        totalSavings += amt;
      } else {
        totalExpenses += amt;
      }
    });
    m.summary = {
      totalIncome,
      totalExpenses,
      totalSavings,
      savingsRate: totalIncome > 0 ? Math.round((totalSavings / totalIncome) * 100) : 0
    };
    return m.summary;
  }

  // Fetch Data from Server
  async function fetchExpenses() {
    try {
      const res = await fetch('/api/expenses');
      allMonthsData = await res.json();
      allMonthsData.forEach(m => computeMonthSummary(m));
      console.log('Loaded expenses data:', allMonthsData.length, 'months');
      initDashboard();
    } catch (err) {
      console.error('Failed to fetch expenses:', err);
    }
  }

  // Get Filtered Dashboard Data (Respecting Month-Wise Filter)
  function getFilteredDashboardData() {
    const data2026Plus = get2026PlusData();
    const filterEl = document.getElementById('dashboard-month-filter');
    const selVal = filterEl ? filterEl.value : 'ALL';
    if (selVal && selVal !== 'ALL') {
      return data2026Plus.filter(m => m.id === selVal || m.month === selVal);
    }
    return data2026Plus;
  }

  // Initialize UI
  function initDashboard() {
    populateDashboardMonthFilter();
    renderKPIs();
    if (window.DashboardCharts) {
      window.DashboardCharts.renderAll(getFilteredDashboardData());
    }
    populateMonthSelector();
    initFormRows();
  }

  // Populate Dashboard Month Filter Dropdown
  function populateDashboardMonthFilter() {
    const filterEl = document.getElementById('dashboard-month-filter');
    if (!filterEl) return;
    filterEl.innerHTML = '<option value="ALL">All 2026+ Months (Cumulative)</option>';
    const data2026Plus = get2026PlusData();
    data2026Plus.forEach(m => {
      const opt = document.createElement('option');
      opt.value = m.id;
      opt.textContent = m.month;
      filterEl.appendChild(opt);
    });

    filterEl.addEventListener('change', (e) => {
      const badge = document.getElementById('filter-status-badge');
      if (badge) {
        const selText = e.target.options[e.target.selectedIndex].text;
        badge.innerHTML = `Showing: <strong style="color: var(--primary-accent);">${selText}</strong>`;
      }
      renderKPIs();
      if (window.DashboardCharts) {
        window.DashboardCharts.renderAll(getFilteredDashboardData());
      }
    });
  }

  // Render Combined Dashboard KPIs (2026+ ONLY or Filtered Month)
  function renderKPIs() {
    let totalInc = 0;
    let totalExp = 0;
    let totalSav = 0;

    const filteredData = getFilteredDashboardData();
    filteredData.forEach(m => {
      totalInc += (m.summary?.totalIncome || 0);
      totalExp += (m.summary?.totalExpenses || 0);
      totalSav += (m.summary?.totalSavings || 0);
    });

    const rate = totalInc > 0 ? Math.round((totalSav / totalInc) * 100) : 0;

    document.getElementById('kpi-total-income').textContent = '₹' + totalInc.toLocaleString('en-IN');
    document.getElementById('kpi-total-expenses').textContent = '₹' + totalExp.toLocaleString('en-IN');
    document.getElementById('kpi-total-savings').textContent = '₹' + totalSav.toLocaleString('en-IN');
    document.getElementById('kpi-savings-rate').textContent = rate + '%';
  }

  // Populate Month Selector (Includes ALL historical months)
  function populateMonthSelector() {
    monthSelect.innerHTML = '';
    allMonthsData.forEach((m, idx) => {
      const opt = document.createElement('option');
      opt.value = m.id;
      opt.textContent = m.month;
      if (idx === allMonthsData.length - 1) {
        opt.selected = true;
        currentMonthId = m.id;
      }
      monthSelect.appendChild(opt);
    });

    renderMonthlyDetails();
  }

  // Monthly Selector Change
  monthSelect.addEventListener('change', (e) => {
    currentMonthId = e.target.value;
    renderMonthlyDetails();
  });

  expenseSearch.addEventListener('input', renderMonthlyDetails);

  // Ensure 8-Section Data Structure Helper
  function ensure8SectionModel(m) {
    if (!m) return;
    if (m.has8SectionModel && m.sharedExpenses && m.individualExpenses && m.savingsList) {
      return;
    }
    m.sharedExpenses = m.sharedExpenses || [];
    m.individualExpenses = m.individualExpenses || { Abhishek: [], Shrasti: [] };
    m.individualExpenses.Abhishek = m.individualExpenses.Abhishek || [];
    m.individualExpenses.Shrasti = m.individualExpenses.Shrasti || [];
    m.savingsList = m.savingsList || [];

    // Migrate historical item list if 8-section arrays are empty
    if ((m.expenses || []).length > 0 && m.sharedExpenses.length === 0 && m.individualExpenses.Abhishek.length === 0 && m.individualExpenses.Shrasti.length === 0 && m.savingsList.length === 0) {
      (m.expenses || []).forEach((item, idx) => {
        const id = item.id || 'old_' + idx + '_' + Date.now();
        const amt = Number(item.amount) || 0;
        const desc = item.item || '';
        const cat = item.category || 'Other';
        if (isSavingElement(item)) {
          let avi = true;
          let shrasti = true;
          if (desc.toLowerCase().includes('abhi') || desc.toLowerCase().includes('avi')) {
            shrasti = false;
          } else if (desc.toLowerCase().includes('shri') || desc.toLowerCase().includes('shra')) {
            avi = false;
          }
          m.savingsList.push({ id, item: desc, amount: amt, category: cat, avi, shrasti });
        } else {
          if (desc.toLowerCase().includes('abhi') || desc.toLowerCase().includes('avi')) {
            m.individualExpenses.Abhishek.push({ id, item: desc, amount: amt, category: cat });
          } else if (desc.toLowerCase().includes('shri') || desc.toLowerCase().includes('shra')) {
            m.individualExpenses.Shrasti.push({ id, item: desc, amount: amt, category: cat });
          } else {
            m.sharedExpenses.push({ id, item: desc, amount: amt, category: cat, avi: true, shrasti: true });
          }
        }
      });
    }
    m.has8SectionModel = true;
    syncExpensesFrom8Section(m);
  }

  // Sync back to flat expenses array for historical chart/cumulative support
  function syncExpensesFrom8Section(m) {
    const allExp = [];
    (m.sharedExpenses || []).forEach(item => {
      allExp.push({ id: item.id, category: item.category || 'Groceries & Household', item: item.item, amount: item.amount });
    });
    (m.individualExpenses?.Abhishek || []).forEach(item => {
      allExp.push({ id: item.id, category: item.category || 'Lifestyle & Personal', item: item.item, amount: item.amount });
    });
    (m.individualExpenses?.Shrasti || []).forEach(item => {
      allExp.push({ id: item.id, category: item.category || 'Lifestyle & Personal', item: item.item, amount: item.amount });
    });
    (m.savingsList || []).forEach(item => {
      allExp.push({ id: item.id, category: item.category || 'Savings & Investments', item: item.item, amount: item.amount });
    });
    m.expenses = allExp;
    computeMonthSummary(m);
  }

  // Save changes to backend automatically
  async function saveActiveMonth(m) {
    syncExpensesFrom8Section(m);
    try {
      await fetch('/api/month', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(m)
      });
    } catch (err) {
      console.error('Failed to auto-save month:', err);
    }
  }

  // Render 8-Section Interactive Details
  function renderMonthlyDetails() {
    const monthData = allMonthsData.find(m => m.id === currentMonthId);
    if (!monthData) return;
    ensure8SectionModel(monthData);

    const searchTerm = expenseSearch.value.toLowerCase().trim();

    // SECTION 2: Salary Input & Shared Household Expenses
    const abhiSalInput = document.getElementById('sec2-abhi-salary');
    const shriSalInput = document.getElementById('sec2-shri-salary');
    if (abhiSalInput && document.activeElement !== abhiSalInput) abhiSalInput.value = monthData.income?.Abhishek || 0;
    if (shriSalInput && document.activeElement !== shriSalInput) shriSalInput.value = monthData.income?.Shrasti || 0;

    const sec2Body = document.getElementById('sec2-shared-body');
    sec2Body.innerHTML = '';
    let sec2Total = 0;
    (monthData.sharedExpenses || []).forEach(item => {
      if (searchTerm && !item.item.toLowerCase().includes(searchTerm)) return;
      const amt = Number(item.amount) || 0;
      sec2Total += amt;
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="font-weight: 600;"><span class="badge badge-groceries" style="margin-right:8px;">${item.category || 'Shared'}</span>${item.item}</td>
        <td class="text-right" style="font-family: 'Outfit', sans-serif; font-size: 15px; font-weight: 700;">₹${amt.toLocaleString('en-IN')}</td>
        <td class="text-center">
          <div class="toggle-group">
            <label class="toggle-item avi-toggle">
              <input type="checkbox" class="toggle-avi" ${item.avi ? 'checked' : ''}>
              <span>Avi</span>
            </label>
            <label class="toggle-item shri-toggle">
              <input type="checkbox" class="toggle-shri" ${item.shrasti ? 'checked' : ''}>
              <span>Shrasti</span>
            </label>
          </div>
        </td>
        <td class="text-center">
          <button type="button" class="btn-remove-row btn-sm del-sec2"><i class="fa-solid fa-trash-can"></i></button>
        </td>
      `;
      tr.querySelector('.toggle-avi').addEventListener('change', (e) => {
        item.avi = e.target.checked;
        saveActiveMonth(monthData);
        renderMonthlyDetails();
      });
      tr.querySelector('.toggle-shri').addEventListener('change', (e) => {
        item.shrasti = e.target.checked;
        saveActiveMonth(monthData);
        renderMonthlyDetails();
      });
      tr.querySelector('.del-sec2').addEventListener('click', () => {
        monthData.sharedExpenses = monthData.sharedExpenses.filter(x => x.id !== item.id);
        saveActiveMonth(monthData);
        renderMonthlyDetails();
      });
      sec2Body.appendChild(tr);
    });
    document.getElementById('sec2-shared-total').textContent = '₹' + sec2Total.toLocaleString('en-IN');

    // SECTION 4: Individual Expenses & Auto 50% Monthly Expanse Share
    const halfShared = Math.round(sec2Total / 2);

    // Abhishek Personal Section 4
    const sec4AbhiBody = document.getElementById('sec4-abhi-body');
    sec4AbhiBody.innerHTML = `
      <tr style="background: rgba(0,210,255,0.08);">
        <td><strong class="text-cyan"><i class="fa-solid fa-scale-balanced"></i> Monthly Expanse (50% Shared)</strong></td>
        <td class="text-right font-bold text-cyan" style="font-family:'Outfit',sans-serif;">₹${halfShared.toLocaleString('en-IN')}</td>
        <td class="text-center"><span class="badge" style="background:rgba(0,210,255,0.2);color:var(--cyan);">Auto</span></td>
      </tr>
    `;
    let sec4AbhiTotal = halfShared;
    (monthData.individualExpenses?.Abhishek || []).forEach(item => {
      if (searchTerm && !item.item.toLowerCase().includes(searchTerm)) return;
      const amt = Number(item.amount) || 0;
      sec4AbhiTotal += amt;
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${item.item}</td>
        <td class="text-right" style="font-family:'Outfit',sans-serif;font-weight:600;">₹${amt.toLocaleString('en-IN')}</td>
        <td class="text-center"><button type="button" class="btn-remove-row btn-sm del-sec4"><i class="fa-solid fa-trash-can"></i></button></td>
      `;
      tr.querySelector('.del-sec4').addEventListener('click', () => {
        monthData.individualExpenses.Abhishek = monthData.individualExpenses.Abhishek.filter(x => x.id !== item.id);
        saveActiveMonth(monthData);
        renderMonthlyDetails();
      });
      sec4AbhiBody.appendChild(tr);
    });
    document.getElementById('sec4-abhi-total').textContent = '₹' + sec4AbhiTotal.toLocaleString('en-IN');

    // Shrasti Personal Section 4
    const sec4ShriBody = document.getElementById('sec4-shri-body');
    sec4ShriBody.innerHTML = `
      <tr style="background: rgba(187,134,252,0.08);">
        <td><strong class="text-purple"><i class="fa-solid fa-scale-balanced"></i> Monthly Expanse (50% Shared)</strong></td>
        <td class="text-right font-bold text-purple" style="font-family:'Outfit',sans-serif;">₹${halfShared.toLocaleString('en-IN')}</td>
        <td class="text-center"><span class="badge" style="background:rgba(187,134,252,0.2);color:var(--purple);">Auto</span></td>
      </tr>
    `;
    let sec4ShriTotal = halfShared;
    (monthData.individualExpenses?.Shrasti || []).forEach(item => {
      if (searchTerm && !item.item.toLowerCase().includes(searchTerm)) return;
      const amt = Number(item.amount) || 0;
      sec4ShriTotal += amt;
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${item.item}</td>
        <td class="text-right" style="font-family:'Outfit',sans-serif;font-weight:600;">₹${amt.toLocaleString('en-IN')}</td>
        <td class="text-center"><button type="button" class="btn-remove-row btn-sm del-sec4"><i class="fa-solid fa-trash-can"></i></button></td>
      </tr>
    `;
    tr.querySelector('.del-sec4').addEventListener('click', () => {
        monthData.individualExpenses.Shrasti = monthData.individualExpenses.Shrasti.filter(x => x.id !== item.id);
        saveActiveMonth(monthData);
        renderMonthlyDetails();
      });
      sec4ShriBody.appendChild(tr);
    });
    document.getElementById('sec4-shri-total').textContent = '₹' + sec4ShriTotal.toLocaleString('en-IN');

    // SECTION 3: Expense Allocation List (Who Bears What)
    const sec3AbhiBody = document.getElementById('sec3-abhi-body');
    const sec3ShriBody = document.getElementById('sec3-shri-body');
    sec3AbhiBody.innerHTML = '';
    sec3ShriBody.innerHTML = '';
    let abhiBorneTotal = 0;
    let shriBorneTotal = 0;

    // Populate Section 3 from Section 2 Toggles
    (monthData.sharedExpenses || []).forEach(item => {
      const amt = Number(item.amount) || 0;
      if (item.avi) {
        const shareAmt = (item.avi && item.shrasti) ? Math.round(amt / 2) : amt;
        abhiBorneTotal += shareAmt;
        const tr = document.createElement('tr');
        tr.innerHTML = `<td>${item.item}</td><td><span class="badge badge-groceries">Sec 2 Shared</span></td><td class="text-right font-bold text-cyan">₹${shareAmt.toLocaleString('en-IN')}</td>`;
        sec3AbhiBody.appendChild(tr);
      }
      if (item.shrasti) {
        const shareAmt = (item.avi && item.shrasti) ? (amt - Math.round(amt / 2)) : amt;
        shriBorneTotal += shareAmt;
        const tr = document.createElement('tr');
        tr.innerHTML = `<td>${item.item}</td><td><span class="badge badge-groceries">Sec 2 Shared</span></td><td class="text-right font-bold text-purple">₹${shareAmt.toLocaleString('en-IN')}</td>`;
        sec3ShriBody.appendChild(tr);
      }
    });

    // Populate Section 3 from Section 4 Individual items
    (monthData.individualExpenses?.Abhishek || []).forEach(item => {
      const amt = Number(item.amount) || 0;
      abhiBorneTotal += amt;
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${item.item}</td><td><span class="badge badge-lifestyle">Sec 4 Individual</span></td><td class="text-right font-bold text-cyan">₹${amt.toLocaleString('en-IN')}</td>`;
      sec3AbhiBody.appendChild(tr);
    });
    (monthData.individualExpenses?.Shrasti || []).forEach(item => {
      const amt = Number(item.amount) || 0;
      shriBorneTotal += amt;
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${item.item}</td><td><span class="badge badge-lifestyle">Sec 4 Individual</span></td><td class="text-right font-bold text-purple">₹${amt.toLocaleString('en-IN')}</td>`;
      sec3ShriBody.appendChild(tr);
    });

    document.getElementById('sec3-abhi-total').textContent = '₹' + abhiBorneTotal.toLocaleString('en-IN');
    document.getElementById('sec3-shri-total').textContent = '₹' + shriBorneTotal.toLocaleString('en-IN');

    // SECTION 1: Combined Financial Overview
    const totalIncome = (monthData.income?.Abhishek || 0) + (monthData.income?.Shrasti || 0);
    const totalBorneExpenses = abhiBorneTotal + shriBorneTotal;
    const netSavings = totalIncome - totalBorneExpenses;
    const savingsRate = totalIncome > 0 ? Math.round((netSavings / totalIncome) * 100) : 0;

    document.getElementById('sec1-total-income').textContent = '₹' + totalIncome.toLocaleString('en-IN');
    document.getElementById('sec1-total-expenses').textContent = '₹' + totalBorneExpenses.toLocaleString('en-IN');
    document.getElementById('sec1-total-savings').textContent = '₹' + netSavings.toLocaleString('en-IN');
    document.getElementById('sec1-savings-rate').textContent = savingsRate + '%';

    // Update summary property for global consistency
    monthData.summary = { totalIncome, totalExpenses: totalBorneExpenses, totalSavings: netSavings, savingsRate };

    // SECTION 5: Monthly Savings & Deductions Tracker
    document.getElementById('sec5-total-remaining').textContent = '₹' + netSavings.toLocaleString('en-IN');
    const sec5Body = document.getElementById('sec5-savings-body');
    sec5Body.innerHTML = '';
    let totalSavingsAssigned = 0;
    (monthData.savingsList || []).forEach(item => {
      if (searchTerm && !item.item.toLowerCase().includes(searchTerm)) return;
      const amt = Number(item.amount) || 0;
      totalSavingsAssigned += amt;
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="font-weight:600;"><span class="badge badge-savings" style="margin-right:8px;">Saving</span>${item.item}</td>
        <td class="text-right" style="font-family:'Outfit',sans-serif;font-size:15px;font-weight:700;color:var(--indigo);">₹${amt.toLocaleString('en-IN')}</td>
        <td class="text-center">
          <div class="toggle-group">
            <label class="toggle-item avi-toggle">
              <input type="checkbox" class="sav-toggle-avi" ${item.avi ? 'checked' : ''}>
              <span>Avi Acct</span>
            </label>
            <label class="toggle-item shri-toggle">
              <input type="checkbox" class="sav-toggle-shri" ${item.shrasti ? 'checked' : ''}>
              <span>Shrasti Acct</span>
            </label>
          </div>
        </td>
        <td class="text-center"><button type="button" class="btn-remove-row btn-sm del-sec5"><i class="fa-solid fa-trash-can"></i></button></td>
      `;
      tr.querySelector('.sav-toggle-avi').addEventListener('change', (e) => {
        item.avi = e.target.checked;
        saveActiveMonth(monthData);
        renderMonthlyDetails();
      });
      tr.querySelector('.sav-toggle-shri').addEventListener('change', (e) => {
        item.shrasti = e.target.checked;
        saveActiveMonth(monthData);
        renderMonthlyDetails();
      });
      tr.querySelector('.del-sec5').addEventListener('click', () => {
        monthData.savingsList = monthData.savingsList.filter(x => x.id !== item.id);
        saveActiveMonth(monthData);
        renderMonthlyDetails();
      });
      sec5Body.appendChild(tr);
    });
    document.getElementById('sec5-savings-total').textContent = '₹' + totalSavingsAssigned.toLocaleString('en-IN');
    const unallocated = netSavings - totalSavingsAssigned;
    document.getElementById('sec5-net-remaining').textContent = '₹' + unallocated.toLocaleString('en-IN');

    // SECTION 6 & 7: Actual Bank Account Balance Required
    document.getElementById('sec6-base-exp').textContent = '₹' + abhiBorneTotal.toLocaleString('en-IN');
    document.getElementById('sec7-base-exp').textContent = '₹' + shriBorneTotal.toLocaleString('en-IN');

    const sec6List = document.getElementById('sec6-savings-list');
    const sec7List = document.getElementById('sec7-savings-list');
    sec6List.innerHTML = '';
    sec7List.innerHTML = '';
    let abhiSavingsTotal = 0;
    let shriSavingsTotal = 0;

    (monthData.savingsList || []).forEach(item => {
      const amt = Number(item.amount) || 0;
      if (item.avi) {
        const shareAmt = (item.avi && item.shrasti) ? Math.round(amt / 2) : amt;
        abhiSavingsTotal += shareAmt;
        sec6List.innerHTML += `<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid rgba(255,255,255,0.05);"><span>${item.item}</span><strong style="color:var(--cyan);">₹${shareAmt.toLocaleString('en-IN')}</strong></div>`;
      }
      if (item.shrasti) {
        const shareAmt = (item.avi && item.shrasti) ? (amt - Math.round(amt / 2)) : amt;
        shriSavingsTotal += shareAmt;
        sec7List.innerHTML += `<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid rgba(255,255,255,0.05);"><span>${item.item}</span><strong style="color:var(--purple);">₹${shareAmt.toLocaleString('en-IN')}</strong></div>`;
      }
    });

    if (abhiSavingsTotal === 0) sec6List.innerHTML = `<span style="color:var(--text-muted);font-style:italic;">No savings assigned to Abhishek</span>`;
    if (shriSavingsTotal === 0) sec7List.innerHTML = `<span style="color:var(--text-muted);font-style:italic;">No savings assigned to Shrasti</span>`;

    const abhiRequiredBalance = abhiBorneTotal + abhiSavingsTotal;
    const shriRequiredBalance = shriBorneTotal + shriSavingsTotal;

    document.getElementById('sec6-total-req').textContent = '₹' + abhiRequiredBalance.toLocaleString('en-IN');
    document.getElementById('sec7-total-req').textContent = '₹' + shriRequiredBalance.toLocaleString('en-IN');

    // Store in account settlement for global dashboard use
    monthData.accountSettlement = {
      Abhishek_Required: abhiRequiredBalance,
      Shrasti_Required: shriRequiredBalance
    };

    // SECTION 8: Settlement Analysis (Surplus vs Deficit)
    const abhiSal = monthData.income?.Abhishek || 0;
    const shriSal = monthData.income?.Shrasti || 0;
    const abhiDiff = abhiSal - abhiRequiredBalance;
    const shriDiff = shriSal - shriRequiredBalance;

    document.getElementById('sec8-abhi-salary').textContent = '₹' + abhiSal.toLocaleString('en-IN');
    document.getElementById('sec8-abhi-req').textContent = '₹' + abhiRequiredBalance.toLocaleString('en-IN');
    document.getElementById('sec8-shri-salary').textContent = '₹' + shriSal.toLocaleString('en-IN');
    document.getElementById('sec8-shri-req').textContent = '₹' + shriRequiredBalance.toLocaleString('en-IN');

    const abhiBadge = document.getElementById('sec8-abhi-badge');
    const abhiDiffEl = document.getElementById('sec8-abhi-diff');
    if (abhiDiff > 0) {
      abhiBadge.className = 'badge badge-groceries';
      abhiBadge.textContent = 'Surplus';
      abhiDiffEl.className = 'text-emerald';
      abhiDiffEl.textContent = '+₹' + abhiDiff.toLocaleString('en-IN');
    } else if (abhiDiff < 0) {
      abhiBadge.className = 'badge badge-loans';
      abhiBadge.textContent = 'Deficit';
      abhiDiffEl.className = 'text-rose';
      abhiDiffEl.textContent = '-₹' + Math.abs(abhiDiff).toLocaleString('en-IN');
    } else {
      abhiBadge.className = 'badge badge-housing';
      abhiBadge.textContent = 'Balanced';
      abhiDiffEl.className = '';
      abhiDiffEl.textContent = '₹0';
    }

    const shriBadge = document.getElementById('sec8-shri-badge');
    const shriDiffEl = document.getElementById('sec8-shri-diff');
    if (shriDiff > 0) {
      shriBadge.className = 'badge badge-groceries';
      shriBadge.textContent = 'Surplus';
      shriDiffEl.className = 'text-emerald';
      shriDiffEl.textContent = '+₹' + shriDiff.toLocaleString('en-IN');
    } else if (shriDiff < 0) {
      shriBadge.className = 'badge badge-loans';
      shriBadge.textContent = 'Deficit';
      shriDiffEl.className = 'text-rose';
      shriDiffEl.textContent = '-₹' + Math.abs(shriDiff).toLocaleString('en-IN');
    } else {
      shriBadge.className = 'badge badge-housing';
      shriBadge.textContent = 'Balanced';
      shriDiffEl.className = '';
      shriDiffEl.textContent = '₹0';
    }

    // Transfer Guidance Instruction
    const transText = document.getElementById('sec8-transfer-text');
    const transSub = document.getElementById('sec8-transfer-subtext');
    const transBox = document.getElementById('sec8-transfer-guidance');

    if (abhiDiff > 0 && shriDiff < 0) {
      const transferAmt = Math.min(abhiDiff, Math.abs(shriDiff));
      transBox.style.borderColor = 'var(--cyan)';
      transText.innerHTML = `<span style="color:var(--cyan);"><i class="fa-solid fa-arrow-right-arrow-left"></i> Abhishek transfers ₹${transferAmt.toLocaleString('en-IN')} to Shrasti</span>`;
      transSub.textContent = `This transfer will ensure both members hold their exact required account balances to bear household expenses and investments.`;
    } else if (shriDiff > 0 && abhiDiff < 0) {
      const transferAmt = Math.min(shriDiff, Math.abs(abhiDiff));
      transBox.style.borderColor = 'var(--purple)';
      transText.innerHTML = `<span style="color:var(--purple);"><i class="fa-solid fa-arrow-right-arrow-left"></i> Shrasti transfers ₹${transferAmt.toLocaleString('en-IN')} to Abhishek</span>`;
      transSub.textContent = `This transfer will ensure both members hold their exact required account balances to bear household expenses and investments.`;
    } else {
      transBox.style.borderColor = 'var(--emerald)';
      transText.innerHTML = `<i class="fa-solid fa-circle-check" style="color:var(--emerald);"></i> All accounts are perfectly balanced!`;
      transSub.textContent = `No funds transfer required between members this month.`;
    }
  }

  function getBadgeClass(category) {
    if (category === 'Housing & Maid') return 'badge-housing';
    if (category === 'Utilities & Bills') return 'badge-utilities';
    if (category === 'Groceries & Household') return 'badge-groceries';
    if (category === 'Loans & EMIs') return 'badge-loans';
    if (category === 'Savings & Investments') return 'badge-savings';
    if (category === 'Lifestyle & Personal') return 'badge-lifestyle';
    if (category === 'Transfers & Settlement') return 'badge-transfers';
    return 'badge-other';
  }

  // SECTION 2: Salary Input Events
  const sec2AbhiSal = document.getElementById('sec2-abhi-salary');
  const sec2ShriSal = document.getElementById('sec2-shri-salary');
  if (sec2AbhiSal) {
    sec2AbhiSal.addEventListener('change', (e) => {
      const monthData = allMonthsData.find(m => m.id === currentMonthId);
      if (!monthData) return;
      monthData.income = monthData.income || {};
      monthData.income.Abhishek = Number(e.target.value) || 0;
      saveActiveMonth(monthData);
      renderMonthlyDetails();
    });
  }
  if (sec2ShriSal) {
    sec2ShriSal.addEventListener('change', (e) => {
      const monthData = allMonthsData.find(m => m.id === currentMonthId);
      if (!monthData) return;
      monthData.income = monthData.income || {};
      monthData.income.Shrasti = Number(e.target.value) || 0;
      saveActiveMonth(monthData);
      renderMonthlyDetails();
    });
  }

  // SECTION 2: Quick Add Shared Expense Form
  const sec2AddForm = document.getElementById('sec2-add-form');
  if (sec2AddForm) {
    sec2AddForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const monthData = allMonthsData.find(m => m.id === currentMonthId);
      if (!monthData) return;
      const itemEl = document.getElementById('sec2-add-item');
      const amtEl = document.getElementById('sec2-add-amt');
      const desc = itemEl?.value.trim();
      const amt = Number(amtEl?.value) || 0;
      if (desc && amt > 0) {
        monthData.sharedExpenses = monthData.sharedExpenses || [];
        monthData.sharedExpenses.push({
          id: 'sec2_' + Date.now(),
          item: desc,
          amount: amt,
          category: 'Groceries & Household',
          avi: true,
          shrasti: true
        });
        itemEl.value = '';
        amtEl.value = '';
        saveActiveMonth(monthData);
        renderMonthlyDetails();
      }
    });
  }

  // SECTION 4: Abhishek Personal Form
  const sec4AbhiForm = document.getElementById('sec4-abhi-form');
  if (sec4AbhiForm) {
    sec4AbhiForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const monthData = allMonthsData.find(m => m.id === currentMonthId);
      if (!monthData) return;
      const itemEl = document.getElementById('sec4-abhi-item');
      const amtEl = document.getElementById('sec4-abhi-amt');
      const desc = itemEl?.value.trim();
      const amt = Number(amtEl?.value) || 0;
      if (desc && amt > 0) {
        monthData.individualExpenses = monthData.individualExpenses || { Abhishek: [], Shrasti: [] };
        monthData.individualExpenses.Abhishek = monthData.individualExpenses.Abhishek || [];
        monthData.individualExpenses.Abhishek.push({
          id: 'sec4_abhi_' + Date.now(),
          item: desc,
          amount: amt,
          category: 'Lifestyle & Personal'
        });
        itemEl.value = '';
        amtEl.value = '';
        saveActiveMonth(monthData);
        renderMonthlyDetails();
      }
    });
  }

  // SECTION 4: Shrasti Personal Form
  const sec4ShriForm = document.getElementById('sec4-shri-form');
  if (sec4ShriForm) {
    sec4ShriForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const monthData = allMonthsData.find(m => m.id === currentMonthId);
      if (!monthData) return;
      const itemEl = document.getElementById('sec4-shri-item');
      const amtEl = document.getElementById('sec4-shri-amt');
      const desc = itemEl?.value.trim();
      const amt = Number(amtEl?.value) || 0;
      if (desc && amt > 0) {
        monthData.individualExpenses = monthData.individualExpenses || { Abhishek: [], Shrasti: [] };
        monthData.individualExpenses.Shrasti = monthData.individualExpenses.Shrasti || [];
        monthData.individualExpenses.Shrasti.push({
          id: 'sec4_shri_' + Date.now(),
          item: desc,
          amount: amt,
          category: 'Lifestyle & Personal'
        });
        itemEl.value = '';
        amtEl.value = '';
        saveActiveMonth(monthData);
        renderMonthlyDetails();
      }
    });
  }

  // SECTION 5: Quick Add Saving Form
  const sec5AddForm = document.getElementById('sec5-add-form');
  if (sec5AddForm) {
    sec5AddForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const monthData = allMonthsData.find(m => m.id === currentMonthId);
      if (!monthData) return;
      const itemEl = document.getElementById('sec5-add-item');
      const amtEl = document.getElementById('sec5-add-amt');
      const desc = itemEl?.value.trim();
      const amt = Number(amtEl?.value) || 0;
      if (desc && amt > 0) {
        monthData.savingsList = monthData.savingsList || [];
        monthData.savingsList.push({
          id: 'sec5_' + Date.now(),
          item: desc,
          amount: amt,
          category: 'Savings & Investments',
          avi: true,
          shrasti: true
        });
        itemEl.value = '';
        amtEl.value = '';
        saveActiveMonth(monthData);
        renderMonthlyDetails();
      }
    });
  }

  // Edit Historical Month Workflow
  editMonthBtn?.addEventListener('click', () => {
    const monthData = allMonthsData.find(m => m.id === currentMonthId);
    if (!monthData) return;

    // Switch to Add/Edit Tab
    document.querySelector('.tab-btn[data-target="tab-add"]').click();

    // Populate form fields with selected historical month data
    document.getElementById('form-month-name').value = monthData.month;
    document.getElementById('form-abhi-income').value = monthData.income?.Abhishek || 0;
    document.getElementById('form-shri-income').value = monthData.income?.Shrasti || 0;
    document.getElementById('form-abhi-req').value = monthData.accountSettlement?.Abhishek_Required || 0;
    document.getElementById('form-shri-req').value = monthData.accountSettlement?.Shrasti_Required || 0;

    // Clear and populate itemized expense rows
    formExpenseRows.innerHTML = '';
    (monthData.expenses || []).forEach(item => {
      addFormRow(item.category, item.item, item.amount);
    });

    // Update buttons for Edit Mode
    if (submitFormBtn) submitFormBtn.innerHTML = '<i class="fa-solid fa-pen-to-square"></i> Update Month Data';
    if (cancelEditBtn) cancelEditBtn.style.display = 'inline-flex';

    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  cancelEditBtn?.addEventListener('click', () => {
    addMonthForm.reset();
    initFormRows();
    if (submitFormBtn) submitFormBtn.innerHTML = '<i class="fa-solid fa-check"></i> Save Month Data to Dashboard';
    if (cancelEditBtn) cancelEditBtn.style.display = 'none';
    document.querySelector('.tab-btn[data-target="tab-monthly"]').click();
  });

  // Initialize Form Rows
  function initFormRows() {
    formExpenseRows.innerHTML = '';
    defaultRecurringItems.forEach(item => addFormRow(item.category, item.item, item.amount));
  }

  // Add Form Row with Custom Category Support
  function addFormRow(category = 'Housing & Maid', item = '', amount = '') {
    const row = document.createElement('div');
    row.className = 'expense-row-input';

    const defaultCategories = [
      'Housing & Maid', 'Utilities & Bills', 'Groceries & Household',
      'Loans & EMIs', 'Savings & Investments', 'Lifestyle & Personal',
      'Transfers & Settlement', 'Other'
    ];

    // Ensure if passing a custom category, it is selected or present
    let optionsHtml = '';
    let catFound = false;
    defaultCategories.forEach(c => {
      const isSel = c === category;
      if (isSel) catFound = true;
      optionsHtml += `<option value="${c}" ${isSel ? 'selected' : ''}>${c}</option>`;
    });

    if (!catFound && category) {
      optionsHtml += `<option value="${category}" selected>${category} (Custom)</option>`;
    }

    optionsHtml += `<option value="CUSTOM_NEW" style="font-weight: 700; color: var(--indigo);">+ Add Custom Category...</option>`;

    row.innerHTML = `
      <select class="form-select row-cat">${optionsHtml}</select>
      <input type="text" class="form-input row-item" placeholder="Expense description" value="${item}" required>
      <input type="number" class="form-input row-amt" placeholder="Amount (₹)" value="${amount}" min="0" step="any" required>
      <button type="button" class="btn-remove-row" title="Remove Item"><i class="fa-solid fa-trash-can"></i></button>
    `;

    // Handle Custom Category selection
    const selectEl = row.querySelector('.row-cat');
    selectEl.addEventListener('change', (e) => {
      if (e.target.value === 'CUSTOM_NEW') {
        const customCat = prompt('Enter New Custom Category Name:', 'Travel & Vacations');
        if (customCat && customCat.trim()) {
          const cleaned = customCat.trim();
          let exists = false;
          Array.from(selectEl.options).forEach(opt => {
            if (opt.value.toLowerCase() === cleaned.toLowerCase()) exists = true;
          });
          if (!exists) {
            const newOpt = document.createElement('option');
            newOpt.value = cleaned;
            newOpt.textContent = cleaned;
            selectEl.insertBefore(newOpt, selectEl.lastElementChild);
          }
          selectEl.value = cleaned;
        } else {
          selectEl.value = 'Other';
        }
      }
    });

    row.querySelector('.btn-remove-row').addEventListener('click', () => {
      row.remove();
    });

    formExpenseRows.appendChild(row);
  }

  addRowBtn.addEventListener('click', () => addFormRow());

  // Render Savings Tracker (Jan 2026 Onwards)
  function renderSavingsTracker() {
    const data2026Plus = get2026PlusData();
    const breakdownBody = document.getElementById('sav-breakdown-body');
    const logBody = document.getElementById('sav-log-body');
    const savTotalEl = document.getElementById('sav-total-amount');
    const savAvgEl = document.getElementById('sav-avg-amount');
    const savTopEl = document.getElementById('sav-top-item');
    const savBreakdownTotalEl = document.getElementById('sav-breakdown-total');

    if (!breakdownBody || !logBody) return;

    // Populate Quick Savings Month Dropdown
    const qsMonth = document.getElementById('qs-month');
    if (qsMonth) {
      const currentVal = qsMonth.value;
      qsMonth.innerHTML = '';
      data2026Plus.forEach((m, idx) => {
        const opt = document.createElement('option');
        opt.value = m.id;
        opt.textContent = m.month;
        if (idx === data2026Plus.length - 1 && !currentVal) opt.selected = true;
        else if (m.id === currentVal) opt.selected = true;
        qsMonth.appendChild(opt);
      });
      const newOpt = document.createElement('option');
      newOpt.value = 'NEW_MONTH';
      newOpt.textContent = '+ Record For New Month...';
      newOpt.style.fontWeight = '700';
      newOpt.style.color = 'var(--primary-accent)';
      qsMonth.appendChild(newOpt);
    }

    breakdownBody.innerHTML = '';
    logBody.innerHTML = '';

    const instrumentsMap = {}; // key: item name, val: { total: 0, count: 0, category: '' }
    let total2026Savings = 0;
    let monthsCount = data2026Plus.length || 1;

    // Collect savings items
    data2026Plus.forEach(m => {
      (m.expenses || []).forEach(e => {
        const cat = e.category || '';
        const item = e.item || '';
        const amt = Number(e.amount) || 0;
        const lowerCat = cat.toLowerCase();
        const lowerItem = item.toLowerCase();

        // Check if item is an investment / saving element
        const isSaving = lowerCat.includes('saving') || lowerCat.includes('invest') ||
                         lowerItem.includes('sip') || lowerItem.includes('mutual') ||
                         lowerItem.includes('ppf') || lowerItem.includes('gold') ||
                         lowerItem.includes('deposit') || lowerItem.includes('emergency fund') ||
                         lowerItem.includes('stock');

        if (isSaving && amt > 0) {
          total2026Savings += amt;
          if (!instrumentsMap[item]) {
            instrumentsMap[item] = { total: 0, count: 0, category: cat };
          }
          instrumentsMap[item].total += amt;
          instrumentsMap[item].count += 1;

          // Add to log table
          const trLog = document.createElement('tr');
          trLog.innerHTML = `
            <td style="font-weight: 600;">${m.month}</td>
            <td><span class="badge badge-savings">${cat}</span></td>
            <td>${item}</td>
            <td class="text-right" style="font-family: 'Outfit', sans-serif; font-size: 15px; font-weight: 700; color: var(--indigo);">₹${amt.toLocaleString('en-IN')}</td>
            <td class="text-center" style="white-space: nowrap;">
              <button type="button" class="btn btn-icon btn-sm" onclick="editSavingsItem('${m.id}', '${cat.replace(/'/g, "\\'")}', '${item.replace(/'/g, "\\'")}', ${amt})" title="Edit Item" style="color: var(--primary-accent); margin-right: 4px;">
                <i class="fa-solid fa-pen-to-square"></i>
              </button>
              <button type="button" class="btn btn-icon btn-sm" onclick="deleteSavingsItem('${m.id}', '${item.replace(/'/g, "\\'")}', ${amt})" title="Delete Item" style="color: var(--status-expense);">
                <i class="fa-solid fa-trash"></i>
              </button>
            </td>
          `;
          logBody.appendChild(trLog);
        }
      });
    });

    // Calculate KPIs
    const avgMonthly = Math.round(total2026Savings / monthsCount);
    const instrumentKeys = Object.keys(instrumentsMap).sort((a, b) => instrumentsMap[b].total - instrumentsMap[a].total);
    const topInstrument = instrumentKeys.length > 0 ? instrumentKeys[0] : 'None Recorded';

    if (savTotalEl) savTotalEl.textContent = '₹' + total2026Savings.toLocaleString('en-IN');
    if (savAvgEl) savAvgEl.textContent = '₹' + avgMonthly.toLocaleString('en-IN');
    if (savTopEl) savTopEl.textContent = topInstrument;
    if (savBreakdownTotalEl) savBreakdownTotalEl.textContent = '₹' + total2026Savings.toLocaleString('en-IN');

    // Populate Breakdown Table
    instrumentKeys.forEach(instName => {
      const data = instrumentsMap[instName];
      const sharePct = total2026Savings > 0 ? ((data.total / total2026Savings) * 100).toFixed(1) : 0;
      
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>
          <strong style="font-size: 15px;">${instName}</strong>
          <div style="font-size: 12px; color: var(--text-muted);">Category: ${data.category}</div>
        </td>
        <td>
          <div style="display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 2px;">
            <span>Portfolio Share</span>
            <strong>${sharePct}%</strong>
          </div>
          <div class="progress-bar-container">
            <div class="progress-bar-fill" style="width: ${sharePct}%;"></div>
          </div>
        </td>
        <td class="text-right" style="font-family: 'Outfit', sans-serif; font-size: 16px; font-weight: 700;">₹${data.total.toLocaleString('en-IN')}</td>
        <td class="text-right" style="color: var(--text-muted); font-weight: 600;">${sharePct}%</td>
      `;
      breakdownBody.appendChild(tr);
    });

    if (instrumentKeys.length === 0) {
      breakdownBody.innerHTML = `<tr><td colspan="5" style="text-align: center; padding: 32px; color: var(--text-muted);">No savings or investment items recorded yet in 2026+. Add items below or via 'Add Month' to see your wealth growth!</td></tr>`;
    }
  }

  // Quick Savings Form Custom Category Selection
  const qsCatSelect = document.getElementById('qs-category');
  if (qsCatSelect) {
    qsCatSelect.addEventListener('change', (e) => {
      if (e.target.value === 'CUSTOM_SAVING') {
        const customCat = prompt('Enter New Custom Saving Type Name:', 'Crypto & Digital Assets');
        if (customCat && customCat.trim()) {
          const cleaned = customCat.trim();
          let exists = false;
          Array.from(qsCatSelect.options).forEach(opt => {
            if (opt.value.toLowerCase() === cleaned.toLowerCase()) exists = true;
          });
          if (!exists) {
            const newOpt = document.createElement('option');
            newOpt.value = cleaned;
            newOpt.textContent = cleaned;
            qsCatSelect.insertBefore(newOpt, qsCatSelect.lastElementChild);
          }
          qsCatSelect.value = cleaned;
        } else {
          qsCatSelect.value = 'Savings & Investments';
        }
      }
    });
  }

  // Quick Savings Form Month Selection
  const qsMonthSelect = document.getElementById('qs-month');
  if (qsMonthSelect) {
    qsMonthSelect.addEventListener('change', (e) => {
      if (e.target.value === 'NEW_MONTH') {
        const newMonthName = prompt('Enter New Month Name (e.g., August 2026):', 'August 2026');
        if (newMonthName && newMonthName.trim()) {
          const cleaned = newMonthName.trim();
          const newId = cleaned.toLowerCase().replace(/\s+/g, '-');
          let existsId = '';
          Array.from(qsMonthSelect.options).forEach(opt => {
            if (opt.textContent.toLowerCase() === cleaned.toLowerCase()) existsId = opt.value;
          });
          if (existsId) {
            qsMonthSelect.value = existsId;
          } else {
            const newOpt = document.createElement('option');
            newOpt.value = newId;
            newOpt.textContent = cleaned;
            qsMonthSelect.insertBefore(newOpt, qsMonthSelect.lastElementChild);
            qsMonthSelect.value = newId;
          }
        } else {
          if (qsMonthSelect.options.length > 1) qsMonthSelect.selectedIndex = 0;
        }
      }
    });
  }

  // Quick Savings Form Submission Handler
  const quickSavingsForm = document.getElementById('quick-savings-form');
  if (quickSavingsForm) {
    quickSavingsForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const monthId = qsMonthSelect.value;
      const monthName = qsMonthSelect.options[qsMonthSelect.selectedIndex].text;
      const cat = qsCatSelect.value;
      const itemDesc = document.getElementById('qs-item').value.trim();
      const amt = Number(document.getElementById('qs-amount').value) || 0;

      if (!itemDesc || amt <= 0 || monthId === 'NEW_MONTH') {
        alert('Please provide a valid target month, item name, and amount.');
        return;
      }

      let targetMonthObj = allMonthsData.find(m => m.id === monthId || m.month === monthName);
      if (!targetMonthObj) {
        targetMonthObj = {
          id: monthId,
          month: monthName,
          income: { Abhishek: 0, Shrasti: 0 },
          accountSettlement: { Abhishek_Required: 0, Shrasti_Required: 0 },
          expenses: [],
          summary: { totalIncome: 0, totalExpenses: 0, totalSavings: 0, savingsRate: 0 }
        };
      }

      // Check if item exists in month expenses to update or add
      const existingExpIdx = (targetMonthObj.expenses || []).findIndex(ex => ex.item.toLowerCase() === itemDesc.toLowerCase());
      if (existingExpIdx >= 0) {
        targetMonthObj.expenses[existingExpIdx].amount = amt;
        targetMonthObj.expenses[existingExpIdx].category = cat;
      } else {
        targetMonthObj.expenses = targetMonthObj.expenses || [];
        targetMonthObj.expenses.push({ category: cat, item: itemDesc, amount: amt });
      }

      computeMonthSummary(targetMonthObj);

      try {
        const res = await fetch('/api/month', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(targetMonthObj)
        });
        if (res.ok) {
          document.getElementById('qs-item').value = '';
          document.getElementById('qs-amount').value = '';
          await fetchExpenses();
          renderSavingsTracker();
          alert(`Successfully saved "${itemDesc}" (₹${amt.toLocaleString('en-IN')}) for ${monthName}!`);
        }
      } catch (err) {
        console.error('Failed to save quick savings item:', err);
        alert('Error saving item. Check console.');
      }
    });
  }

  // Global Delete Savings Item Function
  window.deleteSavingsItem = async function(monthId, itemDesc, amount) {
    if (!confirm(`Are you sure you want to delete "${itemDesc}" (₹${amount.toLocaleString('en-IN')}) from this month?`)) return;
    const targetMonthObj = allMonthsData.find(m => m.id === monthId);
    if (!targetMonthObj) return;

    targetMonthObj.expenses = (targetMonthObj.expenses || []).filter(ex => !(ex.item.toLowerCase() === itemDesc.toLowerCase() && Number(ex.amount) === Number(amount)));

    computeMonthSummary(targetMonthObj);

    try {
      const res = await fetch('/api/month', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(targetMonthObj)
      });
      if (res.ok) {
        await fetchExpenses();
        renderSavingsTracker();
      }
    } catch (err) {
      console.error('Failed to delete savings item:', err);
    }
  };

  // Global Edit Savings Item Function
  window.editSavingsItem = function(monthId, category, itemDesc, amount) {
    if (qsMonthSelect) qsMonthSelect.value = monthId;
    if (qsCatSelect) {
      let exists = false;
      Array.from(qsCatSelect.options).forEach(opt => {
        if (opt.value === category) exists = true;
      });
      if (!exists) {
        const newOpt = document.createElement('option');
        newOpt.value = category;
        newOpt.textContent = category;
        qsCatSelect.insertBefore(newOpt, qsCatSelect.lastElementChild);
      }
      qsCatSelect.value = category;
    }
    const itemInput = document.getElementById('qs-item');
    const amtInput = document.getElementById('qs-amount');
    if (itemInput) itemInput.value = itemDesc;
    if (amtInput) amtInput.value = amount;

    // Smooth scroll up to form and focus
    const formBox = document.querySelector('.quick-savings-box');
    if (formBox) {
      formBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
      itemInput?.focus();
    }
  };

  // Form Submit (Handles both new months and updating historical months)
  addMonthForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const monthName = document.getElementById('form-month-name').value.trim();
    const abhiIncome = Number(document.getElementById('form-abhi-income').value) || 0;
    const shriIncome = Number(document.getElementById('form-shri-income').value) || 0;
    const abhiReq = Number(document.getElementById('form-abhi-req').value) || 0;
    const shriReq = Number(document.getElementById('form-shri-req').value) || 0;

    const items = [];
    const rows = formExpenseRows.querySelectorAll('.expense-row-input');
    rows.forEach(r => {
      const cat = r.querySelector('.row-cat').value;
      const itemDesc = r.querySelector('.row-item').value.trim();
      const amt = Number(r.querySelector('.row-amt').value) || 0;
      if (itemDesc && amt > 0 && cat !== 'CUSTOM_NEW') {
        items.push({ category: cat, item: itemDesc, amount: amt });
      }
    });

    const newMonthData = {
      month: monthName,
      income: { Abhishek: abhiIncome, Shrasti: shriIncome },
      accountSettlement: { Abhishek_Required: abhiReq, Shrasti_Required: shriReq },
      expenses: items
    };
    computeMonthSummary(newMonthData);

    try {
      const res = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newMonthData)
      });
      const result = await res.json();
      if (result.success) {
        allMonthsData = result.data;
        allMonthsData.forEach(m => computeMonthSummary(m));
        alert(`Successfully saved ${monthName} data!`);
        
        // Reset edit buttons
        if (submitFormBtn) submitFormBtn.innerHTML = '<i class="fa-solid fa-check"></i> Save Month Data to Dashboard';
        if (cancelEditBtn) cancelEditBtn.style.display = 'none';
        addMonthForm.reset();
        
        initDashboard();
        // Switch to Combined Dashboard tab
        document.querySelector('.tab-btn[data-target="tab-dashboard"]').click();
      }
    } catch (err) {
      console.error('Save error:', err);
      alert('Failed to save data.');
    }
  });

  // Start
  fetchExpenses();
});

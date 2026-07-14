// Chart.js Wrapper for FinSphere Dashboard
window.DashboardCharts = (function() {
  let trendChartInstance = null;
  let categoryChartInstance = null;
  let earnerChartInstance = null;

  const categoryColors = {
    'Housing & Maid': '#06b6d4',      // Cyan
    'Utilities & Bills': '#f59e0b',   // Amber
    'Groceries & Household': '#10b981', // Emerald
    'Loans & EMIs': '#f43f5e',        // Rose
    'Savings & Investments': '#6366f1', // Indigo
    'Lifestyle & Personal': '#a855f7',  // Purple
    'Transfers & Settlement': '#60a5fa', // Blue
    'Other': '#94a3b8'                // Slate
  };

  function getThemeColor(varName, fallback) {
    const val = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
    return val || fallback;
  }

  function getChartOptions(title) {
    const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
    const textColor = isDark ? '#f8fafc' : '#0f172a';
    const gridColor = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)';

    return {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: {
            color: textColor,
            font: { family: "'Plus Jakarta Sans', sans-serif", weight: '600', size: 12 }
          }
        },
        tooltip: {
          backgroundColor: isDark ? 'rgba(15, 23, 42, 0.9)' : 'rgba(255, 255, 255, 0.95)',
          titleColor: isDark ? '#f8fafc' : '#0f172a',
          bodyColor: isDark ? '#cbd5e1' : '#334155',
          borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)',
          borderWidth: 1,
          padding: 12,
          cornerRadius: 8,
          callbacks: {
            label: function(context) {
              let label = context.dataset.label || '';
              if (label) label += ': ';
              if (context.parsed.y !== null && context.parsed.y !== undefined) {
                label += '₹' + context.parsed.y.toLocaleString('en-IN');
              } else if (context.parsed !== null) {
                label += '₹' + context.parsed.toLocaleString('en-IN');
              }
              return label;
            }
          }
        }
      },
      scales: {
        x: {
          grid: { color: gridColor },
          ticks: { color: textColor, font: { family: "'Plus Jakarta Sans', sans-serif" } }
        },
        y: {
          grid: { color: gridColor },
          ticks: {
            color: textColor,
            font: { family: "'Plus Jakarta Sans', sans-serif" },
            callback: value => '₹' + (value >= 1000 ? (value / 1000) + 'k' : value)
          }
        }
      }
    };
  }

  function renderTrendChart(data) {
    const ctx = document.getElementById('trendChart')?.getContext('2d');
    if (!ctx) return;
    if (trendChartInstance) trendChartInstance.destroy();

    const labels = data.map(d => d.month);
    const incomes = data.map(d => d.summary?.totalIncome || 0);
    const expenses = data.map(d => d.summary?.totalExpenses || 0);
    const savings = data.map(d => d.summary?.totalSavings || 0);

    const options = getChartOptions();

    trendChartInstance = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            type: 'line',
            label: 'Net Savings',
            data: savings,
            borderColor: '#6366f1',
            backgroundColor: 'rgba(99, 102, 241, 0.2)',
            borderWidth: 3,
            tension: 0.3,
            fill: true,
            pointRadius: 4,
            pointHoverRadius: 6,
            order: 1
          },
          {
            type: 'bar',
            label: 'Total Income',
            data: incomes,
            backgroundColor: '#10b981',
            borderRadius: 6,
            order: 2
          },
          {
            type: 'bar',
            label: 'Total Expenses',
            data: expenses,
            backgroundColor: '#f43f5e',
            borderRadius: 6,
            order: 3
          }
        ]
      },
      options: options
    });
  }

  function renderCategoryChart(data, targetMonthId = null) {
    const ctx = document.getElementById('categoryChart')?.getContext('2d');
    if (!ctx) return;
    if (categoryChartInstance) categoryChartInstance.destroy();

    const categoryTotals = {};
    Object.keys(categoryColors).forEach(k => categoryTotals[k] = 0);

    const datasetToUse = targetMonthId 
      ? data.filter(d => d.id === targetMonthId)
      : data;

    datasetToUse.forEach(m => {
      (m.expenses || []).forEach(e => {
        const cat = e.category || 'Other';
        if (!categoryTotals[cat]) categoryTotals[cat] = 0;
        categoryTotals[cat] += (Number(e.amount) || 0);
      });
    });

    const labels = Object.keys(categoryTotals).filter(k => categoryTotals[k] > 0);
    const amounts = labels.map(k => categoryTotals[k]);
    
    // Vibrant fallback palette for custom categories
    const extraColors = ['#f472b6', '#34d399', '#fbbf24', '#818cf8', '#e879f9', '#38bdf8', '#fb7185', '#a3e635'];
    let extraIdx = 0;
    const dynamicColors = {};
    labels.forEach(k => {
      if (categoryColors[k]) {
        dynamicColors[k] = categoryColors[k];
      } else {
        dynamicColors[k] = extraColors[extraIdx % extraColors.length];
        extraIdx++;
      }
    });

    const colors = labels.map(k => dynamicColors[k] || '#94a3b8');

    const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
    const textColor = isDark ? '#f8fafc' : '#0f172a';

    categoryChartInstance = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{
          data: amounts,
          backgroundColor: colors,
          borderColor: isDark ? '#0f172a' : '#ffffff',
          borderWidth: 2,
          hoverOffset: 8
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'right',
            labels: {
              color: textColor,
              font: { family: "'Plus Jakarta Sans', sans-serif", size: 12 },
              padding: 15
            }
          },
          tooltip: {
            callbacks: {
              label: function(context) {
                const val = context.parsed;
                const total = amounts.reduce((a, b) => a + b, 0);
                const pct = total > 0 ? ((val / total) * 100).toFixed(1) : 0;
                return `${context.label}: ₹${val.toLocaleString('en-IN')} (${pct}%)`;
              }
            }
          }
        },
        cutout: '65%'
      }
    });
  }

  function renderEarnerChart(data) {
    const ctx = document.getElementById('earnerChart')?.getContext('2d');
    if (!ctx) return;
    if (earnerChartInstance) earnerChartInstance.destroy();

    const labels = data.map(d => d.month);
    const abhiIncomes = data.map(d => d.income?.Abhishek || 0);
    const shriIncomes = data.map(d => d.income?.Shrasti || 0);

    const options = getChartOptions();
    options.scales.x.stacked = true;
    options.scales.y.stacked = true;

    earnerChartInstance = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Abhishek Contribution',
            data: abhiIncomes,
            backgroundColor: '#06b6d4', // Cyan
            borderRadius: { topLeft: 0, topRight: 0, bottomLeft: 6, bottomRight: 6 }
          },
          {
            label: 'Shrasti Contribution',
            data: shriIncomes,
            backgroundColor: '#a855f7', // Purple
            borderRadius: { topLeft: 6, topRight: 6, bottomLeft: 0, bottomRight: 0 }
          }
        ]
      },
      options: options
    });
  }

  function updateAll(data) {
    if (!data || !data.length) return;
    renderTrendChart(data);
    renderCategoryChart(data);
    renderEarnerChart(data);
  }

  return {
    renderAll: updateAll,
    renderCategoryChart: renderCategoryChart
  };
})();

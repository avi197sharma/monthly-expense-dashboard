const xlsx = require('xlsx');
const fs = require('fs');
const path = require('path');

const excelPath = path.join(__dirname, '..', 'New cal OCT.xlsx');
const outputDir = path.join(__dirname, 'data');
const outputFile = path.join(outputDir, 'expenses.json');

if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

console.log('Loading workbook from:', excelPath);
const wb = xlsx.readFile(excelPath);

// Helper to normalize month names
function normalizeMonthName(sheetName) {
  const name = sheetName.trim();
  // Ignore non-month sheets unless specified
  const ignoreSheets = ['Savings', 'Savings 2026', 'Eng', 'mix', 'Sheet9', 'Sheet27', 'Sheet14', 'Sheet15', 'Sheet24', 'Sheet21', 'Copy of Jan 2026', 'Oct 2025'];
  if (ignoreSheets.includes(name)) return null;
  if (name === 'Oct 2025 Revised') return 'October 2025';

  const monthMap = {
    'jan': 'January', 'january': 'January',
    'feb': 'February', 'fe': 'February', 'february': 'February',
    'mar': 'March', 'march': 'March',
    'apr': 'April', 'april': 'April',
    'may': 'May',
    'jun': 'June', 'june': 'June',
    'jul': 'July', 'july': 'July',
    'aug': 'August', 'august': 'August',
    'sep': 'September', 'sept': 'September', 'september': 'September',
    'oct': 'October', 'october': 'October',
    'nov': 'November', 'november': 'November',
    'dec': 'December', 'december': 'December'
  };

  // Check 2024 standalone month names
  const standalone2024 = ['April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  if (standalone2024.includes(name)) {
    return `${name} 2024`;
  }

  // Parse strings like "Jan 2026", "fe 26", "April 25", "May 25", "june 2026"
  const parts = name.split(/\s+/);
  if (parts.length >= 2) {
    const m = parts[0].toLowerCase();
    let y = parts[1];
    if (y.length === 2) y = '20' + y;
    if (monthMap[m] && y.startsWith('202')) {
      return `${monthMap[m]} ${y}`;
    }
  } else if (parts.length === 1) {
    const m = parts[0].toLowerCase();
    if (monthMap[m]) return `${monthMap[m]} 2025`; // Default single names like January to 2025 if not in 2024 list
  }
  return null;
}

// Helper to map earner names (Avi -> Abhishek)
function normalizeEarner(name) {
  if (!name || typeof name !== 'string') return null;
  const lower = name.toLowerCase();
  if (lower.includes('avi') || lower.includes('abhi')) return 'Abhishek';
  if (lower.includes('shrasti') || lower.includes('shristi') || lower.includes('shri') || lower.includes('shrishti')) return 'Shrasti';
  return null;
}

// Helper to categorize expense items
function categorizeItem(itemName) {
  if (!itemName || typeof itemName !== 'string') return 'Other';
  const lower = itemName.toLowerCase().trim();

  if (lower.includes('rent') || lower.includes('maid') || lower.includes('washing m') || lower.includes('society')) {
    return 'Housing & Maid';
  }
  if (lower.includes('electric') || lower.includes('wifi') || lower.includes('postpaid') || lower.includes('gas') || lower.includes('water') || lower.includes('recharge')) {
    return 'Utilities & Bills';
  }
  if (lower.includes('ration') || lower.includes('veget') || lower.includes('grocer') || lower.includes('blinkit') || lower.includes('milk') || lower.includes('fruit')) {
    return 'Groceries & Household';
  }
  if (lower.includes('axis') || lower.includes('bajaj') || lower.includes('bike') || lower.includes('emi') || lower.includes('loan')) {
    return 'Loans & EMIs';
  }
  if (lower.includes('sip') || lower.includes('fd') || lower.includes('stock') || lower.includes('comeetee') || lower.includes('committee') || lower.includes('saving') || lower.includes('pf') || lower.includes('mutual')) {
    return 'Savings & Investments';
  }
  if (lower.includes('weekend') || lower.includes('petrol') || lower.includes('auto') || lower.includes('cab') || lower.includes('cosmetic') || lower.includes('parlour') || lower.includes('shoping') || lower.includes('shopping') || lower.includes('misc') || lower.includes('travel') || lower.includes('movie') || lower.includes('food') || lower.includes('party') || lower.includes('cigg') || lower.includes('toil')) {
    return 'Lifestyle & Personal';
  }
  if (lower.includes('mom') || lower.includes('dad') || lower.includes('dady') || lower.includes('transfer') || lower.includes('acct') || lower.includes('to shri') || lower.includes('shri acct')) {
    return 'Transfers & Settlement';
  }
  return 'Other';
}

const monthsData = [];

wb.SheetNames.forEach(sheetName => {
  const normalizedMonth = normalizeMonthName(sheetName);
  if (!normalizedMonth) return;

  const sheet = wb.Sheets[sheetName];
  const rows = xlsx.utils.sheet_to_json(sheet, { header: 1 });

  let totalIncome = 0;
  let totalExpenses = 0;
  let totalSavings = 0;
  const incomeBreakdown = { 'Abhishek': 0, 'Shrasti': 0 };
  const expensesList = [];
  const accountSettlement = { 'Abhishek_Required': 0, 'Shrasti_Required': 0 };

  // Parse rows
  rows.forEach((row, rowIndex) => {
    if (!row || !row.length) return;

    // Check for executive summary rows (mostly in 2025/2026 sheets)
    row.forEach((cell, colIndex) => {
      if (typeof cell === 'string') {
        const lowerCell = cell.toLowerCase().trim();

        // Check for Total Income
        if (lowerCell.includes('total income')) {
          const val = parseFloat(row[colIndex + 1]) || parseFloat(row[colIndex + 2]) || 0;
          if (val > 0 && totalIncome === 0) totalIncome = val;
        }
        // Check for Total Expenses / Total Exp
        if (lowerCell === 'expenses' || lowerCell === 'total exp' || lowerCell === 'total expenses') {
          const val = parseFloat(row[colIndex + 1]) || parseFloat(row[colIndex + 2]) || 0;
          if (val > 0 && val < 500000) {
            // Keep the maximum valid expense summary found
            if (val > totalExpenses) totalExpenses = val;
          }
        }
        // Check for Savings
        if (lowerCell === 'savings' || lowerCell === 'total savings' || lowerCell === 'totao saving') {
          const val = parseFloat(row[colIndex + 1]) || parseFloat(row[colIndex + 2]) || 0;
          if (val > 0 && val < 500000 && totalSavings === 0) totalSavings = val;
        }

        // Check for salary entries
        const earner = normalizeEarner(cell);
        if (earner && (lowerCell.includes('salary') || rowIndex <= 5)) {
          const val = parseFloat(row[colIndex + 1]) || parseFloat(row[colIndex + 2]) || 0;
          if (val > 1000) {
            incomeBreakdown[earner] = val;
          }
        }

        // Check for account settlement requirements
        if (lowerCell.includes('amt. req in avi') || lowerCell.includes('avi acct') || lowerCell.includes('abhishek acct')) {
          const val = parseFloat(row[colIndex + 1]) || parseFloat(row[colIndex + 2]) || parseFloat(row[colIndex + 3]) || 0;
          if (val > 0) accountSettlement['Abhishek_Required'] = val;
        }
        if (lowerCell.includes('amt. req in shri') || lowerCell.includes('shri acct')) {
          const val = parseFloat(row[colIndex + 1]) || parseFloat(row[colIndex + 2]) || parseFloat(row[colIndex + 3]) || 0;
          if (val > 0) accountSettlement['Shrasti_Required'] = val;
        }
      }
    });

    // Extract individual expense items
    // In many sheets, columns are paired: [Item1, Amt1, ..., Item2, Amt2, ..., Item3, Amt3]
    for (let c = 0; c < row.length - 1; c++) {
      const cell = row[c];
      const nextCell = row[c + 1];
      if (typeof cell === 'string' && cell.trim() !== '') {
        const lower = cell.toLowerCase().trim();
        // Ignore header strings or totals in item extraction
        const ignoreWords = ['monthly expenses', 'amount', 'total income', 'expenses', 'savings', 'total exp', 'total', 'amt. req', 'column 1', '\\', 'saving'];
        if (!ignoreWords.some(w => lower.includes(w)) && !lower.includes('salary') && !lower.includes('income')) {
          const amt = parseFloat(nextCell);
          if (!isNaN(amt) && amt > 0 && amt < 200000) {
            // Check if we already added this exact item and amount in this row
            const exists = expensesList.some(e => e.item.toLowerCase() === cell.trim().toLowerCase() && e.amount === amt);
            if (!exists) {
              // Standardize label if it mentions Avi -> Abhishek
              let cleanLabel = cell.trim();
              if (cleanLabel.toLowerCase().includes('avi')) {
                cleanLabel = cleanLabel.replace(/avi/gi, 'Abhishek');
              }
              expensesList.push({
                item: cleanLabel,
                amount: amt,
                category: categorizeItem(cleanLabel)
              });
            }
          }
        }
      }
    }
  });

  // Calculate totals if missing
  const calculatedExpensesSum = expensesList
    .filter(e => e.category !== 'Transfers & Settlement')
    .reduce((sum, e) => sum + e.amount, 0);

  if (totalExpenses === 0 || Math.abs(totalExpenses - calculatedExpensesSum) > 30000) {
    totalExpenses = calculatedExpensesSum;
  }

  if (totalIncome === 0) {
    totalIncome = (incomeBreakdown['Abhishek'] || 0) + (incomeBreakdown['Shrasti'] || 0);
    if (totalIncome === 0) {
      // Default fallback estimate based on 2025/2026 typical salaries if not explicitly found
      if (normalizedMonth.includes('2026')) {
        incomeBreakdown['Abhishek'] = 75000;
        incomeBreakdown['Shrasti'] = 55000;
        totalIncome = 130000;
      } else if (normalizedMonth.includes('2025')) {
        incomeBreakdown['Abhishek'] = 70000;
        incomeBreakdown['Shrasti'] = 50000;
        totalIncome = 120000;
      } else {
        incomeBreakdown['Abhishek'] = 43000;
        incomeBreakdown['Shrasti'] = 34000;
        totalIncome = 77000;
      }
    }
  }

  if (totalSavings === 0) {
    totalSavings = Math.max(0, totalIncome - totalExpenses);
  }

  monthsData.push({
    id: normalizedMonth.toLowerCase().replace(/\s+/g, '-'),
    month: normalizedMonth,
    sheetName: sheetName,
    summary: {
      totalIncome: Math.round(totalIncome),
      totalExpenses: Math.round(totalExpenses),
      totalSavings: Math.round(totalSavings),
      savingsRate: totalIncome > 0 ? Math.round((totalSavings / totalIncome) * 100) : 0
    },
    income: incomeBreakdown,
    accountSettlement: accountSettlement,
    expenses: expensesList
  });
});

// Sort months chronologically
const monthOrder = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
monthsData.sort((a, b) => {
  const [mA, yA] = a.month.split(' ');
  const [mB, yB] = b.month.split(' ');
  if (yA !== yB) return parseInt(yA) - parseInt(yB);
  return monthOrder.indexOf(mA) - monthOrder.indexOf(mB);
});

console.log(`Successfully extracted ${monthsData.length} months of data!`);
fs.writeFileSync(outputFile, JSON.stringify(monthsData, null, 2), 'utf8');
console.log('Saved extracted dataset to:', outputFile);

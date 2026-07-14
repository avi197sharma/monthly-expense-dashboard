const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const xlsx = require('xlsx');
const { MongoClient } = require('mongodb');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb+srv://avi197sharma_db_user:inNnDwHOL9zWLP2r@avi01.tcxog7e.mongodb.net/?appName=Avi01';
let db, monthsCollection;
let isMongoConnected = false;

const app = express();
const PORT = process.env.PORT || 8080;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Explicit root route to serve index.html or guide if missing
app.get('/', (req, res) => {
  const indexPath = path.join(__dirname, 'public', 'index.html');
  if (fs.existsSync(indexPath)) {
    res.sendFile(indexPath);
  } else {
    res.status(404).send(`
      <div style="font-family: Arial, sans-serif; padding: 40px; text-align: center;">
        <h2 style="color: #e74c3c;">Frontend Files Missing on Server</h2>
        <p>The backend API is running cleanly, but the <b>public/index.html</b> file could not be found inside the container.</p>
        <p>Please make sure you uploaded the entire <b>public</b> folder (containing <i>index.html</i>, <i>app.js</i>, and <i>styles.css</i>) into your GitHub repository right alongside <b>server.js</b>.</p>
      </div>
    `);
  }
});

const dataFile = path.join(__dirname, 'data', 'expenses.json');

// Helper to read current data
function readData() {
  if (!fs.existsSync(dataFile)) {
    return [];
  }
  try {
    const raw = fs.readFileSync(dataFile, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    console.error('Error reading data file:', err);
    return [];
  }
}

// Helper to save data
function saveData(data) {
  const dir = path.dirname(dataFile);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(dataFile, JSON.stringify(data, null, 2), 'utf8');
}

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

// Connect to MongoDB Atlas
async function connectDB() {
  try {
    const client = new MongoClient(MONGODB_URI);
    await client.connect();
    db = client.db('finsphere_db');
    monthsCollection = db.collection('months');
    isMongoConnected = true;
    console.log('✅ Connected to MongoDB Atlas (finsphere_db)');

    // Check if collection is empty and seed from local file if needed
    const count = await monthsCollection.countDocuments();
    if (count === 0 && fs.existsSync(dataFile)) {
      console.log('📦 MongoDB collection is empty. Seeding from local data/expenses.json...');
      try {
        const raw = fs.readFileSync(dataFile, 'utf8');
        const initialData = JSON.parse(raw);
        if (Array.isArray(initialData) && initialData.length > 0) {
          const cleanData = initialData.map(({ _id, ...rest }) => rest);
          await monthsCollection.insertMany(cleanData);
          console.log(`✅ Successfully seeded ${cleanData.length} months into MongoDB Atlas!`);
        }
      } catch (seedErr) {
        console.error('Error seeding initial data:', seedErr);
      }
    }
  } catch (err) {
    console.error('❌ Failed to connect to MongoDB Atlas. Falling back to local filesystem storage.', err.message);
    isMongoConnected = false;
  }
}

// Async helper to read all months from MongoDB (or fallback)
async function readDataAsync() {
  if (isMongoConnected && monthsCollection) {
    try {
      const data = await monthsCollection.find({}).toArray();
      const monthOrder = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
      data.sort((a, b) => {
        const [mA, yA] = (a.month || '').split(' ');
        const [mB, yB] = (b.month || '').split(' ');
        if (yA !== yB) return parseInt(yA || 0) - parseInt(yB || 0);
        return monthOrder.indexOf(mA) - monthOrder.indexOf(mB);
      });
      return data;
    } catch (err) {
      console.error('Error reading from MongoDB:', err);
    }
  }
  return readData();
}

// Async helper to save/update a month in MongoDB (or fallback)
async function saveMonthAsync(newMonth) {
  if (isMongoConnected && monthsCollection) {
    try {
      const { _id, ...cleanMonth } = newMonth;
      await monthsCollection.updateOne(
        { id: cleanMonth.id },
        { $set: cleanMonth },
        { upsert: true }
      );
      return await readDataAsync();
    } catch (err) {
      console.error('Error saving to MongoDB:', err);
    }
  }
  const data = readData();
  const existingIndex = data.findIndex(m => m.id === newMonth.id);
  if (existingIndex >= 0) {
    data[existingIndex] = newMonth;
  } else {
    data.push(newMonth);
  }
  const monthOrder = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  data.sort((a, b) => {
    const [mA, yA] = (a.month || '').split(' ');
    const [mB, yB] = (b.month || '').split(' ');
    if (yA !== yB) return parseInt(yA || 0) - parseInt(yB || 0);
    return monthOrder.indexOf(mA) - monthOrder.indexOf(mB);
  });
  saveData(data);
  return data;
}

// GET /api/expenses - retrieve all months
app.get('/api/expenses', async (req, res) => {
  const data = await readDataAsync();
  res.json(data);
});

// Handler for adding or updating a month
async function handleSaveMonth(req, res) {
  const newMonth = req.body;
  if (!newMonth || !newMonth.month) {
    return res.status(400).json({ error: 'Month name is required' });
  }

  const id = newMonth.month.toLowerCase().replace(/\s+/g, '-');
  newMonth.id = id;

  // Always re-calculate summary separating regular expenses from savings
  const totalIncome = (newMonth.income?.Abhishek || 0) + (newMonth.income?.Shrasti || 0);
  let totalExpenses = 0;
  let totalSavings = 0;
  (newMonth.expenses || []).forEach(item => {
    const amt = Number(item.amount) || 0;
    if (isSavingElement(item)) {
      totalSavings += amt;
    } else {
      totalExpenses += amt;
    }
  });
  newMonth.summary = {
    totalIncome,
    totalExpenses,
    totalSavings,
    savingsRate: totalIncome > 0 ? Math.round((totalSavings / totalIncome) * 100) : 0
  };

  const data = await saveMonthAsync(newMonth);
  res.json({ success: true, data });
}

// POST /api/expenses and /api/month - add or update a month
app.post('/api/expenses', handleSaveMonth);
app.post('/api/month', handleSaveMonth);

// GET /api/export - export current data to an Excel (.xlsx) workbook
app.get('/api/export', async (req, res) => {
  try {
    const data = await readDataAsync();
    const wb = xlsx.utils.book_new();

    // Create a combined master summary sheet
    const summaryRows = [
      ['Month', 'Total Income', 'Total Expenses', 'Net Savings', 'Savings Rate (%)', 'Abhishek Income', 'Shrasti Income', 'Abhishek Req. Bal', 'Shrasti Req. Bal']
    ];

    data.forEach(m => {
      summaryRows.push([
        m.month,
        m.summary?.totalIncome || 0,
        m.summary?.totalExpenses || 0,
        m.summary?.totalSavings || 0,
        `${m.summary?.savingsRate || 0}%`,
        m.income?.Abhishek || 0,
        m.income?.Shrasti || 0,
        m.accountSettlement?.Abhishek_Required || 0,
        m.accountSettlement?.Shrasti_Required || 0
      ]);

      // Create individual sheet for each month
      const monthRows = [
        ['MONTHLY EXECUTIVE SUMMARY', ''],
        ['Total Income', m.summary?.totalIncome || 0],
        ['Total Expenses', m.summary?.totalExpenses || 0],
        ['Net Savings', m.summary?.totalSavings || 0],
        ['Savings Rate', `${m.summary?.savingsRate || 0}%`],
        ['', ''],
        ['EARNER BREAKDOWN', ''],
        ['Abhishek Salary / Income', m.income?.Abhishek || 0],
        ['Shrasti Salary / Income', m.income?.Shrasti || 0],
        ['', ''],
        ['ACCOUNT SETTLEMENT REQUIREMENTS', ''],
        ['Required in Abhishek Account', m.accountSettlement?.Abhishek_Required || 0],
        ['Required in Shrasti Account', m.accountSettlement?.Shrasti_Required || 0],
        ['', ''],
        ['SAVINGS & INVESTMENTS SUMMARY', '', ''],
        ['Category', 'Instrument / Item Name', 'Amount (INR)']
      ];

      const savingsItems = [];
      const regularExpenses = [];

      (m.expenses || []).forEach(e => {
        const cat = (e.category || '').toLowerCase();
        const item = (e.item || '').toLowerCase();
        const isSaving = cat.includes('saving') || cat.includes('invest') ||
                         item.includes('sip') || item.includes('mutual') ||
                         item.includes('ppf') || item.includes('gold') ||
                         item.includes('deposit') || item.includes('emergency fund') ||
                         item.includes('stock');
        if (isSaving) {
          savingsItems.push(e);
        } else {
          regularExpenses.push(e);
        }
      });

      if (savingsItems.length === 0) {
        monthRows.push(['None Recorded', '-', 0]);
      } else {
        savingsItems.forEach(e => {
          monthRows.push([e.category || 'Savings & Investments', e.item || '', e.amount || 0]);
        });
      }

      monthRows.push(['', ''], ['REGULAR EXPENSES & OUTFLOWS', '', ''], ['Category', 'Item Description', 'Amount (INR)']);
      if (regularExpenses.length === 0) {
        monthRows.push(['None Recorded', '-', 0]);
      } else {
        regularExpenses.forEach(e => {
          monthRows.push([e.category || 'Other', e.item || '', e.amount || 0]);
        });
      }

      const monthSheet = xlsx.utils.aoa_to_sheet(monthRows);
      // Ensure sheet name is under 31 chars
      const sheetName = m.month.slice(0, 30);
      xlsx.utils.book_append_sheet(wb, monthSheet, sheetName);
    });

    const summarySheet = xlsx.utils.aoa_to_sheet(summaryRows);
    xlsx.utils.book_append_sheet(wb, summarySheet, 'Combined Dashboard', true); // Insert at index 0

    // Create dedicated 2026+ Savings Tracker tab
    const savingsRows = [
      ['2026+ WEALTH & SAVINGS CONSOLIDATED REPORT', '', '', ''],
      ['Month', 'Category / Type', 'Instrument Name', 'Amount (INR)']
    ];
    let totalSavingsAccumulated = 0;
    data.forEach(m => {
      const is2026Plus = !(m.month || '').includes('2024') && !(m.month || '').includes('2025');
      if (is2026Plus) {
        (m.expenses || []).forEach(e => {
          const cat = (e.category || '').toLowerCase();
          const item = (e.item || '').toLowerCase();
          const isSaving = cat.includes('saving') || cat.includes('invest') ||
                           item.includes('sip') || item.includes('mutual') ||
                           item.includes('ppf') || item.includes('gold') ||
                           item.includes('deposit') || item.includes('emergency fund') ||
                           item.includes('stock');
          if (isSaving) {
            savingsRows.push([m.month, e.category || 'Savings & Investments', e.item || '', e.amount || 0]);
            totalSavingsAccumulated += (Number(e.amount) || 0);
          }
        });
      }
    });
    savingsRows.push(['', '', 'TOTAL WEALTH ACCUMULATED', totalSavingsAccumulated]);
    const savSheet = xlsx.utils.aoa_to_sheet(savingsRows);
    xlsx.utils.book_append_sheet(wb, savSheet, '2026+ Savings Tracker');

    const exportPath = path.join(__dirname, 'data', 'Monthly_Expense_Dashboard_Export.xlsx');
    xlsx.writeFile(wb, exportPath);

    res.download(exportPath, 'Monthly_Expense_Dashboard_Updated.xlsx');
  } catch (err) {
    console.error('Export error:', err);
    res.status(500).json({ error: 'Failed to generate Excel file' });
  }
});

function startServer(port) {
  connectDB();
  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`\n==============================================================`);
    console.log(`FinSphere Dashboard Server running at http://0.0.0.0:${port}`);
    console.log(`==============================================================\n`);

    
    // Automatically open Google Chrome / default browser cleanly when running locally on desktop (Windows/Mac)
    const isLocalDesktop = !process.env.K_SERVICE && !process.env.RENDER && !process.env.DOCKER && process.env.NODE_ENV !== 'production' && (process.platform === 'win32' || process.platform === 'darwin');
    if (isLocalDesktop) {
      try {
        const { spawn } = require('child_process');
        const url = `http://127.0.0.1:${port}`;
        const cp = process.platform === 'win32' 
          ? spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' })
          : spawn('open', [url], { detached: true, stdio: 'ignore' });
        cp.on('error', (err) => { /* ignore spawn errors in headless environments */ });
        cp.unref();
      } catch (e) {
        // ignore errors if browser cannot be launched
      }
    }
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.log(`Port ${port} is already in use, trying port ${port + 1}...`);
      startServer(port + 1);
    } else {
      console.error('Server error:', err);
    }
  });
}

startServer(PORT);


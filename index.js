// backend/index.js
const express = require('express');
const cors = require('cors');
const Database = require('better-sqlite3');

// Initialize Express app and middleware
const app = express();
app.use(cors());
app.use(express.json());

// Connect to the SQLite database
const db = new Database('data.db');

// Create the expenses table to store all individual expense records
// category options: "Food", "Transport", "Bills", "Entertainment", "Other"
db.exec(`
  CREATE TABLE IF NOT EXISTS expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    amount REAL NOT NULL,
    category TEXT NOT NULL,
    date TEXT NOT NULL,
    created_at TEXT NOT NULL
  )
`);

// Route A: Add a new expense
app.post('/expenses', (req, res) => {
  const { title, amount, category, date } = req.body;
  if (!title || amount === undefined || !category || !date) {
    return res.status(400).json({ error: "title, amount, category, and date are all required" });
  }
  if (Number(amount) <= 0) {
    return res.status(400).json({ error: "amount must be a positive number" });
  }

  const created_at = new Date().toISOString();
  const stmt = db.prepare('INSERT INTO expenses (title, amount, category, date, created_at) VALUES (?, ?, ?, ?, ?)');
  const info = stmt.run(title, amount, category, date, created_at);
  
  const newRow = db.prepare('SELECT * FROM expenses WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json(newRow);
});

// Route B: List expenses, optionally filtered, with pagination
app.get('/expenses', (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const category = req.query.category;
  const month = req.query.month;
  const offset = (page - 1) * limit;

  let countSql = 'SELECT COUNT(*) as count FROM expenses WHERE 1=1';
  let selectSql = 'SELECT * FROM expenses WHERE 1=1';
  const queryParams = [];

  if (category) {
    countSql += ' AND category = ?';
    selectSql += ' AND category = ?';
    queryParams.push(category);
  }
  if (month) {
    countSql += ' AND date LIKE ?';
    selectSql += ' AND date LIKE ?';
    queryParams.push(`${month}%`);
  }

  selectSql += ' ORDER BY date DESC LIMIT ? OFFSET ?';
  
  const totalRow = db.prepare(countSql).get(...queryParams);
  const total = totalRow.count;
  const data = db.prepare(selectSql).all(...queryParams, limit, offset);

  res.status(200).json({
    data,
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit))
  });
});

// Route C: Return total spending grouped by category for a given month
app.get('/expenses/summary', (req, res) => {
  let month = req.query.month;
  if (!month) {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    month = `${yyyy}-${mm}`;
  }

  const rows = db.prepare(`
    SELECT category, SUM(amount) as total 
    FROM expenses 
    WHERE date LIKE ? 
    GROUP BY category
  `).all(`${month}%`);

  const grandTotal = rows.reduce((acc, row) => acc + row.total, 0);

  res.status(200).json({
    month,
    categories: rows,
    grandTotal
  });
});

// Route D: Edit an existing expense
app.put('/expenses/:id', (req, res) => {
  const id = req.params.id;
  const existing = db.prepare('SELECT * FROM expenses WHERE id = ?').get(id);
  
  if (!existing) {
    return res.status(404).json({ error: "Expense not found" });
  }

  const title = req.body.title !== undefined ? req.body.title : existing.title;
  const amount = req.body.amount !== undefined ? req.body.amount : existing.amount;
  const category = req.body.category !== undefined ? req.body.category : existing.category;
  const date = req.body.date !== undefined ? req.body.date : existing.date;

  const stmt = db.prepare('UPDATE expenses SET title = ?, amount = ?, category = ?, date = ? WHERE id = ?');
  stmt.run(title, amount, category, date, id);

  const updated = db.prepare('SELECT * FROM expenses WHERE id = ?').get(id);
  res.status(200).json(updated);
});

// Route E: Delete an expense
app.delete('/expenses/:id', (req, res) => {
  const id = req.params.id;
  db.prepare('DELETE FROM expenses WHERE id = ?').run(id);
  res.status(200).json({ message: `Expense ${id} deleted` });
});

// Start the Express server
app.listen(5000, () => {
  console.log("Server running on http://localhost:5000");
});
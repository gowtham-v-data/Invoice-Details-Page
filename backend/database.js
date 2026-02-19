const Database = require('better-sqlite3');
const path = require('path');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

const DB_PATH = path.join(__dirname, 'invoices.db');

let db;

function getDb() {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
  }
  return db;
}

function initializeDatabase() {
  const db = getDb();

  // Users table (for authentication bonus)
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      fullName TEXT NOT NULL,
      createdAt TEXT DEFAULT (datetime('now'))
    )
  `);

  // Invoice table
  db.exec(`
    CREATE TABLE IF NOT EXISTS invoices (
      id TEXT PRIMARY KEY,
      invoiceNumber TEXT UNIQUE NOT NULL,
      customerName TEXT NOT NULL,
      issueDate TEXT NOT NULL,
      dueDate TEXT NOT NULL,
      status TEXT DEFAULT 'DRAFT' CHECK(status IN ('DRAFT', 'PAID')),
      total REAL DEFAULT 0,
      amountPaid REAL DEFAULT 0,
      balanceDue REAL DEFAULT 0,
      isArchived INTEGER DEFAULT 0,
      taxRate REAL DEFAULT 0,
      taxAmount REAL DEFAULT 0,
      currency TEXT DEFAULT 'USD',
      createdAt TEXT DEFAULT (datetime('now'))
    )
  `);

  // InvoiceLine table
  db.exec(`
    CREATE TABLE IF NOT EXISTS invoice_lines (
      id TEXT PRIMARY KEY,
      invoiceId TEXT NOT NULL,
      description TEXT NOT NULL,
      quantity REAL NOT NULL,
      unitPrice REAL NOT NULL,
      lineTotal REAL NOT NULL,
      FOREIGN KEY (invoiceId) REFERENCES invoices(id) ON DELETE CASCADE
    )
  `);

  // Payment table
  db.exec(`
    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      invoiceId TEXT NOT NULL,
      amount REAL NOT NULL,
      paymentDate TEXT NOT NULL,
      FOREIGN KEY (invoiceId) REFERENCES invoices(id) ON DELETE CASCADE
    )
  `);

  // Seed data if empty
  const count = db.prepare('SELECT COUNT(*) as cnt FROM invoices').get();
  if (count.cnt === 0) {
    seedDatabase(db);
  }
}

function seedDatabase(db) {
  // Create demo user
  const hashedPassword = bcrypt.hashSync('admin123', 10);
  db.prepare(`
    INSERT INTO users (id, username, password, fullName)
    VALUES (?, ?, ?, ?)
  `).run(uuidv4(), 'admin', hashedPassword, 'John Admin');

  // Create demo invoices
  const invoices = [
    {
      id: 'inv-001',
      invoiceNumber: 'INV-2026-001',
      customerName: 'Acme Corporation',
      issueDate: '2026-02-01',
      dueDate: '2026-03-01',
      status: 'DRAFT',
      taxRate: 10,
      currency: 'USD',
      lines: [
        { description: 'Web Development Services', quantity: 40, unitPrice: 150 },
        { description: 'UI/UX Design', quantity: 20, unitPrice: 120 },
        { description: 'Server Hosting (Monthly)', quantity: 3, unitPrice: 99.99 },
      ],
      payments: [
        { amount: 2000, paymentDate: '2026-02-10' },
      ]
    },
    {
      id: 'inv-002',
      invoiceNumber: 'INV-2026-002',
      customerName: 'TechStart Inc.',
      issueDate: '2026-01-15',
      dueDate: '2026-02-15',
      status: 'DRAFT',
      taxRate: 8,
      currency: 'USD',
      lines: [
        { description: 'Mobile App Development', quantity: 60, unitPrice: 175 },
        { description: 'QA Testing', quantity: 15, unitPrice: 90 },
        { description: 'Project Management', quantity: 10, unitPrice: 130 },
      ],
      payments: []
    },
    {
      id: 'inv-003',
      invoiceNumber: 'INV-2026-003',
      customerName: 'GlobalTrade Ltd.',
      issueDate: '2026-01-01',
      dueDate: '2026-01-31',
      status: 'DRAFT',
      taxRate: 15,
      currency: 'EUR',
      lines: [
        { description: 'Consulting Services', quantity: 8, unitPrice: 250 },
        { description: 'Data Analysis Report', quantity: 1, unitPrice: 1500 },
      ],
      payments: [
        { amount: 1000, paymentDate: '2026-01-10' },
        { amount: 500, paymentDate: '2026-01-20' },
      ]
    }
  ];

  const insertInvoice = db.prepare(`
    INSERT INTO invoices (id, invoiceNumber, customerName, issueDate, dueDate, status, total, amountPaid, balanceDue, taxRate, taxAmount, currency)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertLine = db.prepare(`
    INSERT INTO invoice_lines (id, invoiceId, description, quantity, unitPrice, lineTotal)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const insertPayment = db.prepare(`
    INSERT INTO payments (id, invoiceId, amount, paymentDate)
    VALUES (?, ?, ?, ?)
  `);

  for (const inv of invoices) {
    // Calculate totals
    let subtotal = 0;
    for (const line of inv.lines) {
      subtotal += line.quantity * line.unitPrice;
    }
    const taxAmount = subtotal * (inv.taxRate / 100);
    const total = subtotal + taxAmount;

    let amountPaid = 0;
    for (const p of inv.payments) {
      amountPaid += p.amount;
    }
    const balanceDue = total - amountPaid;
    const status = balanceDue <= 0 ? 'PAID' : inv.status;

    insertInvoice.run(
      inv.id, inv.invoiceNumber, inv.customerName,
      inv.issueDate, inv.dueDate, status,
      total, amountPaid, balanceDue,
      inv.taxRate, taxAmount, inv.currency
    );

    for (const line of inv.lines) {
      insertLine.run(
        uuidv4(), inv.id, line.description,
        line.quantity, line.unitPrice, line.quantity * line.unitPrice
      );
    }

    for (const p of inv.payments) {
      insertPayment.run(uuidv4(), inv.id, p.amount, p.paymentDate);
    }
  }
}

module.exports = { getDb, initializeDatabase };

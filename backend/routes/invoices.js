const express = require('express');
const { getDb } = require('../database');
const { v4: uuidv4 } = require('uuid');
const PDFDocument = require('pdfkit');

const router = express.Router();

// Currency symbols map
const CURRENCY_SYMBOLS = {
    USD: '$',
    EUR: '€',
    GBP: '£',
    INR: '₹',
    JPY: '¥',
    CAD: 'C$',
    AUD: 'A$',
};

// GET /api/invoices - List all invoices
router.get('/', (req, res) => {
    try {
        const db = getDb();
        const { archived } = req.query;

        let query = 'SELECT * FROM invoices';
        if (archived === 'true') {
            query += ' WHERE isArchived = 1';
        } else if (archived === 'false') {
            query += ' WHERE isArchived = 0';
        }
        query += ' ORDER BY createdAt DESC';

        const invoices = db.prepare(query).all();

        // Add overdue logic
        const now = new Date().toISOString().split('T')[0];
        const enriched = invoices.map(inv => ({
            ...inv,
            isArchived: !!inv.isArchived,
            isOverdue: inv.status !== 'PAID' && inv.dueDate < now,
            currencySymbol: CURRENCY_SYMBOLS[inv.currency] || inv.currency,
        }));

        res.json(enriched);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/invoices - Create new invoice
router.post('/', (req, res) => {
    try {
        const db = getDb();
        const {
            customerName, invoiceNumber, issueDate, dueDate,
            address, currency, taxRate, lines, status
        } = req.body;

        if (!customerName || !invoiceNumber) {
            return res.status(400).json({ error: 'Customer name and invoice number are required' });
        }

        const id = uuidv4();
        const cur = currency || 'INR';
        const tax = parseFloat(taxRate) || 0;
        const invoiceStatus = status || 'DRAFT';
        const addr = address || '';

        // Calculate totals from lines
        let subtotal = 0;
        const lineItems = (lines || []).map(l => {
            const qty = parseFloat(l.quantity) || 0;
            const price = parseFloat(l.unitPrice) || 0;
            const lineTotal = qty * price;
            subtotal += lineTotal;
            return { id: uuidv4(), description: l.description || '', quantity: qty, unitPrice: price, lineTotal };
        });

        const taxAmount = subtotal * (tax / 100);
        const total = subtotal + taxAmount;

        db.prepare(`
            INSERT INTO invoices (id, invoiceNumber, customerName, issueDate, dueDate, status, total, amountPaid, balanceDue, taxRate, taxAmount, currency, isArchived)
            VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, 0)
        `).run(id, invoiceNumber, customerName, issueDate || new Date().toISOString().split('T')[0], dueDate || '', invoiceStatus, total, total, tax, taxAmount, cur);

        const insertLine = db.prepare('INSERT INTO invoice_lines (id, invoiceId, description, quantity, unitPrice, lineTotal) VALUES (?, ?, ?, ?, ?, ?)');
        for (const line of lineItems) {
            insertLine.run(line.id, id, line.description, line.quantity, line.unitPrice, line.lineTotal);
        }

        const invoice = db.prepare('SELECT * FROM invoices WHERE id = ?').get(id);
        const savedLines = db.prepare('SELECT * FROM invoice_lines WHERE invoiceId = ?').all(id);
        const now = new Date().toISOString().split('T')[0];

        res.status(201).json({
            ...invoice,
            isArchived: false,
            isOverdue: invoice.status !== 'PAID' && invoice.dueDate < now,
            currencySymbol: CURRENCY_SYMBOLS[invoice.currency] || invoice.currency,
            lines: savedLines,
            payments: [],
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});


// PUT /api/invoices/:id - Update invoice
router.put('/:id', (req, res) => {
    try {
        const db = getDb();
        const invoice = db.prepare('SELECT * FROM invoices WHERE id = ?').get(req.params.id);
        if (!invoice) return res.status(404).json({ error: 'Invoice not found' });

        const {
            customerName, invoiceNumber, issueDate, dueDate,
            address, currency, taxRate, lines
        } = req.body;

        const cur = currency || invoice.currency;
        const tax = taxRate !== undefined ? parseFloat(taxRate) : invoice.taxRate;

        // Recalculate totals from lines
        let subtotal = 0;
        const lineItems = (lines || []).map(l => {
            const qty = parseFloat(l.quantity) || 0;
            const price = parseFloat(l.unitPrice) || 0;
            const lineTotal = qty * price;
            subtotal += lineTotal;
            return { id: l.id || uuidv4(), description: l.description || '', quantity: qty, unitPrice: price, lineTotal };
        });

        const taxAmount = subtotal * (tax / 100);
        const total = subtotal + taxAmount;
        const balanceDue = total - invoice.amountPaid;
        const status = balanceDue <= 0 ? 'PAID' : 'DRAFT';

        db.prepare(`
            UPDATE invoices SET
              customerName = ?, invoiceNumber = ?, issueDate = ?, dueDate = ?,
              currency = ?, taxRate = ?, taxAmount = ?, total = ?,
              balanceDue = ?, status = ?
            WHERE id = ?
        `).run(
            customerName || invoice.customerName,
            invoiceNumber || invoice.invoiceNumber,
            issueDate || invoice.issueDate,
            dueDate || invoice.dueDate,
            cur, tax, taxAmount, total, balanceDue, status,
            req.params.id
        );

        // Replace lines: delete all existing and re-insert
        db.prepare('DELETE FROM invoice_lines WHERE invoiceId = ?').run(req.params.id);
        const insertLine = db.prepare('INSERT INTO invoice_lines (id, invoiceId, description, quantity, unitPrice, lineTotal) VALUES (?, ?, ?, ?, ?, ?)');
        for (const line of lineItems) {
            insertLine.run(line.id, req.params.id, line.description, line.quantity, line.unitPrice, line.lineTotal);
        }

        const updated = db.prepare('SELECT * FROM invoices WHERE id = ?').get(req.params.id);
        const savedLines = db.prepare('SELECT * FROM invoice_lines WHERE invoiceId = ?').all(req.params.id);
        const payments = db.prepare('SELECT * FROM payments WHERE invoiceId = ? ORDER BY paymentDate DESC').all(req.params.id);
        const now = new Date().toISOString().split('T')[0];

        res.json({
            ...updated,
            isArchived: !!updated.isArchived,
            isOverdue: updated.status !== 'PAID' && updated.dueDate < now,
            currencySymbol: CURRENCY_SYMBOLS[updated.currency] || updated.currency,
            lines: savedLines,
            payments,
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});


// DELETE /api/invoices/:id - Delete invoice
router.delete('/:id', (req, res) => {
    try {
        const db = getDb();
        const invoice = db.prepare('SELECT * FROM invoices WHERE id = ?').get(req.params.id);
        if (!invoice) return res.status(404).json({ error: 'Invoice not found' });

        db.prepare('DELETE FROM payments WHERE invoiceId = ?').run(req.params.id);
        db.prepare('DELETE FROM invoice_lines WHERE invoiceId = ?').run(req.params.id);
        db.prepare('DELETE FROM invoices WHERE id = ?').run(req.params.id);

        res.json({ success: true, message: 'Invoice deleted' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});


// GET /api/invoices/:id - Get invoice details with line items and payments
router.get('/:id', (req, res) => {
    try {
        const db = getDb();
        const invoice = db.prepare('SELECT * FROM invoices WHERE id = ?').get(req.params.id);

        if (!invoice) {
            return res.status(404).json({ error: 'Invoice not found' });
        }

        const lines = db.prepare('SELECT * FROM invoice_lines WHERE invoiceId = ?').all(req.params.id);
        const payments = db.prepare('SELECT * FROM payments WHERE invoiceId = ? ORDER BY paymentDate DESC').all(req.params.id);

        const now = new Date().toISOString().split('T')[0];

        res.json({
            ...invoice,
            isArchived: !!invoice.isArchived,
            isOverdue: invoice.status !== 'PAID' && invoice.dueDate < now,
            currencySymbol: CURRENCY_SYMBOLS[invoice.currency] || invoice.currency,
            lines,
            payments,
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/invoices/:id/payments - Add payment
router.post('/:id/payments', (req, res) => {
    try {
        const db = getDb();
        const invoice = db.prepare('SELECT * FROM invoices WHERE id = ?').get(req.params.id);

        if (!invoice) {
            return res.status(404).json({ error: 'Invoice not found' });
        }

        const { amount } = req.body;
        const paymentAmount = parseFloat(amount);

        if (!paymentAmount || paymentAmount <= 0) {
            return res.status(400).json({ error: 'Payment amount must be greater than 0' });
        }

        if (paymentAmount > invoice.balanceDue) {
            return res.status(400).json({ error: `Payment amount cannot exceed balance due (${invoice.balanceDue.toFixed(2)})` });
        }

        const paymentId = uuidv4();
        const paymentDate = req.body.paymentDate || new Date().toISOString().split('T')[0];

        // Insert payment
        db.prepare('INSERT INTO payments (id, invoiceId, amount, paymentDate) VALUES (?, ?, ?, ?)')
            .run(paymentId, req.params.id, paymentAmount, paymentDate);

        // Update invoice
        const newAmountPaid = invoice.amountPaid + paymentAmount;
        const newBalanceDue = invoice.total - newAmountPaid;
        const newStatus = newBalanceDue <= 0 ? 'PAID' : invoice.status;

        db.prepare('UPDATE invoices SET amountPaid = ?, balanceDue = ?, status = ? WHERE id = ?')
            .run(newAmountPaid, newBalanceDue, newStatus, req.params.id);

        const updatedInvoice = db.prepare('SELECT * FROM invoices WHERE id = ?').get(req.params.id);
        const lines = db.prepare('SELECT * FROM invoice_lines WHERE invoiceId = ?').all(req.params.id);
        const payments = db.prepare('SELECT * FROM payments WHERE invoiceId = ? ORDER BY paymentDate DESC').all(req.params.id);
        const now = new Date().toISOString().split('T')[0];

        res.status(201).json({
            ...updatedInvoice,
            isArchived: !!updatedInvoice.isArchived,
            isOverdue: updatedInvoice.status !== 'PAID' && updatedInvoice.dueDate < now,
            currencySymbol: CURRENCY_SYMBOLS[updatedInvoice.currency] || updatedInvoice.currency,
            lines,
            payments,
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/invoices/archive - Archive invoices
router.post('/archive', (req, res) => {
    try {
        const db = getDb();
        const { invoiceIds } = req.body;

        if (!invoiceIds || !Array.isArray(invoiceIds) || invoiceIds.length === 0) {
            return res.status(400).json({ error: 'invoiceIds array is required' });
        }

        const stmt = db.prepare('UPDATE invoices SET isArchived = 1 WHERE id = ?');
        const transaction = db.transaction((ids) => {
            for (const id of ids) {
                stmt.run(id);
            }
        });
        transaction(invoiceIds);

        res.json({ success: true, message: `${invoiceIds.length} invoice(s) archived` });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/invoices/restore - Restore invoices
router.post('/restore', (req, res) => {
    try {
        const db = getDb();
        const { invoiceIds } = req.body;

        if (!invoiceIds || !Array.isArray(invoiceIds) || invoiceIds.length === 0) {
            return res.status(400).json({ error: 'invoiceIds array is required' });
        }

        const stmt = db.prepare('UPDATE invoices SET isArchived = 0 WHERE id = ?');
        const transaction = db.transaction((ids) => {
            for (const id of ids) {
                stmt.run(id);
            }
        });
        transaction(invoiceIds);

        res.json({ success: true, message: `${invoiceIds.length} invoice(s) restored` });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /api/invoices/:id/pdf - Generate PDF
router.get('/:id/pdf', (req, res) => {
    try {
        const db = getDb();
        const invoice = db.prepare('SELECT * FROM invoices WHERE id = ?').get(req.params.id);

        if (!invoice) {
            return res.status(404).json({ error: 'Invoice not found' });
        }

        const lines = db.prepare('SELECT * FROM invoice_lines WHERE invoiceId = ?').all(req.params.id);
        const payments = db.prepare('SELECT * FROM payments WHERE invoiceId = ? ORDER BY paymentDate DESC').all(req.params.id);
        const symbol = CURRENCY_SYMBOLS[invoice.currency] || invoice.currency;

        const doc = new PDFDocument({ margin: 50 });

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename=${invoice.invoiceNumber}.pdf`);
        doc.pipe(res);

        // Header
        // Professional Styles
        const brandColor = '#6366F1';
        const textColor = '#1E293B';
        const textLight = '#64748B';

        doc.fillColor(brandColor).fontSize(28).font('Helvetica-Bold').text('INVOICE', 50, 50, { align: 'right' });

        doc.fillColor(textLight).fontSize(10).font('Helvetica').text('Invoice ID', 50, 50, { align: 'left' });
        doc.fillColor(textColor).fontSize(14).font('Helvetica-Bold').text(invoice.invoiceNumber, 50, 65);

        doc.moveDown(2);

        // Header Border
        doc.rect(50, 110, 495, 2).fill(brandColor);

        // Client Info
        doc.moveDown(2);
        const startY = doc.y;
        doc.fillColor(textLight).fontSize(10).font('Helvetica-Bold').text('BILL TO', 50, startY);
        doc.fillColor(textColor).fontSize(14).font('Helvetica-Bold').text(invoice.customerName, 50, startY + 15);

        // Meta Info
        doc.fillColor(textLight).fontSize(10).font('Helvetica-Bold').text('ISSUE DATE', 350, startY);
        doc.fillColor(textColor).fontSize(10).font('Helvetica').text(invoice.issueDate, 450, startY);

        doc.fillColor(textLight).fontSize(10).font('Helvetica-Bold').text('DUE DATE', 350, startY + 15);
        doc.fillColor(textColor).fontSize(10).font('Helvetica').text(invoice.dueDate, 450, startY + 15);

        doc.fillColor(textLight).fontSize(10).font('Helvetica-Bold').text('STATUS', 350, startY + 30);
        doc.fillColor(invoice.status === 'PAID' ? '#10B981' : '#F59E0B').fontSize(10).font('Helvetica-Bold').text(invoice.status, 450, startY + 30);

        doc.moveDown(4);

        // Table Header
        const tableTop = doc.y;
        doc.rect(50, tableTop - 5, 495, 25).fill('#F8FAFC');
        doc.fillColor(textLight).fontSize(10).font('Helvetica-Bold');
        doc.text('DESCRIPTION', 60, tableTop);
        doc.text('QTY', 300, tableTop, { width: 50, align: 'right' });
        doc.text('PRICE', 360, tableTop, { width: 80, align: 'right' });
        doc.text('TOTAL', 450, tableTop, { width: 85, align: 'right' });

        // Table Rows
        let y = tableTop + 30;
        doc.fillColor(textColor).font('Helvetica');
        for (const line of lines) {
            if (y > 700) { doc.addPage(); y = 50; }
            doc.text(line.description, 60, y, { width: 230 });
            doc.text(line.quantity.toString(), 300, y, { width: 50, align: 'right' });
            doc.text(`${symbol}${line.unitPrice.toFixed(2)}`, 360, y, { width: 80, align: 'right' });
            doc.text(`${symbol}${line.lineTotal.toFixed(2)}`, 450, y, { width: 85, align: 'right' });

            // Subtle dotted line
            doc.lineWidth(0.5).dash(2, { space: 2 }).moveTo(50, y + 15).lineTo(545, y + 15).stroke().undash();
            y += 25;
        }

        // Summary Section
        doc.moveDown(2);
        y = doc.y;
        if (y > 650) { doc.addPage(); y = 50; }

        const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);

        const sumLine = (label, val, isBold = false, color = textColor) => {
            doc.fillColor(textLight).fontSize(10).font('Helvetica').text(label, 350, y, { width: 100, align: 'right' });
            doc.fillColor(color).fontSize(10).font(isBold ? 'Helvetica-Bold' : 'Helvetica').text(`${symbol}${val.toFixed(2)}`, 450, y, { width: 85, align: 'right' });
            y += 18;
        };

        sumLine('Subtotal', subtotal);
        if (invoice.taxRate > 0) sumLine(`Tax (${invoice.taxRate}%)`, invoice.taxAmount);

        y += 5;
        doc.lineWidth(1).fillColor(brandColor).moveTo(350, y).lineTo(545, y).stroke();
        y += 10;

        sumLine('Total', invoice.total, true);
        sumLine('Amount Paid', invoice.amountPaid, false, '#10B981');

        y += 5;
        doc.rect(350, y, 195, 30).fill(brandColor);
        doc.fillColor('#FFFFFF').fontSize(12).font('Helvetica-Bold').text('BALANCE DUE', 360, y + 10);
        doc.text(`${symbol}${invoice.balanceDue.toFixed(2)}`, 450, y + 10, { width: 85, align: 'right' });

        // Footer
        doc.fillColor(textLight).fontSize(8).font('Helvetica').text('Generated by InvoiceApp Premium Workspace • Thank you for your business!', 0, 750, { align: 'center', width: 595 });

        doc.end();
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;

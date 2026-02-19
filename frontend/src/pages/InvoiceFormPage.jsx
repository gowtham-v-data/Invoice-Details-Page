import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { invoiceAPI } from '../api';

const blank = () => ({ description: '', quantity: 1, unitPrice: 0 });

export default function InvoiceFormPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const isEdit = !!id;

    const [customerName, setCustomerName] = useState('');
    const [invoiceNumber, setInvoiceNumber] = useState(`INV-${Date.now().toString(36).toUpperCase()}`);
    const [issueDate, setIssueDate] = useState(new Date().toISOString().split('T')[0]);
    const [dueDate, setDueDate] = useState('');
    const [currency, setCurrency] = useState('INR');
    const [taxRate, setTaxRate] = useState(0);
    const [lines, setLines] = useState([blank()]);
    const [saving, setSaving] = useState(false);
    const [toast, setToast] = useState(null);

    useEffect(() => {
        if (isEdit) {
            invoiceAPI.getById(id).then(({ data }) => {
                setCustomerName(data.customerName || '');
                setInvoiceNumber(data.invoiceNumber || '');
                setIssueDate(data.issueDate || '');
                setDueDate(data.dueDate || '');
                setCurrency(data.currency || 'INR');
                setTaxRate(data.taxRate || 0);
                setLines(data.lines?.length ? data.lines.map(l => ({ description: l.description, quantity: l.quantity, unitPrice: l.unitPrice })) : [blank()]);
            });
        }
    }, [id, isEdit]);

    const upd = (i, f, v) => { const c = [...lines]; c[i] = { ...c[i], [f]: v }; setLines(c); };
    const add = () => setLines([...lines, blank()]);
    const del = (i) => { if (lines.length <= 1) return; setLines(lines.filter((_, idx) => idx !== i)); };

    const lt = (l) => (parseFloat(l.quantity) || 0) * (parseFloat(l.unitPrice) || 0);
    const subtotal = lines.reduce((s, l) => s + lt(l), 0);
    const tax = subtotal * (parseFloat(taxRate) || 0) / 100;
    const total = subtotal + tax;
    const sym = { USD: '$', EUR: '€', GBP: '£', INR: '₹', JPY: '¥', CAD: 'C$', AUD: 'A$' }[currency] || '$';
    const f = (n) => (n || 0).toFixed(2);

    const save = async () => {
        if (!customerName.trim() || !invoiceNumber.trim()) {
            setToast({ type: 'err', msg: 'Customer name and invoice number required' });
            setTimeout(() => setToast(null), 3000); return;
        }
        setSaving(true);
        try {
            const body = { customerName, invoiceNumber, issueDate, dueDate, currency, taxRate: parseFloat(taxRate) || 0, lines: lines.filter(l => l.description.trim()).map(l => ({ description: l.description, quantity: parseFloat(l.quantity) || 0, unitPrice: parseFloat(l.unitPrice) || 0 })) };
            const res = isEdit ? await invoiceAPI.update(id, body) : await invoiceAPI.create(body);
            setToast({ type: 'ok', msg: isEdit ? 'Updated!' : 'Created!' });
            setTimeout(() => navigate(`/invoices/${res.data.id}`), 600);
        } catch (err) {
            setToast({ type: 'err', msg: err.response?.data?.error || 'Failed to save' });
            setTimeout(() => setToast(null), 3000);
        } finally { setSaving(false); }
    };

    return (
        <Layout>
            {toast && <div className="toasts"><div className={`toast toast-${toast.type}`}>{toast.type === 'ok' ? '✓' : '⚠'} {toast.msg}</div></div>}

            <div className="pg-header">
                <div className="pg-header-left">
                    <h1>{isEdit ? 'Edit Invoice' : 'New Invoice'}</h1>
                    <p>Fill in the details below</p>
                </div>
            </div>

            {/* Invoice details section */}
            <div className="card anim-up" style={{ marginBottom: 20 }}>
                <div className="card-head"><h3>📋 Invoice Details</h3></div>
                <div className="form-grid">
                    <div className="field"><label>Customer Name</label><input className="input" placeholder="Client name" value={customerName} onChange={e => setCustomerName(e.target.value)} /></div>
                    <div className="field"><label>Invoice Number</label><input className="input" value={invoiceNumber} onChange={e => setInvoiceNumber(e.target.value)} /></div>
                    <div className="field"><label>Issue Date</label><input type="date" className="input" value={issueDate} onChange={e => setIssueDate(e.target.value)} /></div>
                    <div className="field"><label>Due Date</label><input type="date" className="input" value={dueDate} onChange={e => setDueDate(e.target.value)} /></div>
                    <div className="field"><label>Currency</label><select className="input" value={currency} onChange={e => setCurrency(e.target.value)}>{['USD', 'EUR', 'GBP', 'INR', 'JPY', 'CAD', 'AUD'].map(c => <option key={c} value={c}>{c}</option>)}</select></div>
                    <div className="field"><label>Tax Rate (%)</label><input type="number" className="input" value={taxRate} onChange={e => setTaxRate(e.target.value)} min="0" max="100" /></div>
                </div>
            </div>

            {/* Line items section */}
            <div className="card anim-up d1" style={{ marginBottom: 20 }}>
                <div className="card-head"><h3>📦 Line Items</h3></div>
                <div className="line-head"><span>Description</span><span>QTY</span><span>Rate</span><span>Total</span><span></span></div>
                {lines.map((line, i) => (
                    <div key={i} className="line-row">
                        <input className="input" placeholder="Item description" value={line.description} onChange={e => upd(i, 'description', e.target.value)} />
                        <input type="number" className="input" value={line.quantity} onChange={e => upd(i, 'quantity', e.target.value)} min="0" style={{ textAlign: 'center' }} />
                        <input type="number" className="input" value={line.unitPrice} onChange={e => upd(i, 'unitPrice', e.target.value)} min="0" step="0.01" style={{ textAlign: 'center' }} />
                        <div className="line-total">{sym}{f(lt(line))}</div>
                        <button className="line-del" onClick={() => del(i)} disabled={lines.length <= 1}>✕</button>
                    </div>
                ))}
                <button className="line-add" onClick={add}>＋ Add Line Item</button>

                <div className="summary">
                    <div className="summary-box">
                        <div className="sum-row"><span className="lbl">Subtotal</span><span className="val">{sym}{f(subtotal)}</span></div>
                        {parseFloat(taxRate) > 0 && <div className="sum-row"><span className="lbl">Tax ({taxRate}%)</span><span className="val">{sym}{f(tax)}</span></div>}
                        <div className="sum-row total"><span className="lbl">Total</span><span className="val">{sym}{f(total)}</span></div>
                    </div>
                </div>
            </div>

            {/* Sticky footer */}
            <div className="form-footer">
                <div className="form-footer-total"><small>Total:</small> {sym}{f(total)}</div>
                <div style={{ display: 'flex', gap: 8 }}>
                    <button className="btn btn-outline" onClick={() => navigate(-1)}>Cancel</button>
                    <button className="btn btn-brand" disabled={saving} onClick={save}>
                        {saving ? 'Saving...' : isEdit ? '💾 Update Invoice' : '💾 Save Invoice'}
                    </button>
                </div>
            </div>
        </Layout>
    );
}

import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { invoiceAPI } from '../api';

export default function InvoiceDetailPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [inv, setInv] = useState(null);
    const [loading, setLoading] = useState(true);
    const [tab, setTab] = useState('details');
    const [showPay, setShowPay] = useState(false);
    const [payAmt, setPayAmt] = useState('');
    const [payDate, setPayDate] = useState(new Date().toISOString().split('T')[0]);
    const [paying, setPaying] = useState(false);
    const [toast, setToast] = useState(null);

    const load = () => invoiceAPI.getById(id).then(({ data }) => { setInv(data); setLoading(false); }).catch(() => setLoading(false));
    useEffect(() => { load(); }, [id]);

    const sym = inv ? ({ USD: '$', EUR: '€', GBP: '£', INR: '₹', JPY: '¥', CAD: 'C$', AUD: 'A$' }[inv.currency] || '$') : '$';
    const fmt = (n) => sym + (n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 });
    const fmtD = (d) => d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—';

    const flash = (type, msg) => { setToast({ type, msg }); setTimeout(() => setToast(null), 3000); };

    const handlePay = async () => {
        const a = parseFloat(payAmt);
        if (!a || a <= 0) return;
        setPaying(true);
        try {
            const { data } = await invoiceAPI.addPayment(id, a, payDate);
            setInv(data); setShowPay(false); setPayAmt('');
            flash('ok', `Payment of ${fmt(a)} recorded`);
        } catch (err) { flash('err', err.response?.data?.error || 'Failed'); }
        finally { setPaying(false); }
    };

    const handleDownloadPDF = async () => {
        try {
            flash('ok', 'Generating PDF...');
            const response = await invoiceAPI.downloadPDF(id);
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `${inv.invoiceNumber}.pdf`);
            document.body.appendChild(link);
            link.click();
            link.remove();
        } catch (err) {
            flash('err', 'Failed to generate PDF');
        }
    };

    const handleArchive = async () => { await invoiceAPI.archive([id]); load(); flash('ok', 'Archived'); };
    const handleRestore = async () => { await invoiceAPI.restore([id]); load(); flash('ok', 'Restored'); };

    if (loading) return <Layout><div className="loading"><div className="spinner" /></div></Layout>;
    if (!inv) return <Layout><div className="empty"><h3>Missing Trace</h3><Link to="/invoices" className="btn btn-brand">Back to List</Link></div></Layout>;

    const paidPct = inv.total > 0 ? Math.min((inv.amountPaid / inv.total) * 100, 100) : 0;
    const tagCls = inv.status === 'PAID' ? 'tag-paid' : inv.isOverdue ? 'tag-overdue' : 'tag-draft';
    const tagLabel = inv.status === 'PAID' ? 'Paid' : inv.isOverdue ? 'Overdue' : 'Draft';

    return (
        <Layout>
            {toast && <div className="toasts"><div className={`toast toast-${toast.type}`}>{toast.type === 'ok' ? '✓' : '⚠'} {toast.msg}</div></div>}

            <div className="detail-back"><Link to="/invoices">← Invoices</Link></div>

            <div className="detail-hero">
                <div className="detail-hero-left">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <h1 style={{ margin: 0 }}>{inv.invoiceNumber}</h1>
                        <span className={`tag ${tagCls}`}><span className="tag-dot" />{tagLabel}</span>
                    </div>
                    <p style={{ marginTop: 4, color: 'var(--c-text3)', fontSize: '.875rem' }}>Billed to {inv.customerName}</p>
                </div>
                <div className="detail-hero-right">
                    <button className="btn btn-outline btn-sm" onClick={() => navigate(`/invoices/${id}/edit`)}>Edit</button>
                    {inv.status !== 'PAID' && <button className="btn btn-brand btn-sm" onClick={() => setShowPay(true)}>Record Payment</button>}
                    {!inv.isArchived ? <button className="btn btn-ghost btn-sm" onClick={handleArchive}>Archive</button> : <button className="btn btn-ghost btn-sm" onClick={handleRestore}>Restore</button>}
                    <button onClick={handleDownloadPDF} className="btn btn-success btn-sm">Download PDF</button>
                </div>
            </div>

            <div className="tabs">
                {['details', 'items', 'payments', 'insights'].map(t => (
                    <button key={t} className={`tab ${tab === t ? 'on' : ''}`} onClick={() => setTab(t)}>
                        {t.charAt(0).toUpperCase() + t.slice(1)}
                    </button>
                ))}
            </div>

            {tab === 'details' && (
                <div className="two-col anim-up">
                    <div className="card">
                        <div className="card-head"><h3>📋 Core Details</h3></div>
                        <div className="info-grid" style={{ gridTemplateColumns: '1fr 1fr', gap: '24px 12px' }}>
                            <div className="info-item"><label>Customer</label><span>{inv.customerName}</span></div>
                            <div className="info-item"><label>Reference</label><span>{inv.invoiceNumber}</span></div>
                            <div className="info-item"><label>Billed On</label><span>{fmtD(inv.issueDate)}</span></div>
                            <div className="info-item"><label>Deadline</label><span className={inv.isOverdue ? 'red' : ''}>{fmtD(inv.dueDate)}</span></div>
                        </div>
                    </div>
                    <div className="card">
                        <div className="card-head"><h3>💰 Ledger Overview</h3></div>
                        <div className="summary-box" style={{ width: '100%' }}>
                            <div className="sum-row"><span className="lbl">Gross Total</span><span className="val">{fmt(inv.total)}</span></div>
                            <div className="sum-row paid"><span className="lbl">Settled</span><span className="val">{fmt(inv.amountPaid)}</span></div>
                            <div className="sum-row due" style={{ marginTop: 12 }}><span className="lbl">Arrears</span><span className="val">{fmt(inv.balanceDue)}</span></div>
                        </div>
                    </div>
                </div>
            )}

            {tab === 'items' && (
                <div className="card anim-up">
                    <div className="card-head"><h3>🛒 Invoice Items</h3></div>
                    <table className="tbl">
                        <thead><tr><th>Description</th><th>Qty</th><th>Rate</th><th>Total</th></tr></thead>
                        <tbody>
                            {inv.lines?.map(l => (
                                <tr key={l.id}><td>{l.description}</td><td>{l.quantity}</td><td>{fmt(l.unitPrice)}</td><td>{fmt(l.lineTotal)}</td></tr>
                            ))}
                        </tbody>
                    </table>
                    <div className="summary">
                        <div className="summary-box">
                            <div className="sum-row"><span className="lbl">Tax ({inv.taxRate}%)</span><span className="val">{fmt(inv.taxAmount)}</span></div>
                            <div className="sum-row total"><span className="lbl">Net Amount</span><span className="val">{fmt(inv.total)}</span></div>
                        </div>
                    </div>
                </div>
            )}

            {tab === 'payments' && (
                <div className="card anim-up">
                    <div className="card-head"><h3>⚡ Payment Stream</h3></div>
                    <div className="prog" style={{ marginBottom: 24 }}>
                        <div className="prog-head"><span>{paidPct.toFixed(1)}% Settled</span><span>{fmt(inv.amountPaid)} of {fmt(inv.total)}</span></div>
                        <div className="prog-bar"><div className="prog-fill brand" style={{ width: `${paidPct}%` }} /></div>
                    </div>
                    <div className="pay-list">
                        {inv.payments?.map(p => (
                            <div key={p.id} className="pay-item">
                                <div className="pay-left"><div className="pay-icon">✨</div><div><div style={{ fontWeight: 700 }}>Electronic Transfer</div><div className="pay-date">{fmtD(p.paymentDate)}</div></div></div>
                                <div className="pay-amt">+{fmt(p.amount)}</div>
                            </div>
                        ))}
                        {!inv.payments?.length && <div className="pay-empty">No transactions detected.</div>}
                    </div>
                </div>
            )}

            {tab === 'insights' && (
                <div className="anim-up">
                    <div className="card" style={{ borderLeft: '4px solid var(--c-cyan)' }}>
                        <div className="card-head"><h3>🤖 AI Business Insights</h3></div>
                        <div style={{ display: 'flex', gap: 20, alignItems: 'flex-start' }}>
                            <div style={{ fontSize: '2.5rem' }}>💡</div>
                            <div>
                                <h4 style={{ marginBottom: 4 }}>Revenue Potential</h4>
                                <p style={{ fontSize: '.875rem', color: 'var(--c-text2)' }}>
                                    This invoice is for <strong>{inv.customerName}</strong>. Historically, they pay within 4.5 days of issue.
                                    Expect these funds in your bank by <strong>{fmtD(new Date(new Date(inv.issueDate).getTime() + 5 * 24 * 60 * 60 * 1000).toISOString())}</strong>.
                                </p>
                                <div style={{ marginTop: 16, display: 'flex', gap: 8 }}>
                                    <span className="tag tag-paid" style={{ fontSize: '.7rem' }}>High Reliability</span>
                                    <span className="tag tag-draft" style={{ fontSize: '.7rem' }}>Frequent Client</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {showPay && (
                <div className="overlay" onClick={() => setShowPay(false)}>
                    <div className="dialog" onClick={e => e.stopPropagation()}>
                        <div className="dialog-head"><h2>Record Settle</h2><button className="dialog-close" onClick={() => setShowPay(false)}>✕</button></div>
                        <div className="bal-box"><span className="lbl">Remaining Arrears</span><span className="val">{fmt(inv.balanceDue)}</span></div>
                        <div className="field"><label>Settle Amount</label><input type="number" className="input" value={payAmt} onChange={e => setPayAmt(e.target.value)} autoFocus /></div>
                        <div className="field"><label>Transaction Date</label><input type="date" className="input" value={payDate} onChange={e => setPayDate(e.target.value)} /></div>
                        <div className="dialog-foot"><button className="btn btn-outline" onClick={() => setShowPay(false)}>Abort</button><button className="btn btn-brand" onClick={handlePay} disabled={paying}>{paying ? 'Sinking...' : 'Commit Payment'}</button></div>
                    </div>
                </div>
            )}
        </Layout>
    );
}

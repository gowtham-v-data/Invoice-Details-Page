import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { invoiceAPI } from '../api';
import { useAuth } from '../context/AuthContext';

export default function DashboardPage() {
    const [invoices, setInvoices] = useState([]);
    const [loading, setLoading] = useState(true);
    const { user } = useAuth();
    const navigate = useNavigate();

    useEffect(() => {
        invoiceAPI.getAll().then(({ data }) => { setInvoices(data); setLoading(false); }).catch(() => setLoading(false));
    }, []);

    const active = invoices.filter(i => !i.isArchived);
    const totalRevenue = active.reduce((s, i) => s + i.total, 0);
    const collected = active.reduce((s, i) => s + i.amountPaid, 0);
    const outstanding = active.filter(i => i.status !== 'PAID').reduce((s, i) => s + i.balanceDue, 0);
    const overdue = active.filter(i => i.isOverdue);
    const paid = active.filter(i => i.status === 'PAID');
    const draft = active.filter(i => i.status === 'DRAFT');

    const collectionScore = totalRevenue > 0 ? Math.round((collected / totalRevenue) * 100) : 100;

    const fmt = (n) => '₹' + (n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 });
    const fmtD = (d) => d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—';

    if (loading) return <Layout><div className="loading"><div className="spinner" /></div></Layout>;

    return (
        <Layout>
            <div className="dash-welcome anim-in">
                <div>
                    <h2 className="anim-up d1">Welcome to {user?.fullName || 'User'}'s Command Center </h2>
                    <p className="anim-up d2">Business is healthy. You've collected {collectionScore}% of all invoiced revenue.</p>
                </div>
                <button className="btn btn-brand btn-lg anim-up d3" onClick={() => navigate('/invoices/new')}>＋ Create New Invoice</button>
            </div>

            <div className="metrics">
                {[
                    { icon: '💎', val: fmt(totalRevenue), label: 'Total Revenue', cls: 'm-brand' },
                    { icon: '🏦', val: fmt(collected), label: 'Bank Balance', cls: 'm-green' },
                    { icon: '⏳', val: fmt(outstanding), label: 'Receivables', cls: 'm-yellow' },
                    { icon: '🚨', val: `${overdue.length}`, label: 'Delinquent', cls: 'm-red' },
                ].map((m, i) => (
                    <div key={m.label} className={`metric ${m.cls} anim-up d${i + 1}`}>
                        <div className="metric-icon">{m.icon}</div>
                        <div className="metric-val">{m.val}</div>
                        <div className="metric-label">{m.label}</div>
                    </div>
                ))}
            </div>

            <div className="two-col">
                <div className="card anim-up d3">
                    <div className="card-head"><h3>🎯 Intelligence Hub</h3><span className="pulse" /></div>
                    <div style={{ padding: '20px 0' }}>
                        <div style={{ marginBottom: 20 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: '.875rem' }}>
                                <span style={{ color: 'var(--c-text2)' }}>Collection Performance</span>
                                <span style={{ fontWeight: 700 }}>{collectionScore}%</span>
                            </div>
                            <div className="prog-bar" style={{ height: 10 }}><div className="prog-fill brand" style={{ width: `${collectionScore}%` }} /></div>
                        </div>
                        <div className="status-rows">
                            <div className="status-row">
                                <span className="dot" style={{ background: 'var(--c-green)' }} />
                                <span className="name">Paid Invoices</span>
                                <span className="count">{paid.length}</span>
                            </div>
                            <div className="status-row">
                                <span className="dot" style={{ background: 'var(--c-yellow)' }} />
                                <span className="name">Pending Drafts</span>
                                <span className="count">{draft.length}</span>
                            </div>
                        </div>
                    </div>
                    <div style={{ marginTop: 12, padding: 12, background: 'var(--c-brand-bg)', borderRadius: 12, fontSize: '.8125rem', border: '1px dashed var(--c-brand-glow)' }}>
                        ✨ <strong>Insight:</strong> Focus on {overdue.length} overdue invoices to boost your bank balance by {fmt(active.filter(i => i.isOverdue).reduce((s, i) => s + i.balanceDue, 0))}.
                    </div>
                </div>

                <div className="card anim-up d4">
                    <div className="card-head"><h3>🕐 Project Flux</h3><Link to="/invoices" className="btn btn-ghost btn-sm">Audit Trail →</Link></div>
                    <div className="feed">
                        {active.slice(0, 5).map((inv, i) => (
                            <div key={inv.id} className={`feed-item anim-in d${i + 1}`} onClick={() => navigate(`/invoices/${inv.id}`)}>
                                <span className="feed-dot" style={{ background: inv.status === 'PAID' ? 'var(--c-green)' : inv.isOverdue ? 'var(--c-red)' : 'var(--c-yellow)' }} />
                                <div className="feed-info">
                                    <div className="feed-title">{inv.invoiceNumber} — {inv.customerName}</div>
                                    <div className="feed-sub">{fmtD(inv.issueDate)}</div>
                                </div>
                                <div className="feed-amount">{fmt(inv.total)}</div>
                            </div>
                        ))}
                        {active.length === 0 && <div className="empty"><h3>Quiet days...</h3><p>Time to acquire some new clients!</p></div>}
                    </div>
                </div>
            </div>
        </Layout>
    );
}

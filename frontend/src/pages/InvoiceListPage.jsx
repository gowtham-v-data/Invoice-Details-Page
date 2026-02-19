import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { invoiceAPI } from '../api';

export default function InvoiceListPage() {
    const [invoices, setInvoices] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('ALL');
    const [search, setSearch] = useState('');
    const navigate = useNavigate();

    useEffect(() => {
        invoiceAPI.getAll().then(({ data }) => { setInvoices(data); setLoading(false); }).catch(() => setLoading(false));
    }, []);

    const fmt = (n, sym = '₹') => sym + (n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 });
    const fmtD = (d) => d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—';

    const filtered = invoices.filter(i => {
        if (filter === 'PAID') return i.status === 'PAID';
        if (filter === 'DRAFT') return i.status === 'DRAFT' && !i.isOverdue;
        if (filter === 'OVERDUE') return i.isOverdue;
        if (filter === 'ARCHIVED') return i.isArchived;
        return !i.isArchived;
    }).filter(i => !search || i.customerName.toLowerCase().includes(search.toLowerCase()) || i.invoiceNumber.toLowerCase().includes(search.toLowerCase()));

    const getTag = (i) => i.status === 'PAID' ? ['Paid', 'tag-paid'] : i.isOverdue ? ['Overdue', 'tag-overdue'] : i.isArchived ? ['Archived', 'tag-archived'] : ['Draft', 'tag-draft'];

    if (loading) return <Layout><div className="loading"><div className="spinner" /></div></Layout>;

    return (
        <Layout>
            <div className="pg-header anim-in">
                <div className="pg-header-left">
                    <h1 className="anim-up d1">Invoices</h1>
                    <p className="anim-up d2">{filtered.length} invoice{filtered.length !== 1 ? 's' : ''} in this view</p>
                </div>
                <div className="pg-header-right">
                    <button className="btn btn-brand anim-up d3" onClick={() => navigate('/invoices/new')}>＋ Create Invoice</button>
                </div>
            </div>

            <div className="search-wrap anim-up d2">
                <span className="icon">🔍</span>
                <input type="text" placeholder="Search by client or invoice number..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>

            <div className="filters anim-up d3">
                {['ALL', 'DRAFT', 'PAID', 'OVERDUE', 'ARCHIVED'].map(f => (
                    <button key={f} className={`filt ${filter === f ? 'on' : ''}`} onClick={() => setFilter(f)}>
                        {f.charAt(0) + f.slice(1).toLowerCase()}
                    </button>
                ))}
            </div>

            {filtered.length === 0 ? (
                <div className="empty anim-up d4"><span className="empty-icon">📭</span><h3>No invoices found</h3><p>Try a different filter or create a new invoice</p></div>
            ) : (
                <div className="inv-grid">
                    {filtered.map((inv, idx) => {
                        const [tagLabel, tagCls] = getTag(inv);
                        return (
                            <div key={inv.id} className={`inv-card anim-up d${(idx % 4) + 1}`} onClick={() => navigate(`/invoices/${inv.id}`)}>
                                <div className="inv-card-top">
                                    <span className="inv-card-id">{inv.invoiceNumber}</span>
                                    <span className={`tag ${tagCls}`}><span className="tag-dot" />{tagLabel}</span>
                                </div>
                                <div className="inv-card-mid">
                                    <span className="inv-card-client">{inv.customerName}</span>
                                    <span className="inv-card-amt">{fmt(inv.total, inv.currencySymbol)}</span>
                                </div>
                                <div className="inv-card-bot">
                                    <span>📅 {fmtD(inv.issueDate)}</span>
                                    <span>⏰ Due {fmtD(inv.dueDate)}</span>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </Layout>
    );
}

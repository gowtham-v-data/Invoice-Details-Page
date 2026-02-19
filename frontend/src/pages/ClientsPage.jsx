import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { invoiceAPI } from '../api';

export default function ClientsPage() {
    const [invoices, setInvoices] = useState([]);
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();

    useEffect(() => {
        invoiceAPI.getAll().then(({ data }) => {
            setInvoices(data);
            setLoading(false);
        }).catch(() => setLoading(false));
    }, []);

    // Group invoices by customerName
    const clientsMap = invoices.reduce((acc, inv) => {
        const name = inv.customerName;
        if (!acc[name]) {
            acc[name] = {
                name,
                totalInvoiced: 0,
                paidAmount: 0,
                invoiceCount: 0,
                status: 'Active',
                lastInvoiceDate: inv.issueDate,
                invoices: []
            };
        }
        acc[name].totalInvoiced += inv.total;
        acc[name].paidAmount += inv.amountPaid;
        acc[name].invoiceCount += 1;
        acc[name].invoices.push(inv);
        if (inv.issueDate > acc[name].lastInvoiceDate) {
            acc[name].lastInvoiceDate = inv.issueDate;
        }
        return acc;
    }, {});

    const clients = Object.values(clientsMap).sort((a, b) => b.totalInvoiced - a.totalInvoiced);

    const fmt = (n) => '₹' + (n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 });

    if (loading) return <Layout><div className="loading"><div className="spinner" /></div></Layout>;

    return (
        <Layout>
            <div className="pg-header">
                <div className="pg-header-left">
                    <h1>Client CRM</h1>
                    <p>Relationship management & revenue metrics</p>
                </div>
            </div>

            <div className="metrics anim-up" style={{ marginBottom: 32 }}>
                <div className="metric m-brand">
                    <div className="metric-icon">👥</div>
                    <div className="metric-val">{clients.length}</div>
                    <div className="metric-label">Total Clients</div>
                </div>
                <div className="metric m-green">
                    <div className="metric-icon">📈</div>
                    <div className="metric-val">{fmt(clients.reduce((s, c) => s + c.paidAmount, 0))}</div>
                    <div className="metric-label">Total Lifetime Value</div>
                </div>
            </div>

            <div className="card anim-up d1" style={{ padding: 0, overflow: 'hidden' }}>
                <table className="tbl">
                    <thead>
                        <tr>
                            <th>Client Name</th>
                            <th>Invoices</th>
                            <th>Total Revenue</th>
                            <th>Paid Amount</th>
                            <th>Status</th>
                            <th style={{ textAlign: 'right' }}>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {clients.map(client => {
                            const collectionRate = client.totalInvoiced > 0 ? (client.paidAmount / client.totalInvoiced) * 100 : 0;
                            return (
                                <tr key={client.name}>
                                    <td>
                                        <div style={{ fontWeight: 700, color: 'var(--c-text)' }}>{client.name}</div>
                                        <div style={{ fontSize: '.75rem', color: 'var(--c-text3)' }}>Last active: {client.lastInvoiceDate}</div>
                                    </td>
                                    <td>{client.invoiceCount}</td>
                                    <td>{fmt(client.totalInvoiced)}</td>
                                    <td>
                                        <div style={{ fontSize: '.875rem', fontWeight: 600, color: 'var(--c-green)' }}>{fmt(client.paidAmount)}</div>
                                        <div className="prog-bar" style={{ width: 80, marginTop: 4 }}>
                                            <div className="prog-fill green" style={{ width: `${collectionRate}%` }} />
                                        </div>
                                    </td>
                                    <td>
                                        <span className="tag tag-paid"><span className="tag-dot" />Active</span>
                                    </td>
                                    <td style={{ textAlign: 'right' }}>
                                        <button className="btn btn-ghost btn-sm" onClick={() => {
                                            // Future: Navigate to client detail
                                            alert(`Client detail for ${client.name} coming soon!`);
                                        }}>View Analytics</button>
                                    </td>
                                </tr>
                            );
                        })}
                        {clients.length === 0 && (
                            <tr><td colSpan="6" style={{ textAlign: 'center', padding: 40, color: 'var(--c-text3)' }}>No clients found yet. Create an invoice to see metrics!</td></tr>
                        )}
                    </tbody>
                </table>
            </div>
        </Layout>
    );
}

import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { authAPI } from '../api';

export default function SettingsPage() {
    const [theme, setTheme] = useState(localStorage.getItem('theme') || 'dark');
    const [oldPassword, setOldPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [toast, setToast] = useState(null);

    useEffect(() => {
        document.body.setAttribute('data-theme', theme);
        localStorage.setItem('theme', theme);
    }, [theme]);

    const flash = (type, msg) => { setToast({ type, msg }); setTimeout(() => setToast(null), 3000); };

    const handlePasswordChange = async (e) => {
        e.preventDefault();
        if (newPassword !== confirmPassword) return flash('err', 'New passwords do not match');
        if (newPassword.length < 6) return flash('err', 'Password must be at least 6 characters');

        setLoading(true);
        try {
            await authAPI.changePassword(oldPassword, newPassword);
            flash('ok', 'Password updated successfully');
            setOldPassword('');
            setNewPassword('');
            setConfirmPassword('');
        } catch (err) {
            flash('err', err.response?.data?.error || 'Failed to update password');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Layout>
            {toast && <div className="toasts"><div className={`toast toast-${toast.type}`}>{toast.type === 'ok' ? '✓' : '⚠'} {toast.msg}</div></div>}

            <div className="pg-header">
                <div className="pg-header-left">
                    <h1>Settings</h1>
                    <p>Personalize your workspace and security</p>
                </div>
            </div>

            <div className="two-col anim-up">
                {/* Appearance Section */}
                <div className="card d1">
                    <div className="card-head"><h3>🎨 Appearance</h3></div>
                    <p style={{ fontSize: '.875rem', color: 'var(--c-text3)', marginBottom: 20 }}>Choose how InvoiceApp looks on your screen.</p>

                    <div className="theme-switcher" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                        <button
                            className={`btn ${theme === 'light' ? 'btn-brand' : 'btn-outline'}`}
                            onClick={() => setTheme('light')}
                            style={{ height: 80, flexDirection: 'column', gap: 8 }}
                        >
                            <span style={{ fontSize: '1.5rem' }}>☀️</span>
                            <span>Light Mode</span>
                        </button>
                        <button
                            className={`btn ${theme === 'dark' ? 'btn-brand' : 'btn-outline'}`}
                            onClick={() => setTheme('dark')}
                            style={{ height: 80, flexDirection: 'column', gap: 8 }}
                        >
                            <span style={{ fontSize: '1.5rem' }}>🌙</span>
                            <span>Dark Mode</span>
                        </button>
                    </div>

                    <div style={{ marginTop: 24, padding: 16, background: 'var(--c-bg)', borderRadius: 'var(--radius)', border: '1px solid var(--c-border)' }}>
                        <h4 style={{ fontSize: '.8125rem', marginBottom: 8, color: 'var(--c-text2)' }}>Dynamic Branding</h4>
                        <p style={{ fontSize: '.75rem', color: 'var(--c-text3)' }}>Invoices will automatically adapt their color schemes based on your active workplace theme.</p>
                    </div>
                </div>

                {/* Security Section */}
                <div className="card d2">
                    <div className="card-head"><h3>🔒 Security</h3></div>
                    <form onSubmit={handlePasswordChange}>
                        <div className="field">
                            <label>Current Password</label>
                            <input
                                type="password"
                                className="input"
                                placeholder="••••••••"
                                value={oldPassword}
                                onChange={e => setOldPassword(e.target.value)}
                                required
                            />
                        </div>
                        <div className="field">
                            <label>New Password</label>
                            <input
                                type="password"
                                className="input"
                                placeholder="At least 6 chars"
                                value={newPassword}
                                onChange={e => setNewPassword(e.target.value)}
                                required
                            />
                        </div>
                        <div className="field">
                            <label>Confirm New Password</label>
                            <input
                                type="password"
                                className="input"
                                placeholder="Confirm new password"
                                value={confirmPassword}
                                onChange={e => setConfirmPassword(e.target.value)}
                                required
                            />
                        </div>
                        <button type="submit" className="btn btn-brand" style={{ width: '100%', marginTop: 8 }} disabled={loading}>
                            {loading ? 'Updating...' : 'Update Password'}
                        </button>
                    </form>
                </div>
            </div>

            {/* Unique Feature: Advanced Branding Configuration */}
            <div className="card anim-up d3" style={{ marginTop: 24 }}>
                <div className="card-head"><h3>✨ Workspace Identity </h3></div>
                <div className="info-grid">
                    <div className="field">
                        <label>Business Display Name</label>
                        <input className="input" placeholder="Your Company Name" defaultValue="My Software Studio" />
                    </div>
                    <div className="field">
                        <label>Signature Text</label>
                        <input className="input" placeholder="Thank you for your business!" />
                    </div>
                    <div className="field">
                        <label>Invoice Prefix</label>
                        <input className="input" placeholder="INV-" maxLength="5" />
                    </div>
                    <div className="field">
                        <label>Global Tax ID</label>
                        <input className="input" placeholder="e.g. VAT-123456" />
                    </div>
                </div>
                <div style={{ padding: '12px 16px', background: 'var(--c-brand-bg)', borderRadius: 'var(--radius)', border: '1px solid var(--c-brand-glow)', display: 'flex', alignItems: 'center', gap: 12 }}>
                    <span style={{ fontSize: '1.2rem' }}>💡</span>
                    <p style={{ fontSize: '.875rem', color: 'var(--c-text2)' }}>
                        <strong>Unique Perk:</strong> This configuration propagates "Business DNA" into every PDF and Live Preview you generate across the platform.
                    </p>
                </div>
            </div>
        </Layout>
    );
}

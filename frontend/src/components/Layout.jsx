import { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Layout({ children }) {
    const location = useLocation();
    const navigate = useNavigate();
    const { user, logout } = useAuth();
    const [theme, setTheme] = useState(localStorage.getItem('theme') || 'dark');

    useEffect(() => {
        document.body.setAttribute('data-theme', theme);
        localStorage.setItem('theme', theme);
    }, [theme]);

    const toggleTheme = () => setTheme(prev => prev === 'dark' ? 'light' : 'dark');

    const isActive = (p) => location.pathname === p || location.pathname.startsWith(p + '/');

    const links = [
        { path: '/dashboard', label: 'Dashboard' },
        { path: '/invoices', label: 'Invoices' },
        { path: '/clients', label: 'Clients' },
        { path: '/settings', label: 'Settings' },
    ];

    const handleLogout = () => { logout(); navigate('/login'); };

    return (
        <>
            <nav className="navbar">
                <div className="nav-inner">
                    <Link to="/dashboard" className="nav-logo">
                        <div className="nav-logo-icon">IV</div>
                        <span className="nav-logo-text">InvoiceApp</span>
                    </Link>

                    <div className="nav-links">
                        {links.map(l => (
                            <Link key={l.path} to={l.path} className={`nav-link ${isActive(l.path) ? 'active' : ''}`}>
                                {l.label}
                            </Link>
                        ))}
                    </div>

                    <div className="nav-spacer" />

                    <div className="nav-right">
                        <button className="btn btn-ghost btn-icon" onClick={toggleTheme} style={{ marginRight: 8, fontSize: '1.2rem' }}>
                            {theme === 'dark' ? '☀️' : '🌙'}
                        </button>
                        <div className="nav-user" onClick={() => navigate('/settings')}>
                            <div className="nav-avatar">{user?.fullName?.charAt(0) || 'U'}</div>
                            <span className="nav-user-name">{user?.fullName || 'User'}</span>
                        </div>
                        <button className="nav-logout" onClick={handleLogout}>Sign Out</button>
                    </div>
                </div>
            </nav>
            <main className="content">
                {children}
            </main>
        </>
    );
}

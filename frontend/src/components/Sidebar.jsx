import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Sidebar() {
    const location = useLocation();
    const navigate = useNavigate();
    const { user, logout } = useAuth();

    const isActive = (path) => location.pathname === path || location.pathname.startsWith(path + '/');

    const mainLinks = [
        { path: '/dashboard', icon: '📊', label: 'Dashboard' },
        { path: '/invoices', icon: '📄', label: 'Invoices' },
        { path: '/transactions', icon: '💳', label: 'Transactions' },
        { path: '/wallet', icon: '👛', label: 'My Wallet' },
        { path: '/reports', icon: '📈', label: 'Reports' },
    ];

    const prefLinks = [
        { path: '/settings', icon: '⚙️', label: 'Settings' },
        { path: '/help', icon: '❓', label: 'Help Center' },
    ];

    const handleLogout = () => { logout(); navigate('/login'); };

    return (
        <aside className="sidebar">
            <Link to="/dashboard" className="sidebar-brand">
                <div className="sidebar-logo">IV</div>
                <div className="sidebar-brand-text">
                    <h2>InvoiceApp</h2>
                    <p>Business Suite</p>
                </div>
            </Link>

            <div className="sidebar-user">
                <div className="sidebar-avatar">{user?.fullName?.charAt(0) || 'U'}</div>
                <div className="sidebar-user-info">
                    <h4>{user?.fullName || 'User'}</h4>
                    <p>@{user?.username || 'user'}</p>
                </div>
                <span className="sidebar-user-chevron">›</span>
            </div>

            <div className="sidebar-section">
                <div className="sidebar-section-label">Main Menu</div>
                <nav className="sidebar-nav">
                    {mainLinks.map(link => (
                        <Link key={link.path} to={link.path} className={`sidebar-link ${isActive(link.path) ? 'active' : ''}`}>
                            <span className="link-icon">{link.icon}</span>
                            {link.label}
                        </Link>
                    ))}
                </nav>
            </div>

            <div className="sidebar-section">
                <div className="sidebar-section-label">Preference</div>
                <nav className="sidebar-nav">
                    {prefLinks.map(link => (
                        <Link key={link.path} to={link.path} className={`sidebar-link ${isActive(link.path) ? 'active' : ''}`}>
                            <span className="link-icon">{link.icon}</span>
                            {link.label}
                        </Link>
                    ))}
                </nav>
            </div>

            <div className="sidebar-footer">
                <button className="sidebar-link" onClick={handleLogout}>
                    <span className="link-icon">🚪</span>
                    Sign Out
                </button>
            </div>
        </aside>
    );
}

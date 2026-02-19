import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authAPI } from '../api';

export default function LoginPage() {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const { login } = useAuth();
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            const { data } = await authAPI.login(username, password);
            login(data.user, data.token);
            navigate('/dashboard');
        } catch (err) {
            setError(err.response?.data?.error || 'Invalid credentials');
        } finally { setLoading(false); }
    };

    return (
        <div className="login-wrap">
            <div className="login-box anim-in">
                <div className="login-brand anim-up d1">
                    <div className="login-brand-icon">IV</div>
                    <div>
                        <h2>InvoiceApp</h2>

                    </div>
                </div>

                <div className="login-card anim-up d2">
                    <h1>Portal Access</h1>
                    <p className="sub">Securely sign in to your accounts</p>

                    {error && <div className="err anim-in">⚠ {error}</div>}

                    <form onSubmit={handleSubmit}>
                        <div className="login-input anim-up d3">
                            <label>Username</label>
                            <span className="icon">👤</span>
                            <input type="text" placeholder="Enter username" value={username} onChange={e => setUsername(e.target.value)} required autoFocus />
                        </div>
                        <div className="login-input anim-up d4">
                            <label>Password</label>
                            <span className="icon">🔒</span>
                            <input type="password" placeholder="Enter password" value={password} onChange={e => setPassword(e.target.value)} required />
                        </div>
                        <button type="submit" className="login-btn anim-up d5" disabled={loading}>
                            {loading ? <><span className="spin" /> Verifying...</> : <>Access Workspace →</>}
                        </button>
                    </form>
                </div>

                <div className="login-demo anim-up d5">
                    <span style={{ fontSize: '1.25rem' }}>🔑</span>
                    <div><strong>Quick Start</strong><span>Use <b>admin</b> / <b>admin123</b> to explore</span></div>
                </div>
            </div>
        </div>
    );
}

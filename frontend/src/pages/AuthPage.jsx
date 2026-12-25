import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight, Bus, Check, LockKeyhole, Mail, MapPin, Navigation,
  ShieldCheck, Sparkles, UserRound,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AuthPage() {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const { loginEmail } = useAuth();

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (!email || !password || (mode === 'signup' && !name)) {
      setError('Please complete all required fields.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setBusy(true);
    try {
      await loginEmail({ name: name.trim(), email: email.trim(), password, createAccount: mode === 'signup' });
      navigate('/');
    } catch (requestError) {
      setError(requestError.response?.data?.error || requestError.message || 'Sign-in could not be completed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-story">
        <div className="auth-brand">
          <div className="brand-mark"><Navigation size={20} strokeWidth={2.5} /></div>
          <div><strong>SAFAR SAATHI</strong><span>KARACHI MOBILITY INTELLIGENCE</span></div>
        </div>

        <div className="auth-story-copy">
          <span className="auth-kicker"><i />Built for Karachi</span>
          <h1>Move through the city with <em>safer insight.</em></h1>
          <p>Live hazard signals, public transport intelligence, and smarter journey planning in one shared civic network.</p>
        </div>

        <div className="auth-stats">
          <div><strong>Karachi</strong><span>City focus</span></div>
          <div><strong>Community</strong><span>Report network</span></div>
          <div><strong>Prototype</strong><span>Journey estimates</span></div>
        </div>

        <div className="route-visual" aria-hidden="true">
          <div className="route-grid" />
          <svg viewBox="0 0 620 210">
            <path className="route-shadow" d="M-20 168 C85 130, 115 195, 210 128 S340 54, 420 102 S530 170, 650 50" />
            <path className="route-line" d="M-20 168 C85 130, 115 195, 210 128 S340 54, 420 102 S530 170, 650 50" />
          </svg>
          <span className="route-stop stop-a"><MapPin size={12} /></span>
          <span className="route-stop stop-b"><Bus size={12} /></span>
          <span className="route-stop stop-c"><ShieldCheck size={12} /></span>
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <div className="auth-mobile-brand">
            <div className="brand-mark"><Navigation size={18} /></div>
            <strong>SAFAR SAATHI</strong>
          </div>
          <div className="auth-heading">
            <span>{mode === 'login' ? 'Welcome back' : 'Join Safar Saathi'}</span>
            <h2>{mode === 'login' ? 'Sign in to your city' : 'Create your citizen account'}</h2>
            <p>{mode === 'login' ? 'Access Karachi mobility intelligence.' : 'Start sharing safer journeys with the community.'}</p>
          </div>

          <form onSubmit={submit}>
            {mode === 'signup' && (
              <label className="auth-field">
                <span>Full name</span>
                <div><UserRound size={16} /><input value={name} onChange={(event) => setName(event.target.value)} placeholder="Ayaan Khan" autoComplete="name" /></div>
              </label>
            )}
            <label className="auth-field">
              <span>Email address</span>
              <div><Mail size={16} /><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" autoComplete="email" /></div>
            </label>
            <label className="auth-field">
              <span>Password</span>
              <div><LockKeyhole size={16} /><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Minimum 8 characters" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} /></div>
            </label>

            {error && <div className="auth-error"><ShieldCheck size={15} />{error}</div>}

            {mode === 'login' && <span className="forgot-link">Password reset is not configured yet.</span>}

            <button className="auth-submit" type="submit" disabled={busy}>
              {busy ? <span className="auth-spinner" /> : <>{mode === 'login' ? 'Sign in' : 'Create account'}<ArrowRight size={17} /></>}
            </button>
          </form>

          <p className="auth-switch">
            {mode === 'login' ? 'New to Safar Saathi?' : 'Already have an account?'}
            <button type="button" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(''); }}>
              {mode === 'login' ? 'Create account' : 'Sign in'}
            </button>
          </p>

          <div className="auth-trust"><span><Check size={12} />Private & secure</span><span><Check size={12} />Community reviewed</span></div>
        </div>
      </section>
    </main>
  );
}

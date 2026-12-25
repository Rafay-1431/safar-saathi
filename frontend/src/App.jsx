import { useCallback, useEffect, useMemo, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart, Bell, Bot, Bus, ChevronRight, CircleUserRound,
  LayoutDashboard, Map, Menu, Navigation, Route as RouteIcon, Settings, ShieldAlert, Siren,
  TrafficCone, UserRound, X, Zap,
} from 'lucide-react';
import Overview from './pages/Overview';
import LiveMap from './pages/LiveMap';
import PublicTransport from './pages/PublicTransport';
import JourneyPlanner from './pages/JourneyPlanner';
import AnalyticsPage from './pages/AnalyticsPage';
import HazardModal from './components/HazardModal';
import AuthPage from './pages/AuthPage';
import { useAuth } from './context/AuthContext';
import AssistantPage from './pages/AssistantPage';
import ProfilePage from './pages/ProfilePage';
import ReportPage from './pages/ReportPage';
import JourneysPage from './pages/JourneysPage';
import { isMockMode, socket } from './services/api';
import { createHazard, getApiHealth, resetRushHourSimulation, startRushHourSimulation } from './services/mobility';

const navItems = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/map', label: 'Live Map', icon: Map },
  { to: '/planner', label: 'Journey Planner', icon: Navigation },
  { to: '/transport', label: 'Public Transport', icon: Bus },
  { to: '/report', label: 'Report Hazard', icon: ShieldAlert },
  { to: '/analytics', label: 'Analytics', icon: BarChart },
  { to: '/journeys', label: 'My Journeys', icon: RouteIcon },
  { to: '/assistant', label: 'AI Assistant', icon: Bot },
];

const mobileNav = [
  { to: '/', label: 'Home', icon: LayoutDashboard },
  { to: '/map', label: 'Map', icon: Map },
  { to: '/analytics', label: 'Insights', icon: BarChart },
  { to: '/profile', label: 'Profile', icon: UserRound },
];

function AppLoading() {
  return <div className="app-loading"><div className="brand-mark"><Navigation size={22} /></div><span className="auth-spinner" /></div>;
}

function ProtectedApp() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [simulation, setSimulation] = useState(false);
  const [simulationBusy, setSimulationBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [apiStatus, setApiStatus] = useState(isMockMode ? 'demo' : 'checking');
  const [socketConnected, setSocketConnected] = useState(false);

  const notify = useCallback((title, detail) => {
    setNotifications((current) => [{ id: `${Date.now()}-${Math.random()}`, title, detail }, ...current].slice(0, 12));
    setToast(title);
  }, []);

  useEffect(() => setSidebarOpen(false), [location.pathname]);

  useEffect(() => {
    if (!toast) return undefined;
    const timeout = window.setTimeout(() => setToast(''), 3800);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  useEffect(() => {
    if (isMockMode) return undefined;
    let active = true;
    getApiHealth()
      .then((health) => { if (active) setApiStatus(health.database === 'connected' ? 'live' : 'unavailable'); })
      .catch(() => { if (active) setApiStatus('unavailable'); });

    const onConnect = () => setSocketConnected(true);
    const onDisconnect = () => setSocketConnected(false);
    const onConnectError = () => setSocketConnected(false);
    const onSimulationStarted = () => {
      setSimulation(true);
      notify('Rush-hour simulation started', 'All generated signals are labelled as demonstration data.');
    };
    const onSimulationCompleted = (event) => notify('Simulation events received', `${event.hazardCount} demo hazards are now on the map.`);
    const onSimulationReset = () => {
      setSimulation(false);
      notify('Simulation reset', 'Demo hazards were removed.');
    };
    const onHazardCreated = (hazard) => {
      if (hazard.sourceType !== 'simulated') notify('New community report', `${hazard.area} · awaiting community review`);
    };
    const onHazardUpdated = (hazard) => notify('Incident status updated', `${hazard.area} · ${hazard.status}`);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);
    socket.on('simulation:started', onSimulationStarted);
    socket.on('simulation:completed', onSimulationCompleted);
    socket.on('simulation:reset', onSimulationReset);
    socket.on('hazard:created', onHazardCreated);
    socket.on('hazard:updated', onHazardUpdated);
    socket.connect();

    return () => {
      active = false;
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      socket.off('simulation:started', onSimulationStarted);
      socket.off('simulation:completed', onSimulationCompleted);
      socket.off('simulation:reset', onSimulationReset);
      socket.off('hazard:created', onHazardCreated);
      socket.off('hazard:updated', onHazardUpdated);
      socket.disconnect();
    };
  }, [notify]);

  const pageTitle = useMemo(() => navItems.find((item) => item.to === location.pathname)?.label || 'Safar Saathi', [location.pathname]);
  const initials = user.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase();

  async function toggleSimulation() {
    if (simulationBusy) return;
    setSimulationBusy(true);
    try {
      if (isMockMode) {
        setSimulation((active) => !active);
        notify(simulation ? 'Demo simulation reset' : 'Demo simulation active', 'Offline demonstration data only.');
      } else if (simulation) {
        await resetRushHourSimulation();
        setSimulation(false);
        notify('Simulation reset', 'Demo hazards were removed.');
      } else {
        await startRushHourSimulation();
        setSimulation(true);
      }
    } catch (error) {
      setToast(error.response?.data?.error || 'Could not update the rush-hour simulation.');
    } finally {
      setSimulationBusy(false);
    }
  }

  const openReport = () => setReportOpen(true);

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark"><Navigation size={20} strokeWidth={2.5} /></div>
          <div><strong>SAFAR</strong><span>SAATHI</span></div>
        </div>
        <nav className="nav-list" aria-label="Primary navigation">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              <Icon size={18} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <button className="report-button" onClick={openReport}><Siren size={18} /><span>Report Hazard</span></button>
        <div className="sidebar-footer">
          <button className="icon-button" aria-label="Open profile settings" onClick={() => navigate('/profile')}><Settings size={18} /></button>
          <div className="profile">
            {user.avatar ? <img className="avatar" src={user.avatar} alt="" /> : <div className="avatar">{initials}</div>}
            <div className="profile-copy"><strong>{user.name}</strong><span>Citizen Reporter</span></div>
            <button className="logout-button" onClick={logout} aria-label="Sign out"><ChevronRight size={16} /></button>
          </div>
        </div>
      </aside>

      {sidebarOpen && <button className="sidebar-backdrop open" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}

      <main className="main-shell">
        <header className="topbar">
          <div className="topbar-left">
            <button className="menu-button" aria-label="Open navigation" onClick={() => setSidebarOpen(true)}><Menu size={20} /></button>
            <div><span className="eyebrow">KARACHI CONTROL ROOM</span><h1>{pageTitle}</h1></div>
            <span className={`system-status ${apiStatus}`}><i />{apiStatus === 'live' ? 'API CONNECTED' : apiStatus === 'demo' ? 'OFFLINE DEMO' : apiStatus === 'unavailable' ? 'API UNAVAILABLE' : 'CHECKING API'}{apiStatus === 'live' && <small>{socketConnected ? ' · LIVE UPDATES' : ' · RECONNECTING'}</small>}</span>
          </div>
          <div className="topbar-actions">
            <button className={`simulation-button ${simulation ? 'active' : ''}`} onClick={toggleSimulation} disabled={simulationBusy}>
              <Zap size={15} fill={simulation ? 'currentColor' : 'none'} />
              <span>{simulationBusy ? 'Updating…' : simulation ? 'Reset Simulation' : 'Simulate Rush Hour'}</span>
            </button>
            <button className="icon-button notification-button" aria-label="Notifications" onClick={() => setNotificationsOpen((open) => !open)}>
              <Bell size={18} />{notifications.length > 0 && <span className="notification-dot" />}
            </button>
          </div>
          {notificationsOpen && (
            <div className="notification-panel">
              <div className="panel-heading"><strong>Notifications</strong><button onClick={() => setNotificationsOpen(false)} aria-label="Close notifications"><X size={16} /></button></div>
              {notifications.length ? notifications.map((item) => (
                <div className="notice-item" key={item.id}><TrafficCone size={17} /><div><strong>{item.title}</strong><span>{item.detail}</span></div></div>
              )) : <div className="empty-state">No live notifications yet.</div>}
            </div>
          )}
        </header>

        <div className="page-content">
          <Routes>
            <Route path="/" element={<Overview simulation={simulation} onReport={openReport} onSimulation={toggleSimulation} onNavigate={navigate} userName={user.name} />} />
            <Route path="/map" element={<LiveMap simulation={simulation} />} />
            <Route path="/transport" element={<PublicTransport />} />
            <Route path="/planner" element={<JourneyPlanner />} />
            <Route path="/analytics" element={<AnalyticsPage simulation={simulation} />} />
            <Route path="/assistant" element={<AssistantPage />} />
            <Route path="/profile" element={<ProfilePage user={user} onLogout={logout} />} />
            <Route path="/report" element={<ReportPage onReport={openReport} />} />
            <Route path="/journeys" element={<JourneysPage />} />
          </Routes>
        </div>
      </main>

      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        {mobileNav.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `mobile-nav-item ${isActive ? 'active' : ''}`}>
            <Icon size={18} /><span>{label}</span>
          </NavLink>
        ))}
        <button className="mobile-report-button" onClick={openReport} aria-label="Report hazard"><Siren size={18} /><span>Report</span></button>
      </nav>

      {reportOpen && <HazardModal onClose={() => setReportOpen(false)} onSubmit={async (report) => {
        await createHazard(report);
        notify('Report submitted', 'Your incident is awaiting community review.');
      }} />}
      {toast && <div className="toast"><CircleUserRound size={17} /><span>{toast}</span></div>}
    </div>
  );
}

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return <AppLoading />;

  return (
    <Routes>
      <Route path="/auth" element={user ? <Navigate to="/" replace /> : <AuthPage />} />
      <Route path="*" element={user ? <ProtectedApp /> : <Navigate to="/auth" replace />} />
    </Routes>
  );
}

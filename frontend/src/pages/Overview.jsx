import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, ArrowUpRight, BarChart3, BusFront, CheckCircle2, MapPin, Navigation, Search, Siren, Sparkles, TrafficCone, Zap } from 'lucide-react';
import MapView from '../components/MapView';
import { vehicles as demoVehicles } from '../data/mockData';
import { useHazards } from '../hooks/useHazards';
import { isMockMode } from '../services/api';
import { getAnalytics } from '../services/mobility';

export default function Overview({ simulation, onReport, onSimulation, onNavigate, userName = 'Shahroz' }) {
  const [mapCategory, setMapCategory] = useState('All');
  const [origin, setOrigin] = useState('Shah Faisal Colony');
  const [destination, setDestination] = useState('Saddar');
  const [analytics, setAnalytics] = useState(null);
  const [analyticsError, setAnalyticsError] = useState('');
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const { items: hazards, loading: hazardsLoading, error: hazardsError, refresh } = useHazards();
  const vehicles = isMockMode ? demoVehicles : [];

  const refreshAnalytics = useCallback(async () => {
    setAnalyticsLoading(true);
    setAnalyticsError('');
    try {
      setAnalytics(await getAnalytics(30));
    } catch (error) {
      setAnalyticsError(error.response?.data?.error || 'Could not load incident statistics.');
    } finally {
      setAnalyticsLoading(false);
    }
  }, []);

  useEffect(() => { refreshAnalytics(); }, [refreshAnalytics, simulation]);

  const filteredHazards = mapCategory === 'All'
    ? hazards
    : hazards.filter((hazard) => hazard.category === (mapCategory === 'Jam' ? 'Traffic Jam' : mapCategory === 'Block' ? 'Road Block' : mapCategory));
  const value = (key) => analyticsLoading ? '—' : analytics?.[key] ?? '—';

  return (
    <div className="overview-page">
      <section className="dashboard-hero">
        <div className="hero-skyline" aria-hidden="true">
          <span className="skyline-manzar"><i /><i /><i /><i /><i /><i /><i /><i /></span>
          <span className="mazar-dome"><i /></span>
        </div>
        <div className="hero-copy">
          <span className="hero-location"><MapPin size={12} /> KARACHI · {isMockMode ? 'OFFLINE DEMO' : 'COMMUNITY DATA'}</span>
          <h2>Welcome back, {userName.split(' ')[0]}! <span>👋</span></h2>
          <p>Let&apos;s find the best route for your journey in Karachi.</p>
        </div>
        <div className="route-search">
          <label>
            <MapPin size={16} />
            <span><small>FROM</small><input value={origin} onChange={(event) => setOrigin(event.target.value)} aria-label="Starting location" /></span>
          </label>
          <div className="route-search-divider" />
          <label>
            <Navigation size={16} />
            <span><small>TO</small><input value={destination} onChange={(event) => setDestination(event.target.value)} aria-label="Destination" /></span>
          </label>
          <button onClick={() => onNavigate(`/planner?from=${encodeURIComponent(origin)}&to=${encodeURIComponent(destination)}`)}><Search size={16} />Find Route</button>
        </div>
      </section>

      <section className="stat-grid">
        <article className="stat-card stat-active"><div className="stat-icon blue"><BusFront size={21} /></div><div><span>Active Incidents</span><strong>{value('active')}</strong></div><small className="stat-change positive">{analyticsError ? 'Unavailable' : 'Live total'}</small></article>
        <article className="stat-card stat-high"><div className="stat-icon red"><Siren size={21} /></div><div><span>High Severity</span><strong>{value('highSeverity')}</strong></div><small className="stat-change danger">{analyticsError ? 'Unavailable' : 'Active reports'}</small></article>
        <article className="stat-card stat-resolved"><div className="stat-icon green"><CheckCircle2 size={21} /></div><div><span>Resolved (30d)</span><strong>{value('resolved')}</strong></div><small className="stat-change positive">{analyticsError ? 'Unavailable' : 'Backend total'}</small></article>
        <article className="stat-card stat-reports"><div className="stat-icon violet"><TrafficCone size={21} /></div><div><span>Today&apos;s Reports</span><strong>{value('todayReports')}</strong></div><small className="stat-change purple">{analyticsError ? 'Unavailable' : 'UTC day'}</small></article>
      </section>

      <section className="dashboard-grid">
        <article className="panel map-panel">
          <div className="panel-header">
            <div className="map-heading"><MapPin size={18} fill="#2563EB" /><h3>Karachi Live Hazard Map</h3><span className="live-label"><i />{isMockMode ? 'Demo' : 'Community'}</span></div>
            <div className="map-filter-row">
              {['All', 'Flood', 'Jam', 'Block', 'Accident'].map((filter) => <button key={filter} className={mapCategory === filter ? 'active' : ''} onClick={() => setMapCategory(filter)}>{filter}</button>)}
            </div>
          </div>
          <MapView hazards={filteredHazards} vehicles={vehicles} height="350px" />
        </article>

        <aside className="panel feed-panel">
          <div className="panel-header"><div className="map-heading"><h3>Live Hazard Feed</h3></div><button className="feed-view-all" onClick={() => onNavigate('/map')}>View All <ArrowUpRight size={13} /></button></div>
          <div className="feed-list">
            {hazardsLoading && <div className="empty-state">Loading community reports…</div>}
            {hazardsError && <div className="empty-state error-state" role="alert">{hazardsError}<button className="text-button" onClick={refresh}>Retry</button></div>}
            {!hazardsLoading && !hazardsError && filteredHazards.length === 0 && <div className="empty-state">No active reports for this filter.</div>}
            {filteredHazards.slice(0, 4).map((hazard) => (
              <article className="feed-item" key={hazard.id}>
                <div className={`feed-severity ${hazard.severity}`}>{hazard.severity === 'low' ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}</div>
                <div className="feed-copy">
                  <div className="feed-title-row"><strong>{hazard.title}</strong><span>{hazard.time}</span></div>
                  <p><MapPin size={12} />{hazard.location}</p>
                </div>
                <span className={`feed-severity-label ${hazard.severity}`}>{hazard.severity}</span>
              </article>
            ))}
          </div>
          <button className="assistant-card" onClick={() => onNavigate('/assistant')}>
            <span className="assistant-icon"><Sparkles size={18} /></span>
            <span><strong>AI Safar Assistant</strong><small>Report a hazard or ask for a safer route</small></span>
            <ArrowUpRight size={15} />
          </button>
        </aside>
      </section>

      {analyticsError && <p className="form-error" role="alert">{analyticsError}<button className="text-button" onClick={refreshAnalytics}>Retry analytics</button></p>}

      <section className="quick-actions">
        <article className="quick-card transport" onClick={() => onNavigate('/transport')}>
          <div><strong>Public Transport Explorer</strong><span>Explore BRT, buses & more</span></div>
          <button>Explore <ArrowUpRight size={13} /></button>
          <BusFront className="quick-vehicle" size={72} />
        </article>
        <article className="quick-card planner" onClick={() => onNavigate('/planner')}>
          <div><strong>Multi-Modal Planner</strong><span>Bus · BRT · Qingqi · Rickshaw</span></div>
          <button>Plan Journey <ArrowUpRight size={13} /></button>
          <Navigation className="quick-vehicle" size={64} />
        </article>
        <article className="quick-card rush" onClick={onSimulation}>
          <div><strong>Simulate Karachi Rush Hour</strong><span>{simulation ? 'Simulation is active' : 'Demo events will be labelled'}</span></div>
          <button>{simulation ? 'Reset Simulation' : 'Start Simulation'} <Zap size={13} /></button>
          <TrafficCone className="quick-vehicle" size={64} />
        </article>
        <article className="quick-card analytics" onClick={() => onNavigate('/analytics')}>
          <div><strong>View Analytics</strong><span>Insights & statistics</span></div>
          <button>View Charts <ArrowUpRight size={13} /></button>
          <BarChart3 className="quick-vehicle" size={64} />
        </article>
      </section>
    </div>
  );
}

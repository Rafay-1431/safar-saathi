import { useState } from 'react';
import { LocateFixed, Search, SlidersHorizontal, Bus } from 'lucide-react';
import MapView from '../components/MapView';
import { vehicles as demoVehicles } from '../data/mockData';
import { useHazards } from '../hooks/useHazards';
import { isMockMode } from '../services/api';

export default function LiveMap({ simulation }) {
  const [filters, setFilters] = useState(['high', 'medium', 'low']);
  const [query, setQuery] = useState('');
  const [locating, setLocating] = useState(false);
  const [userLocation, setUserLocation] = useState(null);
  const [locationError, setLocationError] = useState('');
  const { items: hazards, loading, error, refresh } = useHazards();
  const vehicles = isMockMode ? demoVehicles : [];

  function toggleSeverity(severity) {
    setFilters((current) => current.includes(severity) ? current.filter((item) => item !== severity) : [...current, severity]);
  }

  function locate() {
    if (!navigator.geolocation) {
      setLocationError('Location access is not available in this browser.');
      return;
    }
    setLocating(true);
    setLocationError('');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserLocation([position.coords.latitude, position.coords.longitude]);
        setLocating(false);
      },
      () => {
        setLocationError('Location permission was not granted.');
        setLocating(false);
      },
    );
  }

  const visibleHazards = hazards.filter((item) => (
    filters.includes(item.severity)
    && (!query || `${item.location} ${item.title}`.toLowerCase().includes(query.toLowerCase()))
  ));

  return (
    <div className="map-page">
      <section className="map-toolbar panel">
        <div className="map-search"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search Karachi area or hazard" /></div>
        <div className="severity-filters">
          <button className={filters.includes('high') ? 'filter-active' : ''} onClick={() => toggleSeverity('high')}><i className="dot high" />High</button>
          <button className={filters.includes('medium') ? 'filter-active' : ''} onClick={() => toggleSeverity('medium')}><i className="dot medium" />Medium</button>
          <button className={filters.includes('low') ? 'filter-active' : ''} onClick={() => toggleSeverity('low')}><i className="dot low" />Low</button>
        </div>
        <button className="icon-button" onClick={locate} aria-label="Use my location"><LocateFixed size={18} className={locating ? 'spinning' : ''} /></button>
      </section>
      {locationError && <p className="form-error" role="alert">{locationError}</p>}
      {error && <p className="form-error" role="alert">{error}<button className="text-button" onClick={refresh}>Retry</button></p>}

      <section className="full-map-layout">
        <div className="panel full-map-panel">
          <MapView hazards={visibleHazards} vehicles={vehicles} filters={filters} height="calc(100vh - 205px)" userLocation={userLocation} />
          {simulation && <div className="simulation-overlay"><span />DEMO SIMULATION ACTIVE</div>}
        </div>
        <aside className="panel map-side-feed">
          <div className="panel-header"><div><span className="eyebrow">MAP SIGNALS</span><h3>Active locations</h3></div><SlidersHorizontal size={17} /></div>
          <div className="location-list">
            {loading && <div className="empty-state">Loading community reports…</div>}
            {!loading && !error && visibleHazards.length === 0 && <div className="empty-state">No active incidents match these filters.</div>}
            {visibleHazards.map((hazard) => (
              <button className="location-item" key={hazard.id}>
                <div className={`feed-severity ${hazard.severity}`}><Bus size={14} /></div>
                <div><strong>{hazard.location}</strong><span>{hazard.category}</span></div>
                <small>{hazard.confirmations}</small>
              </button>
            ))}
          </div>
        </aside>
      </section>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { AlertCircle, ArrowRight, Bus, Clock3, MapPin, Plus, Route, Search, X } from 'lucide-react';
import { karachiReportLocations, getCommunityRoutes, getTransportRoutes, submitCommunityRoute } from '../services/mobility';

const locationNames = Object.keys(karachiReportLocations);

function verificationLabel(value = '') {
  return value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function PublicTransport() {
  const [tab, setTab] = useState('routes');
  const [routes, setRoutes] = useState([]);
  const [communityRoutes, setCommunityRoutes] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [reportError, setReportError] = useState('');
  const [reportMessage, setReportMessage] = useState('');
  const [routeName, setRouteName] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [description, setDescription] = useState('');

  async function loadCurrentTab() {
    setLoading(true);
    setError('');
    try {
      if (tab === 'routes') {
        const result = await getTransportRoutes();
        setRoutes(result);
        setSelected((current) => result.find((route) => route.id === current?.id) || result[0] || null);
      } else {
        setCommunityRoutes(await getCommunityRoutes());
      }
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not load transport information. Check that the API is running.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadCurrentTab(); }, [tab]);

  async function submitRoute(event) {
    event.preventDefault();
    setReportError('');
    setReportMessage('');
    if (!start || !end || start === end) {
      setReportError('Choose two different boarding and drop-off points.');
      return;
    }
    setSubmitting(true);
    try {
      const saved = await submitCommunityRoute({
        routeName: routeName.trim(),
        transportType: 'qingqi',
        corridor: `${start} - ${end}`,
        stops: [start, end].map((name) => ({
          name,
          location: { type: 'Point', coordinates: karachiReportLocations[name] },
        })),
        trackingMode: 'ESTIMATED',
        description: description.trim(),
      });
      setCommunityRoutes((current) => [saved, ...current]);
      setReportMessage('Route sent to the community review queue.');
      setFormOpen(false);
      setRouteName('');
      setStart('');
      setEnd('');
      setDescription('');
    } catch (requestError) {
      setReportError(requestError.response?.data?.error || requestError.message || 'Could not submit this route.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="transport-page">
      <section className="page-heading-row">
        <div><span className="eyebrow">VERIFIED + COMMUNITY INFORMATION</span><h2>Public transport explorer</h2></div>
        <div className="segmented"><button className={tab === 'routes' ? 'active' : ''} onClick={() => setTab('routes')}>Routes & vehicles</button><button className={tab === 'qingqi' ? 'active' : ''} onClick={() => setTab('qingqi')}>Community routes</button></div>
      </section>
      {error && <p className="form-error" role="alert">{error}<button className="text-button" onClick={loadCurrentTab}>Retry</button></p>}
      {loading ? <div className="planner-loading"><span className="auth-spinner" />Loading transport information…</div> : tab === 'routes' ? (
        <section className="transport-layout">
          <aside className="panel route-list">
            <div className="panel-header"><div><span className="eyebrow">KARACHI NETWORK</span><h3>Bus & BRT routes</h3></div></div>
            {routes.map((route) => (
              <button key={route.id} className={`route-item ${selected?.id === route.id ? 'active' : ''}`} onClick={() => setSelected(route)}>
                <i style={{ background: route.color }} />
                <div><strong>{route.name}</strong><span>{route.mode} · {verificationLabel(route.status)}</span></div>
                <ArrowRight size={16} />
              </button>
            ))}
            {!routes.length && <div className="empty-state"><AlertCircle size={17} />No transport routes are currently available.</div>}
          </aside>
          {selected && <article className="panel route-detail">
            <div className="route-detail-head">
              <div className="route-badge" style={{ background: `${selected.color}20`, color: selected.color }}><Bus size={22} /></div>
              <div><span className="status-label">{verificationLabel(selected.status)} · {selected.trackingMode}</span><h3>{selected.name}</h3><p>{selected.from} to {selected.to}</p></div>
              <button className="secondary-button" onClick={() => document.getElementById('route-stops')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}><Search size={15} />View stops</button>
            </div>
            <div className="route-stats">
              <div><span>Estimated duration</span><strong>{selected.duration}</strong></div>
              <div><span>Stations / stops</span><strong>{selected.stops}</strong></div>
              <div><span>Frequency</span><strong>{selected.frequency}</strong></div>
            </div>
            <div className="line-preview" id="route-stops">
              {selected.stopNames?.length ? <div className="line-track" style={{ '--line': selected.color }}>
                {selected.stopNames.map((stop) => <span key={stop}><i /><small>{stop}</small></span>)}
              </div> : <p className="empty-state">Stop details have not been provided for this route.</p>}
            </div>
            <p className="data-disclaimer">Route names, stops, verification and tracking mode are from the backend. Live frequency, vehicle GPS and verified duration are not currently available.</p>
          </article>}
        </section>
      ) : (
        <>
          <div className="community-route-actions">
            <p className="data-disclaimer">Community-submitted routes need review. No fare or duration is shown unless the backend provides it.</p>
            <button className="primary-button" onClick={() => { setFormOpen((open) => !open); setReportError(''); }}><Plus size={16} />Submit a Qingqi route</button>
          </div>
          {reportMessage && <p className="success-message" role="status">{reportMessage}</p>}
          {formOpen && <form className="panel community-route-form" onSubmit={submitRoute}>
            <div className="panel-header"><h3>Submit a community route</h3><button className="icon-button" type="button" onClick={() => setFormOpen(false)} aria-label="Close route form"><X size={16} /></button></div>
            <label>Route name<input required minLength={3} maxLength={160} value={routeName} onChange={(event) => setRouteName(event.target.value)} placeholder="e.g. Gulshan–NIPA Qingqi" /></label>
            <label>Boarding point<select required value={start} onChange={(event) => setStart(event.target.value)}><option value="">Select area</option>{locationNames.map((name) => <option key={name}>{name}</option>)}</select></label>
            <label>Drop-off point<select required value={end} onChange={(event) => setEnd(event.target.value)}><option value="">Select area</option>{locationNames.map((name) => <option key={name}>{name}</option>)}</select></label>
            <label>Route notes (optional)<textarea maxLength={1000} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Areas served, stops, or useful connections" /></label>
            {reportError && <p className="form-error" role="alert">{reportError}</p>}
            <button className="primary-button" type="submit" disabled={submitting}>{submitting ? <span className="auth-spinner" /> : <Route size={15} />}Send for review</button>
          </form>}
          <section className="qingqi-grid">
            {communityRoutes.map((route) => (
              <article className="panel qingqi-card" key={route.id}>
                <div className="qingqi-head"><div className="route-badge amber"><Route size={20} /></div><span className={`verification ${route.verification.replaceAll(' ', '-').toLowerCase()}`}>{verificationLabel(route.verification)}</span></div>
                <h3>{route.name}</h3>
                <div className="point-row"><div><MapPin size={15} /><span><small>BOARDING</small>{route.boarding}</span></div><ArrowRight size={16} /><div><MapPin size={15} /><span><small>DROP-OFF</small>{route.dropoff}</span></div></div>
                <div className="qingqi-meta"><span><Clock3 size={14} />Duration not provided</span><strong>{route.trackingMode}</strong></div>
                <p><span>Route stops</span>{route.areas.join(' · ')}</p>
                {route.description && <p>{route.description}</p>}
                <p className="data-disclaimer">Community reported; not an official service listing.</p>
              </article>
            ))}
            {!communityRoutes.length && <div className="empty-state panel">No community routes have been submitted yet.</div>}
          </section>
        </>
      )}
    </div>
  );
}

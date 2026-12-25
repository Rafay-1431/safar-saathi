import { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpDown, Bus, Clock3, Footprints, MapPin, Navigation, RefreshCw, Route, ShieldCheck, SlidersHorizontal, TramFront } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { isMockMode } from '../services/api';
import { planJourney, saveJourney } from '../services/mobility';

const modeIcons = { Bus, 'Public Bus': Bus, BRT: TramFront, Qingqi: Route, Rickshaw: Navigation, Car: Navigation, Walking: Footprints };
const preferences = ['Fastest', 'Lowest cost', 'Fewest transfers', 'Fewer hazards'];

function fareLabel(fare) {
  if (!fare) return 'Not provided';
  return fare.min === fare.max ? `Rs ${fare.min}` : `Rs ${fare.min}–${fare.max}`;
}

function recommendation(options, preference) {
  if (preference === 'Fewer hazards') return null;
  return [...options].sort((left, right) => {
    if (preference === 'Lowest cost') return left.estimatedFarePKR.min - right.estimatedFarePKR.min;
    if (preference === 'Fewest transfers') return left.segments.length - right.segments.length;
    return left.estimatedDurationMinutes - right.estimatedDurationMinutes;
  })[0];
}

export default function JourneyPlanner() {
  const [searchParams] = useSearchParams();
  const [from, setFrom] = useState(searchParams.get('from') || 'Clifton');
  const [to, setTo] = useState(searchParams.get('to') || 'Gulshan-e-Iqbal');
  const [preference, setPreference] = useState('Fastest');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [saveMessage, setSaveMessage] = useState('');
  const [savingId, setSavingId] = useState('');
  const [savedIds, setSavedIds] = useState([]);
  const [journey, setJourney] = useState(null);
  const [expanded, setExpanded] = useState('');

  useEffect(() => {
    if (searchParams.has('from')) setFrom(searchParams.get('from'));
    if (searchParams.has('to')) setTo(searchParams.get('to'));
  }, [searchParams]);

  async function submitJourney(event) {
    event.preventDefault();
    if (from.trim().length < 2 || to.trim().length < 2) {
      setError('Enter a starting location and destination.');
      return;
    }
    setLoading(true);
    setError('');
    setSaveMessage('');
    setSavedIds([]);
    try {
      setJourney(await planJourney(from.trim(), to.trim()));
      setExpanded('');
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Journey estimates could not be loaded. Check the API connection and try again.');
      setJourney(null);
    } finally {
      setLoading(false);
    }
  }

  function swapLocations() {
    setFrom(to);
    setTo(from);
  }

  async function saveRoute(route, id) {
    setSavingId(id);
    setSaveMessage('');
    try {
      await saveJourney({
        origin: journey.origin,
        destination: journey.destination,
        mode: route.mode,
        segments: route.segments,
        estimatedDurationMinutes: route.estimatedDurationMinutes,
        estimatedFarePKR: route.estimatedFarePKR,
        estimateQuality: journey.estimateQuality === 'demo' ? 'demo' : 'prototype',
      });
      setSavedIds((current) => [...current, id]);
      setSaveMessage('Journey saved to your route book.');
    } catch (requestError) {
      setSaveMessage(requestError.response?.data?.error || 'Could not save this journey.');
    } finally {
      setSavingId('');
    }
  }

  const options = journey?.options || [];
  const recommended = recommendation(options, preference);

  return (
    <div className="planner-page">
      <section className="page-heading-row">
        <div><span className="eyebrow">MULTI-MODAL ROUTING</span><h2>Plan a journey</h2></div>
        <div className="preference-tabs">
          {preferences.map((item) => (
            <button key={item} className={preference === item ? 'active' : ''} onClick={() => setPreference(item)}>{item}</button>
          ))}
        </div>
      </section>

      <form className="planner-search panel" onSubmit={submitJourney}>
        <div className="location-fields">
          <label className="location-field"><MapPin size={17} /><div><span>Starting from</span><input value={from} onChange={(event) => setFrom(event.target.value)} /></div></label>
          <button className="swap-button" type="button" onClick={swapLocations} aria-label="Swap locations"><ArrowUpDown size={16} /></button>
          <label className="location-field"><Navigation size={17} /><div><span>Destination</span><input value={to} onChange={(event) => setTo(event.target.value)} /></div></label>
        </div>
        <button className="primary-button" type="submit" disabled={loading}>{loading ? <RefreshCw className="spinning" size={17} /> : <Route size={17} />}Find routes</button>
      </form>

      {error && <p className="form-error" role="alert">{error}</p>}
      {saveMessage && <p className={saveMessage.startsWith('Journey saved') ? 'success-message' : 'form-error'} role="status">{saveMessage}</p>}
      <div className="route-results-heading">
        <div><span className="eyebrow">{journey ? (journey.estimateQuality === 'prototype' ? 'PROTOTYPE ESTIMATES' : 'DEMO ESTIMATES') : 'PLAN A ROUTE TO SEE AVAILABLE OPTIONS'}</span><h3>{loading ? 'Calculating alternatives…' : journey ? `${options.length} route alternatives` : 'Route options'}</h3></div>
        <button className="text-button" type="button" title="Route preferences are used to select the recommendation"><SlidersHorizontal size={14} />Preferences</button>
      </div>

      {loading ? (
        <div className="planner-loading"><RefreshCw className="spinning" size={24} /><span>Checking available transport combinations</span></div>
      ) : options.length > 0 ? (
        <section className="route-alternatives">
          {options.map((route, index) => {
            const isRecommended = recommended === route;
            const id = `${route.mode}-${index}`;
            return (
              <article className={`journey-card panel ${isRecommended ? 'recommended' : ''}`} key={id}>
                {isRecommended && <div className="recommended-badge"><ShieldCheck size={14} />Recommended · {preference}</div>}
                <div className="journey-main">
                  <div className="journey-modes">
                    {route.segments.map((mode, segmentIndex) => {
                      const Icon = modeIcons[mode] || Navigation;
                      return <div className="mode-step" key={`${mode}-${segmentIndex}`}><span><Icon size={17} /></span>{segmentIndex < route.segments.length - 1 && <i />}</div>;
                    })}
                  </div>
                  <div className="journey-names">{route.segments.join(' + ')}</div>
                </div>
                <div className="journey-detail">
                  <div><Clock3 size={15} /><strong>{route.estimatedDurationMinutes} min</strong><span>Estimate</span></div>
                  <div><strong>{fareLabel(route.estimatedFarePKR)}</strong><span>Estimated fare</span></div>
                  <div><strong>{Math.max(route.segments.length - 1, 0)}</strong><span>Transfers</span></div>
                  <div><strong>—</strong><span>Walking data unavailable</span></div>
                </div>
                <div className="journey-conditions">
                  <span className={journey.activeHazardCount ? 'warning' : 'clear'}>{journey.activeHazardCount ?? 0} active citywide reports</span>
                  <span>Hazard delay <strong>+{route.hazardDelayMinutes ?? 0} min</strong></span>
                </div>
                <div className="journey-card-actions">
                  <button className="text-button" type="button" onClick={() => setExpanded(expanded === id ? '' : id)}>{expanded === id ? 'Hide details' : 'Estimate details'} <ArrowRight size={14} /></button>
                  <button className="text-button" type="button" disabled={savingId === id || savedIds.includes(id)} onClick={() => saveRoute(route, id)}>{savingId === id ? 'Saving…' : savedIds.includes(id) ? 'Saved' : 'Save route'}</button>
                </div>
                {expanded === id && <p className="data-disclaimer journey-estimate-note">{route.estimateLabel} {route.hazardDelayLabel}</p>}
              </article>
            );
          })}
        </section>
      ) : !loading && !error ? (
        <div className="empty-state panel">Enter two locations and select <strong>Find routes</strong> to request available estimates.</div>
      ) : null}

      {journey && <p className="data-disclaimer"><strong>{journey.estimateQuality === 'prototype' ? 'Prototype estimates:' : 'Demo estimates:'}</strong> Fares and durations are not live. Active hazards are a citywide proxy, not matched to an individual route. {preference === 'Fewer hazards' && 'Per-route hazard comparisons are not available from the backend yet.'} {isMockMode && 'Offline mock data is enabled.'}</p>}
    </div>
  );
}

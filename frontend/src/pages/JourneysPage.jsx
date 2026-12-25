import { useEffect, useState } from 'react';
import { ArrowRight, Bus, Clock3, MapPin, Navigation, Plus, Route, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { deleteSavedJourney, getSavedJourneys } from '../services/mobility';

function fareLabel(fare) {
  if (!fare) return 'Fare unavailable';
  return fare.min === fare.max ? `Rs ${fare.min}` : `Rs ${fare.min}–${fare.max}`;
}

export default function JourneysPage() {
  const [journeys, setJourneys] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState('');
  const navigate = useNavigate();

  async function loadJourneys() {
    setLoading(true);
    setError('');
    try {
      setJourneys(await getSavedJourneys());
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not load your saved journeys.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadJourneys(); }, []);

  async function removeJourney(id) {
    setDeleting(id);
    setError('');
    try {
      await deleteSavedJourney(id);
      setJourneys((current) => current.filter((journey) => journey._id !== id));
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not remove this saved journey.');
    } finally {
      setDeleting('');
    }
  }

  return (
    <section className="journeys-page">
      <div className="page-heading-row">
        <div><span className="eyebrow">YOUR ROUTE BOOK</span><h2>My Journeys</h2></div>
        <button className="primary-button" onClick={() => navigate('/planner')}><Plus size={16} />Plan a journey</button>
      </div>
      <article className="journey-highlight panel">
        <div className="journey-highlight-icon"><Navigation size={20} /></div>
        <div><span className="eyebrow">SAVED TO YOUR ACCOUNT</span><h3>Your journey options, in one place</h3><p>Saved estimates are personal to your account and may change with current conditions.</p></div>
        <button className="secondary-button" onClick={() => navigate('/planner')}>Plan a route <ArrowRight size={14} /></button>
      </article>
      <div className="saved-journeys-heading"><h3>Saved journeys</h3><span>{journeys.length} SAVED</span></div>
      {error && <p className="form-error" role="alert">{error}<button className="text-button" onClick={loadJourneys}>Retry</button></p>}
      {loading ? <div className="planner-loading"><span className="auth-spinner" />Loading saved journeys…</div> : journeys.length ? (
        <div className="saved-journeys">
          {journeys.map((journey) => (
            <article className="saved-journey-card panel" key={journey._id}>
              <div className="saved-journey-icon"><Route size={18} /></div>
              <div className="saved-journey-path">
                <span><MapPin size={13} />{journey.origin}</span><i /><span><MapPin size={13} />{journey.destination}</span>
              </div>
              <div className="saved-journey-meta">
                <span><Bus size={13} />{journey.segments.join(' + ')}</span>
                <span><Clock3 size={13} />~{journey.estimatedDurationMinutes} min</span>
                <strong>{fareLabel(journey.estimatedFarePKR)}</strong>
                <small>{journey.estimateQuality === 'demo' ? 'Demo estimate' : 'Prototype estimate'}</small>
              </div>
              <button className="saved-journey-open" onClick={() => navigate(`/planner?from=${encodeURIComponent(journey.origin)}&to=${encodeURIComponent(journey.destination)}`)} aria-label={`Plan again from ${journey.origin} to ${journey.destination}`}><ArrowRight size={16} /></button>
              <button className="saved-journey-delete" onClick={() => removeJourney(journey._id)} disabled={deleting === journey._id} aria-label={`Remove journey from ${journey.origin} to ${journey.destination}`}><Trash2 size={16} /></button>
            </article>
          ))}
        </div>
      ) : !error && <div className="empty-state panel">You haven&apos;t saved any journeys yet. Use the journey planner and save an option to see it here.</div>}
      <p className="data-disclaimer">Journey duration and fares are prototype estimates, not live service data.</p>
    </section>
  );
}

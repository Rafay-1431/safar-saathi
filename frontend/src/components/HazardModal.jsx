import { useState } from 'react';
import { LocateFixed, MapPin, Sparkles, X } from 'lucide-react';
import { isMockMode } from '../services/api';
import { karachiReportLocations, triageHazard } from '../services/mobility';

const typeLabels = { flood: 'Flood / waterlogging', jam: 'Traffic jam', block: 'Road block', accident: 'Accident' };

export default function HazardModal({ onClose, onSubmit }) {
  const [description, setDescription] = useState('');
  const [area, setArea] = useState('');
  const [coordinates, setCoordinates] = useState(null);
  const [classification, setClassification] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function chooseArea(event) {
    const selected = event.target.value;
    setArea(selected);
    setCoordinates(karachiReportLocations[selected] || null);
  }

  function useMyLocation() {
    if (!navigator.geolocation) {
      setError('Location access is not available in this browser.');
      return;
    }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setArea('Current location');
        setCoordinates([coords.longitude, coords.latitude]);
        setError('');
        setBusy(false);
      },
      () => {
        setError('Location permission was not granted. Select a Karachi area instead.');
        setBusy(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  async function analyze() {
    if (!description.trim() || !area || !coordinates) return;
    setBusy(true);
    setError('');
    try {
      const result = await triageHazard(description.trim());
      setClassification({
        ...result,
        area,
        label: typeLabels[result.type] || result.type,
        summary: result.aiSummary || result.summary,
        isAiClassified: Boolean(result.isAiClassified),
      });
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not classify this report. Check the API connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    setBusy(true);
    setError('');
    try {
      await onSubmit({
        title: `${classification.label} reported at ${area}`,
        description: description.trim(),
        type: classification.type,
        severity: classification.severity,
        area,
        location: { type: 'Point', coordinates },
        aiSummary: classification.summary || '',
        alternateAdvice: classification.alternateAdvice || '',
        isAiClassified: classification.isAiClassified,
      });
      onClose();
    } catch (requestError) {
      setError(requestError.response?.data?.error || requestError.message || 'Your report could not be submitted.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="report-title">
      <div className="modal">
        <div className="modal-header">
          <div><span className="eyebrow">COMMUNITY SIGNAL</span><h2 id="report-title">Report a road hazard</h2></div>
          <button className="icon-button" onClick={onClose} aria-label="Close report"><X size={19} /></button>
        </div>
        {!classification ? (
          <div className="modal-body">
            <label>Incident description
              <textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={1000} placeholder="e.g. University Road pe pani khara hai aur traffic jam hai..." />
            </label>
            <label>Location
              <div className="input-with-icon">
                <MapPin size={17} />
                <select value={area} onChange={chooseArea} aria-label="Select a Karachi location">
                  <option value="">Select a Karachi area</option>
                  {Object.keys(karachiReportLocations).map((name) => <option key={name} value={name}>{name}</option>)}
                  {area === 'Current location' && <option value="Current location">Current location</option>}
                </select>
              </div>
            </label>
            <button className="secondary-button location-permission" type="button" onClick={useMyLocation} disabled={busy}>
              <LocateFixed size={15} />Use my current location
            </button>
            <div className="upload-box upload-unavailable" aria-disabled="true">
              <span><strong>Photo upload not connected</strong><small>Image storage is not available in the backend yet.</small></span>
            </div>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="primary-button full" onClick={analyze} disabled={busy || !description.trim() || !area || !coordinates}>
              {busy ? <span className="auth-spinner" /> : <Sparkles size={17} />}Analyze report
            </button>
            {isMockMode && <p className="data-disclaimer">Offline demo classification only. Nothing will be sent to the backend.</p>}
          </div>
        ) : (
          <div className="modal-body">
            <div className="ai-result">
              <div className="ai-heading"><Sparkles size={18} /><strong>Classification preview</strong><span>{classification.isAiClassified ? 'AI suggestion' : 'Rule-based suggestion'}</span></div>
              <dl>
                <div><dt>Incident type</dt><dd>{classification.label}</dd></div>
                <div><dt>Severity</dt><dd><span className={`severity-dot ${classification.severity}`} />{classification.severity}</dd></div>
                <div><dt>Location</dt><dd>{classification.area}</dd></div>
              </dl>
              <div className="ai-summary"><span>Summary</span><p>{classification.summary}</p></div>
              <div className="ai-summary"><span>Suggested advice</span><p>{classification.alternateAdvice}</p></div>
            </div>
            <p className="review-note">This is a suggestion, not a verified incident. Community review is required before it can be treated as verified.</p>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="modal-actions">
              <button className="secondary-button" onClick={() => { setClassification(null); setError(''); }} disabled={busy}>Edit report</button>
              <button className="primary-button" onClick={submit} disabled={busy}>{busy ? <span className="auth-spinner" /> : null}Submit for review</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

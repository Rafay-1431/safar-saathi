import { AlertTriangle, Camera, ChevronDown, MapPin, ShieldAlert } from 'lucide-react';

const categories = ['Flood', 'Traffic Jam', 'Road Block', 'Accident'];

export default function ReportPage({ onReport }) {
  return (
    <section className="report-page">
      <div className="report-page-hero">
        <span className="report-hero-icon"><ShieldAlert size={23} /></span>
        <span className="eyebrow">COMMUNITY POWERED</span>
        <h2>Report a road hazard</h2>
        <p>Help fellow Karachiites travel safer. Your report will be reviewed by the community.</p>
      </div>
      <div className="report-form-card panel">
        <label className="report-label">Describe the issue
          <textarea placeholder="Example: University Road pe pani khara hai aur traffic jam hai..." readOnly onClick={onReport} />
        </label>
        <button className="report-photo-button" onClick={onReport}><Camera size={19} /><span><strong>Add a photo</strong><small>Optional · helps verify the report</small></span><ChevronDown size={15} /></button>
        <button className="report-location-button" onClick={onReport}><MapPin size={16} /><span><small>LOCATION</small>Choose a Karachi location</span><ChevronDown size={16} /></button>
        <span className="report-label category-label">Category</span>
        <div className="report-category-grid">{categories.map((category) => <button key={category} onClick={onReport}>{category}</button>)}</div>
        <button className="report-submit-button" onClick={onReport}><AlertTriangle size={16} />Continue to report</button>
        <p className="report-safety-note"><ShieldAlert size={13} />Reports are suggestions until verified. Please don&apos;t use your phone while driving.</p>
      </div>
    </section>
  );
}

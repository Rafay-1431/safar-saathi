import { useState } from 'react';
import { Bell, ChevronRight, CircleHelp, Heart, LogOut, MapPin, Route, Settings, ShieldCheck, UserRound } from 'lucide-react';

export default function ProfilePage({ user, onLogout }) {
  const [notifications, setNotifications] = useState(true);
  const initials = user.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase();

  const profileActions = [
    { label: 'My journeys', description: 'Your saved and recent routes', icon: Route, action: () => window.location.assign('/journeys') },
    { label: 'Saved locations', description: 'Home, work and favourite places', icon: Heart, action: () => window.alert('Saved locations will be available when your account is connected to the Safar Saathi backend.') },
    { label: 'Notifications', description: notifications ? 'Hazard and route updates are on' : 'Turn on community updates', icon: Bell, action: () => setNotifications((value) => !value), toggle: true },
    { label: 'Settings', description: 'Language, privacy and preferences', icon: Settings, action: () => window.alert('Account settings will be available when the backend profile service is connected.') },
    { label: 'About Safar Saathi', description: 'A smarter Karachi, together', icon: ShieldCheck, action: () => window.alert('Safar Saathi helps Karachi residents share mobility information and plan journeys.') },
    { label: 'Help & support', description: 'Get help using the app', icon: CircleHelp, action: () => window.location.assign('/assistant') },
  ];

  return (
    <section className="profile-page">
      <div className="profile-hero">
        <div className="profile-gear"><Settings size={19} /></div>
        <div className="profile-large-avatar">{user.avatar ? <img src={user.avatar} alt="" /> : initials}</div>
        <h2>{user.name}</h2>
        <p>{user.email}</p>
        <span className="profile-online"><i />ONLINE</span>
        <span className="profile-tag">Citizen member</span>
      </div>
      <div className="profile-menu panel">
        {profileActions.map(({ label, description, icon: Icon, action, toggle }) => (
          <button className="profile-menu-item" key={label} onClick={action}>
            <span className="profile-action-icon"><Icon size={17} /></span>
            <span className="profile-action-copy"><strong>{label}</strong><small>{description}</small></span>
            {toggle ? <span className={`toggle-switch ${notifications ? 'on' : ''}`} /> : <ChevronRight size={17} />}
          </button>
        ))}
        <button className="profile-logout" onClick={onLogout}><LogOut size={16} />Sign out</button>
      </div>
      <div className="profile-banner"><MapPin size={17} /><span>Together for a smarter Karachi</span><Heart size={15} fill="currentColor" /></div>
    </section>
  );
}

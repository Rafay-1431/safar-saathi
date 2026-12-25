import { useState } from 'react';
import { Bot, MapPin, Send, Sparkles, UserRound } from 'lucide-react';
import { getHazards, getTransportRoutes } from '../services/mobility';
import { isMockMode } from '../services/api';

const suggestions = [
  'Any traffic near University Road?',
  'Green Line route information',
  'How can I plan a safer route?',
];

export default function AssistantPage() {
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState([
    { role: 'assistant', text: 'Assalam-o-alaikum! I can look up current community hazard reports and transport routes. For journey estimates, use the Journey Planner.' },
  ]);

  async function sendMessage(event) {
    event.preventDefault();
    const text = question.trim();
    if (!text || busy) return;
    setQuestion('');
    setBusy(true);
    try {
      const normalized = text.toLowerCase();
      let reply = 'I can look up active community reports or transport listings. For a journey, enter your start and destination in Journey Planner; its current fare and duration estimates are prototypes.';
      if (normalized.includes('traffic') || normalized.includes('university') || normalized.includes('hazard') || normalized.includes('flood')) {
        const result = await getHazards({ status: 'active', limit: 100 });
        const keyword = normalized.includes('university') ? 'university' : '';
        const matches = result.items.filter((item) => !keyword || `${item.area} ${item.title}`.toLowerCase().includes(keyword));
        reply = matches.length
          ? `${matches.slice(0, 4).map((item) => `${item.title} — ${item.area} (${item.severity})`).join('; ')}. These are community reports, not official traffic verification.`
          : 'No matching active community reports were found. This does not guarantee that the road is clear.';
      } else if (normalized.includes('green line') || normalized.includes('station') || normalized.includes('bus')) {
        const routes = await getTransportRoutes();
        const matches = routes.filter((route) => `${route.name} ${route.corridor || ''}`.toLowerCase().includes(normalized.includes('green line') ? 'green line' : ''));
        reply = matches.length
          ? `${matches.slice(0, 4).map((route) => `${route.name} (${route.status}; ${route.trackingMode})`).join('; ')}. Check listed stops and verification before travelling.`
          : `The backend currently lists ${routes.length} transport route(s), but no verified Green Line/station timetable information was found.`;
      } else if (normalized.includes('route') || normalized.includes('safer') || normalized.includes('journey')) {
        reply = 'Open Journey Planner and enter both locations. The backend can compare prototype mode estimates, but it does not yet match hazards to a specific route.';
      }
      setMessages((current) => [...current, { role: 'user', text }, { role: 'assistant', text: reply }]);
    } catch (error) {
      setMessages((current) => [...current, { role: 'user', text }, { role: 'assistant', text: error.response?.data?.error || 'I could not reach the backend. Check the API connection and try again.' }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="assistant-page">
      <header className="assistant-page-head">
        <div className="assistant-orb"><Bot size={25} /></div>
        <span className="eyebrow">YOUR KARACHI MOBILITY GUIDE</span>
        <h2>Safar Mobility Assistant</h2>
        <p>Look up community reports and transport listings in English or Roman Urdu.</p>
      </header>

      <div className="assistant-chat">
        <div className="assistant-chat-status"><i />{busy ? 'Checking backend information…' : 'Connected lookup'} <span>{isMockMode ? 'OFFLINE DEMO' : 'BACKEND DATA · RULE-BASED'}</span></div>
        <div className="assistant-messages" aria-live="polite">
          {messages.map((message, index) => (
            <div className={`chat-message ${message.role}`} key={`${message.role}-${index}`}>
              <span className="chat-avatar">{message.role === 'assistant' ? <Sparkles size={15} /> : <UserRound size={15} />}</span>
              <p>{message.text}</p>
            </div>
          ))}
        </div>
        {messages.length === 1 && (
          <div className="assistant-suggestions">
            {suggestions.map((suggestion) => <button key={suggestion} onClick={() => setQuestion(suggestion)}><MapPin size={13} />{suggestion}</button>)}
          </div>
        )}
        <form className="assistant-composer" onSubmit={sendMessage}>
          <input value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Type in English or Roman Urdu..." aria-label="Ask Safar Assistant" />
          <button type="submit" disabled={!question.trim() || busy} aria-label="Send message"><Send size={17} /></button>
        </form>
        <p className="assistant-disclaimer">This version performs rule-based lookups; conversational AI is not connected. Reports are community submissions, not official traffic confirmation.</p>
      </div>
    </section>
  );
}

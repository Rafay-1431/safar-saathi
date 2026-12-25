import { useEffect, useState } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, CheckCircle2, Clock3, RefreshCw, Siren, TrendingUp } from 'lucide-react';
import { getAnalytics } from '../services/mobility';
import { isMockMode } from '../services/api';

const categoryLabels = { jam: 'Traffic Jam', flood: 'Flood', block: 'Road Block', accident: 'Accident' };
const categoryColors = { jam: '#2563EB', flood: '#DC2626', block: '#D97706', accident: '#EAB308' };
const severityColors = { high: '#DC2626', medium: '#D97706', low: '#EAB308' };

export default function AnalyticsPage({ simulation }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    getAnalytics(30)
      .then((result) => { if (active) setData(result); })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.error || 'Could not load backend analytics.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [simulation]);

  const categoryData = (data?.byType || []).map((item) => ({
    name: categoryLabels[item._id] || item._id,
    value: item.count,
    color: categoryColors[item._id] || '#64748B',
  }));
  const severityData = (data?.bySeverity || []).map((item) => ({
    name: item._id,
    value: item.count,
    color: severityColors[item._id] || '#64748B',
  }));
  const areaData = (data?.byArea || []).map((item) => ({ name: item._id, value: item.count }));
  const trendData = (data?.dailyTrend || []).map((item) => ({
    name: item._id.slice(5),
    incidents: item.reports,
    resolved: item.resolved,
  }));

  return (
    <div className="analytics-page">
      <section className="page-heading-row">
        <div><span className="eyebrow">MOBILITY INTELLIGENCE</span><h2>Analytics overview</h2></div>
        <span className="demo-badge">{isMockMode ? 'OFFLINE DEMONSTRATION DATA' : 'BACKEND · LAST 30 DAYS'}</span>
      </section>
      {error && <p className="form-error" role="alert">{error}</p>}
      <section className="stat-grid analytics-stats">
        <article className="stat-card"><div className="stat-icon blue"><TrendingUp size={18} /></div><div><span>Active incidents</span><strong>{loading ? '—' : data?.active ?? 0}</strong><small>Current active</small></div></article>
        <article className="stat-card"><div className="stat-icon red"><Siren size={18} /></div><div><span>High severity</span><strong>{loading ? '—' : data?.highSeverity ?? 0}</strong><small>Active reports</small></div></article>
        <article className="stat-card"><div className="stat-icon green"><CheckCircle2 size={18} /></div><div><span>Resolved</span><strong>{loading ? '—' : data?.resolved ?? 0}</strong><small>Last 30 days</small></div></article>
        <article className="stat-card"><div className="stat-icon amber"><Clock3 size={18} /></div><div><span>Reports today</span><strong>{loading ? '—' : data?.todayReports ?? 0}</strong><small>UTC calendar day</small></div></article>
      </section>

      {loading ? <div className="planner-loading"><RefreshCw className="spinning" size={22} />Loading backend analytics…</div> : !error && (
        <section className="analytics-grid">
          <article className="panel analytics-wide">
            <div className="panel-header"><div><span className="eyebrow">DAILY ACTIVITY · LAST 30 DAYS</span><h3>Incident activity</h3></div></div>
            {trendData.length ? <div className="chart-large">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData}>
                  <defs><linearGradient id="blueFill" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#2563EB" stopOpacity={0.3}/><stop offset="95%" stopColor="#2563EB" stopOpacity={0}/></linearGradient></defs>
                  <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 5" vertical={false} />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 11 }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 11 }} />
                  <Tooltip contentStyle={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 10, color: '#0F172A' }} />
                  <Area type="monotone" dataKey="incidents" name="Reports" stroke="#2563EB" strokeWidth={2} fill="url(#blueFill)" />
                  <Area type="monotone" dataKey="resolved" name="Resolved" stroke="#16A34A" strokeWidth={2} fill="transparent" />
                </AreaChart>
              </ResponsiveContainer>
            </div> : <div className="empty-state">No daily activity is available for this period.</div>}
          </article>

          <article className="panel">
            <div className="panel-header"><div><span className="eyebrow">CATEGORY MIX</span><h3>Hazard distribution</h3></div></div>
            {categoryData.some((item) => item.value > 0) ? <>
              <div className="pie-wrap">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart><Pie data={categoryData} dataKey="value" innerRadius={58} outerRadius={82} paddingAngle={3}>{categoryData.map((item) => <Cell key={item.name} fill={item.color} />)}</Pie><Tooltip contentStyle={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 10, color: '#0F172A' }} /></PieChart>
                </ResponsiveContainer>
                <div className="pie-center"><strong>{data?.total ?? 0}</strong><span>Reports</span></div>
              </div>
              <div className="chart-legend">{categoryData.map((item) => <span key={item.name}><i style={{ background: item.color }} />{item.name}<strong>{item.value}</strong></span>)}</div>
            </> : <div className="empty-state">No hazard categories to chart yet.</div>}
          </article>

          <article className="panel analytics-wide">
            <div className="panel-header"><div><span className="eyebrow">LOCATION INTELLIGENCE</span><h3>Most affected areas</h3></div></div>
            {areaData.length ? <div className="horizontal-chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={areaData} layout="vertical" margin={{ left: 18 }}>
                  <XAxis type="number" hide /><YAxis type="category" dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#475569', fontSize: 11 }} width={115} />
                  <Tooltip cursor={{ fill: 'rgba(37,99,235,.05)' }} contentStyle={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 10, color: '#0F172A' }} />
                  <Bar dataKey="value" name="Reports" fill="#2563EB" radius={[0, 5, 5, 0]} barSize={10} />
                </BarChart>
              </ResponsiveContainer>
            </div> : <div className="empty-state">No area breakdown is available yet.</div>}
          </article>

          <article className="panel severity-panel">
            <div className="panel-header"><div><span className="eyebrow">SEVERITY</span><h3>Risk profile</h3></div></div>
            {severityData.length ? <div className="severity-bars">
              {severityData.map((item) => {
                const total = severityData.reduce((sum, severity) => sum + severity.value, 0);
                const percentage = total ? Math.round(item.value / total * 100) : 0;
                return <div key={item.name}><span><i style={{ background: item.color }} />{item.name}</span><strong>{percentage}%</strong><div><b style={{ width: `${percentage}%`, background: item.color }} /></div></div>;
              })}
            </div> : <div className="empty-state"><AlertTriangle size={16} />No severity totals available.</div>}
          </article>
        </section>
      )}
      <p className="data-disclaimer">Counts and charts come from the backend aggregate. Transport statistics and route-matched congestion are not provided by the current API.</p>
    </div>
  );
}

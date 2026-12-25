import { api, isMockMode } from './api';
import { hazards as demoHazards, journeyAlternatives, qingqiRoutes as demoQingqiRoutes, routes as demoRoutes } from '../data/mockData';

const hazardTypeLabels = {
  flood: 'Flood',
  jam: 'Traffic Jam',
  block: 'Road Block',
  accident: 'Accident',
};
const transportColors = { BRT: '#2563EB', public_bus: '#16A34A', qingqi: '#D97706' };
export const karachiReportLocations = {
  'Shahrah-e-Faisal': [67.0711, 24.8607],
  'University Road': [67.112, 24.927],
  'Teen Talwar': [67.0302, 24.8171],
  'Gulshan Chowrangi': [67.0858, 24.9235],
  NIPA: [67.0975, 24.9167],
  'Korangi Crossing': [67.129, 24.8124],
  Saddar: [67.0215, 24.8584],
  Clifton: [67.0306, 24.8138],
  'Tariq Road': [67.0625, 24.8735],
  'MA Jinnah Road': [67.011, 24.8615],
};

function relativeTime(value) {
  if (!value) return 'Time unavailable';
  const seconds = Math.round((new Date(value).getTime() - Date.now()) / 1000);
  const units = [
    ['year', 31536000],
    ['month', 2592000],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ];
  const formatter = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) return formatter.format(Math.round(seconds / size), unit);
  }
  return formatter.format(seconds, 'second');
}

export function toHazardViewModel(hazard) {
  if (hazard._id === undefined) return hazard;
  const coordinates = hazard.location?.coordinates || [];
  return {
    id: hazard._id,
    title: hazard.title,
    category: hazardTypeLabels[hazard.type] || hazard.type,
    location: hazard.area,
    area: hazard.area,
    severity: hazard.severity,
    time: relativeTime(hazard.createdAt),
    lat: coordinates[1],
    lng: coordinates[0],
    confirmations: hazard.confirmationsCount || 0,
    status: hazard.status,
    sourceType: hazard.sourceType,
    isAiClassified: hazard.isAiClassified,
    aiSummary: hazard.aiSummary,
    alternateAdvice: hazard.alternateAdvice,
    createdAt: hazard.createdAt,
  };
}

function toRouteViewModel(route) {
  const mode = route.transportType || route.mode;
  const stopList = Array.isArray(route.stops) ? route.stops : [];
  const stopCount = stopList.length || route.stops || 'Not provided';
  return {
    id: route._id || route.id,
    name: route.name,
    mode: mode === 'public_bus' ? 'Public bus' : mode,
    transportType: mode,
    color: route.color || transportColors[mode] || '#64748B',
    status: route.isDemo ? 'Demonstration' : (route.verificationStatus || route.status || 'Community Submitted'),
    verificationStatus: route.verificationStatus,
    from: stopList[0]?.name || route.from || route.corridor?.split(/\s[-–]\s/)[0] || 'Not provided',
    to: stopList[stopList.length - 1]?.name || route.to || route.corridor?.split(/\s[-–]\s/).slice(-1)[0] || 'Not provided',
    stops: stopCount,
    stopNames: stopList.map((stop) => stop.name),
    duration: 'Not provided',
    frequency: 'Not provided',
    corridor: route.corridor,
    trackingMode: route.trackingMode || 'ESTIMATED',
    isDemo: Boolean(route.isDemo),
  };
}

function toCommunityRouteViewModel(route) {
  if (route.id !== undefined) return route;
  const stops = route.stops || [];
  return {
    id: route._id,
    name: route.routeName,
    routeName: route.routeName,
    mode: route.transportType,
    corridor: route.corridor,
    boarding: stops[0]?.name || 'Not provided',
    dropoff: stops[stops.length - 1]?.name || 'Not provided',
    areas: stops.map((stop) => stop.name),
    duration: 'Not provided',
    fare: 'Not provided',
    verification: route.status?.replaceAll('_', ' ') || 'community submitted',
    connections: [],
    description: route.description || '',
    trackingMode: route.trackingMode || 'ESTIMATED',
  };
}

export async function getHazards(params = {}) {
  if (isMockMode) {
    const items = demoHazards.filter((item) => !params.status || params.status === 'active' || item.status.toLowerCase() === params.status);
    return { items, pagination: { total: items.length, page: 1, pages: 1 } };
  }
  const response = await api.get('/hazards', { params: { limit: 100, ...params } });
  return { ...response.data, items: response.data.data.map(toHazardViewModel) };
}

export async function getAnalytics(days = 30) {
  if (isMockMode) {
    const active = demoHazards.filter((hazard) => hazard.status !== 'Resolved');
    const countBy = (key, value) => demoHazards.filter((hazard) => hazard[key] === value).length;
    return {
      total: demoHazards.length,
      active: active.length,
      highSeverity: countBy('severity', 'high'),
      resolved: demoHazards.length - active.length,
      todayReports: demoHazards.length,
      byType: Object.entries(hazardTypeLabels).map(([key, label]) => ({
        _id: key,
        name: label,
        count: countBy('category', label),
      })),
      bySeverity: ['high', 'medium', 'low'].map((severity) => ({
        _id: severity,
        count: countBy('severity', severity),
      })),
      byArea: [],
      dailyTrend: [],
      windowDays: days,
    };
  }
  const response = await api.get('/hazards/analytics', { params: { days } });
  return response.data.data;
}

export async function getTransportRoutes(params = {}) {
  if (isMockMode) return demoRoutes.map(toRouteViewModel);
  const response = await api.get('/transport/routes', { params: { limit: 100, ...params } });
  return response.data.data.map(toRouteViewModel);
}

export async function getCommunityRoutes(params = {}) {
  if (isMockMode) return demoQingqiRoutes;
  const response = await api.get('/transport/community-routes', { params: { limit: 100, ...params } });
  return response.data.data.map(toCommunityRouteViewModel);
}

export async function submitCommunityRoute(payload) {
  if (isMockMode) throw new Error('Disable offline demo mode to submit routes to the backend.');
  const response = await api.post('/transport/community-routes', payload);
  return toCommunityRouteViewModel(response.data.data);
}

export async function getSavedJourneys() {
  const response = await api.get('/transport/saved-journeys');
  return response.data.data;
}

export async function saveJourney(payload) {
  const response = await api.post('/transport/saved-journeys', payload);
  return response.data.data;
}

export async function deleteSavedJourney(id) {
  const response = await api.delete(`/transport/saved-journeys/${encodeURIComponent(id)}`);
  return response.data.data;
}

export async function triageHazard(text) {
  if (isMockMode) {
    const normalized = text.toLowerCase();
    const type = /pani|water|rain|barish|flood/.test(normalized)
      ? 'flood'
      : /accident|collision|crash/.test(normalized)
        ? 'accident'
        : /block|closed|blocked/.test(normalized)
          ? 'block'
          : 'jam';
    return {
      type,
      severity: type === 'flood' ? 'high' : 'medium',
      area: 'Unspecified',
      title: `${hazardTypeLabels[type]} reported`,
      aiSummary: 'Demo classification only; not verified.',
      alternateAdvice: 'Check local conditions before changing your route.',
      isAiClassified: false,
    };
  }
  const response = await api.post('/hazards/triage', { text });
  return response.data.data;
}

export async function createHazard(payload) {
  if (isMockMode) throw new Error('Disable offline demo mode to submit reports to the backend.');
  const response = await api.post('/hazards', payload);
  return toHazardViewModel(response.data.data);
}

export async function planJourney(origin, destination) {
  if (isMockMode) {
    return {
      origin,
      destination,
      estimateQuality: 'demo',
      options: journeyAlternatives.map((route) => ({
        mode: route.modes.join(' + '),
        segments: route.modes,
        estimatedDurationMinutes: Number.parseInt(route.duration, 10),
        estimatedFarePKR: { min: Number.parseInt(route.fare.replace(/\D/g, ''), 10), max: Number.parseInt(route.fare.replace(/\D/g, ''), 10) },
        hazardDelayMinutes: Number.parseInt(route.congestion.replace(/\D/g, ''), 10),
        estimateLabel: 'Demonstration estimate; not live fare or traffic data.',
      })),
    };
  }
  const response = await api.post('/transport/journey-plan', { origin, destination });
  return response.data.data;
}

export async function startRushHourSimulation() {
  const response = await api.post('/hazards/simulation/start');
  return response.data.data;
}

export async function resetRushHourSimulation() {
  const response = await api.post('/hazards/simulation/reset');
  return response.data.data;
}

export async function getApiHealth() {
  const response = await api.get('/health');
  return response.data.data;
}

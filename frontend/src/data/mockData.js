export const hazards = [
  { id: 1, title: 'Waterlogging after rain', location: 'University Road', area: 'Gulshan-e-Iqbal', category: 'Flood', severity: 'high', time: '4 min ago', lat: 24.9226, lng: 67.0915, confirmations: 18, status: 'Community Verified' },
  { id: 2, title: 'Heavy traffic congestion', location: 'Shahrah-e-Faisal', area: 'PECHS', category: 'Traffic Jam', severity: 'medium', time: '8 min ago', lat: 24.8662, lng: 67.0618, confirmations: 12, status: 'Community Verified' },
  { id: 3, title: 'Diversion due to repair work', location: 'Tariq Road', area: 'Bahadurabad', category: 'Road Block', severity: 'medium', time: '14 min ago', lat: 24.8732, lng: 67.0647, confirmations: 7, status: 'Under Review' },
  { id: 4, title: 'Minor collision', location: 'Teen Talwar', area: 'Clifton', category: 'Accident', severity: 'low', time: '21 min ago', lat: 24.8299, lng: 67.0338, confirmations: 9, status: 'Community Verified' },
  { id: 5, title: 'Road submerged near crossing', location: 'Korangi Crossing', area: 'Korangi', category: 'Flood', severity: 'high', time: '26 min ago', lat: 24.8271, lng: 67.1398, confirmations: 24, status: 'Community Verified' },
  { id: 6, title: 'Slow moving traffic', location: 'MA Jinnah Road', area: 'Saddar', category: 'Traffic Jam', severity: 'medium', time: '31 min ago', lat: 24.8616, lng: 67.0101, confirmations: 5, status: 'Under Review' },
];

export const routes = [
  { id: 'gl', name: 'Green Line', mode: 'BRT', color: '#22C55E', status: 'Demo', from: 'Surjani Town', to: 'Municipal Park', stops: 22, duration: '68 min', frequency: 'Every 8–12 min' },
  { id: 'ol', name: 'Orange Line', mode: 'BRT', color: '#F59E0B', status: 'Demo', from: 'Orangi Town', to: 'Town Jail Chowrangi', stops: 14, duration: '42 min', frequency: 'Every 10–15 min' },
  { id: 'pbs', name: 'Peoples Bus', mode: 'Bus', color: '#2563EB', status: 'Community', from: 'Multiple corridors', to: 'Citywide', stops: 'Varies', duration: 'Route dependent', frequency: 'Varies by route' },
  { id: 'ev', name: 'EV Bus', mode: 'Electric bus', color: '#38BDF8', status: 'Demonstration', from: 'Selected corridors', to: 'Selected stops', stops: 'Varies', duration: 'Route dependent', frequency: 'Check live service' },
];

export const vehicles = [
  { id: 'GL-042', route: 'Green Line', type: 'BRT', lat: 24.9240, lng: 67.0515, speed: '34 km/h', updated: '12 sec ago' },
  { id: 'PBS-118', route: 'Peoples Bus', type: 'Bus', lat: 24.8818, lng: 67.0668, speed: '21 km/h', updated: '28 sec ago' },
  { id: 'OL-017', route: 'Orange Line', type: 'BRT', lat: 24.9498, lng: 67.0108, speed: '29 km/h', updated: '41 sec ago' },
];

export const qingqiRoutes = [
  { id: 1, name: 'Gulshan–NIPA Loop', boarding: 'Gulshan Chowrangi', dropoff: 'NIPA Chowrangi', areas: ['Gulshan 13D', 'Baloch Colony'], duration: '18–25 min', fare: 'Rs 60–100', verification: 'Community Verified', connections: ['Green Line', 'Peoples Bus'] },
  { id: 2, name: 'Clifton–Teen Talwar', boarding: 'Bilawal Chowrangi', dropoff: 'Teen Talwar', areas: ['Clifton Block 9', 'Bath Island'], duration: '12–18 min', fare: 'Rs 40–80', verification: 'Under Review', connections: ['Shared Rickshaw'] },
  { id: 3, name: 'Saddar–MA Jinnah Corridor', boarding: 'Empress Market', dropoff: 'Tower', areas: ['Preedy', 'Light House'], duration: '15–22 min', fare: 'Rs 50–90', verification: 'Community Submitted', connections: ['Peoples Bus', 'Minibus'] },
];

export const journeyAlternatives = [
  { id: 1, modes: ['Bus', 'Walking'], label: 'Lowest estimated cost', duration: '38 min', fare: 'Rs 55', transfers: 1, walking: '620 m', hazards: 2, congestion: '+4 min', fastest: false, cheap: true, safe: false },
  { id: 2, modes: ['BRT', 'Walking'], label: 'Fastest', duration: '31 min', fare: 'Rs 90', transfers: 1, walking: '480 m', hazards: 1, congestion: '+7 min', fastest: true, cheap: false, safe: false },
  { id: 3, modes: ['Qingqi', 'BRT', 'Walking'], label: 'Fewer reported hazards', duration: '36 min', fare: 'Rs 120', transfers: 2, walking: '350 m', hazards: 0, congestion: '+5 min', fastest: false, cheap: false, safe: true },
];

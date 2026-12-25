import { useEffect, useMemo } from 'react';
import L from 'leaflet';
import { CircleMarker, MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';

const karachiCenter = [24.8607, 67.0011];
const severityColors = { high: '#DC2626', medium: '#D97706', low: '#EAB308' };
const vehicleIcon = L.divIcon({
  className: 'vehicle-map-marker',
  html: '<span>B</span>',
  iconSize: [30, 30],
  iconAnchor: [15, 15],
});

function createHazardIcon(severity) {
  const color = severityColors[severity] || '#64748B';
  const mark = severity === 'low' ? 'i' : '!';
  return L.divIcon({
    className: 'hazard-map-marker',
    html: `<span style="--marker-color:${color}">${mark}</span>`,
    iconSize: [32, 32],
    iconAnchor: [16, 26],
    popupAnchor: [0, -23],
  });
}

function RecenterMap({ location }) {
  const map = useMap();
  useEffect(() => {
    map.setView(location || karachiCenter, location ? 14 : 12);
  }, [location, map]);
  return null;
}

export default function MapView({ hazards = [], vehicles = [], filters = ['high', 'medium', 'low'], height = '420px', userLocation = null }) {
  const visibleHazards = useMemo(() => hazards.filter((hazard) => (
    filters.includes(hazard.severity) && Number.isFinite(hazard.lat) && Number.isFinite(hazard.lng)
  )), [filters, hazards]);

  return (
    <div className="leaflet-map-shell" style={{ height }}>
      <MapContainer center={karachiCenter} zoom={12} scrollWheelZoom className="leaflet-map-view">
        <TileLayer
          attribution="&copy; OpenStreetMap contributors &copy; CARTO"
          url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
          subdomains="abcd"
          maxZoom={20}
        />
        <RecenterMap location={userLocation} />
        {visibleHazards.map((hazard) => (
          <Marker key={hazard.id} position={[hazard.lat, hazard.lng]} icon={createHazardIcon(hazard.severity)}>
            <Popup>
              <div className="map-popup">
                <span className={`severity-pill ${hazard.severity}`}>{hazard.category} · {hazard.severity}</span>
                <strong>{hazard.title}</strong>
                <p>{hazard.location}</p>
                <small>{hazard.sourceType === 'simulated' ? 'DEMO SIMULATION' : 'Community report'} · {hazard.time}</small>
              </div>
            </Popup>
          </Marker>
        ))}
        {vehicles.map((vehicle) => (
          <Marker key={vehicle.id} position={[vehicle.lat, vehicle.lng]} icon={vehicleIcon}>
            <Popup>
              <div className="map-popup">
                <span className="sim-badge">SIMULATED VEHICLE</span>
                <strong>{vehicle.route} · {vehicle.id}</strong>
                <p>{vehicle.speed} · Updated {vehicle.updated}</p>
              </div>
            </Popup>
          </Marker>
        ))}
        {userLocation && (
          <CircleMarker center={userLocation} radius={8} pathOptions={{ color: '#FFFFFF', weight: 3, fillColor: '#2563EB', fillOpacity: 1 }}>
            <Popup>Your current location</Popup>
          </CircleMarker>
        )}
      </MapContainer>
      <span className="map-provider-label">CARTO · OpenStreetMap</span>
    </div>
  );
}

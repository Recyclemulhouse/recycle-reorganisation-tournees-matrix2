import React, { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const markerIcon = L.icon({
  iconUrl: '/marker.png',
  iconSize: [30, 40],
  iconAnchor: [15, 40],
});

const MapUpdater = ({ lat, lng }: { lat: number; lng: number }) => {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng], map.getZoom());
  }, [lat, lng, map]);
  return null;
};

const MapClickHandler = ({ onUpdate }: { onUpdate: (lat: number, lng: number) => void }) => {
  useMapEvents({
    click(e) {
      onUpdate(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
};

const ClickableMap = ({ lat, lng, onUpdate }: { lat: number; lng: number; onUpdate: (lat: number, lng: number) => void }) => {
  return (
    <MapContainer center={[lat, lng]} zoom={15} style={{ height: '300px', width: '100%' }}>
      <TileLayer
        attribution='© OpenStreetMap contributors'
        url='https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
      />
      <Marker position={[lat, lng]} icon={markerIcon} />
      <MapUpdater lat={lat} lng={lng} />
      <MapClickHandler onUpdate={onUpdate} />
    </MapContainer>
  );
};

export default ClickableMap;

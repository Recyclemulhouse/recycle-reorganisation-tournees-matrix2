'use client';

import React, { useEffect } from 'react';
import {
  MapContainer,
  TileLayer,
  useMap,
  Marker,
  Popup,
} from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet-routing-machine';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { ClientData, Disponibilite } from '@/app/lib/definition';

/***************************
 * Types & helpers
 ***************************/
export type LatLng = {
  lat: number;
  lng: number;
  name?: string;
  bucket5?: number;
  bucket22?: number;
  bucket120?: number;
  markerType?: 'all' | 'orphan';
  entreprise?: string; // Ajout de l'identifiant entreprise pour identifier le client
};

export interface Tournee {
  id: string;
  color: string;
  waypoints: LatLng[]; // entreprises dans l'ordre
  date: Date; // date de la tournée
}

interface ClientMapsProps {
  depot: LatLng;
  tournees: Tournee[];
  extraMarkers?: LatLng[];
  showNames: boolean;
  showBuckets: boolean;
  clients?: ClientData[];
  disponibilites?: Disponibilite[];
  selectedDate?: Date;
}

/** Icône cercle principal (tournées + dépôt) */
const circleIcon = (label: string, color: string): L.DivIcon =>
  L.divIcon({
    html: `<div style="background:${color};width:24px;height:24px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff;font-size:12px;">${label}</div>`,
    className: '',
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });

/** Icône plus discrète pour "toutes les entreprises" */
const smallCircleIcon = (color: string): L.DivIcon =>
  L.divIcon({
    html: `<div style="background:${color};width:14px;height:14px;border-radius:50%;border:1px solid #fff;"></div>`,
    className: '',
    iconSize: [14, 14],
    iconAnchor: [7, 7],
  });

// Fonction pour obtenir les horaires d'un client pour une date donnée
const getClientSchedule = (client: ClientData, disponibilites: Disponibilite[], selectedDate: Date): string => {
  const selectedDay = format(selectedDate, 'EEEE', { locale: fr }).toLowerCase() as 
    'lundi' | 'mardi' | 'mercredi' | 'jeudi' | 'vendredi' | 'samedi' | 'dimanche';

  const disponibiliteDuJour = disponibilites.find(
    (d) => d.entreprise === client.entreprise && d.jour === selectedDay
  );

  if (!disponibiliteDuJour) {
    return 'Aucun horaire défini';
  }

  const horaires: string[] = [];
  
  if (disponibiliteDuJour.matin_debut && disponibiliteDuJour.matin_fin) {
    horaires.push(`Matin: ${disponibiliteDuJour.matin_debut}-${disponibiliteDuJour.matin_fin}`);
  }
  
  if (disponibiliteDuJour.apresmidi_debut && disponibiliteDuJour.apresmidi_fin) {
    horaires.push(`Après-midi: ${disponibiliteDuJour.apresmidi_debut}-${disponibiliteDuJour.apresmidi_fin}`);
  }

  return horaires.length > 0 ? horaires.join(' | ') : 'Aucun horaire défini';
};

/***************************
 * Routing layer sécurisé
 ***************************/
const RoutingLayer: React.FC<{
  tournees: Tournee[];
  depot: LatLng;
  showNames: boolean;
  showBuckets: boolean;
  clients?: ClientData[];
  disponibilites?: Disponibilite[];
}> = ({ tournees, depot, showNames, showBuckets, clients = [], disponibilites = [] }) => {
  const map = useMap();

  useEffect(() => {
    const controls: L.Routing.Control[] = [];

    tournees.forEach((tour) => {
      if (tour.waypoints.length === 0) return;

      const wp = [
        L.Routing.waypoint(
          L.latLng(depot.lat, depot.lng),
          depot.name ?? 'Dépôt',
        ),
        ...tour.waypoints.map((p) =>
          L.Routing.waypoint(L.latLng(p.lat, p.lng), p.name),
        ),
        L.Routing.waypoint(
          L.latLng(depot.lat, depot.lng),
          depot.name ?? 'Dépôt',
        ),
      ];

      const ctl = L.Routing.control({
        waypoints: wp,
        // @ts-expect-error – props hors définition
        draggableWaypoints: false,
        addWaypoints: false,
        fitSelectedRoutes: false,
        show: false,
        lineOptions: {
          styles: [{ color: tour.color, weight: 4, opacity: 0.8 }],
          extendToWaypoints: false,
          missingRouteTolerance: 0,
        },
        createMarker: (i: number, waypoint: L.Routing.Waypoint): L.Marker  => {
          const isDepot = i === 0 || i === wp.length - 1;
          const label = isDepot ? 'D' : i.toString();
          const color = isDepot ? '#000' : tour.color;

          const latData = isDepot ? depot : tour.waypoints[i - 1];

          const marker = L.marker(waypoint.latLng, {
            icon: circleIcon(label, color),
          });

          const lines: string[] = [];
          if (showNames && waypoint.name) lines.push(`<strong>${waypoint.name}</strong>`);
          
          // Ajouter les horaires si ce n'est pas le dépôt et qu'on a les données
          if (!isDepot && latData?.entreprise) {
            const client = clients.find(c => c.entreprise === latData.entreprise);
            if (client) {
              const horaires = getClientSchedule(client, disponibilites, new Date(tour.date));
              lines.push(`<em>${horaires}</em>`);
            }
          }

          if (showBuckets && latData?.bucket5 !== undefined) {
            lines.push(
              `5L:${latData.bucket5} • 22L:${latData.bucket22} • 120L:${latData.bucket120}`,
            );
          }
          if (lines.length) {
            // Affichage uniquement au clic sur le marqueur.
            marker.bindPopup(lines.join('<br/>'), {
              autoPan: true,
            });
          }
          return marker;
        },
        router: new L.Routing.OSRMv1({
          serviceUrl: 'https://router.project-osrm.org/route/v1',
        }),
      });

      ctl.addTo(map);
      controls.push(ctl);

      const container = ctl.getContainer();
      if (container) container.style.display = 'none';
    });

    return () => {
      controls.forEach((ctl) => {
        try {
          // ⟵ 1. annuler les requêtes en cours (si dispo)
          (ctl.getRouter?.() as any)?.abort?.();

          // ⟵ 2. enlever proprement le contrôle
          ctl.getPlan().setWaypoints([]);
          ctl.hide(); // masque le contrôle

        } catch (err) {
          console.warn('Erreur lors du retrait du RoutingControl:', err);
        }
      });
    };

  }, [tournees, depot, showNames, showBuckets, map, clients, disponibilites]);

  return null;
};


/***************************
 * Layer auto-fit bounds
 ***************************/
const FitBounds: React.FC<{ depot: LatLng; tournees: Tournee[] }> = ({
  depot,
  tournees,
}) => {
  const map = useMap();

  useEffect(() => {
    const points: L.LatLngTuple[] = [[depot.lat, depot.lng]];
    tournees.forEach((t) =>
      t.waypoints.forEach((w) => points.push([w.lat, w.lng])),
    );

    if (points.length > 1) {
      map.fitBounds(L.latLngBounds(points), { padding: [50, 50] });
    } else {
      map.setView([depot.lat, depot.lng], 12);
    }
  }, [depot, tournees, map]);

  return null;
};

/***************************
 * Composant carte
 ***************************/
const ClientMaps: React.FC<ClientMapsProps> = ({
  depot,
  tournees,
  extraMarkers = [],
  showNames,
  showBuckets,
  clients = [],
  disponibilites = [],
  selectedDate = new Date(),
}) => {

  return (
    <MapContainer
      center={[depot.lat, depot.lng]}
      zoom={12}
      style={{ height: '100%', width: '100%' }}
      scrollWheelZoom
    >
      <TileLayer url='https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png' />

      {/* Clients hors tournée */}
      {extraMarkers.map((p, i) => {
        const lines: string[] = [];
        if (showNames && p.name) lines.push(`<strong>${p.name}</strong>`);
        
        // Ajouter les horaires si on a l'identifiant entreprise
        if (p.entreprise) {
          const client = clients.find(c => c.entreprise === p.entreprise);
          if (client) {
            const horaires = getClientSchedule(client, disponibilites, selectedDate);
            lines.push(`<em>${horaires}</em>`);
          }
        }
        
        if (showBuckets) {
          lines.push(
            `5L:${p.bucket5} • 22L:${p.bucket22} • 120L:${p.bucket120}`,
          );
        }
        return (
          <Marker
            key={`extra-${i}`}
            position={[p.lat, p.lng]}
            icon={smallCircleIcon(
              p.markerType === 'orphan' ? '#ff1493' : '#166534',
            )}
          >
            {lines.length > 0 && (
              <Popup>
                <span dangerouslySetInnerHTML={{ __html: lines.join('<br/>') }} />
              </Popup>
            )}
          </Marker>
        );
      })}

      <RoutingLayer
        depot={depot}
        tournees={tournees}
        showNames={showNames}
        showBuckets={showBuckets}
        clients={clients}
        disponibilites={disponibilites}
      />
      <FitBounds depot={depot} tournees={tournees} />
    </MapContainer>
  );
};

export default ClientMaps;
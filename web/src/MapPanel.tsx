import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import './map-panel.css';
import type { Center, Roadside } from './types';

type Coordinates = { lat: number; lng: number };
type MapPoint = {
  id: string;
  lat: number;
  lng: number;
  kind: 'workshop' | 'roadside';
  title: string;
  subtitle: string;
};

// OpenFreeMap explicitly supports browser maps without an API key.
// Unlike the previous OSM community raster endpoint, the service is intended for app maps.
const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
const DHAKA: Coordinates = { lat: 23.7806, lng: 90.4074 };

function validPoint(lat: number | null, lng: number | null): lat is number {
  return lat != null && lng != null &&
    Number.isFinite(Number(lat)) && Number.isFinite(Number(lng)) &&
    Number(lat) >= -90 && Number(lat) <= 90 &&
    Number(lng) >= -180 && Number(lng) <= 180;
}

export function MapPanel({
  centers,
  requests = [],
  focus
}: {
  centers: Center[];
  requests?: Roadside[];
  focus?: Coordinates;
}) {
  const mapHost = useRef<HTMLDivElement>(null);
  const [hasError, setHasError] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const points: MapPoint[] = [
    ...centers.filter(c => validPoint(c.latitude, c.longitude)).map(c => ({
      id: c.id,
      lat: Number(c.latitude),
      lng: Number(c.longitude),
      kind: 'workshop' as const,
      title: c.name,
      subtitle: c.address
    })),
    ...requests.filter(r => validPoint(r.latitude, r.longitude)).map(r => ({
      id: r.id,
      lat: Number(r.latitude),
      lng: Number(r.longitude),
      kind: 'roadside' as const,
      title: 'Roadside assistance',
      subtitle: r.problem + ' · ' + r.status
    }))
  ];
  const locationKey = JSON.stringify({points,focus});

  useEffect(() => {
    if (!mapHost.current) return;
    let map!: maplibregl.Map;
    let disposed = false;
    const markers: maplibregl.Marker[] = [];

    try {
      setLoaded(false);
      setHasError(false);
      const initial = focus ?? (points.length ? points[0] : DHAKA);
      map = new maplibregl.Map({
        container: mapHost.current,
        style: MAP_STYLE,
        center: [initial.lng, initial.lat],
        zoom: 12,
        attributionControl: false
      });
      map.addControl(new maplibregl.NavigationControl({showCompass: false}), 'top-left');
      map.addControl(new maplibregl.AttributionControl({
        compact: false,
        customAttribution: '© OpenStreetMap contributors · © OpenFreeMap'
      }), 'bottom-right');

      map.on('load', () => {
        if (disposed) return;
        setLoaded(true);
        setHasError(false);

        for (const point of points) {
          const title = document.createElement('strong');
          title.textContent = point.title;
          const subtitle = document.createElement('p');
          subtitle.textContent = point.subtitle;
          const content = document.createElement('div');
          content.append(title, subtitle);
          const marker = new maplibregl.Marker({
            color: point.kind === 'roadside' ? '#f97316' : '#2563eb'
          })
            .setLngLat([point.lng, point.lat])
            .setPopup(new maplibregl.Popup({offset: 24}).setDOMContent(content))
            .addTo(map);
          markers.push(marker);
        }

        if (!focus && points.length > 1) {
          const bounds = new maplibregl.LngLatBounds();
          for (const point of points) bounds.extend([point.lng, point.lat]);
          map.fitBounds(bounds, {padding: 55, maxZoom: 14, duration: 0});
        }
      });

      map.on('error', (event) => {
        if (disposed) return;
        console.error('Map basemap loading error:', event.error);
        // A blocked style must show an explicit message, not a wall of error tiles.
        if (!map.isStyleLoaded()) setHasError(true);
      });
    } catch (error) {
      console.error('Map initialization error:', error);
      setHasError(true);
    }

    return () => {
      disposed = true;
      for (const marker of markers) marker.remove();
      map?.remove();
    };
  }, [locationKey]);

  return (
    <div className="mapbox ft-map-panel">
      <div ref={mapHost} className="ft-map-canvas" aria-label="Map of service center and shared roadside locations" />
      {!loaded && !hasError && <div className="ft-map-loading" role="status">Loading map…</div>}
      {hasError && (
        <div className="ft-map-error" role="alert">
          <strong>Map tiles are unavailable</strong>
          <span>Check your internet connection and refresh this page. Saved service-center and roadside records are unaffected.</span>
        </div>
      )}
    </div>
  );
}

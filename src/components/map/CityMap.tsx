'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import {
  MetricKey,
  METRIC_LABELS,
  colorForValue,
  createLegendControl,
} from './LegendControl';

type CityMapProps = {
  metric: MetricKey;
  onSelect?: (props: Record<string, any>) => void;
  focusPoint?: { lat: number; lon: number } | null;
  focusRadiusMeters?: number;
};

export default function CityMap({
  metric,
  onSelect,
  focusPoint,
  focusRadiusMeters = 3000,
}: CityMapProps) {
  const mapRef = useRef<L.Map | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const geoJsonLayerRef = useRef<L.GeoJSON | null>(null);
  const circleRef = useRef<L.Circle | null>(null);
  const legendRef = useRef<L.Control | null>(null);

  useEffect(() => {
    if (mapRef.current || !containerRef.current) return;

    const map = L.map(containerRef.current, {
      center: [39, 35],
      zoom: 6,
      doubleClickZoom: false,
      scrollWheelZoom: true,
      zoomControl: false,
    });
    mapRef.current = map;

    // ---- LABELS pane
    map.createPane('labels');
    map.getPane('labels')!.style.zIndex = '650';
    map.getPane('labels')!.style.pointerEvents = 'none';

    // ---- BASE (çok sade)
    L.tileLayer(
      'https://{s}.basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}{r}.png',
      {
        maxZoom: 19,
        detectRetina: true,
        attribution: '&copy; OpenStreetMap &copy; CARTO',
      }
    ).addTo(map);

    // ---- (OPSİYONEL) HILLSHADE doku
    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/ELEVATION/World_Hillshade/MapServer/tile/{z}/{y}/{x}',
      { opacity: 0.25, maxZoom: 19, detectRetina: true }
    ).addTo(map);

    // ---- LABELS (hafif)
    L.tileLayer(
      'https://{s}.basemaps.cartocdn.com/light_only_labels/{z}/{x}/{y}{r}.png',
      { pane: 'labels', opacity: 0.5, maxZoom: 19, detectRetina: true }
    ).addTo(map);

    // zoom control
    L.control.zoom({ position: 'bottomright' }).addTo(map);

    // dblclick fly
    map.on('dblclick', (e: L.LeafletMouseEvent) => {
      map.flyTo(e.latlng, Math.max(map.getZoom() + 2, 10), { duration: 0.6 });
    });

    // legend
    const legend = createLegendControl(L, () => metric);
    legend.addTo(map);
    legendRef.current = legend;

    // ---- GEOJSON (whenReady + cancel guard)
    let cancelled = false;
    map.whenReady(async () => {
      try {
        const res = await fetch('/data/regions.tr.geojson');
        if (!res.ok) throw new Error('GeoJSON yüklenemedi');
        const geojson = await res.json();
        if (cancelled || !mapRef.current) return;

        const baseStroke = 'rgba(255,130,60,0.55)';

        const layer = L.geoJSON(geojson, {
          style: (feature: any): L.PathOptions => {
            const v = feature?.properties?.[metric] as number | undefined;
            return {
              color: baseStroke,
              weight: 1.25,
              opacity: 1,
              lineJoin: 'round',
              lineCap: 'round',
              fillColor: colorForValue(v),
              fillOpacity: 0.28,
              className: 'region-shape',
            };
          },
          onEachFeature: (feature: any, layer: L.Layer) => {
            const nameTr = feature?.properties?.name_tr ?? 'Bölge';
            const v = feature?.properties?.[metric] as number | undefined;
            const html =
              `<div style="font-size:12px">
                 <div style="font-weight:600">${nameTr}</div>
                 <div>${METRIC_LABELS[metric]}: <b>${v ?? 0}%</b></div>
               </div>`;
            (layer as any).bindTooltip(html, {
              sticky: true,
              direction: 'top',
              opacity: 0.95,
              className: 'leaflet-tooltip',
            });

            (layer as any).on('mouseover', function (this: L.Path) {
              this.setStyle({ weight: 2, fillOpacity: 0.45, color: '#ffd2b3' });
            });
            (layer as any).on('mouseout', function (this: L.Path) {
              this.setStyle({ weight: 1.25, fillOpacity: 0.28, color: baseStroke });
            });
            (layer as any).on('click', () => onSelect?.(feature.properties));
          },
        });

        layer.addTo(mapRef.current);
        geoJsonLayerRef.current = layer;

        try {
          mapRef.current.fitBounds(layer.getBounds(), { padding: [20, 20] });
        } catch {}
      } catch (err) {
        console.error(err);
      }
    });

    return () => {
      cancelled = true;
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // metric değişiminde stil/tooltip/legend güncelle
  useEffect(() => {
    const geo = geoJsonLayerRef.current;
    if (!geo) return;

    const baseStroke = 'rgba(255,130,60,0.55)';
    (geo as any).setStyle((feature: any) => {
      const v = feature?.properties?.[metric] as number | undefined;
      return {
        color: baseStroke,
        weight: 1.25,
        fillColor: colorForValue(v),
        fillOpacity: 0.28,
      };
    });

    geo.eachLayer((layer: any) => {
      const f = layer.feature; if (!f?.properties) return;
      const html =
        `<div style="font-size:12px">
           <div style="font-weight:600">${f.properties.name_tr ?? 'Bölge'}</div>
           <div>${METRIC_LABELS[metric]}: <b>${f.properties[metric] ?? 0}%</b></div>
         </div>`;
      layer.bindTooltip(html, { sticky: true, direction: 'top', opacity: 0.95, className: 'leaflet-tooltip' });
    });

    if (legendRef.current && (legendRef.current as any).update) {
      (legendRef.current as any).update(metric);
    }
  }, [metric]);

  // arama dairesi
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!focusPoint) {
      if (circleRef.current) { circleRef.current.remove(); circleRef.current = null; }
      return;
    }

    const center = L.latLng(focusPoint.lat, focusPoint.lon);

    if (!circleRef.current) {
      circleRef.current = L.circle(center, {
        radius: focusRadiusMeters,
        color: '#ff7a2a',
        weight: 1.2,
        fillColor: '#ff7a2a',
        fillOpacity: 0.18,
      }).addTo(map);
    } else {
      circleRef.current.setLatLng(center);
      circleRef.current.setRadius(focusRadiusMeters);
    }

    map.flyTo(center, 12, { duration: 0.6 });
  }, [focusPoint, focusRadiusMeters]);

  return (
    <div className="w-full h-[70vh] rounded-2xl overflow-hidden">
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
}

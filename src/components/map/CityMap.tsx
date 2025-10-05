'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import {
  MetricKey,
  METRIC_LABELS,
  colorForValue,
  createLegendControl,
} from './LegendControl';

const TURKEY_BOUNDS = L.latLngBounds([35.5, 25.5], [42.5, 45.5]);
const PROVINCE_ZOOM = 6;
const DISTRICT_ZOOM = 9;

type Manifest = {
  levels: {
    province: { path: string; id: string; name: string };
    district?: { path: string; id: string; parent_id: string; name: string };
  };
  metrics: Record<string, string>;
};

type CityMapProps = {
  metric: MetricKey;
  onSelect?: (props: Record<string, any>) => void;
  focusPoint?: { lat: number; lon: number } | null;
  focusRadiusMeters?: number;
  searchQuery?: string;
};

export default function CityMap({
  metric,
  onSelect,
  focusPoint,
  focusRadiusMeters = 3000,
  searchQuery,
}: CityMapProps) {
  const mapRef = useRef<L.Map | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const geoJsonLayerRef = useRef<L.GeoJSON | null>(null);
  const circleRef = useRef<L.Circle | null>(null);
  const circleLabelRef = useRef<L.Marker | null>(null);
  const legendRef = useRef<L.Control | null>(null);
  const svgRendererRef = useRef<L.SVG | null>(null);

  const manifestRef = useRef<Manifest | null>(null);
  const currentLevelRef = useRef<'province' | 'district'>('province');
  const currentProvinceIdRef = useRef<string | null>(null);
  const loadTokenRef = useRef(0);

  // util: locale-insensitive lower
  const norm = (s?: string) => (s ?? '').toLocaleLowerCase('tr');

  async function loadManifest(): Promise<Manifest> {
    if (manifestRef.current) return manifestRef.current;
    const res = await fetch('/data/manifest.json');
    if (!res.ok) throw new Error('manifest.json bulunamadı');
    const m = (await res.json()) as Manifest;
    manifestRef.current = m;
    return m;
  }

  function applySearchHighlight(
    map: L.Map,
    layer: L.GeoJSON | null,
    nameField: string,
    q: string | undefined
  ) {
    if (!layer) return;
    const query = norm(q);
    let bounds: L.LatLngBounds | null = null;

    layer.eachLayer((lay: any) => {
      const name = norm(lay?.feature?.properties?.[nameField]);
      const hit = query.length > 0 && name.includes(query);
      lay.setStyle?.({
        weight: hit ? 2 : 0.8,
        color: hit ? '#ffffff' : 'rgba(255,130,60,0.2)',
        fillOpacity: hit ? 0.75 : 0.55,
      });
      if (hit && lay.getBounds) {
        bounds = bounds ? bounds.extend(lay.getBounds()) : lay.getBounds();
      }
    });

    if (bounds) {
      map.fitBounds(bounds, { padding: [28, 28] });
    }
  }

  async function loadChoropleth(
    map: L.Map,
    level: 'province' | 'district',
    metricKey: MetricKey
  ) {
    if (!map || !map.getPane('overlayPane')) return;

    const token = ++loadTokenRef.current;
    const m = await loadManifest();
    const LCFG =
      level === 'province'
        ? m.levels.province
        : (m.levels.district as NonNullable<Manifest['levels']['district']>);

    const res = await fetch(LCFG.path);
    if (!res.ok) return;
    const gj = (await res.json()) as GeoJSON.FeatureCollection<
      GeoJSON.Geometry,
      Record<string, any>
    >;

    const list = gj.features ?? [];
    const filtered =
      level === 'district' && currentProvinceIdRef.current
        ? list.filter(
            (f) =>
              f.properties?.[(LCFG as any).parent_id] ===
              currentProvinceIdRef.current
          )
        : list;

    const fc: GeoJSON.FeatureCollection = {
      type: 'FeatureCollection',
      features: filtered,
    };

    if (geoJsonLayerRef.current) {
      map.removeLayer(geoJsonLayerRef.current);
      geoJsonLayerRef.current = null;
    }

    const metricField = (m.metrics as any)[metricKey] ?? metricKey;

    const layer = L.geoJSON(fc as any, {
      renderer: svgRendererRef.current || undefined,
      style: (feature: any): L.PathOptions => {
        const v = feature?.properties?.[metricField] as number | undefined;
        return {
          className: 'region-shape',
          color: 'rgba(255,130,60,0.2)',
          weight: 0.8,
          opacity: 0.6,
          fillColor: colorForValue(v),
          fillOpacity: 0.55,
        };
      },
      onEachFeature: (feature: any, lay: L.Layer) => {
        const name = feature?.properties?.[LCFG.name] ?? 'Bölge';
        const v = feature?.properties?.[metricField] ?? 0;

        (lay as any).bindTooltip(
          `<div style="font-size:12px">
             <div style="font-weight:600">${name}</div>
             <div>${METRIC_LABELS[metricKey]}: <b>${v}%</b></div>
           </div>`,
          { sticky: true, direction: 'top', opacity: 0.95 }
        );

        (lay as any).on('click', async () => {
          if (level === 'province' && manifestRef.current?.levels.district) {
            currentProvinceIdRef.current = feature.properties?.[LCFG.id];
            currentLevelRef.current = 'district';
            await loadChoropleth(map, 'district', metricKey);
            requestAnimationFrame(() => {
              try {
                map.fitBounds((lay as any).getBounds(), { padding: [24, 24] });
              } catch {}
            });
          }
          onSelect?.(feature.properties);
        });
      },
    });

    requestAnimationFrame(() => {
      if (token !== loadTokenRef.current) return;
      layer.addTo(map);
      geoJsonLayerRef.current = layer;

      // initial search pass after load
      const q = (window as any).__CITYMAP_SEARCH__ as string | undefined;
      if (q && q.length > 0) applySearchHighlight(map, layer, LCFG.name, q);
    });
  }

  useEffect(() => {
    if (mapRef.current || !containerRef.current) return;

    const map = L.map(containerRef.current, {
      center: [39, 35],
      zoom: 6,
      minZoom: 5,
      maxZoom: 18,
      doubleClickZoom: false,
      scrollWheelZoom: true,
      zoomControl: false,
      maxBounds: TURKEY_BOUNDS,
      maxBoundsViscosity: 1.0,
    });
    mapRef.current = map;

    svgRendererRef.current = L.svg().addTo(map);

    // labels visible
    L.tileLayer(
      'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
      { maxZoom: 19, detectRetina: true, attribution: '&copy; OpenStreetMap & CARTO' }
    ).addTo(map);

    L.control.zoom({ position: 'bottomright' }).addTo(map);
    L.control.scale({ position: 'bottomleft', imperial: false }).addTo(map);

    const legend = createLegendControl(L, () => metric);
    legend.addTo(map);
    legendRef.current = legend;

    map.whenReady(async () => {
      await loadChoropleth(map, 'province', metric);
      map.invalidateSize();
    });

    return () => {
      try {
        map.remove();
      } catch {}
      mapRef.current = null;
    };
  }, []);

  // recolor on metric change
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.whenReady(async () => {
      await loadChoropleth(map, currentLevelRef.current, metric);
      if (legendRef.current && (legendRef.current as any).update)
        (legendRef.current as any).update(metric);
    });
  }, [metric]);

  // focus circle with km label
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    circleRef.current?.remove();
    circleLabelRef.current?.remove();
    circleRef.current = null;
    circleLabelRef.current = null;

    if (!focusPoint) return;

    const center = L.latLng(focusPoint.lat, focusPoint.lon);
    const radiusKm = focusRadiusMeters / 1000;

    circleRef.current = L.circle(center, {
      radius: focusRadiusMeters,
      color: '#ff7a2a',
      weight: 1.2,
      fillColor: '#ff7a2a',
      fillOpacity: 0.18,
    }).addTo(map);

    const labelIcon = L.divIcon({
      className: 'circle-label',
      html: `<div style="background:white;padding:2px 6px;border-radius:8px;border:1px solid #ccc;font-size:11px;">${radiusKm.toFixed(1)} km yarıçap</div>`,
      iconSize: [80, 20],
      iconAnchor: [40, -5],
    });
    circleLabelRef.current = L.marker(center, { icon: labelIcon }).addTo(map);

    requestAnimationFrame(() => {
      if (map.getContainer()) map.flyTo(center, 12, { duration: 0.6 });
    });
  }, [focusPoint, focusRadiusMeters]);

  // live search highlight
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    (window as any).__CITYMAP_SEARCH__ = searchQuery ?? '';
    (async () => {
      const m = await loadManifest();
      const level =
        currentLevelRef.current === 'district' && manifestRef.current?.levels.district
          ? 'district'
          : 'province';
      const nameField = level === 'district'
        ? (m.levels.district as any).name
        : m.levels.province.name;
      applySearchHighlight(map, geoJsonLayerRef.current, nameField, searchQuery);
    })();
  }, [searchQuery]);

  return (
    <div className="w-full h-[70vh] rounded-2xl overflow-hidden">
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
}

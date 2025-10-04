'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import {
  MetricKey,
  METRIC_LABELS,
  colorForValue,
  createLegendControl,
} from './LegendControl';

// Türkiye sınırları
const TURKEY_BOUNDS = L.latLngBounds([35.5, 25.5], [42.5, 45.5]);
const PROVINCE_ZOOM = 6;
const DISTRICT_ZOOM = 9;

// Manifest tipi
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
  const svgRendererRef = useRef<L.SVG | null>(null); // 🔸 SVG renderer

  const manifestRef = useRef<Manifest | null>(null);
  const currentLevelRef = useRef<'province' | 'district'>('province');
  const currentProvinceIdRef = useRef<string | null>(null);

  // manifest yükle
  async function loadManifest(): Promise<Manifest> {
    if (manifestRef.current) return manifestRef.current;
    const res = await fetch('/data/manifest.json');
    if (!res.ok) throw new Error('manifest.json bulunamadı');
    const m = (await res.json()) as Manifest;
    manifestRef.current = m;
    return m;
  }

  // choropleth yükleyici
  async function loadChoropleth(
    map: L.Map,
    level: 'province' | 'district',
    metricKey: MetricKey
  ) {
    // SVG renderer hazır değilse bekleme
    if (!map || !(map as any)._panes?.overlayPane) return;

    const m = await loadManifest();
    const LCFG =
      level === 'province'
        ? m.levels.province
        : (m.levels.district as NonNullable<Manifest['levels']['district']>);

    const res = await fetch(LCFG.path);
    if (!res.ok) throw new Error(`${LCFG.path} bulunamadı`);
    const gj = await res.json();

    const features = (gj.features || []).filter((f: any) =>
      level === 'district' && currentProvinceIdRef.current && 'parent_id' in LCFG
        ? f.properties?.[(LCFG as any).parent_id] === currentProvinceIdRef.current
        : true
    );
    const data = { type: 'FeatureCollection', features };

    if (geoJsonLayerRef.current) {
      geoJsonLayerRef.current.remove();
      geoJsonLayerRef.current = null;
    }

    const metricField = (m.metrics as any)[metricKey] ?? metricKey;
    const baseStroke = 'rgba(255,130,60,0.55)';

    const layer = L.geoJSON(data as any, {
      renderer: svgRendererRef.current || undefined, // 🔸 kritik eklenti
      style: (feature: any): L.PathOptions => {
        const v = feature?.properties?.[metricField] as number | undefined;
        return {
          color: baseStroke,
          weight: 1.1,
          opacity: 1,
          lineJoin: 'round',
          lineCap: 'round',
          fillColor: colorForValue(v),
          fillOpacity: 0.28,
          className: 'region-shape',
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
          { sticky: true, direction: 'top', opacity: 0.95, className: 'leaflet-tooltip' }
        );

        (lay as any).on('click', async () => {
          if (level === 'province' && manifestRef.current?.levels.district) {
            currentProvinceIdRef.current = feature.properties?.[LCFG.id];
            currentLevelRef.current = 'district';
            await loadChoropleth(map, 'district', metricKey);
            try {
              map.fitBounds((lay as any).getBounds(), { padding: [24, 24] });
            } catch {}
            map.setZoom(Math.max(map.getZoom(), DISTRICT_ZOOM));
          }
          onSelect?.(feature.properties);
        });

        (lay as any).on('mouseover', function (this: L.Path) {
          this.setStyle({ weight: 2, fillOpacity: 0.45, color: '#ffd2b3' });
        });
        (lay as any).on('mouseout', function (this: L.Path) {
          this.setStyle({ weight: 1.1, fillOpacity: 0.28, color: baseStroke });
        });
      },
    }).addTo(map);

    geoJsonLayerRef.current = layer;
  }

  // Haritayı oluştur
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

    // 🔸 SVG renderer oluştur
    svgRendererRef.current = L.svg();
    svgRendererRef.current.addTo(map);

    // labels pane
    map.createPane('labels');
    map.getPane('labels')!.style.zIndex = '650';
    map.getPane('labels')!.style.pointerEvents = 'none';

    // renkli taban
    L.tileLayer(
      'https://{s}.basemaps.cartocdn.com/rastertiles/voyager_nolabels/{z}/{x}/{y}{r}.png',
      { maxZoom: 19, detectRetina: true, attribution: '&copy; OpenStreetMap &copy; CARTO' }
    ).addTo(map);
    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/ELEVATION/World_Hillshade/MapServer/tile/{z}/{y}/{x}',
      { opacity: 0.25, maxZoom: 19, detectRetina: true }
    ).addTo(map);
    L.tileLayer(
      'https://{s}.basemaps.cartocdn.com/rastertiles/voyager_only_labels/{z}/{x}/{y}{r}.png',
      { pane: 'labels', opacity: 0.65, maxZoom: 19, detectRetina: true }
    ).addTo(map);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    // legend
    const legend = createLegendControl(L, () => metric);
    legend.addTo(map);
    legendRef.current = legend;

    // geri butonu
    const backCtrl = new L.Control({ position: 'topright' });
    (backCtrl as any).onAdd = () => {
      const div = L.DomUtil.create('div', 'glass');
      Object.assign(div.style, {
        padding: '6px 10px',
        borderRadius: '12px',
        cursor: 'pointer',
        fontSize: '12px',
        userSelect: 'none',
      });
      div.innerHTML = '← İllere Dön';
      L.DomEvent.disableClickPropagation(div);
      div.onclick = async () => {
        currentLevelRef.current = 'province';
        currentProvinceIdRef.current = null;
        await loadChoropleth(map, 'province', metric);
        map.fitBounds(TURKEY_BOUNDS);
      };
      return div;
    };
    backCtrl.addTo(map);

    // ilk yükleme
    (async () => {
      await loadChoropleth(map, 'province', metric);
    })().catch(console.error);

    // zoom ile otomatik seviye değişimi
    map.on('zoomend', async () => {
      const z = map.getZoom();
      const want: 'province' | 'district' = z >= DISTRICT_ZOOM ? 'district' : 'province';
      if (want !== currentLevelRef.current) {
        if (want === 'district' && (manifestRef.current?.levels.district)) {
          await loadChoropleth(map, 'district', metric);
        } else {
          currentProvinceIdRef.current = null;
          await loadChoropleth(map, 'province', metric);
        }
      }
    });

    // dblclick fly
    map.on('dblclick', (e: L.LeafletMouseEvent) => {
      map.flyTo(e.latlng, Math.max(map.getZoom() + 2, 10), { duration: 0.6 });
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // metric değişince yeniden boya
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    (async () => {
      await loadChoropleth(map, currentLevelRef.current, metric);
      if (legendRef.current && (legendRef.current as any).update) {
        (legendRef.current as any).update(metric);
      }
    })().catch(console.error);
  }, [metric]);

  // arama dairesi
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!focusPoint) {
      if (circleRef.current) {
        circleRef.current.remove();
        circleRef.current = null;
      }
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

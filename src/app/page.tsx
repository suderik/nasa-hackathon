'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import Hero from '@/components/hero/Hero';
import GlassSelect from '@/components/ui/GlassSelect';
import { MetricKey, METRIC_LABELS } from '@/components/map/LegendControl';

const CityMap = dynamic(() => import('@/components/map/CityMap'), { ssr: false });

type RegionStats = {
  id?: string; name_tr?: string;
  hava_kirliligi?: number; nufus_yogunlugu?: number;
  afet_riski?: number; su_kaynaklarina_yakinlik?: number;
};

export default function HomePage() {
  const [metric, setMetric] = useState<MetricKey>('hava_kirliligi');
  const [selected, setSelected] = useState<RegionStats | null>(null);

  const [query, setQuery] = useState('');
  const [focusPoint, setFocusPoint] = useState<{ lat: number; lon: number } | null>(null);
  const [radius, setRadius] = useState(2000);

  async function doSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query.trim())}`;
      const res = await fetch(url, { headers: { 'Accept-Language': 'tr' } });
      const data = await res.json();
      if (data?.length) {
        const { lat, lon } = data[0];
        setFocusPoint({ lat: parseFloat(lat), lon: parseFloat(lon) });
      } else alert('Adres bulunamadı.');
    } catch {
      alert('Arama sırasında bir sorun oluştu.');
    }
  }

  return (
    <main className="min-h-screen px-6 md:px-10 lg:px-16 xl:px-24 py-8 space-y-6">
      {/* HERO */}
      <Hero />

      {/* KONTROL PANELİ */}
      <section className="grid grid-cols-1 xl:grid-cols-4 gap-4">
        {/* Boyama ölçütü */}
        <div className="glass p-4">
          <div className="section-title">Harita boyama ölçütü</div>
          <GlassSelect
            value={metric}
            onValueChange={(v) => setMetric(v as MetricKey)}
            options={Object.entries(METRIC_LABELS).map(([value, label]) => ({ value, label }))}
          />
          <p className="text-[12px]" style={{ color: 'rgba(255,255,255,.7)', marginTop: 8 }}>
            Seçilen metriğe göre bölgeler renklendirilir.
          </p>
        </div>

        {/* Adres arama + yarıçap */}
        <div className="glass p-4 xl:col-span-2">
          <form onSubmit={doSearch} className="flex gap-2">
            <input
              className="glass-input flex-1"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Adres, ilçe, il, mahalle…"
            />
            <button className="btn-primary" type="submit">Ara</button>
          </form>
          <div className="mt-3">
            <div className="flex items-center justify-between">
              <label className="text-xs" style={{ color: 'rgba(255,255,255,.8)' }}>
                Yarıçap (m): <b>{radius.toLocaleString('tr-TR')}</b>
              </label>
              <span className="text-[11px]" style={{ color: 'rgba(255,255,255,.5)' }}>500–15.000 m</span>
            </div>
           <input
  type="range"
  min={500} max={15000} step={500}
  value={radius}
  onChange={(e) => setRadius(parseInt(e.target.value))}
  className="range-track w-full mt-2"
/>

            <p className="text-[11px]" style={{ color: 'rgba(255,255,255,.6)', marginTop: 4 }}>
              Arama sonrası harita bu yarıçap kadar yakınlaşır.
            </p>
          </div>
        </div>

        {/* Seçili bölge */}
        <aside className="glass p-4">
          <div className="section-title">Seçili Bölge</div>
          {selected ? (
            <div className="space-y-2">
              <div className="text-lg font-semibold">{selected.name_tr}</div>
              <div className="text-xs" style={{ color: 'rgba(255,255,255,.5)' }}>ID: {selected.id}</div>
              <ul className="text-sm leading-6">
                <li>Hava kirliliği: <b>{selected.hava_kirliligi}%</b></li>
                <li>Nüfus yoğunluğu: <b>{selected.nufus_yogunlugu}%</b></li>
                <li>Afet riski: <b>{selected.afet_riski}%</b></li>
                <li>Su kaynaklarına yakınlık: <b>{selected.su_kaynaklarina_yakinlik}%</b></li>
              </ul>
              <button onClick={() => setSelected(null)} className="text-xs underline" style={{ color: 'rgba(255,255,255,.7)' }}>
                Seçimi temizle
              </button>
            </div>
          ) : (
            <p className="text-xs" style={{ color: 'rgba(255,255,255,.6)' }}>
              Haritada bir bölgeye tıkla ya da adres ara.
            </p>
          )}
        </aside>
      </section>

      {/* HARİTA */}
      <section id="map" className="glass p-2">
        <CityMap
          metric={metric}
          onSelect={setSelected}
          focusPoint={focusPoint}
          focusRadiusMeters={radius}
        />
        <p className="text-[11px] text-white/60 mt-3 pl-2">
          İpucu: Çift tıklayınca yakınlaşır; sağ alttaki +/- ile zoom yap.
        </p>
      </section>
    </main>
  );
}

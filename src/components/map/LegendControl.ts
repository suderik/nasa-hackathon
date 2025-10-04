export type MetricKey =
  | 'hava_kirliligi'
  | 'nufus_yogunlugu'
  | 'afet_riski'
  | 'su_kaynaklarina_yakinlik';

export const METRIC_LABELS: Record<MetricKey, string> = {
  hava_kirliligi: 'Hava kirliliği',
  nufus_yogunlugu: 'Nüfus yoğunluğu',
  afet_riski: 'Afet riski',
  su_kaynaklarina_yakinlik: 'Su kaynaklarına yakınlık',
};

// turuncu/kırmızı skala
export function colorForValue(v: number | undefined) {
  const x = Math.max(0, Math.min(100, v ?? 0));
  if (x > 80) return '#dc2626';
  if (x > 60) return '#f43f5e';
  if (x > 40) return '#fb923c';
  if (x > 20) return '#fdba74';
  return '#fed7aa';
}

export function renderLegend(container: HTMLElement, metric: MetricKey) {
  container.innerHTML = '';
  container.className = 'leaflet-control legend-glass';
  container.style.fontSize = '12px';
  container.style.lineHeight = '1.2';

  const title = document.createElement('div');
  title.textContent = `Efsane — ${METRIC_LABELS[metric]}`;
  title.style.fontWeight = '600';
  title.style.marginBottom = '8px';
  container.appendChild(title);

  const steps = [0,20,40,60,80,100];
  steps.slice(0,-1).forEach((s,i)=>{
    const row = document.createElement('div'); row.style.display='flex'; row.style.gap='8px'; row.style.marginBottom='4px';
    const sw = document.createElement('div'); sw.style.width='14px'; sw.style.height='10px'; sw.style.borderRadius='3px'; sw.style.background=colorForValue(s+1);
    const lab = document.createElement('span'); lab.textContent = `${s}–${steps[i+1]}%`;
    row.appendChild(sw); row.appendChild(lab); container.appendChild(row);
  });
}

// Leaflet control (L parametreyle gelir)
export function createLegendControl(L: any, getMetric: () => MetricKey) {
  const ctrl = L.control({ position: 'bottomleft' });
  (ctrl as any).onAdd = () => {
    const div = L.DomUtil.create('div');
    renderLegend(div, getMetric());
    return div;
  };
  (ctrl as any).update = (m: MetricKey) => {
    const el = (ctrl as any)._container as HTMLElement | undefined;
    if (el) renderLegend(el, m);
  };
  return ctrl;
}

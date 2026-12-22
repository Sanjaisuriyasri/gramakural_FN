import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { ComplaintSummaryItem, Language } from '../types/index.ts';
import { localizedName, translations } from '../i18n/translations.ts';

interface VillageMapProps {
  center?: [number, number];
  zoom?: number;
  heightClass?: string;
  complaints?: ComplaintSummaryItem[];
  onSelectComplaint?: (id: number) => void;
  pickerCoords?: { lat: number; lng: number } | null;
  onPickCoords?: (coords: { lat: number; lng: number }) => void;
  language?: Language;
}

function markerColorForComplaint(c: ComplaintSummaryItem): string {
  if (c.status === 'CLOSED') return '#15803D';
  if (c.status === 'ESCALATED' || c.isOverdue || c.priority === 'CRITICAL') return '#B91C1C';
  if (c.status === 'IN_PROGRESS' || c.status === 'RESOLVED_PENDING_CONFIRMATION') return '#B45309';
  return '#0E7478';
}

export function VillageMap({
  center = [10.0448, 78.18],
  zoom = 11,
  heightClass = 'h-80',
  complaints = [],
  onSelectComplaint,
  pickerCoords,
  onPickCoords,
  language = 'en',
}: VillageMapProps) {
  const t = translations[language];
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onPickRef = useRef(onPickCoords);
  const onSelectRef = useRef(onSelectComplaint);

  onPickRef.current = onPickCoords;
  onSelectRef.current = onSelectComplaint;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    if (onPickRef.current) {
      map.on('click', (e: L.LeafletMouseEvent) => {
        onPickRef.current?.({
          lat: Number(e.latlng.lat.toFixed(6)),
          lng: Number(e.latlng.lng.toFixed(6)),
        });
      });
    }

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    if (pickerCoords) {
      const marker = L.circleMarker([pickerCoords.lat, pickerCoords.lng], {
        radius: 9,
        fillColor: '#145A3E',
        color: '#FFFFFF',
        weight: 3,
        fillOpacity: 1,
      }).addTo(group);
      marker.bindTooltip(t.registerForm.selectedPinLabel);
      map.setView([pickerCoords.lat, pickerCoords.lng], Math.max(map.getZoom(), 14));
      return;
    }

    const withCoords = complaints.filter((c) => c.latitude !== null && c.longitude !== null);
    if (withCoords.length === 0) return;

    const bounds = L.latLngBounds([]);

    for (const c of withCoords) {
      const lat = c.latitude!;
      const lng = c.longitude!;
      bounds.extend([lat, lng]);

      const color = markerColorForComplaint(c);
      const circle = L.circleMarker([lat, lng], {
        radius: c.priority === 'CRITICAL' ? 10 : 8,
        fillColor: color,
        color: '#FFFFFF',
        weight: 2,
        fillOpacity: 0.92,
      }).addTo(group);

      // Safe DOM-based popup (avoids raw HTML string injection of untrusted fields)
      const popupEl = document.createElement('div');
      popupEl.style.minWidth = '190px';

      const idEl = document.createElement('div');
      idEl.textContent = c.complaintNumber;
      idEl.style.fontFamily = 'JetBrains Mono, monospace';
      idEl.style.fontSize = '11px';
      idEl.style.color = '#145A3E';
      idEl.style.fontWeight = '600';
      popupEl.appendChild(idEl);

      const titleEl = document.createElement('div');
      titleEl.textContent = c.title;
      titleEl.style.fontSize = '13px';
      titleEl.style.fontWeight = '600';
      titleEl.style.marginTop = '2px';
      titleEl.style.color = '#12231E';
      popupEl.appendChild(titleEl);

      const metaEl = document.createElement('div');
      const statusLabel = (t.statuses as Record<string, string>)[c.status] ?? c.status.replace(/_/g, ' ');
      metaEl.textContent = `${localizedName(c.panchayat, language)} · ${statusLabel}`;
      metaEl.style.fontSize = '11px';
      metaEl.style.color = '#4A6058';
      metaEl.style.marginTop = '4px';
      popupEl.appendChild(metaEl);

      if (onSelectRef.current) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = t.mapPage.viewComplaint;
        btn.style.marginTop = '8px';
        btn.style.padding = '5px 10px';
        btn.style.backgroundColor = '#145A3E';
        btn.style.color = '#FFFFFF';
        btn.style.borderRadius = '6px';
        btn.style.fontSize = '11px';
        btn.style.border = 'none';
        btn.style.cursor = 'pointer';
        btn.onclick = () => onSelectRef.current?.(c.id);
        popupEl.appendChild(btn);
      }

      circle.bindPopup(popupEl);
    }

    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 });
    }
  }, [complaints, pickerCoords, language, t]);

  return (
    <div
      ref={containerRef}
      className={`w-full rounded-xl overflow-hidden border border-[#DCE5E0] bg-[#E6F0EC] ${heightClass}`}
      aria-label={t.nav.mapAriaLabel}
    />
  );
}

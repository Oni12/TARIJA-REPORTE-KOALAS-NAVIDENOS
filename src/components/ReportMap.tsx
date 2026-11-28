"use client";

import { useEffect, useMemo } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMap,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  CATEGORY_LABELS,
  SEVERITY_LABELS,
  STATUS_COLORS,
  STATUS_LABELS,
  type Report,
  type ReportStatus,
} from "@/lib/types";
import { TARIJA_CENTER } from "@/lib/geo";

const CATEGORY_EMOJI: Record<string, string> = {
  accidente_transito: "🚗",
  inundacion: "🌊",
  fuga_agua: "💧",
  alcantarillado: "🕳️",
  corte_luz: "💡",
  alumbrado_publico: "🔦",
  arbol_caido: "🌳",
  residuos: "🗑️",
  bache: "🕳️",
  deslizamiento: "⛰️",
  incendio: "🔥",
  otro: "⚠️",
};

function statusIcon(
  status: ReportStatus,
  selected = false,
  emoji = "⚠️",
) {
  const color = STATUS_COLORS[status];
  const size = selected ? 56 : 42;
  return L.divIcon({
    className: "",
    html: `<div class="tr-pin" style="position:relative;width:${size}px;height:${size}px">
      <span class="tr-pulse" style="background:${color}"></span>
      <div style="position:relative;z-index:2;width:${size}px;height:${size}px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${color};border:3px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center">
        <span style="transform:rotate(45deg);font-size:${size * 0.42}px;line-height:1">${emoji}</span>
      </div>
    </div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
  });
}

function MapAnimations() {
  return (
    <style
      dangerouslySetInnerHTML={{
        __html: `
      .tr-pulse{position:absolute;inset:0;border-radius:50%;opacity:.55;animation:tr-pulse 1.8s ease-out infinite;z-index:1}
      @keyframes tr-pulse{0%{transform:scale(1);opacity:.5}70%{transform:scale(2.1);opacity:0}100%{opacity:0}}
    `,
      }}
    />
  );
}

const pinIcon = L.divIcon({
  className: "",
  html: `<div style="width:22px;height:22px;border-radius:50%;background:#2563eb;border:3px solid #fff;box-shadow:0 1px 5px rgba(0,0,0,.5)"></div>`,
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

function ClickCapture({ onPick }: { onPick: (lat: number, lon: number) => void }) {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

function Recenter({ lat, lon }: { lat: number; lon: number }) {
  const map = useMap();
  useEffect(() => {
    map.flyTo([lat, lon], Math.max(map.getZoom(), 16));
  }, [lat, lon, map]);
  return null;
}

export default function ReportMap({
  reports,
  pinned,
  onPick,
  selectedId,
  onSelect,
  flyTo,
}: {
  reports: Report[];
  pinned?: { lat: number; lon: number } | null;
  onPick?: (lat: number, lon: number) => void;
  selectedId?: string | null;
  onSelect?: (r: Report) => void;
  flyTo?: { lat: number; lon: number; key: string } | null;
}) {
  const selected = useMemo(
    () => reports.find((r) => r.id === selectedId) || null,
    [reports, selectedId],
  );

  return (
    <MapContainer
      center={TARIJA_CENTER}
      zoom={13}
      scrollWheelZoom
      className="h-full w-full"
    >
      <MapAnimations />
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {onPick && <ClickCapture onPick={onPick} />}
      {selected && <Recenter lat={selected.lat} lon={selected.lon} />}
      {flyTo && <Recenter key={flyTo.key} lat={flyTo.lat} lon={flyTo.lon} />}
      {reports.map((r) => (
        <Marker
          key={r.id}
          position={[r.lat, r.lon]}
          icon={statusIcon(
            r.status,
            r.id === selectedId,
            CATEGORY_EMOJI[r.category] || "⚠️",
          )}
          eventHandlers={{ click: () => onSelect?.(r) }}
        >
          <Popup>
            <strong>{CATEGORY_LABELS[r.category]}</strong>
            <br />
            {STATUS_LABELS[r.status]} · {SEVERITY_LABELS[r.severity]}
            <br />
            {r.ai_summary}
          </Popup>
        </Marker>
      ))}
      {pinned && <Marker position={[pinned.lat, pinned.lon]} icon={pinIcon} />}
    </MapContainer>
  );
}
"use client";

import dynamic from "next/dynamic";
import type { Report } from "@/lib/types";

const ReportMap = dynamic(() => import("./ReportMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-slate-100 text-slate-500">
      Cargando mapa…
    </div>
  ),
});

export default function MapPanel(props: {
  reports: Report[];
  pinned?: { lat: number; lon: number } | null;
  onPick?: (lat: number, lon: number) => void;
  selectedId?: string | null;
  onSelect?: (r: Report) => void;
  flyTo?: { lat: number; lon: number; key: string } | null;
}) {
  return <ReportMap {...props} />;
}
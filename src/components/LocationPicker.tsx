"use client";

import dynamic from "next/dynamic";

const ReportMap = dynamic(() => import("./ReportMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-slate-100 text-xs text-slate-500">
      Cargando mapa…
    </div>
  ),
});

export default function LocationPicker({
  value,
  onChange,
}: {
  value: { lat: number; lon: number } | null;
  onChange: (v: { lat: number; lon: number }) => void;
}) {
  return (
    <div className="h-56 w-full overflow-hidden rounded-lg border border-slate-300">
      <ReportMap
        reports={[]}
        pinned={value}
        onPick={(lat, lon) => onChange({ lat, lon })}
        selectedId={null}
      />
    </div>
  );
}
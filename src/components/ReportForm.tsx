"use client";

import { useCallback, useRef, useState } from "react";
import {
  CATEGORY_LABELS,
  ENTITY_LABELS,
  SEVERITY_LABELS,
  type AnalysisResult,
  type Report,
  type ReportCategory,
} from "@/lib/types";
import { isInTarija } from "@/lib/geo";
import LocationPicker from "./LocationPicker";
import {
  GOOD_ACCURACY_M,
  useGeolocation,
  type GeoFix,
} from "@/lib/useGeolocation";
import { createReport } from "@/lib/reportService";
import { fileToBase64 } from "@/lib/image";


const TYPE_OPTIONS: ReportCategory[] = [
  "fuga_agua",
  "presion_baja",
  "calidad_agua",
  "alcantarillado",
  "hundimiento_filtracion",
  "corte_luz",
  "poste_cable",
  "transformador",
  "medidor",
  "alumbrado_publico",
  "residuos",
  "bache",
  "vereda",
  "arbol_caido",
  "arbol_tendido",
  "parques",
  "deslizamiento",
  "incendio",
  "accidente_transito",
  "otro",
];

export default function ReportForm({
  onCreated,
}: {
  onCreated: (r: Report, lat: number, lon: number) => void;
}) {
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [type, setType] = useState<ReportCategory>("fuga_agua");
  const [description, setDescription] = useState("");
  const [name, setName] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(
    null,
  );
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const farFromTarija = coords && !isInTarija(coords.lat, coords.lon);

  const geo = useGeolocation(
    useCallback((fix: GeoFix) => {
      setCoords({ lat: fix.lat, lon: fix.lon });
    }, []),
  );

  function captureGps() {
    geo.locate();
  }

  async function handleFile(file: File | null) {
    if (!file) return;
    setPhoto(file);
    const { dataUrl } = await fileToBase64(file);
    setPreview(dataUrl);
    setAnalysis(null);
  }

  async function analyze() {
    if (!photo) {
      setError("La foto es obligatoria.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { base64 } = await fileToBase64(photo);
      let res: Response;
      try {
        res = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            declaredType: type,
            description,
            imageBase64: base64,
            mimeType: photo.type,
          }),
        });
      } catch {
        throw new Error(
          "No se pudo conectar con el servidor. Revisa tu conexión e intenta de nuevo.",
        );
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Error al analizar.");
      setAnalysis(data as AnalysisResult);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al analizar.");
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (!photo) return setError("La foto es obligatoria.");
    if (!coords) return setError("Fija tu ubicación con el GPS.");
    if (!analysis) return setError("Primero valida el reporte con IA.");
    if (!analysis.real_photo) {
      return setError("La IA no reconoció una foto real del daño. Toma otra foto.");
    }
    setBusy(true);
    setError(null);
    try {
      const created = await createReport({
        photo_url: preview || "",
        description,
        lat: coords.lat,
        lon: coords.lon,
        category: type,
        severity: analysis.severity,
        ai_summary: analysis.summary,
        reporter_name: name.trim() || null,
        reporter_ip: null,
        entity: analysis.entity,
        secondary_entities: analysis.secondary_entities ?? [],
      });
      onCreated(created, coords.lat, coords.lon);
      if (fileRef.current) fileRef.current.value = "";
      setPhoto(null);
      setPreview(null);
      setDescription("");
      setName("");
      setAnalysis(null);
      setCoords(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4 p-4 pb-6">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-slate-800">Nuevo reporte</h2>
      </div>

      <section className="space-y-2">
        <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
          Foto del daño <span className="text-red-500">*</span>
        </label>
        <label className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-center transition hover:border-blue-400 hover:bg-blue-50/40">
          <span className="text-2xl">{preview ? "✅" : "📷"}</span>
          <span className="text-xs font-medium text-slate-600">
            {preview ? "Cambiar foto" : "Tomar o subir foto (in situ)"}
          </span>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
            className="sr-only"
          />
        </label>
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={preview}
            alt="Vista previa"
            className="max-h-44 w-full rounded-xl object-cover shadow-sm"
          />
        )}
      </section>

      <section>
        <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
          Tipo de daño
        </label>
        <select
          value={type}
          onChange={(e) => {
            setType(e.target.value as ReportCategory);
            setAnalysis(null);
          }}
          className="w-full rounded-xl border border-slate-300 bg-white p-2.5 text-sm text-slate-800 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 focus:outline-none"
        >
          {TYPE_OPTIONS.map((t) => (
            <option key={t} value={t}>
              {CATEGORY_LABELS[t]}
            </option>
          ))}
        </select>
      </section>

      <section>
        <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
          Descripción (opcional)
        </label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={2}
          placeholder="Detalles adicionales, referencia del lugar…"
          className="w-full resize-none rounded-xl border border-slate-300 p-2.5 text-sm text-slate-800 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 focus:outline-none"
        />
      </section>

      <section>
        <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
          Tu nombre (opcional)
        </label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full rounded-xl border border-slate-300 p-2.5 text-sm text-slate-800 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 focus:outline-none"
          placeholder="Anónimo"
        />
      </section>

      <button
        onClick={analyze}
        disabled={busy}
        className="flex items-center justify-center gap-2 rounded-xl bg-purple-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-purple-700 disabled:opacity-50"
      >
        {busy ? "Validando…" : "✨ Validar con IA"}
      </button>

      {analysis && (
        <div
          className={`rounded-xl border p-3 text-sm ${
            analysis.real_photo
              ? "border-purple-200 bg-purple-50"
              : "border-red-200 bg-red-50"
          }`}
        >
          <p className="font-semibold text-slate-800">
            {CATEGORY_LABELS[analysis.category]} ·{" "}
            {SEVERITY_LABELS[analysis.severity]}
          </p>
          <p className="text-xs text-slate-500">
            Foto real: {analysis.real_photo ? "sí" : "no"} · Coincide con el
            tipo: {analysis.photo_matches_type ? "sí" : "no"} · Ruta:{" "}
            {ENTITY_LABELS[analysis.entity as Report["entity"]]}
          </p>
          <p className="mt-1 text-slate-600">{analysis.summary}</p>
          {analysis.category !== type && (
            <p className="mt-1 text-xs text-amber-600">
              La IA observó &quot;{CATEGORY_LABELS[analysis.category]}&quot;
              distinto a lo declarado.
            </p>
          )}
        </div>
      )}

      <section className="rounded-xl border border-slate-200 p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Ubicación del hecho
          </span>
          <button
            onClick={captureGps}
            className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-900"
          >
            {geo.status === "loading"
              ? "Mejorando señal…"
              : coords
                ? "Volver a ubicar"
                : "Usar mi GPS"}
          </button>
        </div>
        {coords ? (
          <p className="mt-2 text-xs text-slate-600">
            {coords.lat.toFixed(5)}, {coords.lon.toFixed(5)}
            {geo.fix && (
              <span
                className={
                  geo.fix.accuracy <= GOOD_ACCURACY_M
                    ? " text-green-600"
                    : " text-amber-600"
                }
              >
                {" "}
                · ±{Math.round(geo.fix.accuracy)} m
              </span>
            )}
          </p>
        ) : (
          <p className="mt-2 text-xs text-slate-500">
            Usa tu GPS o toca el mapa para fijar el punto exacto.
          </p>
        )}
        {geo.status === "loading" && (
          <p className="mt-1 text-xs text-blue-600">
            Buscando la mejor señal GPS…
          </p>
        )}
        {geo.error && (
          <p className="mt-1 text-xs text-amber-600">{geo.error}</p>
        )}
        {farFromTarija && (
          <p className="mt-1 text-xs text-amber-600">
            Esa ubicación está fuera del departamento de Tarija. Puedes mover el
            pin en el mapa si es un error del GPS.
          </p>
        )}
        <div className="mt-2 overflow-hidden rounded-lg">
          <LocationPicker
            value={coords}
            onChange={(v) => {
              setCoords(v);
            }}
          />
        </div>
      </section>

      {error && (
        <div className="rounded-xl bg-red-50 p-2.5 text-sm text-red-700">
          {error}
        </div>
      )}

      <p className="text-xs text-slate-400">
        El reporte nace en amarillo. Vecinos deben confirmarlo para enviarlo a
        la entidad competente.
      </p>

      <button
        onClick={submit}
        disabled={busy}
        className="sticky bottom-0 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700 disabled:opacity-50"
      >
        {busy ? "Guardando…" : "Publicar reporte"}
      </button>
    </div>
  );
}
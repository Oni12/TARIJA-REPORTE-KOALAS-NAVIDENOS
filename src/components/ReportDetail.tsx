"use client";

import { useCallback, useRef, useState } from "react";
import {
  CATEGORY_LABELS,
  ENTITY_LABELS,
  ENTITY_SHORT,
  SCALE_LABELS,
  SEVERITY_LABELS,
  STATUS_COLORS,
  STATUS_LABELS,
  type Report,
} from "@/lib/types";
import {
  confirmReport,
  confirmSolution,
  submitFixEvidence,
} from "@/lib/reportService";
import { distanceMeters, MAX_EVIDENCE_DISTANCE_M } from "@/lib/geo";
import { fileToBase64 } from "@/lib/image";
import { useGeolocation, type GeoFix } from "@/lib/useGeolocation";

export default function ReportDetail({
  report,
  voter,
  role,
  onUpdated,
  onToast,
}: {
  report: Report;
  voter: string;
  role: "ciudadano" | "entidad" | "autoridad";
  onUpdated: (r: Report, message: string) => void;
  onToast: (msg: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [evidence, setEvidence] = useState<File | null>(null);
  const [evidenceCoords, setEvidenceCoords] = useState<{
    lat: number;
    lon: number;
  } | null>(null);
  const evidenceRef = useRef<HTMLInputElement>(null);

  const alreadyConfirmed = report.confirmations.includes(voter);
  const alreadySolved = report.solution_confirmations.includes(voter);
  const accessible =
    report.status === "rojo" ||
    report.status === "morado" ||
    report.status === "escalado";
  const solved = report.status === "verde";
  const canConfirm =
    report.status === "amarillo" || report.status === "escalado";

  async function run(fn: () => Promise<{ report: Report; message: string }>) {
    setBusy(true);
    setError(null);
    try {
      const { report: updated, message } = await fn();
      onUpdated(updated, message);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ocurrió un error.");
    } finally {
      setBusy(false);
    }
  }

  function handleConfirm() {
    run(() => confirmReport(report, voter));
  }

  function handleStillBroken() {
    run(() => confirmSolution(report, voter, true));
  }

  function handleSolved() {
    run(() => confirmSolution(report, voter, false));
  }

  async function handleFix() {
    if (!evidence) return setError("Sube la foto de cierre in situ.");
    if (!evidenceCoords)
      return setError("Fija tu GPS en el lugar para subir la evidencia.");
    const dist = distanceMeters(evidenceCoords, {
      lat: report.lat,
      lon: report.lon,
    });
    if (dist > MAX_EVIDENCE_DISTANCE_M) {
      return setError(
        `Estás a ${dist.toFixed(0)} m del punto reportado. Acércate para subir la evidencia.`,
      );
    }
    setBusy(true);
    setError(null);
    try {
      const closure = await fileToBase64(evidence);
      const res = await fetch("/api/evidence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          originalBase64: report.photo_url.includes(",")
            ? report.photo_url.split(",")[1]
            : undefined,
          originalMime: "image/jpeg",
          closureBase64: closure.base64,
          closureMime: evidence.type,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al validar.");
      const result = await submitFixEvidence(
        report,
        closure.dataUrl,
        Boolean(data.valid),
      );
      if (data.valid) {
        onUpdated(result.report, result.message);
        if (evidenceRef.current) evidenceRef.current.value = "";
        setEvidence(null);
        setEvidenceCoords(null);
      } else {
        onToast(`IA: evidencia inválida — ${data.reason || "no demuestra la reparación."}`);
        setError(`La IA no validó la evidencia: ${data.reason || "no demuestra la reparación."}`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo validar.");
    } finally {
      setBusy(false);
    }
  }

  const geo = useGeolocation(
    useCallback((fix: GeoFix) => {
      setEvidenceCoords({ lat: fix.lat, lon: fix.lon });
    }, []),
  );

  function captureGps() {
    geo.locate();
  }

  return (
    <div className="p-4 text-sm">
      <div className="flex items-center justify-between gap-2">
        <span
          className="rounded-full px-2.5 py-0.5 text-xs font-semibold text-white shadow-sm"
          style={{ background: STATUS_COLORS[report.status] }}
        >
          {STATUS_LABELS[report.status]}
        </span>
        <span className="text-right text-[11px] text-slate-400">
          {report.reopen_count > 0 && `Reabierto ${report.reopen_count}x · `}
          {ENTITY_LABELS[report.entity].split(" ")[0]}
          {report.secondary_entities?.length > 0 &&
            ` + ${report.secondary_entities.map((e) => ENTITY_SHORT[e]).join(", ")}`}
        </span>
      </div>

      <h3 className="mt-2 text-base font-bold text-slate-800">
        {CATEGORY_LABELS[report.category]}
      </h3>
      <p className="text-xs text-slate-500">
        Severidad {SEVERITY_LABELS[report.severity]} ·{" "}
        {new Date(report.created_at).toLocaleString("es-BO")}
      </p>
      {report.description && (
        <p className="mt-1 text-slate-600">{report.description}</p>
      )}
      {report.ai_summary && (
        <p className="mt-2 rounded-lg bg-purple-50 p-2 text-xs text-slate-600">
          <span className="font-semibold text-purple-700">IA: </span>
          {report.ai_summary}
        </p>
      )}
      {report.photo_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={report.photo_url}
          alt="Foto del daño"
          className="mt-2 max-h-44 w-full rounded-xl object-cover shadow-sm"
        />
      )}

      <div className="mt-2 flex items-center gap-2 text-xs text-slate-400">
        <span>Confirmaciones vecinales</span>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">
          {report.confirmations.length}/{report.confirm_threshold}
        </span>
      </div>

      {report.escalations?.length > 0 && (
        <div className="mt-2 rounded-lg border border-slate-300 bg-slate-900 p-2 text-xs text-white">
          <p className="font-semibold">Escalado a autoridad</p>
          {report.escalations.map((e, i) => (
            <p key={i} className="mt-1 text-slate-200">
              → {SCALE_LABELS[e.target]} · {e.reason}
            </p>
          ))}
        </div>
      )}

      {error && (
        <div className="mt-2 rounded-lg bg-red-50 p-2 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* CIUDADANO - amarillo/escalado: confirmar */}
      {role === "ciudadano" && canConfirm && (
        <button
          onClick={handleConfirm}
          disabled={busy || alreadyConfirmed}
          className="mt-3 w-full rounded-xl bg-amber-500 px-4 py-2.5 font-semibold text-white shadow-sm transition hover:bg-amber-600 disabled:opacity-50"
        >
          {alreadyConfirmed ? "Ya confirmaste" : "Yo también lo vi"}
        </button>
      )}

      {/* CIUDADANO - morado: confirmar solución */}
      {role === "ciudadano" && report.status === "morado" && (
        <div className="mt-3 flex flex-col gap-2">
          <button
            onClick={handleSolved}
            disabled={busy || alreadySolved}
            className="w-full rounded-xl bg-green-600 px-4 py-2.5 font-semibold text-white shadow-sm transition hover:bg-green-700 disabled:opacity-50"
          >
            {alreadySolved ? "Ya confirmaste la solución" : "Ya no está el daño (resuelto)"}
          </button>
          <button
            onClick={handleStillBroken}
            disabled={busy}
            className="w-full rounded-xl border border-red-300 px-4 py-2.5 font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
          >
            El daño sigue
          </button>
        </div>
      )}

      {solved && (
        <p className="mt-3 rounded bg-green-50 p-2 text-xs text-green-700">
          Reporte resuelto y archivado.
        </p>
      )}

      {/* ENTIDAD - rojo: subir evidencia */}
      {role === "entidad" && accessible && (
        <div className="mt-3 rounded-lg border border-slate-200 p-3">
          <p className="mb-1 text-xs font-semibold text-slate-700">
            Subir evidencia de atención (in situ)
          </p>
          <input
            ref={evidenceRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => setEvidence(e.target.files?.[0] ?? null)}
            className="block w-full text-xs text-slate-600 file:mr-2 file:rounded-md file:border-0 file:bg-purple-600 file:px-2 file:py-1 file:text-xs file:font-medium file:text-white"
          />
          <div className="mt-2 flex items-center gap-2">
            <button
              onClick={captureGps}
              className="rounded-md bg-slate-800 px-2 py-1 text-xs font-semibold text-white"
            >
              {geo.status === "loading"
                ? "Ubicando…"
                : evidenceCoords
                  ? "GPS listo"
                  : "Usar GPS"}
            </button>
            {evidenceCoords && (
              <span className="text-[11px] text-slate-500">
                {distanceMeters(evidenceCoords, {
                  lat: report.lat,
                  lon: report.lon,
                }).toFixed(0)}{" "}
                m del punto
                {geo.fix && ` · ±${Math.round(geo.fix.accuracy)} m`}
              </span>
            )}
          </div>
          {geo.error && (
            <p className="mt-1 text-[11px] text-amber-600">{geo.error}</p>
          )}
          <button
            onClick={handleFix}
            disabled={busy}
            className="mt-2 w-full rounded-xl bg-purple-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-purple-700 disabled:opacity-50"
          >
            {busy ? "Validando…" : "Enviar evidencia y marcar atendido"}
          </button>
          {report.closure_photo_url && (
            <p className="mt-2 text-[11px] text-slate-400">
              Evidencia de cierre cargada
              {report.closure_evidence_valid ? " (validada)" : ""}.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
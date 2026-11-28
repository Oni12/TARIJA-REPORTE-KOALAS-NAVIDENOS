"use client";

import { useEffect, useMemo, useState } from "react";
import MapPanel from "./MapPanel";
import ReportForm from "./ReportForm";
import ReportDetail from "./ReportDetail";
import {
  CATEGORY_LABELS,
  ENTITY_LABELS,
  ENTITY_SHORT,
  STATUS_COLORS,
  STATUS_LABELS,
  type EntityKey,
  type Report,
  type ReportStatus,
} from "@/lib/types";
import {
  getReports,
  inboxFor,
  seedSampleReports,
  voterId,
} from "@/lib/reportService";
import { SCALE_LABELS, type ScaleTarget } from "@/lib/types";

type Role = "ciudadano" | "entidad" | "autoridad";
type Tab = "map" | "new" | "list" | "inbox" | "escalated";

const STAT_ORDER: ReportStatus[] = [
  "amarillo",
  "rojo",
  "morado",
  "escalado",
  "verde",
];

export default function AppShell() {
  const [reports, setReports] = useState<Report[]>([]);
  const [role, setRole] = useState<Role>("ciudadano");
  const [entity, setEntity] = useState<EntityKey>("COSAALT");
  const [tab, setTab] = useState<Tab>("map");
  const [selected, setSelected] = useState<Report | null>(null);
  const [flyTo, setFlyTo] = useState<{
    lat: number;
    lon: number;
    key: string;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [voter] = useState(() => voterId());
  const [reloadKey, setReloadKey] = useState(0);
  const [sheetOpen, setSheetOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getReports().then(async (data) => {
      if (cancelled) return;
      if (data.length === 0) {
        const seeded = await seedSampleReports();
        if (!cancelled) setReports(seeded);
        return;
      }
      setReports(data);
    });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const inbox = useMemo(() => inboxFor(reports, entity), [reports, entity]);

  const escalated = useMemo(
    () => reports.filter((r) => (r.escalations?.length ?? 0) > 0),
    [reports],
  );

  const escalatedByTarget = useMemo(() => {
    const groups: Record<string, Report[]> = {};
    for (const r of escalated) {
      const last = r.escalations[r.escalations.length - 1];
      const key = last.target as ScaleTarget;
      (groups[key] ??= []).push(r);
    }
    return groups;
  }, [escalated]);

  const stats = useMemo(() => {
    const c: Record<ReportStatus, number> = {
      amarillo: 0,
      rojo: 0,
      morado: 0,
      verde: 0,
      escalado: 0,
    };
    for (const r of reports) c[r.status]++;
    return c;
  }, [reports]);

  function refresh() {
    setReloadKey((k) => k + 1);
  }

  function handleCreated(r: Report, lat: number, lon: number) {
    setReports((prev) => [r, ...prev]);
    setSelected(r);
    setFlyTo({ lat, lon, key: r.id });
    setTab("map");
    setSheetOpen(true);
    setToast("Reporte creado en amarillo. Los vecinos deben confirmarlo.");
  }

  function handleSelect(r: Report) {
    setSelected(r);
    setFlyTo({ lat: r.lat, lon: r.lon, key: `${r.id}-${Date.now()}` });
    setTab("map");
    setSheetOpen(true);
  }

  function onUpdated(updated: Report, message: string) {
    setReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    setSelected(updated);
    setToast(message);
    refresh();
  }

  const [seeding, setSeeding] = useState(false);
  async function loadSamples() {
    setSeeding(true);
    try {
      const data = await seedSampleReports();
      setReports(data);
      setToast("Accidentes de prueba cargados en el mapa.");
    } finally {
      setSeeding(false);
    }
  }

  function switchRole(next: Role) {
    setRole(next);
    setTab(
      next === "ciudadano" ? "map" : next === "autoridad" ? "escalated" : "inbox",
    );
    setSheetOpen(true);
  }

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-slate-100">
      {/* Header */}
      <header className="z-30 flex flex-none items-center justify-between gap-4 bg-gradient-to-r from-blue-700 to-blue-600 px-4 py-2.5 text-white shadow-md sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-white/15 text-lg">
            📍
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-bold leading-tight sm:text-base">
              Tarija Reporta
            </h1>
            <p className="hidden truncate text-[11px] text-blue-100 sm:block">
              Mapa ciudadano de daños con IA
            </p>
          </div>
        </div>

        <div className="flex flex-none items-center gap-1.5">
          {role === "ciudadano" && (
            <button
              onClick={loadSamples}
              disabled={seeding}
              className="hidden rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold transition hover:bg-white/25 disabled:opacity-50 sm:block"
            >
              {seeding ? "Cargando…" : "Cargar ejemplos"}
            </button>
          )}
          <div className="flex items-center gap-1">
            {STAT_ORDER.map((s) => (
<span
                  key={s}
                  className="flex items-center gap-1 rounded-full bg-white/15 px-2 py-1 text-[11px] font-semibold tabular-nums"
                  title={STATUS_LABELS[s]}
                >
                  <span
                    className="h-2 w-2 rounded-full ring-1 ring-white/40"
                    style={{ background: STATUS_COLORS[s] }}
                  />
                  {stats[s]}
                </span>
              ))}
          </div>
          <button
            onClick={() => setSheetOpen(true)}
            className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 md:hidden"
            aria-label="Abrir panel"
          >
            ☰
          </button>
        </div>
      </header>

      {/* Toolbar: roles */}
      <div className="z-20 flex flex-none items-center gap-2 border-b border-slate-200 bg-white px-4 py-2 shadow-sm sm:px-6">
        <div className="flex rounded-full bg-slate-100 p-0.5">
          <button
            onClick={() => switchRole("ciudadano")}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
              role === "ciudadano"
                ? "bg-blue-600 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-800"
            }`}
          >
            Ciudadano
          </button>
          <button
            onClick={() => switchRole("entidad")}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
              role === "entidad"
                ? "bg-blue-600 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-800"
            }`}
          >
            Entidad
          </button>
          <button
            onClick={() => switchRole("autoridad")}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
              role === "autoridad"
                ? "bg-slate-900 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-800"
            }`}
          >
            Autoridades{escalated.length > 0 ? ` (${escalated.length})` : ""}
          </button>
        </div>

        {role === "entidad" && (
          <select
            value={entity}
            onChange={(e) => setEntity(e.target.value as EntityKey)}
            className="ml-auto max-w-[60%] truncate rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700 focus:border-blue-500 focus:outline-none"
          >
            {(Object.keys(ENTITY_LABELS) as EntityKey[]).map((k) => (
              <option key={k} value={k}>
                {ENTITY_LABELS[k]}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Body */}
      <div className="relative flex min-h-0 flex-1">
        <div className="absolute inset-0 z-0">
          <MapPanel
            reports={reports}
            onPick={undefined}
            selectedId={selected?.id ?? null}
            onSelect={handleSelect}
            flyTo={flyTo}
          />
        </div>

        {/* Botón de alerta: Reportar / Bandeja / Escalados */}
        <div className="absolute bottom-5 left-5 z-[900] md:bottom-6 md:left-6">
          <button
            onClick={() => {
              setTab(
                role === "ciudadano"
                  ? "new"
                  : role === "autoridad"
                    ? "escalated"
                    : "inbox",
              );
              setSheetOpen(true);
            }}
            aria-label={
              role === "ciudadano"
                ? "Reportar un problema"
                : role === "autoridad"
                  ? "Ver escalados"
                  : "Ver bandeja"
            }
            className="group relative flex h-20 w-20 items-center justify-center md:h-auto md:w-auto md:gap-3 md:rounded-full md:px-8 md:py-4"
          >
            {/* Halo pulsante */}
            <span
              className="pointer-events-none absolute inset-0 -z-10 animate-pulse rounded-full bg-red-500/30 blur-md"
              aria-hidden
            />
            {/* Triángulo de alerta rojo */}
            <span className="absolute inset-0 flex items-center justify-center">
              <span
                className="absolute bottom-1 h-16 w-16 animate-ping rounded-full bg-red-500/40 md:hidden"
                aria-hidden
              />
              <svg
                viewBox="0 0 64 60"
                className="h-full w-full animate-[bounce_2.5s_ease-in-out_infinite] drop-shadow-[0_8px_18px_rgba(220,38,38,0.7)] transition-transform duration-150 group-hover:scale-110 group-active:scale-95 md:hidden"
                aria-hidden
              >
                <path
                  d="M32 3 L62 56 H2 Z"
                  fill="#dc2626"
                  stroke="#fff"
                  strokeWidth="4"
                  strokeLinejoin="round"
                />
                <text
                  x="32"
                  y="47"
                  textAnchor="middle"
                  fontSize="30"
                  fontWeight="900"
                  fill="#fff"
                >
                  !
                </text>
              </svg>
            </span>
            {/* Versión desktop: pastilla roja con icono de alerta */}
            <span className="hidden items-center gap-2.5 rounded-full bg-gradient-to-r from-red-600 via-red-500 to-red-600 px-5 py-2.5 text-base font-extrabold uppercase tracking-wide text-white shadow-xl shadow-red-700/50 ring-2 ring-white/80 transition-transform duration-150 group-hover:scale-105 group-hover:from-red-700 group-hover:to-red-600 group-active:scale-95 md:flex">
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden>
                <path d="M12 2 1 21h22L12 2Zm0 4.3 8.1 13.7H3.9L12 6.3ZM11 10h2v5h-2v-5Zm0 6h2v2h-2v-2Z" />
              </svg>
              {role === "ciudadano"
                ? "Reportar"
                : role === "autoridad"
                  ? `Escalados (${escalated.length})`
                  : `Bandeja (${inbox.length})`}
            </span>
          </button>
        </div>

        {/* Side panel / bottom sheet */}
        <aside
          className={`absolute z-[1000] flex flex-col bg-white shadow-2xl transition-transform duration-300 ease-out
            inset-x-0 bottom-0 max-h-[78dvh] rounded-t-2xl
            md:inset-y-0 md:right-0 md:left-auto md:max-h-none md:w-full md:max-w-md md:rounded-none
            ${
              sheetOpen
                ? "translate-y-0 md:translate-x-0"
                : "translate-y-full md:translate-x-0"
            }`}
        >
          <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3">
            <div className="mx-auto h-1 w-10 rounded-full bg-slate-300 md:hidden" />
          </div>
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 pb-2">
            <div className="flex min-w-0 gap-1">
              {role === "ciudadano" ? (
                <>
                  <TabButton
                    active={tab === "new"}
                    onClick={() => setTab("new")}
                    icon="✏️"
                  >
                    Reportar
                  </TabButton>
                  <TabButton
                    active={tab === "list"}
                    onClick={() => setTab("list")}
                    icon="📋"
                  >
                    Reportes ({reports.length})
                  </TabButton>
                </>
              ) : role === "entidad" ? (
                <TabButton active onClick={() => setTab("inbox")} icon="📥">
                  Bandeja {ENTITY_SHORT[entity]} ({inbox.length})
                </TabButton>
              ) : (
                <TabButton active onClick={() => setTab("escalated")} icon="🚨">
                  Escalados a autoridad ({escalated.length})
                </TabButton>
              )}
            </div>
            <button
              onClick={() => setSheetOpen(false)}
              className="flex h-7 w-7 flex-none items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
              aria-label="Cerrar panel"
            >
              ✕
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {role === "ciudadano" && tab === "new" && (
              <ReportForm onCreated={handleCreated} />
            )}
            {role === "ciudadano" && (tab === "list" || tab === "map") && (
              <ReportList
                reports={reports}
                selectedId={selected?.id ?? null}
                onSelect={handleSelect}
              />
            )}
            {role === "entidad" && (
              <ReportList
                reports={inbox}
                selectedId={selected?.id ?? null}
                onSelect={handleSelect}
                emptyText="No hay reportes pendientes para esta entidad."
              />
            )}
            {role === "autoridad" &&
              (escalated.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
                  <span className="text-3xl">🛡️</span>
                  <p className="text-sm text-slate-400">
                    Aún no hay reportes escalados a autoridad.
                  </p>
                </div>
              ) : (
                <div>
                  {(Object.keys(escalatedByTarget) as ScaleTarget[]).map(
                    (target) => (
                      <div key={target}>
                        <p className="sticky top-0 z-10 bg-slate-100 px-4 py-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                          {SCALE_LABELS[target]} ·{" "}
                          {escalatedByTarget[target].length}
                        </p>
                        <ReportList
                          reports={escalatedByTarget[target]}
                          selectedId={selected?.id ?? null}
                          onSelect={handleSelect}
                        />
                      </div>
                    ),
                  )}
                </div>
              ))}
            {selected && (
              <div className="border-t border-slate-200 bg-slate-50/60">
                <ReportDetail
                  report={selected}
                  voter={voter}
                  role={role}
                  onUpdated={onUpdated}
                  onToast={setToast}
                />
              </div>
            )}
          </div>
        </aside>

        {toast && (
          <div className="pointer-events-none absolute bottom-5 left-1/2 z-[1200] w-max max-w-[90%] -translate-x-1/2 rounded-xl bg-slate-900/95 px-4 py-2.5 text-center text-sm text-white shadow-lg">
            {toast}
          </div>
        )}
      </div>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
  icon,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  icon?: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
        active
          ? "bg-blue-50 text-blue-700"
          : "text-slate-500 hover:bg-slate-50 hover:text-slate-700"
      }`}
    >
      {icon && <span className="text-sm">{icon}</span>}
      {children}
    </button>
  );
}

function ReportList({
  reports,
  selectedId,
  onSelect,
  emptyText = "Aún no hay reportes.",
}: {
  reports: Report[];
  selectedId: string | null;
  onSelect: (r: Report) => void;
  emptyText?: string;
}) {
  if (reports.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
        <span className="text-3xl">🗺️</span>
        <p className="text-sm text-slate-400">{emptyText}</p>
      </div>
    );
  }
  return (
    <ul className="divide-y divide-slate-100">
      {reports.map((r) => (
        <li key={r.id}>
          <button
            onClick={() => onSelect(r)}
            className={`flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-slate-50 ${
              selectedId === r.id ? "bg-blue-50" : ""
            }`}
          >
            <span
              className="mt-1 h-3 w-3 flex-none rounded-full ring-2 ring-white"
              style={{ background: STATUS_COLORS[r.status] }}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-800">
                {CATEGORY_LABELS[r.category]}
              </p>
              <p className="mt-0.5 truncate text-xs text-slate-500">
                {STATUS_LABELS[r.status]} · {ENTITY_SHORT[r.entity]}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                {r.confirmations.length}/{r.confirm_threshold} vecinos ·{" "}
                {new Date(r.created_at).toLocaleDateString("es-BO")}
              </p>
            </div>
          </button>
        </li>
      ))}
    </ul>
  );
}
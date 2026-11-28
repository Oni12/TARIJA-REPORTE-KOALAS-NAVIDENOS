import {
  scaleTargetFor,
  shouldEscalate,
  type EntityKey,
  type Report,
  type ReportStatus,
  type ScaleEvent,
} from "./types";
import { supabase, supabaseEnabled } from "./supabase";
import { entityForCategory } from "./competencias";

const LOCAL_KEY = "tarija_reporta_reports_v2";
export const CONFIRM_THRESHOLD = 3;
const CLOSED_STATUSES: ReportStatus[] = ["verde"];

function readLocal(): Report[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) || "[]");
  } catch {
    return [];
  }
}

function writeLocal(reports: Report[]) {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(reports));
}

export function voterId(): string {
  if (typeof window === "undefined") return "";
  let id = localStorage.getItem("tarija_voter_id");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("tarija_voter_id", id);
  }
  return id;
}

export async function getReports(): Promise<Report[]> {
  if (supabaseEnabled && supabase) {
    const { data, error } = await supabase
      .from("reports")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);
    if (!error && data) return (data as Report[]).map(normalize);
  }
  return readLocal().map(normalize);
}

function normalize(r: Report): Report {
  return {
    ...r,
    confirmations: r.confirmations ?? [],
    solution_confirmations: r.solution_confirmations ?? [],
    confirm_threshold: r.confirm_threshold ?? CONFIRM_THRESHOLD,
    reopen_count: r.reopen_count ?? 0,
    secondary_entities: r.secondary_entities ?? [],
    escalations: r.escalations ?? [],
    escalated_at: r.escalated_at ?? null,
  };
}

async function persist(updated: Report): Promise<Report> {
  if (supabaseEnabled && supabase) {
    const { data, error } = await supabase
      .from("reports")
      .update(updated)
      .eq("id", updated.id)
      .select()
      .single();
    if (error) throw error;
    return data as Report;
  }
  const all = readLocal().map((r) => (r.id === updated.id ? updated : r));
  writeLocal(all);
  return updated;
}

export async function createReport(
  report: Omit<
    Report,
    | "id"
    | "created_at"
    | "status"
    | "confirmations"
    | "solution_confirmations"
    | "confirm_threshold"
    | "reopen_count"
    | "closure_photo_url"
    | "closure_evidence_valid"
    | "escalations"
    | "escalated_at"
    | "forwarded_at"
    | "fixed_at"
    | "resolved_at"
  >,
): Promise<Report> {
  const base = {
    ...report,
    secondary_entities: report.secondary_entities ?? [],
    status: "amarillo" as ReportStatus,
    confirmations: [] as string[],
    solution_confirmations: [] as string[],
    confirm_threshold: CONFIRM_THRESHOLD,
    reopen_count: 0,
    closure_photo_url: null,
    closure_evidence_valid: null,
    escalations: [] as ScaleEvent[],
    escalated_at: null,
    forwarded_at: null,
    fixed_at: null,
    resolved_at: null,
  };

  if (supabaseEnabled && supabase) {
    const { data, error } = await supabase
      .from("reports")
      .insert(base)
      .select()
      .single();
    if (error) throw error;
    return data as Report;
  }
  const created: Report = {
    ...base,
    id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
  };
  writeLocal([created, ...readLocal()]);
  return created;
}

export interface TransitionResult {
  report: Report;
  message: string;
}

export async function confirmReport(
  report: Report,
  voter: string,
): Promise<TransitionResult> {
  if (report.confirmations.includes(voter)) {
    throw new Error("Ya confirmaste este reporte.");
  }
  const confirmations = [...report.confirmations, voter];
  const reached = confirmations.length >= report.confirm_threshold;
  const now = new Date().toISOString();

  const escalate = shouldEscalate(report.severity, confirmations.length);
  const alreadyEscalated = Boolean(report.escalated_at);
  let escalations = report.escalations;
  let status: ReportStatus = reached ? "rojo" : report.status;

  if (escalate && !alreadyEscalated) {
    const target = scaleTargetFor(report.category, report.severity);
    escalations = [
      ...report.escalations,
      {
        target,
        reason: `Riesgo ${report.severity} confirmado por ${confirmations.length} vecinos.`,
        at: now,
        confirmations: confirmations.length,
        severity: report.severity,
      },
    ];
    status = "escalado";
  } else if (escalate && alreadyEscalated) {
    status = "escalado";
  }

  const updated: Report = {
    ...report,
    confirmations,
    status,
    escalations,
    escalated_at: escalate ? report.escalated_at ?? now : report.escalated_at,
    forwarded_at: reached && !report.forwarded_at ? now : report.forwarded_at,
  };

  let message: string;
  if (escalate) {
    message = `Riesgo alto + ${confirmations.length} confirmaciones: escalado a autoridad y a ${updated.entity}.`;
  } else if (reached) {
    message = `Umbral alcanzado: enviado a ${updated.entity}.`;
  } else {
    message = `Confirmación registrada (${confirmations.length}/${report.confirm_threshold}).`;
  }

  return { report: await persist(updated), message };
}

export async function submitFixEvidence(
  report: Report,
  evidenceBase64: string,
  evidenceValid: boolean,
): Promise<TransitionResult> {
  const updated: Report = {
    ...report,
    closure_photo_url: evidenceBase64,
    closure_evidence_valid: evidenceValid,
    status: evidenceValid ? "morado" : report.status,
    fixed_at: evidenceValid ? new Date().toISOString() : report.fixed_at,
  };
  return {
    report: await persist(updated),
    message: evidenceValid
      ? "Evidencia validada: reporte marcado como atendido."
      : "La IA no pudo validar la evidencia. El reporte sigue pendiente.",
  };
}

export async function confirmSolution(
  report: Report,
  voter: string,
  stillBroken: boolean,
): Promise<TransitionResult> {
  if (stillBroken) {
    const updated: Report = {
      ...report,
      status: "rojo",
      solution_confirmations: [],
      resolved_at: null,
      reopen_count: report.reopen_count + 1,
    };
    return {
      report: await persist(updated),
      message: "El daño sigue: reabierto y devuelto a la entidad.",
    };
  }

  if (report.solution_confirmations.includes(voter)) {
    throw new Error("Ya confirmaste la solución.");
  }
  const solution_confirmations = [...report.solution_confirmations, voter];
  const resolved = solution_confirmations.length >= 1;
  const updated: Report = {
    ...report,
    solution_confirmations,
    status: resolved ? "verde" : report.status,
    resolved_at: resolved ? new Date().toISOString() : report.resolved_at,
  };
  return {
    report: await persist(updated),
    message: resolved
      ? "Solución confirmada: reporte archivado."
      : "Confirmación registrada.",
  };
}

export function isArchived(report: Report) {
  return CLOSED_STATUSES.includes(report.status);
}

export async function seedSampleReports(): Promise<Report[]> {
  const { buildSeedReports } = await import("./seed");
  const seeds = buildSeedReports();
  if (supabaseEnabled && supabase) {
    for (const s of seeds) {
      await supabase.from("reports").upsert(s, { onConflict: "id" });
    }
    return getReports();
  }
  const existing = readLocal();
  const existingIds = new Set(existing.map((r) => r.id));
  const merged = [...seeds.filter((s) => !existingIds.has(s.id)), ...existing];
  writeLocal(merged);
  return merged.map(normalize);
}

export function inboxFor(reports: Report[], entity: EntityKey) {
  return reports.filter(
    (r) =>
      (r.entity === entity ||
        r.secondary_entities?.includes(entity) ||
        entityForCategory(r.category) === entity) &&
      (r.status === "rojo" ||
        r.status === "morado" ||
        r.status === "escalado"),
  );
}

export function escalationsFor(reports: Report[]) {
  return reports.filter((r) => r.escalations && r.escalations.length > 0);
}
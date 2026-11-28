export type Severity = "baja" | "media" | "alta" | "critica";

export type ReportCategory =
  | "fuga_agua"
  | "presion_baja"
  | "calidad_agua"
  | "alcantarillado"
  | "hundimiento_filtracion"
  | "corte_luz"
  | "poste_cable"
  | "transformador"
  | "medidor"
  | "alumbrado_publico"
  | "residuos"
  | "bache"
  | "vereda"
  | "arbol_caido"
  | "arbol_tendido"
  | "parques"
  | "deslizamiento"
  | "incendio"
  | "accidente_transito"
  | "otro";

export type ReportStatus =
  | "amarillo"
  | "rojo"
  | "morado"
  | "verde"
  | "escalado";

export type EntityKey = "COSAALT" | "SETAR" | "ALCALDIA" | "EMAT" | "OTRO";

export type ScaleTarget = "POLICIA" | "BOMBEROS" | "DEFENSA_CIVIL" | "MUNICIPIO";

export interface ScaleEvent {
  target: ScaleTarget;
  reason: string;
  at: string;
  confirmations: number;
  severity: Severity;
}

export interface Report {
  id: string;
  photo_url: string;
  description: string;
  lat: number;
  lon: number;
  category: ReportCategory;
  severity: Severity;
  ai_summary: string;
  reporter_name: string | null;
  reporter_ip: string | null;
  status: ReportStatus;
  entity: EntityKey;
  secondary_entities: EntityKey[];
  confirmations: string[];
  confirm_threshold: number;
  solution_confirmations: string[];
  reopen_count: number;
  closure_photo_url: string | null;
  closure_evidence_valid: boolean | null;
  escalations: ScaleEvent[];
  escalated_at: string | null;
  created_at: string;
  forwarded_at: string | null;
  fixed_at: string | null;
  resolved_at: string | null;
}

export interface AnalysisResult {
  category: ReportCategory;
  severity: Severity;
  summary: string;
  confidence: number;
  real_photo: boolean;
  photo_matches_type: boolean;
  entity: EntityKey;
  secondary_entities: EntityKey[];
}

export interface EvidenceResult {
  valid: boolean;
  reason: string;
}

export const CATEGORY_LABELS: Record<ReportCategory, string> = {
  fuga_agua: "Fuga de agua",
  presion_baja: "Presión baja / falta de agua",
  calidad_agua: "Calidad del agua",
  alcantarillado: "Alcantarillado / rebalse",
  hundimiento_filtracion: "Hundimiento por filtración",
  corte_luz: "Corte de energía",
  poste_cable: "Poste o cable caído / expuesto",
  transformador: "Transformador averiado",
  medidor: "Medidor con problemas",
  alumbrado_publico: "Luminaria / alumbrado público",
  residuos: "Basura acumulada / contenedor",
  bache: "Bache / calle en mal estado",
  vereda: "Vereda rota",
  arbol_caido: "Árbol caído o en mal estado",
  arbol_tendido: "Árbol caído sobre tendido eléctrico",
  parques: "Problema en parque / plaza",
  deslizamiento: "Deslizamiento",
  incendio: "Incendio",
  accidente_transito: "Accidente de tránsito",
  otro: "Otro",
};

export const SEVERITY_LABELS: Record<Severity, string> = {
  baja: "Baja",
  media: "Media",
  alta: "Alta",
  critica: "Crítica",
};

export const STATUS_LABELS: Record<ReportStatus, string> = {
  amarillo: "Reportado",
  rojo: "Confirmado por vecinos",
  morado: "Atendido (evidencia)",
  verde: "Resuelto",
  escalado: "Escalado a autoridad",
};

export const STATUS_COLORS: Record<ReportStatus, string> = {
  amarillo: "#eab308",
  rojo: "#ef4444",
  morado: "#a855f7",
  verde: "#22c55e",
  escalado: "#111827",
};

export const ENTITY_LABELS: Record<EntityKey, string> = {
  COSAALT: "COSAALT (agua / alcantarillado)",
  SETAR: "SETAR (energía eléctrica)",
  ALCALDIA: "Alcaldía de Tarija (calles, alumbrado, espacios públicos)",
  EMAT: "EMAT (residuos sólidos)",
  OTRO: "Otra entidad",
};

export const ENTITY_SHORT: Record<EntityKey, string> = {
  COSAALT: "COSAALT",
  SETAR: "SETAR",
  ALCALDIA: "Alcaldía",
  EMAT: "EMAT",
  OTRO: "Otra",
};

export const SCALE_LABELS: Record<ScaleTarget, string> = {
  POLICIA: "Policía / Tránsito",
  BOMBEROS: "Bomberos",
  DEFENSA_CIVIL: "Defensa Civil",
  MUNICIPIO: "Municipio (emergencias)",
};

export const PRIMARY_ENTITY_BY_CATEGORY: Record<ReportCategory, EntityKey> = {
  fuga_agua: "COSAALT",
  presion_baja: "COSAALT",
  calidad_agua: "COSAALT",
  alcantarillado: "COSAALT",
  hundimiento_filtracion: "COSAALT",
  corte_luz: "SETAR",
  poste_cable: "SETAR",
  transformador: "SETAR",
  medidor: "SETAR",
  alumbrado_publico: "ALCALDIA",
  residuos: "EMAT",
  bache: "ALCALDIA",
  vereda: "ALCALDIA",
  arbol_caido: "ALCALDIA",
  arbol_tendido: "ALCALDIA",
  parques: "ALCALDIA",
  deslizamiento: "ALCALDIA",
  incendio: "OTRO",
  accidente_transito: "OTRO",
  otro: "OTRO",
};

export const SECONDARY_ENTITY_BY_CATEGORY: Partial<
  Record<ReportCategory, EntityKey[]>
> = {
  arbol_tendido: ["SETAR"],
  hundimiento_filtracion: ["ALCALDIA"],
};

export function entityForCategory(category: ReportCategory): EntityKey {
  return PRIMARY_ENTITY_BY_CATEGORY[category] ?? "OTRO";
}

export function secondaryEntitiesFor(category: ReportCategory): EntityKey[] {
  return SECONDARY_ENTITY_BY_CATEGORY[category] ?? [];
}

export function shouldEscalate(
  severity: Severity,
  confirmations: number,
): boolean {
  const highRisk = severity === "alta" || severity === "critica";
  return highRisk && confirmations >= 3;
}

export function scaleTargetFor(
  category: ReportCategory,
  severity: Severity,
): ScaleTarget {
  if (category === "accidente_transito") return "POLICIA";
  if (category === "incendio") return "BOMBEROS";
  if (severity === "critica") return "DEFENSA_CIVIL";
  return "MUNICIPIO";
}
import type { EntityKey, ReportCategory } from "./types";

export interface Competencia {
  entity: EntityKey;
  name: string;
  handles: ReportCategory[];
  contact: string;
  description: string;
}

export const COMPETENCIAS: Competencia[] = [
  {
    entity: "COSAALT",
    name: "COSAALT",
    handles: [
      "fuga_agua",
      "presion_baja",
      "calidad_agua",
      "alcantarillado",
      "hundimiento_filtracion",
    ],
    contact: "Agua potable y alcantarillado sanitario",
    description:
      "Suministro de agua potable y gestión del alcantarillado sanitario: fugas, presión, calidad del agua, rebalses y hundimientos por filtraciones.",
  },
  {
    entity: "SETAR",
    name: "SETAR",
    handles: ["corte_luz", "poste_cable", "transformador", "medidor"],
    contact: "Energía eléctrica del departamento",
    description:
      "Generación, distribución y comercialización de energía eléctrica: postes y cables caídos, transformadores, cortes y medidores. NO atiende alumbrado público.",
  },
  {
    entity: "ALCALDIA",
    name: "Alcaldía de Tarija",
    handles: [
      "alumbrado_publico",
      "bache",
      "vereda",
      "arbol_caido",
      "arbol_tendido",
      "parques",
      "deslizamiento",
    ],
    contact: "Calles, alumbrado, parques y espacios públicos",
    description:
      "Mantenimiento de calles (bacheo, perfilado), alumbrado público (luminarias), árboles, veredas y espacios públicos. El alumbrado es competencia exclusiva municipal.",
  },
  {
    entity: "EMAT",
    name: "EMAT",
    handles: ["residuos"],
    contact: "Entidad Municipal de Aseo de Tarija",
    description:
      "Recolección y transporte de basura, barrido de calles y gestión de residuos sólidos.",
  },
  {
    entity: "OTRO",
    name: "Otra entidad",
    handles: ["incendio", "accidente_transito", "otro"],
    contact: "Bomberos, Tránsito / otras entidades",
    description:
      "Incendios, accidentes de tránsito y casos que requieren otra autoridad.",
  },
];

export function competenciaFor(entity: EntityKey): Competencia | undefined {
  return COMPETENCIAS.find((c) => c.entity === entity);
}

export function entityForCategory(category: ReportCategory): EntityKey {
  return (
    COMPETENCIAS.find((c) => c.handles.includes(category))?.entity ?? "OTRO"
  );
}
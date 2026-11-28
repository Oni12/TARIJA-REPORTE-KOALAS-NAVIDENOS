import {
  entityForCategory,
  scaleTargetFor,
  secondaryEntitiesFor,
  type EntityKey,
  type Report,
  type ReportCategory,
  type ReportStatus,
  type ScaleEvent,
} from "./types";
import { CONFIRM_THRESHOLD, voterId } from "./reportService";

const PHOTOS = {
  crash1:
    "https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=800&q=70",
  crash2:
    "https://images.unsplash.com/photo-1590362891991-f776e747a588?w=800&q=70",
  crash3:
    "https://images.unsplash.com/photo-1616432043562-3671ea2e5242?w=800&q=70",
  crash4:
    "https://images.unsplash.com/photo-1580273916550-e323be2ae537?w=800&q=70",
  crash5:
    "https://images.unsplash.com/photo-1502877338535-766e1452684a?w=800&q=70",
  water1:
    "https://images.unsplash.com/photo-1547683905-f686c993aae5?w=800&q=70",
  water2:
    "https://images.unsplash.com/photo-1585704032915-c3400ca199e7?w=800&q=70",
  power1:
    "https://images.unsplash.com/photo-1473341304170-971dccb5ac1e?w=800&q=70",
  power2:
    "https://images.unsplash.com/photo-1544724569-5f546fd6f2b5?w=800&q=70",
  tree1:
    "https://images.unsplash.com/photo-1511497584788-876760111969?w=800&q=70",
  garbage1:
    "https://images.unsplash.com/photo-1530587191325-3db32d826c18?w=800&q=70",
  pothole1:
    "https://images.unsplash.com/photo-1515162816999-a0c47dc192f7?w=800&q=70",
  fire1:
    "https://images.unsplash.com/photo-1486286701208-1d58e9338013?w=800&q=70",
  street1:
    "https://images.unsplash.com/photo-1519501025264-65ba15a82390?w=800&q=70",
  lamp1:
    "https://images.unsplash.com/photo-1509023464722-18d996393ca8?w=800&q=70",
};

interface SeedInput {
  lat: number;
  lon: number;
  photo: string;
  category: ReportCategory;
  summary: string;
  description: string;
  status: ReportStatus;
  confirmations: number;
  severity: Report["severity"];
  agoMin: number;
  entity?: EntityKey;
  escalated?: boolean;
}

const SEEDS: SeedInput[] = [
  // Colisiones de tránsito
  {
    lat: -21.5355,
    lon: -64.7329,
    photo: PHOTOS.crash1,
    category: "accidente_transito",
    summary:
      "Colisión entre dos vehículos en la intersección de la Plaza Principal. Un ocupante con heridas leves.",
    description: "Choque leve en el cruce, hay congestión vehicular.",
    status: "rojo",
    confirmations: 3,
    severity: "alta",
    agoMin: 45,
  },
  {
    lat: -21.5312,
    lon: -64.7302,
    photo: PHOTOS.crash2,
    category: "accidente_transito",
    summary:
      "Motocicleta impactó contra un vehículo estacionado cerca del Parque Bolívar. Se requiere ambulancia.",
    description: "El motociclista está en el piso, la gente lo auxilia.",
    status: "amarillo",
    confirmations: 1,
    severity: "critica",
    agoMin: 12,
  },
  {
    lat: -21.5342,
    lon: -64.738,
    photo: PHOTOS.crash3,
    category: "accidente_transito",
    summary:
      "Accidente de tránsito con un vehículo volcado en la avenida cercana al mercado San Roque.",
    description: "El auto quedó de costado, bloquea un carril.",
    status: "morado",
    confirmations: 3,
    severity: "alta",
    agoMin: 240,
  },
  {
    lat: -21.532,
    lon: -64.7335,
    photo: PHOTOS.crash4,
    category: "accidente_transito",
    summary:
      "Dos motocicletas colisionaron frente al Palacio de Justicia. Tránsito controla la zona.",
    description: "Choque entre motos, sin heridos de gravedad aparentes.",
    status: "verde",
    confirmations: 3,
    severity: "media",
    agoMin: 720,
  },
  {
    lat: -21.5346,
    lon: -64.7343,
    photo: PHOTOS.crash5,
    category: "accidente_transito",
    summary:
      "Automóvil chocó contra el muro del puente cerca de La Loma. Daños materiales.",
    description: "El conductor está bien, el vehículo tiene el frente dañado.",
    status: "amarillo",
    confirmations: 2,
    severity: "media",
    agoMin: 6,
  },

  // Fuga de agua (COSAALT) — escalada
  {
    lat: -21.529,
    lon: -64.7412,
    photo: PHOTOS.water1,
    category: "fuga_agua",
    summary:
      "Fuga de agua de gran caudal en la vía pública, el agua corre hacia las casas. Riesgo de socavón.",
    description: "Sale agua desde hace horas frente al mercado, no la controlan.",
    status: "escalado",
    confirmations: 4,
    severity: "critica",
    agoMin: 90,
    escalated: true,
  },
  // Alcantarillado (COSAALT)
  {
    lat: -21.5378,
    lon: -64.729,
    photo: PHOTOS.water2,
    category: "alcantarillado",
    summary:
      "Rebalse de alcantarillado en la calle, mal olor y agua estancada frente a una vivienda.",
    description: "El desagüe está tapado y rebalsa sobre la vereda.",
    status: "rojo",
    confirmations: 3,
    severity: "media",
    agoMin: 180,
  },

  // Corte de luz (SETAR)
  {
    lat: -21.5265,
    lon: -64.7355,
    photo: PHOTOS.power1,
    category: "corte_luz",
    summary:
      "Corte de energía que afecta a varias cuadras del barrio. Postes sin tensión desde anoche.",
    description: "Toda la cuadra sin luz desde hace 5 horas.",
    status: "amarillo",
    confirmations: 1,
    severity: "media",
    agoMin: 300,
  },
  // Poste/cable caído (SETAR) — crítico, escalado
  {
    lat: -21.541,
    lon: -64.7264,
    photo: PHOTOS.power2,
    category: "poste_cable",
    summary:
      "Cable de alta tensión caído sobre la vereda, chispea al contacto con el suelo.",
    description: "El cable está en el piso, peligroso para peatones.",
    status: "escalado",
    confirmations: 5,
    severity: "critica",
    agoMin: 33,
    escalated: true,
  },

  // Árbol caído sobre tendido (Alcaldía + SETAR)
  {
    lat: -21.5301,
    lon: -64.7448,
    photo: PHOTOS.tree1,
    category: "arbol_tendido",
    summary:
      "Árbol caído sobre el tendido eléctrico y la calzada tras la tormenta. Bloquea el paso.",
    description: "El árbol arrastró los cables, la calle está cerrada.",
    status: "rojo",
    confirmations: 3,
    severity: "alta",
    agoMin: 60,
  },

  // Basura acumulada (EMAT)
  {
    lat: -21.5389,
    lon: -64.7339,
    photo: PHOTOS.garbage1,
    category: "residuos",
    summary:
      "Contenedor desbordado y basura acumulada en la esquina, con presencia de roedores.",
    description: "No pasa el camión hace una semana, hay mal olor.",
    status: "amarillo",
    confirmations: 0,
    severity: "baja",
    agoMin: 25,
  },

  // Bache (Alcaldía)
  {
    lat: -21.5333,
    lon: -64.7251,
    photo: PHOTOS.pothole1,
    category: "bache",
    summary:
      "Bache profundo en plena calle, los vehículos lo esquivan y generan riesgo de choque.",
    description: "Es grande y se llena de agua, ya rompió un neumático.",
    status: "rojo",
    confirmations: 3,
    severity: "media",
    agoMin: 480,
  },

  // Incendio (Bomberos) — escalado a autoridad
  {
    lat: -21.5247,
    lon: -64.7299,
    photo: PHOTOS.fire1,
    category: "incendio",
    summary:
      "Incendio de pastizal que se acerca a viviendas en la zona alta del barrio.",
    description: "Hay humo denso y las llamas avanzan con el viento.",
    status: "escalado",
    confirmations: 4,
    severity: "critica",
    agoMin: 18,
    escalated: true,
  },

  // Alumbrado público (Alcaldía)
  {
    lat: -21.5359,
    lon: -64.7405,
    photo: PHOTOS.lamp1,
    category: "alumbrado_publico",
    summary:
      "Luminaria pública apagada en toda la cuadra, la zona queda a oscuras de noche.",
    description: "Tres postes sin luz, inseguridad en la calle.",
    status: "morado",
    confirmations: 3,
    severity: "baja",
    agoMin: 1440,
  },

  // Deslizamiento (Defensa Civil / Alcaldía) — escalado
  {
    lat: -21.528,
    lon: -64.7477,
    photo: PHOTOS.street1,
    category: "deslizamiento",
    summary:
      "Deslizamiento de tierra que afecta el muro de contención y la calzada.",
    description: "Se cayeron rocas sobre la calle tras las lluvias.",
    status: "escalado",
    confirmations: 3,
    severity: "alta",
    agoMin: 200,
    escalated: true,
  },
];

function buildEscalations(
  s: SeedInput,
  confirmations: number,
  created: string,
): ScaleEvent[] {
  if (!s.escalated) return [];
  const target = scaleTargetFor(s.category, s.severity);
  return [
    {
      target,
      reason: `Riesgo ${s.severity} confirmado por ${confirmations} vecinos.`,
      at: created,
      confirmations,
      severity: s.severity,
    },
  ];
}

export function buildSeedReports(): Report[] {
  const voter = voterId();
  const now = Date.now();
  return SEEDS.map((s, i) => {
    const created = new Date(now - s.agoMin * 60000).toISOString();
    const confs = Array.from(
      { length: s.confirmations },
      (_, k) => `${voter}-seed-${i}-${k}`,
    );
    const reached = s.confirmations >= CONFIRM_THRESHOLD;
    const fixed = s.status === "morado" || s.status === "verde";
    const entity = s.entity ?? entityForCategory(s.category);
    return {
      id: `seed-${s.category}-${i}`,
      photo_url: s.photo,
      description: s.description,
      lat: s.lat,
      lon: s.lon,
      category: s.category,
      severity: s.severity,
      ai_summary: s.summary,
      reporter_name: "Vecino de prueba",
      reporter_ip: null,
      status: s.status,
      entity,
      secondary_entities: secondaryEntitiesFor(s.category),
      confirmations: confs,
      confirm_threshold: CONFIRM_THRESHOLD,
      solution_confirmations: s.status === "verde" ? [`${voter}-solved`] : [],
      reopen_count: 0,
      closure_photo_url: null,
      closure_evidence_valid: fixed,
      escalations: buildEscalations(s, s.confirmations, created),
      escalated_at: s.escalated ? created : null,
      created_at: created,
      forwarded_at: reached ? created : null,
      fixed_at: fixed ? created : null,
      resolved_at: s.status === "verde" ? created : null,
    };
  });
}
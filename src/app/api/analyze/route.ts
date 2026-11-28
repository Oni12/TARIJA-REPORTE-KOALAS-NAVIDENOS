import { Type } from "@google/genai";
import {
  PRIMARY_ENTITY_BY_CATEGORY,
  secondaryEntitiesFor,
  type AnalysisResult,
  type ReportCategory,
  type Severity,
} from "@/lib/types";
import { generateJsonWithRetry, getGemini } from "@/lib/gemini";

const SYSTEM = `Eres un validador de reportes de daño urbano para Tarija, Bolivia.
Recibes una FOTO obligatoria, el TIPO declarado por el ciudadano y una descripción opcional.

Tareas:
1. Determina si la foto es una imagen real de un daño urbano (real_photo). Marca false si parece captura de pantalla, meme, texto, o no muestra el entorno.
2. Confirma o corrige el tipo de daño observado (category).
3. Estima la severidad (severity).

Tipos válidos: fuga_agua, presion_baja, calidad_agua, alcantarillado, hundimiento_filtracion, corte_luz, poste_cable, transformador, medidor, alumbrado_publico, residuos, bache, vereda, arbol_caido, arbol_tendido, parques, deslizamiento, incendio, accidente_transito, otro.
Nota: "alumbrado_publico" (luminarias) NO es SETAR, es competencia municipal. "arbol_tendido" es árbol sobre cable eléctrico (Alcaldía retira el árbol, SETAR la red).
Severidad válida: baja, media, alta, critica.
- baja: molestia menor, sin riesgo.
- media: afecta tránsito o servicios.
- alta: riesgo para personas o daños significativos.
- critica: riesgo de vida o emergencia activa.

Devuelve un resumen breve en español (máx 2 oraciones).`;

const responseSchema = {
  type: Type.OBJECT,
  properties: {
    category: { type: Type.STRING },
    severity: { type: Type.STRING },
    summary: { type: Type.STRING },
    confidence: { type: Type.NUMBER },
    real_photo: { type: Type.BOOLEAN },
    photo_matches_type: { type: Type.BOOLEAN },
  },
  required: [
    "category",
    "severity",
    "summary",
    "confidence",
    "real_photo",
    "photo_matches_type",
  ],
};

const VALID_CATEGORIES = Object.keys(
  PRIMARY_ENTITY_BY_CATEGORY,
) as ReportCategory[];
const VALID_SEVERITIES: Severity[] = ["baja", "media", "alta", "critica"];

export async function POST(request: Request) {
  const ai = getGemini();
  if (!ai) {
    return Response.json(
      { error: "Falta GEMINI_API_KEY en el servidor." },
      { status: 500 },
    );
  }

  const body = await request.json().catch(() => null);
  const { declaredType, description, imageBase64, mimeType } = (body ?? {}) as {
    declaredType?: string;
    description?: string;
    imageBase64?: string;
    mimeType?: string;
  };

  if (!imageBase64) {
    return Response.json(
      { error: "La foto es obligatoria." },
      { status: 400 },
    );
  }

  const parts: Array<Record<string, unknown>> = [
    { text: `Tipo declarado por el ciudadano: ${declaredType || "otro"}` },
    { text: `Descripción (opcional): ${description || "(sin descripción)"}` },
    {
      inlineData: { mimeType: mimeType || "image/jpeg", data: imageBase64 },
    },
  ];

  try {
    const raw = await generateJsonWithRetry(ai, {
      system: SYSTEM,
      parts,
      schema: responseSchema,
    });
    const parsed = JSON.parse(raw) as AnalysisResult;

    const category = VALID_CATEGORIES.includes(parsed.category)
      ? parsed.category
      : "otro";
    const severity = VALID_SEVERITIES.includes(parsed.severity)
      ? parsed.severity
      : "media";

    const result: AnalysisResult = {
      category,
      severity,
      summary:
        parsed.summary?.slice(0, 400) || description?.slice(0, 200) || "",
      confidence:
        typeof parsed.confidence === "number"
          ? Math.max(0, Math.min(1, parsed.confidence))
          : 0.5,
      real_photo: Boolean(parsed.real_photo),
      photo_matches_type: Boolean(parsed.photo_matches_type),
      entity: PRIMARY_ENTITY_BY_CATEGORY[category],
      secondary_entities: secondaryEntitiesFor(category),
    };
    return Response.json(result);
  } catch (err) {
    console.error("Gemini analyze error", err);
    const msg =
      typeof err === "object" && err && "message" in err
        ? String((err as { message?: string }).message)
        : "";
    const overloaded = /UNAVAILABLE|overloaded|high demand|503/i.test(msg);
    return Response.json(
      {
        error: overloaded
          ? "El servicio de IA está saturado ahora mismo. Intenta de nuevo en unos segundos."
          : "No se pudo analizar el reporte. Revisa tu conexión e intenta de nuevo.",
      },
      { status: 502 },
    );
  }
}
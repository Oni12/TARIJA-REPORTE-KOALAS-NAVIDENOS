import { Type } from "@google/genai";
import type { EvidenceResult } from "@/lib/types";
import { generateJsonWithRetry, getGemini } from "@/lib/gemini";

const SYSTEM = `Eres un validador de evidencia de cierre de un reporte de daño urbano.
Recibes la FOTO ORIGINAL del daño y la FOTO DE CIERRE subida por la entidad encargada.
Determina si la foto de cierre demuestra que el daño fue atendido o reparado en el mismo lugar.

Marca valid=false si:
- la foto de cierre no muestra el área del daño,
- es la misma foto original,
- no hay evidencia de reparación,
- parece captura de pantalla o imagen no relacionada.

Devuelve un motivo breve en español.`;

const responseSchema = {
  type: Type.OBJECT,
  properties: {
    valid: { type: Type.BOOLEAN },
    reason: { type: Type.STRING },
  },
  required: ["valid", "reason"],
};

export async function POST(request: Request) {
  const ai = getGemini();
  if (!ai) {
    return Response.json(
      { error: "Falta GEMINI_API_KEY en el servidor." },
      { status: 500 },
    );
  }

  const body = await request.json().catch(() => null);
  const {
    originalBase64,
    originalMime,
    closureBase64,
    closureMime,
  } = (body ?? {}) as {
    originalBase64?: string;
    originalMime?: string;
    closureBase64?: string;
    closureMime?: string;
  };

  if (!closureBase64) {
    return Response.json(
      { error: "La foto de cierre es obligatoria." },
      { status: 400 },
    );
  }

  const parts: Array<Record<string, unknown>> = [
    { text: "Foto ORIGINAL del daño:" },
  ];
  if (originalBase64) {
    parts.push({
      inlineData: {
        mimeType: originalMime || "image/jpeg",
        data: originalBase64,
      },
    });
  }
  parts.push({ text: "Foto de CIERRE subida por la entidad:" });
  parts.push({
    inlineData: {
      mimeType: closureMime || "image/jpeg",
      data: closureBase64,
    },
  });

  try {
    const raw = await generateJsonWithRetry(ai, {
      system: SYSTEM,
      parts,
      schema: responseSchema,
    });
    const parsed = JSON.parse(raw) as EvidenceResult;
    const result: EvidenceResult = {
      valid: Boolean(parsed.valid),
      reason: (parsed.reason || "").slice(0, 300),
    };
    return Response.json(result);
  } catch (err) {
    console.error("Gemini evidence error", err);
    return Response.json(
      { error: "No se pudo validar la evidencia. Intenta de nuevo." },
      { status: 502 },
    );
  }
}
import { GoogleGenAI } from "@google/genai";

export const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

export function getGemini(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey, apiVersion: "v1beta" });
}

export async function generateJsonWithRetry(
  ai: GoogleGenAI,
  params: {
    system: string;
    parts: Array<Record<string, unknown>>;
    schema: Record<string, unknown>;
    temperature?: number;
  },
): Promise<string> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: [
          {
            role: "user",
            parts: [{ text: params.system }, ...params.parts],
          },
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: params.schema,
          temperature: params.temperature ?? 0.2,
        },
      });
      const raw = res.text;
      if (!raw) throw new Error("Respuesta vacía del modelo.");
      return raw;
    } catch (err) {
      lastErr = err;
      const status =
        typeof err === "object" && err && "status" in err
          ? (err as { status?: number }).status
          : undefined;
      const raw =
        typeof err === "object" && err && "message" in err
          ? String((err as { message?: string }).message)
          : "";
      const transient =
        status === 503 ||
        status === 429 ||
        /UNAVAILABLE|overloaded|high demand|ECONNRESET|fetch failed|timeout/i.test(
          raw,
        );
      if (!transient) throw err;
      await new Promise((r) => setTimeout(r, 1200 * (attempt + 1)));
    }
  }
  throw lastErr;
}
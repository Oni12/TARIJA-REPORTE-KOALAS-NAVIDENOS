import { GoogleGenAI } from "@google/genai";
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const model = process.env.GEMINI_MODEL || "gemini-3.8-flash";
console.log("modelo:", model);
try {
  const res = await ai.models.generateContent({
    model,
    contents: [{ role: "user", parts: [{ text: "Responde solo: ok" }] }],
  });
  console.log("OK:", res.text);
} catch (e) {
  console.log("ERROR name:", e?.name);
  console.log("ERROR message:", e?.message);
  console.log("ERROR status:", e?.status);
  console.log("ERROR cause:", e?.cause?.message || e?.cause);
}

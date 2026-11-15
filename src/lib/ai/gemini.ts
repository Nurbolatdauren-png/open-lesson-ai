import "server-only";
import { GoogleGenAI } from "@google/genai";

export const GEMINI_TEXT_MODEL =
  process.env.GEMINI_TEXT_MODEL?.trim() || "gemini-3.8-flash";
export const GEMINI_IMAGE_MODEL =
  process.env.GEMINI_IMAGE_MODEL?.trim() || "gemini-nano-banana-2.1";

export function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY бапталмаған. Жаңа кілтті жергілікті .env.local файлына енгізіңіз.");
  }
  return new GoogleGenAI({ apiKey });
}

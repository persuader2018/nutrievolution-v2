import type { NextRequest } from "next/server";

export const GEMINI_PRIMARY_MODEL =
  process.env.GEMINI_MODEL?.trim() || "gemini-3.8-flash";
export const GEMINI_FAST_MODEL = "gemini-3.5-flash-lite";

const ALLOWED_MODELS = new Set<string>([
  "gemini-3.8-flash",
  "gemini-3.5-flash-lite",
  "gemini-3-flash-preview",
  "gemini-3.1-flash-lite-preview",
  "gemini-3.1-pro-preview",
]);

const GEMINI_BASE_URL =
  "https://generativelanguage.googleapis.com/v1beta/models";

// Rate-limiter ligero en memoria por IP/usuario (ventana deslizante)
interface RateLimitBucket {
  timestamps: number[];
}

const rateLimitStore = new Map<string, RateLimitBucket>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkRateLimit(
  key: string,
  maxRequests = 25,
  windowMs = 15 * 60 * 1000
): RateLimitResult {
  const now = Date.now();
  const windowStart = now - windowMs;
  const bucket = rateLimitStore.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((ts) => ts > windowStart);

  if (bucket.timestamps.length >= maxRequests) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - now) / 1000)
    );
    rateLimitStore.set(key, bucket);
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  bucket.timestamps.push(now);
  rateLimitStore.set(key, bucket);

  // Limpieza oportunista para evitar crecimiento indefinido
  if (rateLimitStore.size > 500) {
    for (const [k, b] of rateLimitStore.entries()) {
      if (b.timestamps.every((ts) => ts <= windowStart)) {
        rateLimitStore.delete(k);
      }
    }
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - bucket.timestamps.length),
    retryAfterSeconds: 0,
  };
}

export function extractClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

export function resolveSafeModel(requested?: string): string {
  if (requested && ALLOWED_MODELS.has(requested)) {
    return requested;
  }
  return ALLOWED_MODELS.has(GEMINI_PRIMARY_MODEL)
    ? GEMINI_PRIMARY_MODEL
    : "gemini-3.8-flash";
}

export interface GeminiPart {
  text?: string;
  inline_data?: {
    mime_type: string;
    data: string;
  };
}

export interface GeminiCallOptions {
  parts: GeminiPart[];
  model?: string;
  fallbackModel?: string;
  responseSchema?: Record<string, unknown>;
  temperature?: number;
  timeoutMs?: number;
}

export interface GeminiResponseResult<T> {
  data: T;
  modelUsed: string;
}

interface RawGeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  error?: {
    code?: number;
    message?: string;
  };
}

async function invokeGeminiOnce(
  model: string,
  apiKey: string,
  options: GeminiCallOptions
): Promise<string> {
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? 25000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const generationConfig: Record<string, unknown> = {
    temperature: options.temperature ?? 0.2,
  };

  if (options.responseSchema) {
    generationConfig.responseMimeType = "application/json";
    generationConfig.responseSchema = options.responseSchema;
  }

  try {
    const url = `${GEMINI_BASE_URL}/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: options.parts }],
        generationConfig,
      }),
      signal: controller.signal,
    });

    const json = (await res.json().catch(() => ({}))) as RawGeminiResponse;
    if (!res.ok) {
      const msg = json.error?.message || `HTTP ${res.status}`;
      throw new Error(`Gemini (${model}) error: ${msg}`);
    }

    const text = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!text) {
      throw new Error(`Gemini (${model}) devolvió una respuesta vacía.`);
    }
    return text;
  } finally {
    clearTimeout(timer);
  }
}

export async function callGeminiText(
  options: GeminiCallOptions
): Promise<GeminiResponseResult<string>> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY no configurada en el servidor.");
  }

  const primary = resolveSafeModel(options.model);
  const fallback = options.fallbackModel
    ? resolveSafeModel(options.fallbackModel)
    : GEMINI_FAST_MODEL;

  try {
    const text = await invokeGeminiOnce(primary, apiKey, options);
    return { data: text, modelUsed: primary };
  } catch (primaryErr) {
    if (fallback && fallback !== primary) {
      const text = await invokeGeminiOnce(fallback, apiKey, options);
      return { data: text, modelUsed: fallback };
    }
    throw primaryErr;
  }
}

export async function callGeminiJson<T>(
  options: GeminiCallOptions
): Promise<GeminiResponseResult<T>> {
  const { data: rawText, modelUsed } = await callGeminiText(options);
  try {
    return { data: JSON.parse(rawText) as T, modelUsed };
  } catch {
    const match = rawText.match(/\{[\s\S]*\}/);
    if (match) {
      return { data: JSON.parse(match[0]) as T, modelUsed };
    }
    throw new Error("La respuesta de Gemini no contiene un JSON válido.");
  }
}

/**
 * Limpia un string base64 (con o sin prefijo data:image/...;base64,)
 * y devuelve el payload puro + mimeType seguro.
 */
export function parseImageBase64(
  input: string,
  fallbackMime = "image/jpeg"
): { data: string; mimeType: string } {
  const dataUrlMatch = input.match(
    /^data:(image\/(?:jpeg|jpg|png|webp));base64,(.+)$/i
  );
  if (dataUrlMatch) {
    const mime =
      dataUrlMatch[1].toLowerCase() === "image/jpg"
        ? "image/jpeg"
        : dataUrlMatch[1].toLowerCase();
    return { mimeType: mime, data: dataUrlMatch[2].trim() };
  }
  const safeMime = /^image\/(jpeg|png|webp)$/i.test(fallbackMime)
    ? fallbackMime.toLowerCase()
    : "image/jpeg";
  return { mimeType: safeMime, data: input.trim() };
}

import { authClient } from "@/lib/auth-client";

/** Base URL of the Express server (NEXT_PUBLIC_API_URL, no trailing slash). */
export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ?? "";

export class ApiError extends Error {
  readonly status: number;
  readonly data: unknown;

  constructor(status: number, message: string, data?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

export interface ApiRequestOptions extends Omit<RequestInit, "body"> {
  /** Plain values are JSON-stringified; FormData/Blob/URLSearchParams/string pass through raw. */
  body?: unknown;
  /** Explicit Bearer token override; defaults to the auth client's token. */
  token?: string | null;
}

interface TokenResult {
  data?: { token?: string } | null;
}

function tokenFromResult(result: string | TokenResult | { token?: string } | null): string | null {
  if (typeof result === "string") return result;
  if (result && typeof result === "object") {
    const obj = result as { token?: unknown; data?: { token?: unknown } | null };
    if (typeof obj.token === "string") return obj.token;
    if (typeof obj.data?.token === "string") return obj.data.token;
  }
  return null;
}

async function getAuthToken(): Promise<string | null> {
  // JWT plugin (C5): try the auth client's token actions, then fall back
  // to the same-origin GET /api/auth/token endpoint (session cookie auth).
  // Signed out / any failure resolves null (unauthenticated request).
  const client = authClient as unknown as {
    getToken?: () => Promise<string | TokenResult | { token?: string } | null>;
    token?: () => Promise<string | TokenResult | { token?: string } | null>;
  };
  for (const method of [client.getToken, client.token]) {
    if (typeof method !== "function") continue;
    try {
      const fromClient = tokenFromResult(await method());
      if (fromClient) return fromClient;
    } catch {
      // fall through to the endpoint fallback
    }
  }
  try {
    const response = await fetch("/api/auth/token", {
      headers: { Accept: "application/json" },
      credentials: "include",
    });
    if (!response.ok) return null;
    return tokenFromResult((await response.json()) as { token?: string });
  } catch {
    return null;
  }
}

/** Bearer token for endpoints that need the header explicitly (e.g. Blob `upload()`). */
export async function getBearerToken(): Promise<string | null> {
  return getAuthToken();
}

function resolveUrl(path: string): string {
  return `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

async function parseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorMessage(body: unknown, status: number): string {
  if (
    body !== null &&
    typeof body === "object" &&
    "message" in body &&
    typeof (body as { message: unknown }).message === "string"
  ) {
    return (body as { message: string }).message;
  }
  return `Request failed with status ${status}`;
}

/**
 * Typed API request helper. Sends `Authorization: Bearer <token>` from the
 * auth client when signed in, JSON-encodes plain bodies, and throws
 * `ApiError` (status + server message) for non-2xx or network failures.
 */
export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const { body, token, headers, ...init } = options;

  const finalHeaders = new Headers(headers);
  finalHeaders.set("Accept", "application/json");

  const bearerToken = token !== undefined ? token : await getAuthToken();
  if (bearerToken && !finalHeaders.has("Authorization")) {
    finalHeaders.set("Authorization", `Bearer ${bearerToken}`);
  }

  let payload: BodyInit | undefined;
  if (body !== undefined) {
    if (
      body instanceof FormData ||
      body instanceof URLSearchParams ||
      body instanceof Blob ||
      typeof body === "string"
    ) {
      payload = body;
    } else {
      payload = JSON.stringify(body);
      if (!finalHeaders.has("Content-Type")) {
        finalHeaders.set("Content-Type", "application/json");
      }
    }
  }

  let response: Response;
  try {
    response = await fetch(resolveUrl(path), {
      ...init,
      headers: finalHeaders,
      body: payload,
    });
  } catch {
    throw new ApiError(0, "Network error: could not reach the server");
  }

  const parsed = await parseBody(response);
  if (!response.ok) {
    throw new ApiError(response.status, errorMessage(parsed, response.status), parsed);
  }
  return parsed as T;
}

export function apiGet<T>(path: string, options?: ApiRequestOptions): Promise<T> {
  return apiRequest<T>(path, { ...options, method: options?.method ?? "GET" });
}

/**
 * Retries a transiently failing request with backoff (600ms, 1.5s, 3s).
 * Production auth/profile calls can blip for 1–3s when a serverless
 * instance cold-starts or MongoDB Atlas has no primary
 * (`ReplicaSetNoPrimary` / server-selection timeout, observed
 * 2026-12-25): the same call then succeeds, so session verification
 * should ride out the blip (callers stay in their loading state)
 * instead of failing on the first attempt. Definitive client errors
 * (4xx other than 401/429 — e.g. 403 blocked, 404) are not retried;
 * network errors (status 0), 401 (token fetch itself blipped), 429,
 * and 5xx are.
 */
export async function retryTransient<T>(
  fn: () => Promise<T>,
  delaysMs: number[] = [600, 1500, 3000],
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= delaysMs.length; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const status = err instanceof ApiError ? err.status : null;
      if (status !== null && status >= 400 && status < 500 && status !== 401 && status !== 429) {
        throw err;
      }
      const delay = delaysMs[attempt];
      if (delay === undefined) break;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  throw lastError;
}

export function apiPost<T>(
  path: string,
  body?: unknown,
  options?: ApiRequestOptions,
): Promise<T> {
  return apiRequest<T>(path, { ...options, method: "POST", body });
}

export function apiPatch<T>(
  path: string,
  body?: unknown,
  options?: ApiRequestOptions,
): Promise<T> {
  return apiRequest<T>(path, { ...options, method: "PATCH", body });
}

export function apiPut<T>(
  path: string,
  body?: unknown,
  options?: ApiRequestOptions,
): Promise<T> {
  return apiRequest<T>(path, { ...options, method: "PUT", body });
}

export function apiDelete<T>(
  path: string,
  options?: ApiRequestOptions,
): Promise<T> {
  return apiRequest<T>(path, { ...options, method: "DELETE" });
}

/**
 * Authenticated binary download (C19): fetches `path` with the Bearer
 * token (the server streams paid-owner files, S15) and triggers a browser
 * save via a temporary object URL. Error envelopes are parsed into
 * ApiError like JSON requests. The filename is only a fallback — the
 * server's Content-Disposition filename wins when present.
 */
export async function downloadAuthenticatedFile(
  path: string,
  fallbackFilename: string,
): Promise<void> {
  const bearerToken = await getAuthToken();
  const headers: Record<string, string> = {};
  if (bearerToken) headers.Authorization = `Bearer ${bearerToken}`;

  let response: Response;
  try {
    response = await fetch(resolveUrl(path), { headers });
  } catch {
    throw new ApiError(0, "Network error: could not reach the server");
  }

  if (!response.ok) {
    const parsed = await parseBody(response);
    throw new ApiError(response.status, errorMessage(parsed, response.status), parsed);
  }

  const disposition = response.headers.get("Content-Disposition") ?? "";
  const starMatch = /filename\*=(?:UTF-8'')?([^;\n]+)/i.exec(disposition);
  const plainMatch = /filename="?([^";\n]+)"?/i.exec(disposition);
  let filename = fallbackFilename;
  if (starMatch?.[1]) {
    try {
      filename = decodeURIComponent(starMatch[1].trim());
    } catch {
      filename = starMatch[1].trim();
    }
  } else if (plainMatch?.[1]) {
    filename = plainMatch[1].trim();
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

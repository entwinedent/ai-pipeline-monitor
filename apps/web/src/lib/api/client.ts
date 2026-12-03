import { apiErrorSchema } from "@apm/shared";
import { env } from "../env";
import { networkMonitor } from "../network-monitor";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type Schema<T> = {
  parse(data: unknown): T;
};

export type RequestQueryValue = string | number | boolean | undefined;
export type RequestQuery = Record<string, RequestQueryValue>;

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type RequestOptions<T> = {
  schema: Schema<T>;
  method?: HttpMethod;
  query?: RequestQuery;
  body?: unknown;
  timeoutMs?: number;
  signal?: AbortSignal;
  retries?: number;
};

const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_GET_RETRIES = 2;

function buildUrl(path: string, query?: RequestQuery): string {
  const params = new URLSearchParams();
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined) continue;
      params.set(key, String(value));
    }
  }
  const queryString = params.toString();
  return `${env.VITE_API_BASE_URL}${path}${queryString ? `?${queryString}` : ""}`;
}

function combineSignals(signals: AbortSignal[]): AbortSignal {
  const controller = new AbortController();
  for (const signal of signals) {
    if (signal.aborted) {
      controller.abort(signal.reason);
      return controller.signal;
    }
    signal.addEventListener("abort", () => controller.abort(signal.reason), { once: true });
  }
  return controller.signal;
}

function isAbortError(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("name" in error)) {
    return false;
  }
  const name = (error as { name?: unknown }).name;
  return name === "AbortError" || name === "TimeoutError";
}

function isRetryable(error: unknown): boolean {
  if (error instanceof ApiError) {
    // status 0 = network failure (server unreachable / waking up); 5xx = server error.
    return error.status === 0 || error.status >= 500;
  }
  if (isAbortError(error)) {
    return false;
  }
  return true;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function parseError(response: Response): Promise<ApiError> {
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    payload = await response.text().catch(() => "");
  }

  const parsed = apiErrorSchema.safeParse(payload);
  if (parsed.success) {
    return new ApiError(response.status, parsed.data.error.code, parsed.data.error.message);
  }

  const message =
    typeof payload === "string" && payload.length > 0
      ? payload
      : response.statusText || "Request failed";
  return new ApiError(response.status, "http_error", message);
}

async function attempt<T>(
  path: string,
  options: RequestOptions<T>,
  method: HttpMethod,
): Promise<{ data: T; status: number }> {
  const signals = [AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS)];
  if (options.signal) {
    signals.push(options.signal);
  }

  const headers = new Headers({ Accept: "application/json" });
  let body: BodyInit | undefined;
  if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(options.body);
  }

  const init: RequestInit = {
    method,
    headers,
    signal: combineSignals(signals),
  };
  if (body !== undefined) {
    init.body = body;
  }

  let response: Response;
  try {
    response = await fetch(buildUrl(path, options.query), init);
  } catch (error) {
    if (isAbortError(error)) {
      throw error;
    }
    // Cold starts on free-tier hosts can take ~60s; surface a friendly
    // message instead of a raw TypeError. Retried by isRetryable (status 0).
    throw new ApiError(
      0,
      "network_error",
      "Cannot reach the server — a free-tier demo may be waking up. Retrying automatically.",
    );
  }

  if (!response.ok) {
    throw await parseError(response);
  }

  const data = await response.json();
  try {
    return { data: options.schema.parse(data), status: response.status };
  } catch (error) {
    throw new ApiError(
      response.status,
      "invalid_response",
      error instanceof Error ? error.message : "Invalid response",
    );
  }
}

function displayPath(path: string, query?: RequestQuery): string {
  const params = new URLSearchParams();
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined) continue;
      params.set(key, String(value));
    }
  }
  const queryString = params.toString();
  return `${path}${queryString ? `?${queryString}` : ""}`;
}

export async function request<T>(path: string, options: RequestOptions<T>): Promise<T> {
  const method = options.method ?? "GET";
  const maxRetries = method === "GET" ? (options.retries ?? DEFAULT_GET_RETRIES) : 0;
  const display = displayPath(path, options.query);
  const startedAt = Date.now();
  let attemptCount = 0;

  while (true) {
    try {
      const { data, status } = await attempt(path, options, method);
      networkMonitor.recordCall({
        method,
        path: display,
        status,
        durationMs: Date.now() - startedAt,
        ok: true,
      });
      return data;
    } catch (error) {
      if (attemptCount >= maxRetries || !isRetryable(error)) {
        networkMonitor.recordCall({
          method,
          path: display,
          status: error instanceof ApiError ? error.status : null,
          durationMs: Date.now() - startedAt,
          ok: false,
        });
        throw error;
      }
      attemptCount += 1;
      await delay(150 * 2 ** (attemptCount - 1));
    }
  }
}

import type { ApiErrorBody } from "@apm/shared";

export function apiError(code: string, message: string): ApiErrorBody {
  return {
    error: {
      code,
      message,
    },
  };
}

import { env } from "../config/env";

export function validateResponse<T>(schema: { parse(data: unknown): T }, value: unknown): T {
  if (env.NODE_ENV === "production") {
    return value as T;
  }
  return schema.parse(value);
}

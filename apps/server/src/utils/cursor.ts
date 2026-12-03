import {
  traceSortBySchema,
  traceSortDirSchema,
  type TraceSortBy,
  type TraceSortDir,
} from "@apm/shared";

export type TraceCursor = {
  sortBy: TraceSortBy;
  sortDir: TraceSortDir;
  v: string | number;
  id: string;
};

export function encodeCursor(cursor: TraceCursor): string {
  return Buffer.from(JSON.stringify(cursor), "utf8").toString("base64url");
}

export function decodeCursor(value: string): TraceCursor | null {
  try {
    const parsed = JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as {
      sortBy?: unknown;
      sortDir?: unknown;
      v?: unknown;
      id?: unknown;
    };
    const sortBy = traceSortBySchema.safeParse(parsed.sortBy);
    const sortDir = traceSortDirSchema.safeParse(parsed.sortDir);
    const vValid = typeof parsed.v === "string" || typeof parsed.v === "number";
    if (!sortBy.success || !sortDir.success || !vValid || typeof parsed.id !== "string") {
      return null;
    }
    return {
      sortBy: sortBy.data,
      sortDir: sortDir.data,
      v: parsed.v as string | number,
      id: parsed.id,
    };
  } catch {
    return null;
  }
}

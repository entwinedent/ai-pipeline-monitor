import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

// Bundle budget gate. Run after `npm run build`.
// Budgets are on gzip size, which is what the browser actually transfers.
const DIST_DIR = "apps/web/dist/assets";

const BUDGETS = {
  mainGzipBytes: 100 * 1024, // index-*.js: framework + app shell
  chunkGzipBytes: 30 * 1024, // every other emitted chunk
} as const;

type Chunk = {
  file: string;
  gzipBytes: number;
  kind: "main" | "chunk";
};

function isMainChunk(file: string): boolean {
  return /^index-[\w-]+\.js$/.test(file);
}

const files = readdirSync(DIST_DIR).filter((name) => name.endsWith(".js"));
if (files.length === 0) {
  console.error(`No JS chunks found in ${DIST_DIR}. Run \`npm run build\` first.`);
  process.exit(1);
}

const chunks: Chunk[] = files.map((file) => {
  const source = readFileSync(join(DIST_DIR, file));
  return {
    file,
    gzipBytes: gzipSync(source, { level: 9 }).length,
    kind: isMainChunk(file) ? "main" : "chunk",
  };
});

chunks.sort((a, b) => b.gzipBytes - a.gzipBytes);

const kib = (bytes: number) => `${(bytes / 1024).toFixed(1)} KiB`;
let breached = false;

console.log("Bundle budget check (gzip)");
console.log("-".repeat(72));
for (const chunk of chunks) {
  const budget = chunk.kind === "main" ? BUDGETS.mainGzipBytes : BUDGETS.chunkGzipBytes;
  const over = chunk.gzipBytes > budget;
  if (over) breached = true;
  const label = chunk.kind === "main" ? "main " : "chunk";
  console.log(
    `${over ? "FAIL" : " ok "} ${label} ${chunk.file.padEnd(36)} ${kib(chunk.gzipBytes).padStart(9)} / ${kib(budget)}`,
  );
}
console.log("-".repeat(72));

if (breached) {
  console.error("Bundle budget exceeded. Reduce chunk size or raise the budget deliberately.");
  process.exit(1);
}
console.log("All chunks within budget.");

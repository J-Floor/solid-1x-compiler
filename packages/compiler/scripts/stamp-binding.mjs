// Records the SHA-256 of the freshly built binding next to it, for index.js.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SUFFIXES = {
  "darwin-x64": "darwin-x64",
  "darwin-arm64": "darwin-arm64",
  "linux-x64": "linux-x64-gnu",
  "linux-arm64": "linux-arm64-gnu",
  "win32-x64": "win32-x64-msvc",
};
const suffix = SUFFIXES[`${process.platform}-${process.arch}`];
if (!suffix) throw new Error(`no native binding for ${process.platform}-${process.arch}`);
const binary = join(dirname(fileURLToPath(import.meta.url)), "..", `compiler.${suffix}.node`);
const digest = createHash("sha256").update(readFileSync(binary)).digest("hex");
writeFileSync(`${binary}.sha256`, `${digest}\n`);
console.log(`${binary}: ${digest}`);

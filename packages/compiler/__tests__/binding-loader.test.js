"use strict";

// index.js loads only the digest-checked binding beside it. Each case runs in
// a child process against a copy of the package, so a tampered digest or a
// missing binding cannot leak into the other suites.

const { spawnSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const packageDir = path.resolve(__dirname, "..");
const suffix = {
  "darwin-x64": "darwin-x64",
  "darwin-arm64": "darwin-arm64",
  "linux-x64": "linux-x64-gnu",
  "linux-arm64": "linux-arm64-gnu",
  "win32-x64": "win32-x64-msvc"
}[`${process.platform}-${process.arch}`];
const binaryName = `compiler.${suffix}.node`;

let work;

function copyPackage() {
  const dir = fs.mkdtempSync(path.join(work, "pkg-"));
  for (const file of ["index.js", "package.json", binaryName, `${binaryName}.sha256`]) {
    fs.copyFileSync(path.join(packageDir, file), path.join(dir, file));
  }
  return dir;
}

function transformIn(dir, env = {}) {
  const code = `process.stdout.write(require(${JSON.stringify(dir)}).transform("<a/>", { moduleName: "r-dom", filename: "/x.jsx" }).code)`;
  return spawnSync(process.execPath, ["-e", code], {
    encoding: "utf8",
    env: { ...process.env, ...env }
  });
}

beforeAll(() => {
  work = fs.mkdtempSync(path.join(os.tmpdir(), "compiler-loader-"));
});

afterAll(() => {
  fs.rmSync(work, { recursive: true, force: true });
});

describe("binding loader", () => {
  test("loads the binding whose digest matches", () => {
    const result = transformIn(copyPackage());
    expect(result.stderr).toBe("");
    expect(result.stdout).toContain("_$template");
  });

  test("ignores the former environment override", () => {
    const result = transformIn(copyPackage(), {
      DOM_EXPRESSIONS_COMPILER_NATIVE: path.join(work, "elsewhere.node"),
      NAPI_RS_FORCE_WASI: "true"
    });
    expect(result.stderr).toBe("");
    expect(result.stdout).toContain("_$template");
  });

  test("refuses a binding whose digest does not match", () => {
    const dir = copyPackage();
    fs.writeFileSync(path.join(dir, `${binaryName}.sha256`), `${"0".repeat(64)}\n`);
    const result = transformIn(dir);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toMatch(/hashes to [0-9a-f]{64}, but its recorded digest is 0{64}/);
  });

  test("fails without a recorded digest instead of falling back", () => {
    const dir = copyPackage();
    fs.rmSync(path.join(dir, `${binaryName}.sha256`));
    const result = transformIn(dir);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toMatch(/\.sha256 is missing/);
  });
});

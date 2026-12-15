import { spawnSync } from "node:child_process";
import {
  mkdtempSync,
  mkdirSync,
  rmSync,
  writeFileSync,
  readFileSync,
} from "node:fs";
import { dirname, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const uiRoot = resolve(scriptDir, "..");
const repoRoot = resolve(uiRoot, "../..");
const contract = resolve(repoRoot, "contracts/openapi.yaml");
const output = resolve(uiRoot, "src/generated");

mkdirSync(output, { recursive: true });

const sourceContract = readFileSync(contract, "utf8");
const projection = sourceContract
  .replace(/^openapi:\s*3\.1\.0\s*$/m, "openapi: 3.0.3")
  .replace(
    /(info:\n\s+title:\s*[^\n]+\n\s+version:\s*[^\n]+\n)/,
    "$1servers:\n  - url: /\n",
  );

const projectionDir = mkdtempSync(resolve(tmpdir(), "todo-ui-openapi-"));
const projectionContract = resolve(projectionDir, "openapi.yaml");
writeFileSync(projectionContract, projection, "utf8");

const image = "openapitools/openapi-generator-cli:v7.10.0";
const args = [
  "run",
  "--rm",
  "-v",
  `${projectionDir}:/local/projection`,
  "-v",
  `${output}:/local/output`,
  image,
  "generate",
  "-i",
  "/local/projection/openapi.yaml",
  "-g",
  "javascript",
  "-o",
  "/local/output",
  "--additional-properties",
  "usePromises=true",
];

const result = spawnSync("docker", args, { stdio: "inherit", cwd: repoRoot });

if (result.error) {
  console.error(
    `Client generation failed to start Docker: ${result.error.message}`,
  );
  process.exit(1);
}

rmSync(projectionDir, { recursive: true, force: true });

if (result.status !== 0) {
  console.error(`Client generation failed with exit code ${result.status}`);
  process.exit(result.status || 1);
}

console.log(
  `Generated JavaScript client from a 3.0.3 compatibility projection of ${contract} in ${output}`,
);

import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createRouter, sha256 } from "../src/routing.mjs";
import { createSpecialists } from "../src/models.mjs";

const fixture = (name) => readFile(new URL("../fixtures/" + name, import.meta.url), "utf8");

export async function loadRuntime() {
  const [catalog, schema, cases, manifest] = await Promise.all([
    fixture("catalog.json"), fixture("route.schema.json"), fixture("cases.json"), fixture("experiment.json"),
  ]);
  const config = JSON.parse(manifest);
  if (config.catalog_sha256 !== await sha256(catalog) || config.cases_sha256 !== await sha256(cases)) {
    throw new Error("Catalog or case records differ from the benchmark manifest");
  }
  const route = await createRouter(catalog, schema, createSpecialists({
    device: "cpu",
    cacheDir: fileURLToPath(new URL("../.model-cache/", import.meta.url)),
    onError: (error) => console.error(error.stack || error.message),
  }));
  return { route, cases: JSON.parse(cases).cases };
}

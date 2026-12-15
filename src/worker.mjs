import catalog from "../fixtures/catalog.json?raw";
import schema from "../fixtures/route.schema.json?raw";
import ortModule from "../node_modules/@huggingface/transformers/dist/ort-wasm-simd-threaded.jsep.mjs?url&no-inline";
import ortWasm from "../node_modules/@huggingface/transformers/dist/ort-wasm-simd-threaded.jsep.wasm?url&no-inline";
import { createRouter } from "./routing.mjs";
import { createSpecialists } from "./models.mjs";

let modelError;
const router = createRouter(catalog, schema, createSpecialists({
  wasmPaths: { mjs: ortModule, wasm: ortWasm },
  onError: (error) => { modelError = error.message; },
  onProgress: ({ status, file }) => {
    if (status === "initiate" || status === "done") {
      self.postMessage({ type: "progress", text: status === "done" ? "Loaded " + file : "Loading " + file });
    }
  },
}));
router.catch(() => {});

self.addEventListener("message", async ({ data }) => {
  modelError = undefined;
  try {
    const route = await router;
    const record = await route(data);
    self.postMessage({ type: "result", record, modelError });
  } catch (error) {
    self.postMessage({ type: "failure", text: error.message });
  }
});

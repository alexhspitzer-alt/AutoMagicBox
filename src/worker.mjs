import catalog from "../fixtures/catalog.json?raw";
import schema from "../fixtures/route.schema.json?raw";
import { createRouter } from "./routing.mjs";
import { createSpecialists } from "./models.mjs";

let modelError;
const router = createRouter(catalog, schema, createSpecialists({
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

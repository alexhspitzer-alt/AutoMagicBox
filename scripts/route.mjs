import { parseArgs } from "node:util";
import { loadRuntime } from "./runtime.mjs";

const { values, positionals } = parseArgs({
  options: { mode: { type: "string", default: "A0" }, description: { type: "string" } },
  allowPositionals: true,
});
const { route } = await loadRuntime();
const record = await route({
  question: positionals.join(" "), mode: values.mode, description: values.description,
});
console.log(JSON.stringify(record, null, 2));
if (record.status === "error") process.exitCode = 1;

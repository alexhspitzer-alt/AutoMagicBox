import { parseArgs } from "node:util";
import { loadRuntime } from "./runtime.mjs";

const { values } = parseArgs({
  options: {
    modes: { type: "string", default: "A0" },
    limit: { type: "string" },
  },
});
const modes = [...new Set(values.modes.split(","))];
if (modes.some((mode) => !["A0", "B", "D", "E"].includes(mode))) {
  throw new Error("Benchmark accepts A0,B,D,E. The other modes need an executive's output.");
}
const limit = values.limit === undefined ? undefined : Number(values.limit);
if (limit !== undefined && (!Number.isSafeInteger(limit) || limit < 1)) {
  throw new Error("The limit must be a positive integer");
}
const { route, cases } = await loadRuntime();
const selected = limit === undefined ? cases : cases.slice(0, limit);
const counts = {};
const runId = crypto.randomUUID();
for (const [index, example] of selected.entries()) {
  for (let offset = 0; offset < modes.length; offset++) {
    const mode = modes[(index + offset) % modes.length];
    const record = await route({ question: example.question, jobId: example.case_id, mode, runId });
    console.log(JSON.stringify(record));
    const key = example.split === "replay" ? "historical"
      : example.acceptable_ids.length ? "answerable" : "should_abstain";
    const group = (counts[mode] ??= {});
    const total = (group[key] ??= { cases: 0, raw_top1: 0, raw_top3: 0, accepted: 0, correct: 0, errors: 0 });
    total.cases++;
    const raw = record.status === "error" ? [] : record.ranking;
    if (record.reason !== "tie" && example.acceptable_ids.includes(raw[0]?.source_id)) total.raw_top1++;
    if (raw.slice(0, 3).some((row) => example.acceptable_ids.includes(row.source_id))) total.raw_top3++;
    if (record.status === "selected") total.accepted++;
    if (example.acceptable_ids.includes(record.source_id)) total.correct++;
    if (record.status === "error") {
      total.errors++;
      process.exitCode = 1;
    }
  }
}
console.error(JSON.stringify(counts, null, 2));

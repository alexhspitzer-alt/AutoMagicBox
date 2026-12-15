import "./style.css";
import { MODES } from "./routing.mjs";

const el = (id) => document.getElementById(id);
const mode = el("mode");
for (const [id, name] of Object.entries(MODES)) mode.add(new Option(name, id));
const form = el("route-form");
let lastRecord;
const worker = new Worker(new URL("./worker.mjs", import.meta.url), { type: "module" });
const lexical = () => mode.value === "A0" || mode.value === "A";
function updateHelp() {
  const needsDescription = ["A", "C", "F"].includes(mode.value);
  el("rewrite").hidden = !needsDescription;
  el("description").required = needsDescription;
  el("rewrite-label").textContent = mode.value === "A" ? "Source suggestion" : "Evidence description";
  el("mode-help").textContent = lexical()
    ? "Uses the catalog’s keyword lists. No model download."
    : "Downloads model weights on first use. Scoring runs in this browser.";
}
updateHelp();
mode.addEventListener("change", updateHelp);

el("sample").addEventListener("click", () => {
  el("question").value = "What was the strongest earthquake worldwide on February 27, 2010 UTC?";
  el("question").focus();
});

function showResult(record, modelError) {
  lastRecord = record;
  const first = record.ranking[0];
  let summary = "No source chosen.";
  if (record.status === "selected") summary = "Keyword match suggested " + record.source_id + ".";
  if (record.reason === "uncalibrated" && first) summary = "Top candidate " + first.source_id + ". Automatic selection awaits calibration.";
  if (record.reason === "tie") summary = "The top candidates tied.";
  if (record.reason === "no_signal") summary = "No keywords matched.";
  if (record.reason === "input_too_long") summary = "The model input exceeds its token limit.";
  if (record.reason === "invalid_description") summary = "Check the executive’s text.";
  if (record.status === "error") summary = "Scoring failed. " + (modelError ?? "Check that the model files can load.");
  el("summary").textContent = summary;
  for (const row of record.ranking.slice(0, 5)) {
    const item = document.createElement("li");
    const name = document.createElement("strong");
    name.textContent = row.source_id;
    const scores = document.createElement("span");
    const fields = [["keywords", "hits"], ["cosine", "cosine"], ["rrf", "fused"], ["logit", "logit"]];
    scores.textContent = fields.filter(([key]) => row[key] !== null)
      .map(([key, label]) => label + " " + row[key].toFixed(key === "keywords" ? 0 : 4)).join(" · ");
    item.append(name, scores);
    el("ranking").append(item);
  }
  el("record").textContent = JSON.stringify(record, null, 2);
  el("download").hidden = false;
  el("details").hidden = false;
}

worker.addEventListener("message", ({ data }) => {
  if (data.type === "progress") {
    el("status").textContent = data.text;
    return;
  }
  el("submit").disabled = false;
  if (data.type === "result") {
    showResult(data.record, data.modelError);
    el("status").textContent = "Finished in " + data.record.ms.local + " ms";
  } else {
    el("status").textContent = data.text;
    el("summary").textContent = "The routing run failed.";
  }
});

worker.addEventListener("error", (error) => {
  el("submit").disabled = true;
  el("status").textContent = error.message || "The worker stopped. Reload the page to start it again.";
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  el("submit").disabled = true;
  lastRecord = undefined;
  el("ranking").replaceChildren();
  el("record").textContent = "";
  el("details").hidden = true;
  el("download").hidden = true;
  el("summary").textContent = "Ranking sources…";
  el("status").textContent = "Working…";
  worker.postMessage({
    question: el("question").value,
    mode: mode.value,
    description: el("description").value,
  });
});

el("download").addEventListener("click", () => {
  if (!lastRecord) return;
  const blob = new Blob([JSON.stringify(lastRecord, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "auto-magic-box-" + lastRecord.run_id + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

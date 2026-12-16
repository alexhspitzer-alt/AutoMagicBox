import "./style.css";
import { generalResearch } from "./general.mjs";
import { research, parseRequest } from "./research.mjs";
let activeQuestion;
let pending;
function ask(data) {
  return new Promise((resolve, reject) => {
    pending = { resolve, reject };
    worker.postMessage(data);
  });
}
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
  el("description").required = false;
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

el("paper").addEventListener("click", () => {
  el("question").value = "Find the DOI for the paper titled Deep Residual Learning for Image Recognition";
});

function displayResearch(run) {
  lastRecord = run;
  const { result } = run;
  const messages = {
    unsupported: "Use the format of either example, or try Rank sources only.",
    conflict: "Multiple records tied. Review the catalog before picking one.",
    insufficient_evidence: "No matching record found. Check the title or UTC date.",
    tool_failed: "The catalog lookup failed. Try again.",
  };
  el("summary").textContent = run.answer ?? messages[result.reason] ?? "Check the lookup details.";
  const evidence = el("evidence");
  if (Array.isArray(run.snapshot) && result.contract === "draft.v1") {
    el("summary").textContent = run.answer ? "Top excerpt · " + run.answer : "The search found insufficient evidence.";
    for (const passage of run.snapshot) {
      const details = document.createElement("details");
      const title = document.createElement("summary");
      title.textContent = passage.title;
      const excerpt = document.createElement("p");
      excerpt.textContent = passage.text;
      details.append(title, excerpt);
      evidence.append(details);
    }
  }
  for (const [index, item] of result.evidence.entries()) {
    const link = document.createElement("a");
    link.href = item.record;
    link.textContent = "Open " + (run.snapshot?.[index]?.title || item.source) + " ↗";
    link.style.display = "block";
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    evidence.append(link);
  }
  if (run.plan) {
    const trace = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = "Research plan and decisions";
    trace.append(summary);
    for (const text of [run.plan, ...run.attempts.flatMap(a => [
      a.source + " · " + a.proposal, a.review && a.review.text + " → " + a.review.value
    ])].filter(Boolean)) {
      const row = document.createElement("p");
      row.textContent = text;
      trace.append(row);
    }
    evidence.append(trace);
  }
  for (const attempt of run.attempts) {
    const row = document.createElement("p");
    if (attempt.terms !== undefined) {
      row.textContent = attempt.source + " · " + attempt.terms + " · " + attempt.outcome;
      evidence.append(row);
      continue;
    }
    const link = document.createElement("a");
    link.href = attempt.query;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = attempt.source + " · " + attempt.outcome;
    row.append(link);
    evidence.append(row);
  }
  el("record").textContent = JSON.stringify(run, null, 2);
}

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

worker.addEventListener("message", async ({ data }) => {
  if (data.type === "progress") {
    el("status").textContent = data.text;
    return;
  }
  if (pending) {
    const request = pending;
    pending = undefined;
    if (data.type === "reply") request.resolve(data.value);
    else request.reject(new Error(data.text));
    return;
  }
  try {
    if (data.type !== "result") throw new Error(data.text);
    const { record } = data;
    if (activeQuestion && record.status !== "error") {
      const report = text => { el("status").textContent = text; };
      const run = parseRequest(activeQuestion)
        ? await research(activeQuestion, record, fetch, report)
        : await generalResearch(activeQuestion, record, ask, report, el("low-memory").checked, data.plan);
      showResult(record);
      displayResearch(run);
    } else {
      showResult(record, data.modelError);
    }
    el("status").textContent = "Source ranking took " + record.ms.local + " ms";
  } catch (error) {
    el("status").textContent = error.message;
    el("summary").textContent = "The run failed. For model loading errors, try low memory.";
  } finally {
    for (const field of form.elements) field.disabled = false;
    activeQuestion = undefined;
  }
});

worker.addEventListener("error", (error) => {
  for (const field of form.elements) field.disabled = true;
  el("status").textContent = error.message || "The worker stopped. Reload the page to start it again.";
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  for (const field of form.elements) field.disabled = true;
  activeQuestion = event.submitter === el("research") ? el("question").value : undefined;
  el("evidence").replaceChildren();
  lastRecord = undefined;
  el("ranking").replaceChildren();
  el("record").textContent = "";
  el("details").hidden = true;
  el("download").hidden = true;
  el("summary").textContent = "Ranking sources…";
  el("status").textContent = "Working…";
  worker.postMessage({
    question: el("question").value,
    planResearch: Boolean(activeQuestion && !parseRequest(activeQuestion) && !el("low-memory").checked),
    mode: activeQuestion ? "E" : mode.value,
    description: el("description").value,
  });
});

el("download").addEventListener("click", () => {
  if (!lastRecord) return;
  const blob = new Blob([JSON.stringify(lastRecord, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "auto-magic-box-" + (lastRecord.run_id ?? lastRecord.route.run_id) + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

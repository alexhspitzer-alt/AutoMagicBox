import { sourceGroups, searchSources, InvalidQuery } from "./research-sources.ts";
import { sha256 } from "./routing.mjs";
import { valid } from "./research.mjs";

const tools = new Map(sourceGroups.flatMap(group => group.tools.map(tool => [tool.id, tool])));

function searchTerms(question, generated) {
  const tokens = text => text.match(/[\p{L}\p{N}]+(?:[-'][\p{L}\p{N}]+)*/gu) ?? [];
  const words = tokens(generated);
  if (words.length > 0 && words.length <= 6 && !/^unknown$/i.test(generated)) return generated;
  const original = tokens(question).filter(word =>
    !/^(what|how|does|do|are|is|the|a|an|and|or|from|of|for|to|in|on|between|difference|why|when|where|who)$/i.test(word));
  const proposed = new Set(words.map(word => word.toLowerCase()));
  const shared = original.filter(word => proposed.has(word.toLowerCase()));
  return [...new Set(shared.length >= 2 ? shared : original)].slice(0, 7).join(" ");
}

function shortExcerpt(text) {
  if (text.length <= 380) return text;
  const prefix = text.slice(0, 380);
  const end = Math.max(prefix.lastIndexOf(". "), prefix.lastIndexOf("? "), prefix.lastIndexOf("! "));
  return end >= 80 ? prefix.slice(0, end + 1) : prefix.trimEnd() + "…";
}

export async function generalResearch(question, route, ask, report, lowMemory = false) {
  const result = {
    version: "box.result.v1", job_id: route.run_id, goal_id: route.trace_id,
    contract: "draft.v1", status: "review", reason: "insufficient_evidence", data: null, evidence: [],
  };
  const run = { question, route, result, lowMemory, attempts: [], answer: null, snapshot: [] };
  const passages = [];
  const seen = new Set();
  const ids = route.ranking.slice(0, 2).map(row => row.source_id);
  if (!ids.includes("wikipedia")) ids.push("wikipedia");
  let keywords;
  for (const source of ids) {
    if (source === "bls" && !/\b[A-Z]{2,}[A-Z0-9]*\d{3,}\b/.test(question)) continue;
    const tool = tools.get(source);
    if (!tool) continue;
    const freeText = tool.hint.startsWith("Search") || tool.hint.startsWith("Use search");
    if (lowMemory && !freeText) continue;
    report("Writing a query for " + tool.label + "…");
    if (freeText && !keywords) {
      run.generated_query = lowMemory ? null : await ask({ action: "keywords", question });
      keywords = searchTerms(question, run.generated_query ?? "") || question.trim().slice(0, 180);
    }
    const query = freeText ? keywords
      : await ask({ action: "fields", question, hint: tool.hint, label: tool.label });
    const attempt = { source, terms: query, outcome: "empty" };
    run.attempts.push(attempt);
    if (!query || /^unknown\b/i.test(query)) {
      attempt.outcome = "missing inputs";
      continue;
    }
    report("Searching " + tool.label + " for “" + query + "”…");
    try {
      const hits = await searchSources(tool, query, seen);
      if (!hits.length) continue;
      attempt.outcome = hits.length + " records";
      for (const hit of hits.slice(0, 3)) {
        seen.add(hit.url);
        passages.push({ source, title: hit.title, url: hit.url, text: shortExcerpt(hit.excerpt) });
      }
    } catch (error) {
      attempt.outcome = error instanceof InvalidQuery ? "invalid query" : "lookup failed";
    }
    if (passages.length && run.attempts.length >= 2 && (source === "wikipedia" || passages.length > 3)) break;
  }
  if (passages.length) {
    report("Ranking passages…");
    const scores = await ask({ action: "score", question, texts: passages.map(p => p.text) });
    if (scores.length !== passages.length || !scores.every(Number.isFinite)) {
      throw new Error("Invalid passage scores");
    }
    run.snapshot = passages.map((p, i) => ({ ...p, score: scores[i] }))
      .sort((a,b) => b.score - a.score).slice(0, 2);
    for (const [i, p] of run.snapshot.entries()) {
      result.evidence.push({ id: "e" + (i+1), source: p.source, record: p.url,
        captured_utc: new Date().toISOString(), snapshot_sha256: await sha256(JSON.stringify(p)) });
    }
    const best = run.snapshot[0];
    run.answer = best.text;
    Object.assign(result, { status: "ok", reason: null,
      data: { kind: "draft", text: best.text, evidence_ids: ["e1"] } });
  }
  if (!valid(result)) throw new Error("Invalid research record");
  return run;
}

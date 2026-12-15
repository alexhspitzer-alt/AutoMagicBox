import test from "node:test";
import assert from "node:assert/strict";
import { research, parseRequest } from "../src/research.mjs";
import { sha256 } from "../src/routing.mjs";

async function route(question) {
  return { run_id: "test", trace_id: "goal", input_sha256: await sha256(question),
    ranking: ["crossref", "usgs", "datacite", "europepmc"].map(source_id => ({ source_id })) };
}

test("skip an unrelated record, try another catalog and bind the DOI", async () => {
  const q = "Find the DOI for the paper titled Test title";
  const result = await research(q, await route(q), async url => Response.json(url.includes("crossref")
    ? { message: { items: [{ title: ["Wrong"], DOI: "10.1234/wrong" }] } }
    : { data: [{ id: "10.1234/test", attributes: { titles: [{ title: "Test title" }] } }] }));
  assert.equal(result.attempts.length, 2);
  assert.equal(result.result.status, "ok");
  assert.equal(result.snapshot.doi, "10.1234/test");
});

test("preserve the requested day, decline tied maxima and reject ambiguous scope", async () => {
  const q = "What was the strongest earthquake worldwide on February 27, 2010 UTC?";
  assert.equal(parseRequest(q.replace("worldwide", "in Japan")), null);
  assert.equal(parseRequest(q.replace("27", "30")), null);
  const result = await research(q, await route(q), async url => {
    assert.match(url, /2010-02-27T23:59:59.999Z&orderby=magnitude/);
    return Response.json({ type: "FeatureCollection", metadata: { status: 200 },
      features: ["a", "b"].map(id => ({ id, properties: { type: "earthquake",
        mag: 6, place: "Test", time: Date.parse("2010-02-27") } })) });
  });
  assert.equal(result.result.reason, "conflict");
  assert.equal(result.result.data, null);
});

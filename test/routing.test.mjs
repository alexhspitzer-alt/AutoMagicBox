import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { createRouter, settings } from "../src/routing.mjs";

const read = (name) => readFile(new URL("../fixtures/" + name, import.meta.url), "utf8");
const [catalog, schema, cases, replay] = await Promise.all([
  read("catalog.json"), read("route.schema.json"), read("cases.json"), read("A0.replay.json"),
]);
const entries = JSON.parse(catalog).entries;

test("A0 matches every frozen ranking and decision without loading models", async () => {
  const route = await createRouter(catalog, schema, {
    backend: "test",
    loadEncoder: () => assert.fail("A0 attempted to load a model"),
  });
  const expected = new Map(JSON.parse(replay).map((record) => [record.job_id, record]));
  for (const example of JSON.parse(cases).cases) {
    const result = await route({ question: example.question, jobId: example.case_id });
    const fixture = expected.get(example.case_id);
    for (const field of ["status", "source_id", "reason", "ranking", "input_sha256", "catalog_sha256"]) {
      assert.deepEqual(result[field], fixture[field], example.case_id + " " + field);
    }
  }
});

test("the ranker only sees four candidates and a raw winner abstains", async () => {
  const question = "How do birds know where to migrate?";
  let embeddedCatalog = 0;
  let pairs;
  const unit = (index) => Array.from({ length: settings.dimensions }, (_, i) => Number(i === index));
  const route = await createRouter(catalog, schema, {
    backend: "test",
    loadEncoder: async () => {},
    loadReranker: async () => {},
    embed: async (texts) => {
      if (texts.length === entries.length) embeddedCatalog++;
      return texts.map((text) => unit(text === question ? 0 : entries.findIndex((card) => card.description === text)));
    },
    rerank: async (text, profiles) => {
      assert.equal(text, question);
      pairs = profiles;
      return [0.1, 0.2, 0.4, 0.3];
    },
  });
  const fused = await route({ question, mode: "D" });
  const reranked = await route({ question, mode: "E" });
  assert.equal(embeddedCatalog, 1);
  assert.equal(pairs.length, 4);
  assert.equal(reranked.ranking[0].source_id, fused.ranking[2].source_id);
  assert.deepEqual(reranked.ranking.slice(4), fused.ranking.slice(4));
  assert.equal(reranked.source_id, null);
  assert.equal(reranked.reason, "uncalibrated");
});

test("a missing rewrite and model failure cannot authorize a route", async () => {
  const route = await createRouter(catalog, schema, {
    backend: "test",
    loadEncoder: async () => { throw new Error("Unavailable"); },
  });
  const question = "What is the newest trial using this method?";
  const missing = await route({ question, mode: "C" });
  assert.equal(missing.reason, "invalid_description");
  const failed = await route({ question, mode: "B" });
  assert.equal(failed.status, "error");
  assert.equal(failed.source_id, null);
});

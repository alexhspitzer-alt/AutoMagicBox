"""Reproduce the Local Box A0 observation baseline with Python 3.9+.

Run python replay.py in the extracted kit. No dependencies, models or network.
This checks equality with test fixtures. It does not authorize dispatch.
"""
import hashlib
import json
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def digest(data):
    return hashlib.sha256(data).hexdigest()


def load(name, expected=None):
    data = (ROOT / name).read_bytes()
    if expected is not None and digest(data) != expected:
        raise ValueError(f"File differs from the frozen manifest: {name}")
    return json.loads(data)


def normalize(text):
    return " " + re.sub("[^a-z0-9]+", " ", text.lower()).strip() + " "


def predict(case_id, question, catalog, catalog_hash, policy_hash):
    text = normalize(question)
    ranking = []
    for card in catalog:
        hits = sum(normalize(term) in text for term in card["keywords"])
        if hits:
            ranking.append(dict(source_id=card["id"], keywords=hits,
                                cosine=None, rrf=None, logit=None))
    ranking.sort(key=lambda item: (-item["keywords"], item["source_id"]))
    reason = None
    if not ranking:
        reason = "no_signal"
    elif len(ranking) > 1 and ranking[0]["keywords"] == ranking[1]["keywords"]:
        reason = "tie"
    return dict(version="box.route.v1", job_id=case_id, run_id="lexical-diagnostic",
                mode="A0", catalog_sha256=catalog_hash, policy_sha256=policy_hash,
                input_sha256=digest(question.encode("utf-8")), trace_id=case_id,
                status="abstain" if reason else "selected", reason=reason,
                source_id=None if reason else ranking[0]["source_id"], ranking=ranking,
                ms=dict.fromkeys(["claim", "load", "generate", "embed", "rank", "local"]))


def main():
    config = load("experiment.json")
    catalog = load("catalog.json", config["catalog_sha256"])["entries"]
    cases = load("cases.json", config["cases_sha256"])["cases"]
    policy_hash = digest((ROOT / "experiment.json").read_bytes())
    expected = load("A0.replay.json")
    if len(cases) != len(expected) or len(cases) != 70:
        raise ValueError("The v1 fixture must contain 70 records")
    counts = {}
    for case, fixture in zip(cases, expected):
        record = predict(case["case_id"], case["question"], catalog,
                         config["catalog_sha256"], policy_hash)
        if record != fixture:
            raise ValueError(f"Replay mismatch for {case['case_id']}")
        labels = case["acceptable_ids"]
        group = "historical" if case["split"] == "replay" else (
            "answerable" if labels else "should abstain")
        outcome = "abstain" if record["source_id"] is None else (
            "correct" if record["source_id"] in labels else "wrong")
        counts.setdefault(group, Counter())[outcome] += 1
    for group, totals in counts.items():
        print(group, dict(totals))
    print("All 70 A0 records match. No model inference or dispatch occurred.")


if __name__ == "__main__":
    main()

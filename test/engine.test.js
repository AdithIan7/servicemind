"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const engine = require("../src/engine.js");

test("buildModel reports corpus dimensions", () => {
  const model = engine.buildModel();
  assert.equal(model.intentCount, 14);
  assert.ok(model.docCount >= 150, `expected ≥150 training utterances, got ${model.docCount}`);
  assert.ok(model.vocabSize > 100, `expected vocabulary >100 terms, got ${model.vocabSize}`);
});

test("classify recognises canonical requests", () => {
  engine.buildModel();
  const cases = [
    ["I forgot my password", "password_reset"],
    ["my account is locked out", "account_unlock"],
    ["the vpn keeps dropping", "vpn_connection"],
    ["outlook is not receiving emails", "email_issue"],
    ["please install zoom on my laptop", "software_install"],
    ["the printer is offline", "printer_issue"],
    ["wifi is not working at my desk", "wifi_network"],
    ["i need a new monitor", "hardware_request"],
    ["what is the status of my ticket", "ticket_status"],
    ["i want to raise a ticket", "create_ticket"],
    ["let me speak to a human agent", "speak_to_human"]
  ];
  for (const [utterance, expected] of cases) {
    const r = engine.classify(utterance);
    assert.equal(r.intent, expected, `"${utterance}" → ${r.intent}, expected ${expected}`);
    assert.ok(r.recognized, `"${utterance}" should be above the confidence threshold`);
  }
});

test("classify returns a well-formed result object", () => {
  engine.buildModel();
  const r = engine.classify("reset my password");
  assert.ok(r.confidence > 0 && r.confidence <= 1);
  assert.ok(Array.isArray(r.tokens) && r.tokens.length > 0);
  assert.ok(r.alternatives.length >= 1 && r.alternatives.length <= 3);
  assert.equal(new Set(r.alternatives.map(a => a.intent)).size, r.alternatives.length,
    "alternatives must be distinct intents");
  for (let i = 1; i < r.alternatives.length; i++) {
    assert.ok(r.alternatives[i - 1].score >= r.alternatives[i].score, "alternatives must be ranked");
  }
  assert.equal(r.alternatives[0].intent, r.intent);
  assert.ok(typeof r.latencyMs === "number" && r.latencyMs >= 0);
});

test("out-of-scope input falls back instead of guessing", () => {
  engine.buildModel();
  const gibberish = engine.classify("zxqv fluxx bramble ionosphere");
  assert.equal(gibberish.intent, "fallback");
  assert.equal(gibberish.recognized, false);

  const empty = engine.classify("");
  assert.equal(empty.intent, "fallback");
  assert.equal(empty.recognized, false);
});

test("entity extraction finds ticket IDs, emails and software", () => {
  const e1 = engine.extractEntities("any update on INC0012345?");
  assert.equal(e1.ticketId, "INC0012345");

  const e2 = engine.extractEntities("status of tkt-4821 please");
  assert.equal(e2.ticketId, "TKT-4821");

  const e3 = engine.extractEntities("reach me at jane.doe@example.com");
  assert.equal(e3.email, "jane.doe@example.com");

  const e4 = engine.extractEntities("please install zoom and slack");
  assert.deepEqual(e4.software, ["zoom", "slack"]);

  const e5 = engine.extractEntities("nothing interesting here");
  assert.deepEqual(e5, {});
});

test("held-out evaluation meets release quality bar", () => {
  engine.buildModel();
  const r = engine.evaluate();
  assert.equal(r.total, 68);
  assert.ok(r.accuracy >= 0.9, `accuracy ${r.accuracy.toFixed(3)} below the 0.90 release bar`);
  assert.ok(r.macroF1 >= 0.9, `macro F1 ${r.macroF1.toFixed(3)} below the 0.90 release bar`);
  assert.ok(r.fallbackRate <= 0.05, `fallback rate ${r.fallbackRate.toFixed(3)} above 5%`);
  assert.equal(r.perIntent.length, 14);
  for (const p of r.perIntent) {
    assert.ok(p.support > 0, `intent ${p.intent} has no test coverage`);
  }
});

test("evaluation is deterministic across runs", () => {
  engine.buildModel();
  const a = engine.evaluate();
  const b = engine.evaluate();
  assert.equal(a.accuracy, b.accuracy);
  assert.equal(a.macroF1, b.macroF1);
  assert.deepEqual(a.confusion, b.confusion);
});

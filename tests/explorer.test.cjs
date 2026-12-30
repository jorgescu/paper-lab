// explorer.test.cjs — Unified Trace Explorer regression tests
// Uses node:test and node:assert.
// Verifies: (1) the digest-identical contract copies and the byte-identical
// example exports behind the explorer; (2) the classic-script contract bundle
// derived at build time behaves identically to the canonical ESM validator;
// (3) the pure core logic (clocks, causality, filters, player, bounded
// import validation, escaping); (4) the generated single-file build.
const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { createHash } = require("node:crypto");
const { pathToFileURL } = require("node:url");
const path = require("node:path");

const EXPLORER = path.resolve(__dirname, "..", "trace-explorer");
const read = (p) => readFileSync(p, "utf8");
const sha = (text) => createHash("sha256").update(Buffer.from(text, "utf8")).digest("hex");

// Independently pin the contract and adapter fixtures.
const SCHEMA_SHA256 = "9be9f1e8ef58186137c4789c4531cb90b92bdd86c202eb78e41be7d7ad9913c9";
const VALIDATOR_SHA256 = "0befe5e3cccb3ab982c62818afa4990d6338b32c445f4955f6de8db843a757b9";
const EXPORT_DIGESTS = {
  "chronos-deadline-crossover.json": "eb540a7f06612a34ac3889cfd25f20243adb51c87dddc4a603acded862247af4",
  "faultline-crash-after-commit-before-ack.json": "bca103b2a920b87a410d2f989cf0ef8ec34481a33c8a5f8919ffe277306b4d02",
  "agent-geometry-contradiction.json": "779b6c23aa176e60e52a9c544e7b0b1fc2ce6bda1ba41ff8d6d9cc4c61cad2b0",
};

const manifest = JSON.parse(read(path.join(EXPLORER, "examples.manifest.json")));
const examples = Object.fromEntries(Object.keys(manifest.examples)
  .map((name) => [name, JSON.parse(read(path.join(EXPLORER, "examples", name)))]));

test("contract copies and example exports are digest-identical", () => {
  for (const [name, digest] of Object.entries(manifest.contract))
    assert.match(digest, /^[0-9a-f]{64}$/, name);
  assert.equal(sha(read(path.join(EXPLORER, "contract/envelope.schema.json"))), SCHEMA_SHA256);
  assert.equal(sha(read(path.join(EXPLORER, "contract/envelope-validate.mjs"))), VALIDATOR_SHA256);
  assert.deepEqual(manifest.contract["envelope.schema.json"], SCHEMA_SHA256);
  assert.deepEqual(manifest.contract["envelope-validate.mjs"], VALIDATOR_SHA256);
  assert.deepEqual(Object.keys(EXPORT_DIGESTS).sort(), Object.keys(manifest.examples).sort());
  for (const [name, digest] of Object.entries(EXPORT_DIGESTS)) {
    assert.equal(sha(read(path.join(EXPLORER, "examples", name))), digest, name);
    assert.equal(manifest.examples[name], digest, name + " manifest");
  }
});

test("the derived classic contract bundle matches the canonical ESM validator", async () => {
  const { contractBundle } = await import(pathToFileURL(path.join(EXPLORER, "build.mjs")).href);
  const esm = await import(pathToFileURL(path.join(EXPLORER, "contract/envelope-validate.mjs")).href);
  const bundle = contractBundle(
    read(path.join(EXPLORER, "contract/envelope-validate.mjs")),
    read(path.join(EXPLORER, "contract/envelope.schema.json")));
  const { TraceSchema, TraceContract } = new Function(bundle + "; return {TraceSchema, TraceContract};")();
  const schema = JSON.parse(read(path.join(EXPLORER, "contract/envelope.schema.json")));
  assert.deepEqual(TraceSchema, schema);
  const base = examples["agent-geometry-contradiction.json"];
  // Identical results on the committed export and on malformed inputs.
  // nonFinitePayload sets the raw value directly: a JSON round-trip would
  // silently turn it into null and the document would be valid.
  const mutations = {
    valid: () => JSON.parse(JSON.stringify(base)),
    nonFinitePayload: () => { const d = JSON.parse(JSON.stringify(base)); d.events[0].payload.x = Number.NaN; return d; },
    unsafeCounter: () => { const d = JSON.parse(JSON.stringify(base)); d.events[0].clock.step = 9007199254741001; return d; },
    hollowEvent: () => { const d = JSON.parse(JSON.stringify(base)); const t = d.events[1]; const p = {}; for (const k of Object.keys(t)) p[k] = t[k]; d.events[1] = Object.create(p); return d; },
    sneaky: () => { const d = JSON.parse(JSON.stringify(base)); d.events[0].constructor = 1; return d; },
  };
  for (const [name, make] of Object.entries(mutations)) {
    const doc = make();
    const esmErrors = esm.validateEnvelope(schema, doc);
    const bundleErrors = TraceContract.validateEnvelope(TraceSchema, doc);
    assert.deepEqual(bundleErrors, esmErrors, name);
    if (name === "valid") assert.deepEqual(esmErrors, []);
    else assert.ok(esmErrors.length > 0, name + " must be rejected");
  }
  assert.deepEqual(esm.validateEnvelope(schema, JSON.parse(JSON.stringify(examples["chronos-deadline-crossover.json"]))), []);
  assert.deepEqual(esm.validateEnvelope(schema, JSON.parse(JSON.stringify(examples["faultline-crash-after-commit-before-ack.json"]))), []);
});

test("core: domain-specific clocks are never conflated", () => {
  const C = require(path.join(EXPLORER, "core.js"));
  const chronos = C.createModel(examples["chronos-deadline-crossover.json"]);
  const faultline = C.createModel(examples["faultline-crash-after-commit-before-ack.json"]);
  const agent = C.createModel(examples["agent-geometry-contradiction.json"]);
  const aChronos = C.clockAxis(chronos.trace);
  const aFault = C.clockAxis(faultline.trace);
  const aAgent = C.clockAxis(agent.trace);
  assert.equal(aChronos.domain, "scheduler"); assert.equal(aChronos.counter, "tick");
  assert.equal(aFault.domain, "database"); assert.equal(aFault.counter, "sequence");
  assert.equal(aAgent.domain, "agent"); assert.equal(aAgent.counter, "step");
  assert.ok(aChronos.min !== null && aChronos.max >= aChronos.min);
  // Each trace's clock text uses only its own domain counter.
  const t = C.formatClock(chronos.trace, chronos.events[0]);
  assert.match(t, /scheduler tick/);
  assert.ok(!/sequence|step/.test(t));
  const tf = C.formatClock(faultline.trace, faultline.events[0]);
  assert.match(tf, /journal sequence/);
  const ta = C.formatClock(agent.trace, agent.events[0]);
  assert.match(ta, /execution step/);
  // An unknown domain draws no axis.
  const broken = C.clockAxis({ clock: { domain: "quantum" }, events: [] });
  assert.equal(broken.known, false);
});

test("core: causal navigation, filters and the pure player", () => {
  const C = require(path.join(EXPLORER, "core.js"));
  const agent = C.createModel(examples["agent-geometry-contradiction.json"]);
  const chronos = C.createModel(examples["chronos-deadline-crossover.json"]);
  // The agent ledger records parents; the scheduler journal does not.
  const withParent = agent.events.findIndex((ev) => typeof ev.causal_parent === "string");
  assert.ok(withParent > 0);
  const info = C.causalInfo(agent, withParent);
  assert.equal(agent.events[info.parent].id, agent.events[withParent].causal_parent);
  assert.ok(Array.isArray(info.children));
  assert.equal(C.causalInfo(chronos, 1).parent, null);
  // Type and status filtering.
  const types = new Set([agent.events[withParent].type]);
  const filtered = C.filterEvents(agent, { types });
  assert.ok(filtered.length > 0);
  assert.ok(filtered.every((i) => agent.events[i].type === agent.events[withParent].type));
  const observed = C.filterEvents(agent, { statuses: new Set(["observed"]) });
  assert.ok(observed.every((i) => agent.events[i].status === "observed"));
  // Search matches payload text.
  const hit = C.filterEvents(agent, { search: "state" });
  assert.ok(hit.length > 0);
  // Player: forward/back bounds, play/pause, tick advances and stops at end.
  const n = agent.events.length;
  let p = C.createPlayer();
  assert.deepEqual(p, { cursor: 0, playing: false });
  p = C.stepForward(p, n); assert.equal(p.cursor, 1);
  p = C.stepBackward(p, n); assert.equal(p.cursor, 0);
  p = C.stepBackward(p, n); assert.equal(p.cursor, 0, "clamped at the first event");
  p = C.jumpTo(p, n - 1, n); assert.equal(p.cursor, n - 1);
  p = C.togglePlay(p, n); assert.equal(p.playing, true);
  p = C.togglePlay(p, n); assert.equal(p.playing, false);
  p = { cursor: n - 2, playing: true };
  p = C.playTick(p, n); assert.deepEqual(p, { cursor: n - 1, playing: true });
  p = C.playTick(p, n); assert.deepEqual(p, { cursor: n - 1, playing: false }, "stops at the end");
  assert.deepEqual(C.playTick({ cursor: 0, playing: false }, n), { cursor: 0, playing: false });
});

test("core: import bounds fire before parsing and on event count", () => {
  const C = require(path.join(EXPLORER, "core.js"));
  // Size bound fires before parsing.
  const big = C.validateImportText("{}", C.LIMITS.maxImportBytes + 1, () => [], {});
  assert.equal(big.ok, false);
  assert.match(big.errors.join(), /exceeds the 5242880-byte bound/);
  // Event-count bound (permissive validator stub isolates the count rule).
  const many = JSON.stringify({ events: new Array(5001).fill({}) });
  const count = C.validateImportText(many, undefined, () => [], {});
  assert.equal(count.ok, false);
  assert.match(count.errors.join(), /more than 5000 events/);
  assert.equal(C.LIMITS.maxEvents, 5000);
});

test("core: import validation accepts only contract-valid traces (real contract)", async () => {
  const C = require(path.join(EXPLORER, "core.js"));
  const { contractBundle } = await import(pathToFileURL(path.join(EXPLORER, "build.mjs")).href);
  const bundle = contractBundle(
    read(path.join(EXPLORER, "contract/envelope-validate.mjs")),
    read(path.join(EXPLORER, "contract/envelope.schema.json")));
  const { TraceSchema, TraceContract } = new Function(bundle + "; return {TraceSchema, TraceContract};")();
  const good = JSON.stringify(examples["chronos-deadline-crossover.json"]);
  const okResult = C.validateImportText(good, good.length, TraceContract.validateEnvelope, TraceSchema);
  assert.equal(okResult.ok, true);
  assert.equal(okResult.trace.source.instrument, "chronos");
  // Invalid JSON.
  const badJson = C.validateImportText("{not json", 9, TraceContract.validateEnvelope, TraceSchema);
  assert.equal(badJson.ok, false);
  assert.match(badJson.errors.join(), /invalid JSON/);
  // Contract violation: duplicate event ids (semantic layer).
  const doc = JSON.parse(good);
  doc.events[1].id = doc.events[0].id;
  const dup = C.validateImportText(JSON.stringify(doc), 0, TraceContract.validateEnvelope, TraceSchema);
  assert.equal(dup.ok, false);
  assert.match(dup.errors.join(), /duplicate event id/);
  // Reject an unsafe integer counter in a file import.
  const unsafe = JSON.parse(good);
  unsafe.events[0].clock.tick = 9007199254741001;
  const r4 = C.validateImportText(JSON.stringify(unsafe), 0, TraceContract.validateEnvelope, TraceSchema);
  assert.equal(r4.ok, false);
  assert.match(r4.errors.join(), /above maximum|unsafe integer/);
});

test("core: escaping and provenance summary", () => {
  const C = require(path.join(EXPLORER, "core.js"));
  assert.equal(C.escapeHtml('<img src=x onerror=alert()>&"\''),
    "&lt;img src=x onerror=alert()&gt;&amp;&quot;&#39;");
  const agent = C.createModel(examples["agent-geometry-contradiction.json"]);
  const prov = C.provenance(agent);
  assert.equal(prov.instrument, "agent");
  assert.match(prov.revision, /^[0-9a-f]{40}$/);
  assert.match(prov.clock, /^agent · execution step/);
  assert.match(prov.validation, /^valid ·/);
  assert.notEqual(prov.evidence, "—");
});

test("build: the single-file explorer carries identity, CSP pin and examples", async () => {
  const { build } = await import(pathToFileURL(path.join(EXPLORER, "build.mjs")).href);
  const out = build();
  const html = read(out);
  assert.match(html, /content="width=device-width,initial-scale=1"/);
  assert.match(html, /Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-[A-Za-z0-9+/=]+'/);
  assert.match(html, /Inspectable Systems/);
  assert.match(html, /<title>Unified Trace Explorer/);
  for (const id of ["traceTabs", "traceStatus", "timeline", "play", "back", "forward", "cursor",
    "scrub", "clockView", "detail", "search", "typeFilters", "statusFilters",
    "provenance", "importFile", "importMsg", "archive"])
    assert.ok(html.includes(`id="${id}"`), "missing #" + id);
  const archive = JSON.parse(html.split('<script id="archive" type="application/json">')[1].split("</script>")[0].replaceAll("\\u003c", "<"));
  assert.deepEqual(Object.keys(archive).sort(), Object.keys(manifest.examples).sort());
  assert.equal(archive["agent-geometry-contradiction.json"].source.instrument, "agent");
  // The inline JS must not contain a closing script sequence anywhere.
  const js = html.split("<script>")[1].split("</script>")[0];
  assert.ok(!js.includes("</script"));
  assert.ok(js.includes("TraceExplorerCore") && js.includes("TraceContract"));
  // CSP pin consistency: the HTML parser normalizes CRLF to LF before the DOM
  // exists, so browsers hash the LF-normalized script text. The embedded
  // hash must be the SHA-256 of exactly that text.
  const cspHash = html.match(/script-src 'sha256-([^']+)'/)[1];
  assert.equal(
    createHash("sha256").update(Buffer.from(js.replace(/\r\n/g, "\n"), "utf8")).digest("base64"),
    cspHash, "CSP hash must match the LF-normalized inline script");
  // Lab identity assets are inlined (lab.css palette + explorer additions).
  assert.match(html, /--brand:#c8115c/);
  assert.match(html, /\.tl button\[aria-pressed=true\]/);
});

// Compute a fresh report in memory. A clean checkout has no generated evidence.
// The outer runner verifies the Explorer itself, so only run independent suites here.
async function collectEvidence() {
  const { build } = await import(pathToFileURL(path.join(EXPLORER, "build.mjs")).href);
  const { validateEnvelope } = await import(pathToFileURL(
    path.join(EXPLORER, "contract/envelope-validate.mjs")).href);
  const statuses = ["PASS", "FAIL", "BLOCKED", "UNKNOWN", "NOT_EXECUTED"];
  const checks = [];
  function check(id, verify) {
    try {
      const detail = verify();
      checks.push({ id, status: "PASS", detail });
    } catch (error) {
      checks.push({ id, status: "FAIL", detail: error.message });
    }
  }
  check("contract-digests", () => {
    assert.equal(sha(read(path.join(EXPLORER, "contract/envelope.schema.json"))), SCHEMA_SHA256);
    assert.equal(sha(read(path.join(EXPLORER, "contract/envelope-validate.mjs"))), VALIDATOR_SHA256);
    return "Verified the pinned schema and validator";
  });
  check("example-digests", () => {
    assert.deepEqual(manifest.examples, EXPORT_DIGESTS);
    for (const [file, digest] of Object.entries(EXPORT_DIGESTS))
      assert.equal(sha(read(path.join(EXPLORER, "examples", file))), digest, file);
    return "Verified the pinned adapter exports";
  });
  check("examples-validate", () => {
    const schema = JSON.parse(read(path.join(EXPLORER, "contract/envelope.schema.json")));
    for (const [file, trace] of Object.entries(examples))
      assert.deepEqual(validateEnvelope(schema, trace), [], file);
    return "Validated all three exports against the full contract";
  });
  check("build-deterministic", () => {
    const digest = sha(read(build()));
    assert.equal(sha(read(build())), digest);
    return "Two builds have SHA-256 " + digest;
  });
  check("node-tests", () => {
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    require("node:child_process").execFileSync(process.execPath,
      ["--test", "tests/native.cjs", "tests/trace-css.test.cjs"],
      { cwd: path.dirname(EXPLORER), env, timeout: 60000, stdio: "pipe" });
    return "Independent native and stylesheet tests passed";
  });
  checks.push({ id: "browser-verification", status: "NOT_EXECUTED",
    detail: "The browser suite runs separately via tests/browser_explorer.py" });
  const summary = Object.fromEntries(statuses.map((s) => [s, checks.filter((c) => c.status === s).length]));
  return { kind: "trace-explorer-evidence", statuses, checks, summary };
}

test("evidence manifest: honest statuses, no fabrication", async () => {
  const manifest = await collectEvidence();
  assert.equal(manifest.kind, "trace-explorer-evidence");
  // The five required statuses are declared, in order.
  assert.deepEqual(manifest.statuses, ["PASS", "FAIL", "BLOCKED", "UNKNOWN", "NOT_EXECUTED"]);
  // Every check carries a declared status and a non-empty reason/detail.
  assert.ok(Array.isArray(manifest.checks) && manifest.checks.length > 0);
  const seen = new Set();
  for (const c of manifest.checks) {
    assert.ok(manifest.statuses.includes(c.status), `unknown status ${c.status} on ${c.id}`);
    assert.ok(typeof c.detail === "string" && c.detail.length > 0, `${c.id} needs a detail`);
    assert.ok(!seen.has(c.id), "duplicate check " + c.id);
    seen.add(c.id);
  }
  // The summary counts must agree with the checks (no fabricated roll-up).
  for (const s of manifest.statuses) {
    const actual = manifest.checks.filter((c) => c.status === s).length;
    assert.equal(manifest.summary[s], actual, `summary.${s} disagrees with the checks`);
  }
  // The deterministic checks that can run offline must all be PASS; the only
  // acceptable non-PASS is the browser check, which is NOT_EXECUTED with a
  // reason that identifies the browser test harness.
  for (const id of ["contract-digests", "example-digests", "examples-validate",
    "build-deterministic", "node-tests"]) {
    const c = manifest.checks.find((x) => x.id === id);
    assert.ok(c, `missing check ${id}`);
    assert.equal(c.status, "PASS", `${id} must be PASS. ${c.detail}`);
  }
  const browser = manifest.checks.find((x) => x.id === "browser-verification");
  assert.ok(browser, "missing browser-verification check");
  assert.ok(["PASS", "NOT_EXECUTED"].includes(browser.status),
    "browser check must be PASS or an honestly-reported NOT_EXECUTED");
  if (browser.status === "NOT_EXECUTED")
    assert.match(browser.detail, /browser_explorer\.py/, "NOT_EXECUTED must point at the real harness");
});

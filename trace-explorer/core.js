// core.js — Unified Trace Explorer core logic.
// Pure, DOM-free and zero-dependency: exported as CommonJS for node:test and
// attached as a global (TraceExplorerCore) for the offline single-file build.
// The three instruments keep their own vocabularies, state machines and clock
// semantics; this layer reads one trace at a time and NEVER translates
// scheduler ticks, database journal sequences or agent execution steps into
// each other. Imported content is data only: bounded in size and event
// count, validated against the full trace-envelope/1 contract (unified
// validateEnvelope() entry point) and rendered as text.
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.TraceExplorerCore = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // Import bounds: a local trace file is bounded in size and event count.
  const LIMITS = Object.freeze({ maxImportBytes: 5 * 1024 * 1024, maxEvents: 5000 });

  // One time representation per domain (mirrors the contract clock shapes).
  const DOMAINS = Object.freeze({
    scheduler: Object.freeze({ counter: "tick", label: "scheduler tick", instrument: "chronos" }),
    database: Object.freeze({ counter: "sequence", label: "journal sequence", instrument: "faultline" }),
    agent: Object.freeze({ counter: "step", label: "execution step", instrument: "agent" }),
  });

  const STATUSES = Object.freeze(["observed", "violated", "enforced"]);

  // Domain-specific clock visualization data. Never mixes domains: the axis
  // is built from the trace's own clock and counter only.
  function clockAxis(trace) {
    const domain = trace && trace.clock && trace.clock.domain;
    const shape = DOMAINS[domain];
    if (!shape) return { domain: domain ?? null, known: false };
    const values = trace.events.map((ev) => ev.clock && ev.clock[shape.counter]);
    const numeric = values.filter((v) => typeof v === "number");
    return {
      domain, known: true, counter: shape.counter, label: shape.label,
      semantics: (trace.clock && trace.clock.semantics) || "",
      unit: (trace.clock && trace.clock.unit) || null,
      min: numeric.length ? Math.min.apply(null, numeric) : null,
      max: numeric.length ? Math.max.apply(null, numeric) : null,
      hasTimestamps: trace.events.some((ev) => ev.clock && typeof ev.clock.timestamp === "string"),
    };
  }

  // Domain-native clock rendering; never converts to another domain.
  function formatClock(trace, event) {
    const axis = clockAxis(trace);
    if (!axis.known || !event || !event.clock) return "";
    const parts = [];
    if (typeof event.clock[axis.counter] === "number")
      parts.push(axis.label + " " + event.clock[axis.counter]);
    if (typeof event.clock.timestamp === "string") parts.push("timestamp " + event.clock.timestamp);
    return parts.join(" · ");
  }

  function createModel(trace, source) {
    const events = trace.events;
    const byId = new Map();
    events.forEach((ev, index) => byId.set(ev.id, index));
    const children = new Map();
    events.forEach((ev, index) => {
      if (typeof ev.causal_parent === "string" && byId.has(ev.causal_parent)) {
        if (!children.has(ev.causal_parent)) children.set(ev.causal_parent, []);
        children.get(ev.causal_parent).push(index);
      }
    });
    return {
      trace, source: source || { kind: "builtin", label: "built-in" },
      instrument: trace.source.instrument,
      domain: trace.clock.domain,
      executionId: trace.execution.id,
      executionKind: trace.execution.kind ?? null,
      revision: trace.source.revision,
      adapter: trace.source.adapter ?? null,
      evidence: trace.validation ? trace.validation.evidence ?? null : null,
      status: trace.validation ? trace.validation.status ?? null : null,
      mapper: trace.validation ? trace.validation.mapper ?? null : null,
      events, byId, children,
    };
  }

  // Causal dependency navigation: the parent index (when the instrument
  // records causality) and the indices of every direct child.
  function causalInfo(model, index) {
    const ev = model.events[index];
    if (!ev) return { parent: null, children: [] };
    const parent = typeof ev.causal_parent === "string" && model.byId.has(ev.causal_parent)
      ? model.byId.get(ev.causal_parent) : null;
    return { parent, children: model.children.get(ev.id) ?? [] };
  }

  // Filters: null/empty means "all". Search matches id, type, label, status,
  // clock text, causal_parent, payload and provenance as plain text.
  function filterEvents(model, filters) {
    const f = filters || {};
    const types = f.types && f.types.size ? f.types : null;
    const statuses = f.statuses && f.statuses.size ? f.statuses : null;
    const search = typeof f.search === "string" ? f.search.trim().toLowerCase() : "";
    const out = [];
    model.events.forEach((ev, index) => {
      if (types && !types.has(ev.type)) return;
      if (statuses && !statuses.has(ev.status)) return;
      if (search) {
        const haystack = [ev.id, ev.type, ev.label, ev.status, ev.causal_parent,
          payloadText(ev.payload), payloadText(ev.provenance), formatClock(model.trace, ev)]
          .join("\n").toLowerCase();
        if (!haystack.includes(search)) return;
      }
      out.push(index);
    });
    return out;
  }

  // Pure player transitions over the visible (filtered) event list. The DOM
  // layer owns the timer; the core only owns the state machine.
  function clampCursor(cursor, visibleCount) {
    if (visibleCount <= 0) return -1;
    return Math.min(Math.max(cursor, 0), visibleCount - 1);
  }
  function createPlayer() { return { cursor: 0, playing: false }; }
  function stepForward(player, visibleCount) {
    const cursor = clampCursor(player.cursor + 1, visibleCount);
    return { cursor, playing: cursor === player.cursor ? false : player.playing };
  }
  function stepBackward(player, visibleCount) {
    return { cursor: clampCursor(player.cursor - 1, visibleCount), playing: false };
  }
  function jumpTo(player, index, visibleCount) {
    return { cursor: clampCursor(index, visibleCount), playing: false };
  }
  function togglePlay(player, visibleCount) {
    if (player.playing) return { cursor: player.cursor, playing: false };
    // Playback resumes from the cursor; when the cursor sits on the last
    // visible event it restarts from the first.
    const cursor = visibleCount > 0 && player.cursor >= visibleCount - 1 ? 0 : player.cursor;
    return { cursor, playing: visibleCount > 0 };
  }
  function playTick(player, visibleCount) {
    if (!player.playing || visibleCount <= 0) return player;
    const cursor = player.cursor + 1;
    if (cursor >= visibleCount) return { cursor: visibleCount - 1, playing: false };
    return { cursor, playing: true };
  }

  // Mandatory import validation: bounded size, JSON parse, the full
  // trace-envelope/1 contract (unified entry point injected from the contract
  // bundle) and an event bound. Imported content never becomes anything but
  // data: it is parsed, validated and painted as text.
  function validateImportText(text, byteLength, validateEnvelope, schema) {
    if (typeof text !== "string") return { ok: false, errors: ["import: payload is not text"] };
    const bound = typeof byteLength === "number" ? byteLength : text.length;
    if (bound > LIMITS.maxImportBytes)
      return { ok: false, errors: ["import: file exceeds the " + LIMITS.maxImportBytes + "-byte bound"] };
    let doc;
    try { doc = JSON.parse(text); }
    catch (err) { return { ok: false, errors: ["import: invalid JSON (" + err.message + ")"] }; }
    const errors = validateEnvelope(schema, doc) || [];
    if (errors.length)
      return {
        ok: false,
        errors: errors.slice(0, 50).concat(errors.length > 50 ? ["… " + (errors.length - 50) + " more"] : []),
      };
    if (doc.events.length > LIMITS.maxEvents)
      return { ok: false, errors: ["import: more than " + LIMITS.maxEvents + " events"] };
    return { ok: true, trace: doc };
  }

  // Safe rendering helpers: imported values become strings and are painted
  // with textContent; escapeHtml is the belt-and-braces for any template.
  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[ch]));
  }
  function payloadText(value) {
    try { return JSON.stringify(value ?? null); } catch (err) { return String(value); }
  }
  function payloadPretty(value) {
    try { return JSON.stringify(value ?? null, null, 2); } catch (err) { return String(value); }
  }

  // Provenance summary: plain strings, domain-aware, never conflated.
  function provenance(model) {
    const axis = clockAxis(model.trace);
    return {
      instrument: model.instrument,
      revision: model.revision,
      adapter: model.adapter ?? "—",
      execution: model.executionId,
      kind: model.executionKind ?? "—",
      clock: axis.known
        ? axis.domain + " · " + axis.label + (axis.unit ? " (" + axis.unit + ")" : "")
        : String(model.domain),
      clockSemantics: axis.semantics || "—",
      validation: (model.status ?? "—") + " · " + (model.mapper ?? "—"),
      evidence: model.evidence ?? "—",
    };
  }

  return {
    LIMITS, DOMAINS, STATUSES,
    clockAxis, formatClock, createModel, causalInfo, filterEvents,
    createPlayer, stepForward, stepBackward, jumpTo, togglePlay, playTick,
    validateImportText, escapeHtml, payloadText, payloadPretty, provenance,
  };
});

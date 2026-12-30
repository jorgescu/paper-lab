// build.mjs — Unified Trace Explorer single-file build.
// Generates dist/index.html: a self-contained, offline, CSP-pinned instrument
// in the Inspectable Systems identity (inline lab.css + mark.svg + masthead,
// script hash pinning, <script type="application/json"> archive with '<'
// escaping — the exact patterns of the root build.mjs). The trace-explorer
// build is standalone: it never touches the root build, build.sha256, dist/
// of the other labs, the scientific evidence or the Field Lab mirror.
//
// Inputs (all digest-verified against examples.manifest.json before use):
//   contract/envelope.schema.json + contract/envelope-validate.mjs
//     the pinned trace-envelope/1 contract for this viewer. The
//     validator is mechanically derived into a classic-script bundle
//     (export-stripping IIFE), the same technique the root build uses for
//     the TypeScript sources.
//   examples/*.json byte-identical copies of the three committed adapter
//     exports — the genuine built-in examples.
// Tests import contractBundle()/verifyManifest() and compare the derived
// bundle against the ESM canonical validator before trusting the build.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, ".."); // paper-lab
const read = (p) => readFileSync(p, "utf8");
const shaHex = (text) => createHash("sha256").update(Buffer.from(text, "utf8")).digest("hex");

const CONTRACT_API = "validate, assertValid, validateSemantics, assertSemanticsValid, validateJsonData, validateEnvelope, assertEnvelopeValid";

export function verifyManifest(base = here) {
  const manifest = JSON.parse(read(resolve(base, "examples.manifest.json")));
  for (const [name, digest] of Object.entries(manifest.contract)) {
    const got = shaHex(read(resolve(base, "contract", name)));
    if (got !== digest) throw Error(`contract copy drifted: ${name} ${got} != ${digest}`);
  }
  for (const [name, digest] of Object.entries(manifest.examples)) {
    const got = shaHex(read(resolve(base, "examples", name)));
    if (got !== digest) throw Error(`example copy drifted: ${name} ${got} != ${digest}`);
  }
  return manifest;
}

// Mechanically derive the classic-script contract bundle from the canonical
// ESM validator: strip the seven `export function` prefixes and wrap in an
// IIFE returning the same API. The schema rides along as a JS const (JSON is
// a valid JS expression); the build asserts the bundle contains no
// `</script` sequence before inlining.
export function contractBundle(validateSrc, schemaText) {
  const stripped = validateSrc.replace(/^export function /gm, "function ");
  const exports = (validateSrc.match(/^export function /gm) ?? []).length;
  if (exports !== 7) throw Error(`expected 7 exported functions in the validator, found ${exports}`);
  JSON.parse(schemaText);
  const bundle = `const TraceSchema=${schemaText.trim()};\nconst TraceContract=(function(){\n${stripped}\nreturn {${CONTRACT_API}};\n})();`;
  if (bundle.includes("</script")) throw Error("contract bundle contains a </script sequence");
  return bundle;
}

// The HTML parser normalizes CRLF to LF before the DOM exists, so browsers
// hash the LF-normalized script text under CSP. Hash and embed the LF form
// of the combined sources regardless of the checkout line endings.
const combinedJs = (coreSrc, bundleSrc, appSrc) =>
  [coreSrc, bundleSrc, appSrc].join("\n;\n").replace(/\r\n/g, "\n");

// The static skeleton: identity chrome from the root build (masthead brand,
// skip link, footer, title bar) plus the explorer controls. Every dynamic
// region is filled by app.js through textContent only.
export function buildHtml({ coreSrc, appSrc, bundleSrc, css, mark }) {
  const js = combinedJs(coreSrc, bundleSrc, appSrc);
  if (js.includes("</script")) throw Error("combined js contains a </script sequence");
  const hash = createHash("sha256").update(js).digest("base64");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-${hash}'; img-src data:; base-uri 'none'; form-action 'none'">
<title>Unified Trace Explorer — Inspectable Systems</title>
<meta name="description" content="Three instruments · one envelope contract · offline">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(mark)}">
<style>${css}</style></head><body>
<a class="skip" href="#main">Skip to explorer</a>
<header class="mast"><a class="brand" aria-label="Inspectable Systems" href="#">${mark}<span>Inspectable Systems</span></a><nav><a aria-current="page" href="#">Unified Trace Explorer</a></nav></header>
<main id="main"><div class="bar title"><div class="row"><h1>Unified Trace Explorer<em>.</em></h1><p>Chronos · Faultline Queue · Agent Trace — one contract, never conflated</p></div><span class="status blue" id="traceStatus"></span></div>
<div role="group" class="strip" id="traceTabs" aria-label="Trace selection"></div>
<div role="tablist" class="strip" id="tabStrip" aria-label="Instrument panels"></div>
<div class="layout"><div>
<section class="panel" data-tab="timeline" aria-label="Timeline"><div class="label" id="timelineLabel">Timeline</div>
<div class="player row" role="group" aria-label="Playback"><button id="back" type="button" aria-label="Step backward">⏮</button><button id="play" type="button" aria-label="Play" aria-pressed="false">▶</button><button id="forward" type="button" aria-label="Step forward">⏭</button><output id="cursor" aria-live="polite"></output><input type="range" id="scrub" aria-label="Event cursor"></div>
<div class="scroll" id="timeline" style="max-height:420px"></div></section>
<section class="panel below" data-tab="clock" aria-label="Clock"><div class="label" id="clockLabel">Clock</div><div class="pad" id="clockView"></div></section>
<section class="panel below" data-tab="detail" aria-label="Event detail"><div class="label" id="detailLabel">Event</div><div class="pad" id="detail"></div></section>
</div><div class="side">
<section class="panel" data-tab="filters" aria-label="Filters"><div class="label">Filters</div><div class="pad flow">
<label>Search<input id="search" type="search" placeholder="payload, label, id …  ( / )" aria-label="Search events"></label>
<div id="typeFilters" role="group" aria-label="Event types"></div>
<div id="statusFilters" role="group" aria-label="Statuses"></div></div></section>
<section class="panel below" data-tab="provenance" aria-label="Provenance"><div class="label">Provenance</div><div class="pad"><dl id="provenance"></dl></div></section>
<section class="panel below" data-tab="import" aria-label="Local import"><div class="label">Local import</div><div class="pad flow">
<label>trace-envelope/1 JSON<input type="file" id="importFile" accept=".json,application/json" aria-label="Import a trace-envelope/1 JSON file"></label>
<p class="small" id="importMsg" role="status"></p>
<p class="small">Bounded to ${5 * 1024 * 1024} bytes and 5000 events; validated against the full contract before selection; rendered as text only, never executed.</p></div></section>
<details class="below"><summary>Keyboard</summary><ul class="small">
<li><span class="kbd">Space</span> play / pause</li><li><span class="kbd">→</span> / <span class="kbd">←</span> step forward / back</li>
<li><span class="kbd">Home</span> / <span class="kbd">End</span> first / last visible event</li>
<li><span class="kbd">/</span> focus search</li><li><span class="kbd">Esc</span> clear the focused field</li></ul></details>
</div></div>
<noscript>Enable JavaScript for local trace inspection. The built-in examples are the committed adapter exports in the repository.</noscript></main>
<footer class="bar foot small"><span>Jorge / Inspectable Systems</span><span>Computational evidence · No physical measurements</span></footer>
<script id="archive" type="application/json">__ARCHIVE__</script><script>__JS__</script></body></html>`;
}

export function build(base = here) {
  verifyManifest(base);
  const coreSrc = read(resolve(base, "core.js"));
  const appSrc = read(resolve(base, "app.js"));
  const bundleSrc = contractBundle(
    read(resolve(base, "contract/envelope-validate.mjs")),
    read(resolve(base, "contract/envelope.schema.json")));
  const css = (read(resolve(repo, "lab.css")) + "\n" + read(resolve(base, "explorer.css"))).replace(/\r\n?/g, "\n");
  const mark = read(resolve(repo, "mark.svg"));
  const examples = {};
  const manifest = JSON.parse(read(resolve(base, "examples.manifest.json")));
  for (const name of Object.keys(manifest.examples))
    examples[name] = JSON.parse(read(resolve(base, "examples", name)));
  const archive = JSON.stringify(examples).replaceAll("<", "\\u003c");
  let html = buildHtml({ coreSrc, appSrc, bundleSrc, css, mark });
  html = html.replace("__ARCHIVE__", () => archive).replace("__JS__", () =>
    combinedJs(coreSrc, bundleSrc, appSrc));
  const out = resolve(base, "dist/index.html");
  mkdirSync(resolve(base, "dist"), { recursive: true });
  writeFileSync(out, html);
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  console.log("built", build());
}

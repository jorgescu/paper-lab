const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { pathToFileURL } = require("node:url");

test("Trace Explorer emits identical HTML for LF and CRLF in either stylesheet", async (t) => {
  const root = path.resolve(__dirname, "..");
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "trace-css-"));
  t.after(() => fs.rmSync(scratch, { recursive: true, force: true }));
  const dir = path.join(scratch, "trace-explorer");
  fs.mkdirSync(dir);
  // build.mjs reads lab.css and mark.svg from its own parent directory.
  for (const name of ["mark.svg", "trace-explorer/build.mjs", "trace-explorer/core.js",
    "trace-explorer/app.js", "trace-explorer/examples.manifest.json",
    "trace-explorer/contract", "trace-explorer/examples"]) {
    fs.cpSync(path.join(root, name), path.join(scratch, name), { recursive: true });
  }
  const { build } = await import(pathToFileURL(path.join(dir, "build.mjs")).href);
  function put(name, eol) {
    const source = fs.readFileSync(path.join(root, name), "utf8");
    assert.match(source, /\n/);
    fs.writeFileSync(path.join(scratch, name), source.replace(/\r\n?|\n/g, eol));
  }
  let reference;
  for (const a of ["\n", "\r\n"]) {
    for (const b of ["\n", "\r\n"]) {
      put("lab.css", a);
      put("trace-explorer/explorer.css", b);
      const html = fs.readFileSync(build(dir));
      assert.ok(html.length > 0);
      if (!reference) reference = html;
      assert.ok(html.equals(reference), "HTML differs for EOLs " + JSON.stringify([a, b]));
    }
  }
});

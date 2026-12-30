# Paper Lab — From Scientific Claims to Executable Evidence

An inspectable research environment that transforms scientific publications into structured claims, executable experiments and reproducible evidence.

Build both static workbenches using `node build.mjs` (Node 24.22.3). Open `dist/paper-lab/index.html`. See [the acceptance plan](studies/plan.md).

[Open Paper Lab](https://jorgescu.github.io/instruments/paper-lab/) · [Field Lab](https://github.com/jorgescu/field-lab) · [Technical report](docs/report.md) · [Scientific method](docs/physics.md) · [Upstream matrix](docs/upstream.md)

![Schneider comparison at ten cells per wavelength](https://jorgescu.github.io/instruments/paper-lab/preview.png)

Choose **10 cells / λ₀** and inspect the mismatch. Open **Claim & source** to follow the observation back through its assumptions and code. In Liu & Layland choose **Counterfactual**, switch the priority or introduce blocking, and inspect the new schedule. Recorded cases run through an independent tick check. Browser variants do not inherit it.

## Reproduce a release

Use Node 24.22.3, CPython 3.12 and a fresh virtual environment. The dependency list pins the observed Python package closure on Linux by version, without wheel hashes. Native browser builds have no npm dependencies.

```sh
git clone --branch v1.0.0 https://github.com/jorgescu/paper-lab.git
cd paper-lab
python -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.lock
node build.mjs
sha256sum -c build.sha256
node --test tests/native.cjs
python -m unittest discover -s tests -v
python study.py validate schneider
python study.py run schneider trial.json
python study.py verify trial.json
python study.py compare evidence/schneider.json trial.json
python study.py reproduce evidence/liu.json
python study.py export trial.json experiment.zip
python paper-lab/upstream.py new-plots
node paper-lab/locality.mjs
```

On Windows activate with `.venv\Scripts\Activate.ps1`. Use Poppler on POSIX for text PDFs. To test both HTML files offline, install Chromium with `python -m playwright install chromium`, then run `python tests/browser.py`. Alternatively point CHROMIUM to an installed Chrome executable. Set SHOTS to an existing directory to save real screenshots.

## Intake

```sh
python study.py ingest article.pdf review.json
python study.py ingest notes.md notes.json
python study.py ingest crossref.json metadata.json
```

Open Import. Review the candidate lines and their page numbers against the authorized original. Copy a template or use a Markdown fenced block labeled `model_spec.yaml`. In the notes distinguish literal data, interpretation and inferences. Cite exact locations. Unknown values must stay empty until resolved. Template values are illustrative and must be checked in full. Save the reviewed JSON specification and use `python study.py validate model_spec.yaml`, then `python study.py run model_spec.yaml new.json`. An unregistered claim stays UNEXAMINED even if its template checks pass. These commands never resolve a URL or download a PDF. For a DOI supply its identifier manually or a local Crossref JSON response.

## Scope and ownership

Two reviewed studies, a synthetic evaluation audit, a direct-mapped cache control and a recorded Meep square. Read the [Schneider](studies/schneider/README.md) and [Liu & Layland](studies/liu/README.md) reports for expected and observed outcomes. No empirical validation, autonomous theorem proving or native CST result.

Original work by Jorge. No outbound license has been assigned to these projects or the prior Inspectable Systems snapshots. The three third-party Neil2DP scripts retain their [MIT notice](vendor/neil/LICENSE). No papers, external figures, data about people or proprietary CST binaries are bundled.

## Unified Trace Explorer

Open a scheduler trace, a queue retry or an agent decision in one offline viewer. Each trace keeps its own clock and event identifiers. Inspect causal links, filter by outcome, or import a local trace-envelope/1 JSON file up to 5 MiB and 5,000 events. The viewer validates imports and renders labels as text.

From the repository root with Node 24, run

```sh
node --test tests/explorer.test.cjs tests/trace-css.test.cjs
node trace-explorer/build.mjs
```

Open `trace-explorer/dist/index.html` in a browser. Use the arrow keys to step through the filtered events and `/` to focus the search field. The independent build verifies the pinned schema, validator and three examples in `trace-explorer/examples.manifest.json`. It leaves both historical workbenches and their evidence unchanged.

With Playwright and Chromium installed, run `python tests/browser_explorer.py`. Set `CHROMIUM` to an installed browser path if needed.

Workbench checks also run these tests automatically on pushes and pull requests. To repeat the isolated check locally, install the Python dependencies and Chromium as described above, then run `python -m unittest discover -s tests -p test_explorer.py -v`. The test excludes generated Explorer evidence and builds, runs the Node checks, rebuilds the HTML, verifies its SHA-256 and exercises the result offline at four widths. For an intentional HTML change, review the new build and update the digest in `tests/test_explorer.py`.

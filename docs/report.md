# Inspectable Systems · scientific instruments v1

## Delivery and scope

**PARTIALLY COMPLETE** overall. The open experiments, reviewed cases and workbenches are functional. Native CST and physical validation remain unavailable. Field Lab owns the browser field instrument and solver. Paper Lab ships the same files as a fixed snapshot to run both programs offline from one checkout. A shared workspace makes replay and cross-navigation independent of remote package servers. Individual projects keep their identities, build checks and release histories.

| Deliverable | Status | Evidence |
|---|---|---|
| Two public projects, static builds | VERIFIED | [Field Lab](https://github.com/jorgescu/field-lab) and [Paper Lab](https://github.com/jorgescu/paper-lab), build.sha256 |
| Native Yee experiments | VERIFIED | [Numbers, negative controls and scope](../studies/schneider/README.md) |
| Meep square | VERIFIED | 20 cells per side gave fL/c = 0.70674291, 40 gave 0.70701589 against 0.70710678. Relative errors 0.05146% and 0.01285%. [Receipt](../evidence/square.json) |
| Scheduling reproduction | VERIFIED | [Seven traces and independent checks](../studies/liu/README.md) |
| Claim ingestion and checks | PARTIALLY COMPLETE | Two closed templates. Text and captions with locations. No general equation translator, automatic figure interpretation, arbitrary claim DAG or online DOI resolution |
| CST history and import | VERIFIED within tests | Two ports and two E/H monitors emitted through original methods. Invalid columns rejected |
| Windows automation | IMPLEMENTED BUT NOT EXECUTED | Fixed guide template. Native CST license and interface BLOCKED |
| openEMS, physical measurement, distributed orchestration | NOT IMPLEMENTED | No equivalence to Meep, medical or industrial claims, or distributed recovery result |
| Portfolio installation | VERIFIED | [Deployment](https://github.com/jorgescu/jorgescu.github.io/actions/runs/47496305679) and [asset manifest](https://github.com/jorgescu/jorgescu.github.io/blob/11b7621aa55073b6ff46687276016de2f7bd7ab3/science-pages/manifest.json) |

## Starting state and decisions

[Full revisions, workflow, documentation, test paths and upstream resources](audit.json). The eight initial repositories had no AGENTS.md in the audited main trees and the GitHub releases lists were empty. Historical release references in their docs are separate from hosted releases. No separate Runout, Scootch or earlier science repository appeared at initial discovery. Work on other branches may differ. Field Lab and Paper Lab were created by Jorge during this session and initially had no branch. No existing engine, safety logic or license was edited.

| Repository on initial main | Architecture and decision |
|---|---|
| chronos-lab · 5646a26 | TS scheduler, analysis and CLI, React/esbuild workbench, Python oracle and golden traces. Use the original core and CLI in Node and strip types for browser variants. No migration |
| agent-trace-lab · 7a43400 | Python, SQLite, Pydantic contracts and local OpenTelemetry. Reuse original append-only Store, state map, checks and digest. Avoid its fake-provider fixtures and network export |
| evaluation-lab · ce93a8b | Python, uv.lock, split checks, calibrated predictions, immutable manifests, static report. Execute its writer and independent verifier |
| machine-room · b14c399 | TS Reed-8, replay and reference checks. Execute the original direct-mapped cache model, without changing ISA, cache or workload semantics |
| drum-interlock-lab · decae32 | C / Zephyr state machine, simulation, telemetry schemas and browser console. As-built wiring and sensor transfer are unknown. Keep coupling to a virtual loop only |
| faultline-queue · 2bac535 | Java 21, Maven, PostgreSQL, leases and transactional outbox. Bounded local runs finish without a queue. No retry, recovery or fault-tolerance claims |
| portfolio · 4dad99c | Separate JS Codespaces template with Azure workflow and its own license. Left unchanged |
| jorgescu.github.io · 7319105 | Static Astro archive, Pages extraction, privacy and essay edits, Tránsito / Obsidian A. Add digest-checked standalone assets after identity processing. Keep first name, Writing and previous releases intact |

The six existing labs have CI, security, release and benchmark workflows. Their engines or adapters are consumed read-only. No blanket regression claim is made for those repositories. The new work uses their actual source instead of claiming functionality from links. Input artifacts on the scientific branch were hash-checked against Git objects.

## Experiment architecture

```mermaid
flowchart TD
  A[Reviewed source] --> B[Study and claim]
  B --> C[Typed specification]
  C --> D[Formula checks]
  D --> E[Allowlisted backend]
  E --> F[Yee grid]
  E --> G[Chronos scheduler]
  F --> H[Reference comparisons]
  G --> I[Independent tick oracle]
  I --> H
  H --> J[Evidence and discrepancies]
  K[SQLite journal] --> J
  E --> K
  J --> L[Offline workbenches]
  M[External solver records] --> L
```

[SEP schema](../sep.schema.json) · [physics](physics.md) · [upstream matrix](upstream.md). SEP/1 uses one reviewed claim per study and indexed experiments identified by claim ID plus ordinal. IDs are scoped by input digest. Source location, parameter origin, hypotheses, model, units, solver, falsifier and missing evidence are explicit. A study plus manifest, formula results, observations, verification and artifact hashes forms one record. JSON Schema describes the outer contract. Pydantic and the compiler enforce cross-field constraints, units and backend guards. Backend observations and trace bodies have engine-specific shapes. Meep, evaluation and locality use separate typed-by-convention receipts, not fabricated SEP executions.

The schema names seven evidence categories and ten epistemic statuses. Only relevant ones are emitted. Reproduction is restricted to the exact reviewed template and claim. A nonidentical specification can run a supported template but cannot validate imported prose. A single claim has multiple evidence types and residuals. Source statements are paraphrased and attributed. The graph traverses the reviewed study, code, controls and discrepancies. It cannot detect an assumption that nobody recorded.

## Provenance and verification

The [acceptance plan](https://github.com/jorgescu/jorgescu.github.io/commit/7a743ac08e346ecd154584c9426ae71fdc37305b) preceded native comparisons. The separate Meep threshold preceded the first solver job. The scientific [source revision](https://github.com/jorgescu/jorgescu.github.io/tree/624230e522d094ea8342391dd35fe1ca59703340/science) was fixed before generating the archived SEP records. Both were then reproduced independently of build time. See [Field checks](https://github.com/jorgescu/field-lab/actions/runs/47496140544) and [Paper checks and screenshots](https://github.com/jorgescu/paper-lab/actions/runs/47496091441).

* 10 Node numerical tests and 12 local Python tests passed. The initial hosted Python suite skipped the PDF case because Poppler was absent. Linux locally parsed an original two-page fixture. The hosted Chrome matrix exercised both workbenches offline at widths 1366, 768, 390 and 320, with reduced motion, keyboard controls, export, graph traversal, invalid inputs and injection-like text. Browser coverage excludes Safari and physical touch devices. No formal accessibility certification.
* A local Chromium launcher lacked its binary. Hosted Playwright 1.62 with Chrome 158 captured the real workbenches. The Ubuntu solver job could not find python3-meep. Debian Bookworm succeeded. No criterion was changed.
* Local x86-64 Linux, Python 3.12.16, Node 24.22.3, GCC, about 10 GB host RAM and 17 GB disk free at discovery. No Docker executable, local Meep, openEMS or CST bindings. A local package build and remote GitHub jobs supplied the missing capabilities. No paid API or third-party vision execution.
* CLI hashes use Python JSON with sorted keys, compact separators, ASCII escaping and nonfinite rejection. The payload digest excludes the hashes object. Execution dates, duration and wall-clock timings are retained but ignored by reproduce. Scientific comparison is strict across recorded observations including floating-point values. A different platform may disagree in low bits. The independent acceptance tests use explicit tolerances. Verify checks hashes, local source contents, references and chain. Reproduce additionally executes the study. Neither authenticates the sender. Commit IDs locate source snapshots, file hashes capture actual content, including a dirty checkout.
* Browser experiments use sep-browser/1, a distinct export with SHA-256 over UTF-8 JSON.stringify in insertion order. The code pointer identifies the numerical engine snapshot. The build digest binds UI and recorded data. Browser exports do not imply execution of Python, CST, Meep or the Python oracle. Only the selected profile is exported, including interpolated H.
* Science-trace/1 extends Agent Trace's generic state events with a closed operation name and a local header. Store.start and Store.append write to SQLite, then export verifies the chained events and terminal state. A separate contract is necessary because Agent Trace's original v1 verifier requires a registered synthetic fixture and provider. Policy records the local backend allowlist check. Failed validation, denied evidence types and dispatch failures end with a failed event. Manual retrieval and article interpretation precede this trace. It contains no hidden model reasoning.

## Additional executable integrations

Reproduce the synthetic audit from a separate pinned checkout beside paper-lab.

```sh
git clone https://github.com/jorgescu/evaluation-lab.git
cd evaluation-lab
git checkout ce93a8b5dc2c0f2e5efb560b770f641b372db230
uv sync --frozen
uv run --frozen python ../paper-lab/paper-lab/eval_audit.py > evaluation.json
```

The primary generator used seed 1401, 4,800 observations, six future weeks and 200 device-cluster bootstrap draws. The independent verifier checked 72 metrics, 1,818 threshold rows, 144 bins and six output hashes. All twelve preselected README values matched to half a unit in their last printed place. On the common 720 rows, temporal Brier changed from 0.2170 to 0.1497 with calibration. Device holdout changed from 0.1677 to 0.1694. The UI provides conditional 95% intervals. The full ledger is generated locally and only its manifest and selected scores are distributed. Different test cohorts and an imposed temporal shift preclude attributing every gap to leakage.

Machine Room uses the exact original cache.ts. Adjacent accesses yield four versus seven hits with four lines and blocks of one versus four bytes. That changes capacity. At fixed four-byte capacity, alternating 0 and 5 gives two versus zero hits. This counterexample concerns a cold direct-mapped cache with 64 possible addresses. No commercial ISA claim follows.

## Trust and resource limits

Treat checkouts, PDFs and imports as untrusted. Only build a reviewed checkout. Browser CSP pins script bytes, denies network connections and forms, and loads no analytics. Imports use text or escaped JSON rendering and no eval. Browser JSON parsing follows native last-key behavior. Use the CLI to reject duplicate keys. Use reviewed template metadata only after checking each field against the source. Do not publish private extraction drafts or exception details. No external URL, command, model, file path or executable expression from an imported source is dispatched.

CLI inputs are bounded regular files, with explicit operator-supplied paths and exclusive creation for outputs. PDF text uses Poppler on POSIX with 80-page, 512 MiB, 2 MiB output, CPU and wall limits. This is not a hardened sandbox. Use a patched isolated host for hostile files. Only the first 4,000 nonempty candidate lines are retained. Table and figure candidates are captions/text, not reconstructed cells or pixels. No OCR, automatic metadata retrieval or license inference. Archive export uses fixed paths. No arbitrary ZIP import.

Native runs use at most 1,200 cells, 241 retained snapshots and a bounded horizon. CLI batches are at most ten. Native commands have a 20 s timeout, Chronos 30 s. Synchronous browser batches are bounded and cannot be cancelled mid-calculation. Playback can be paused. CI uses finite timeouts. Hashes detect drift, not adversarial rewriting of all hashes. Debian and hosted runner images are not immutable. Browser builds themselves use no remote dependencies.

## Priorities for further research

1. Sweep interface-node permittivity over the full complex locus. Vary window and probe position independently to separate phase and truncation errors.
2. Validate the through-guide template on a licensed Windows installation. Add an independently normalized port comparison and mesh study before drawing conclusions.
3. Add reviewed table regions and a graph shared by multiple claims. Extend the scientific journal across extraction while keeping source content private.
4. Only couple controller inputs after measuring a sensor transfer function, wiring and bandwidth. A virtual loop cannot supply those quantities.

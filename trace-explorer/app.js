// app.js — Unified Trace Explorer DOM layer.
// Wires the pure core (TraceExplorerCore) and the contract bundle
// (TraceContract / TraceSchema, mechanically derived from the digest-
// identical contract copies at build time) to the static skeleton. Every
// value that comes from a trace — built-in or imported — is painted with
// textContent; nothing imported is ever interpreted as markup or script,
// and an import only becomes selectable after passing the size bound, the
// event bound and the full trace-envelope/1 contract validation.
(function () {
  "use strict";
  const C = globalThis.TraceExplorerCore;
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  // The three genuine built-in examples: byte-identical copies of the
  // committed adapter exports, embedded at build time (digest-verified).
  const archive = JSON.parse($("archive").textContent);
  const traces = Object.entries(archive).map(([name, trace]) => ({
    label: trace.source.instrument + " · " + name.replace(/\.json$/, ""),
    trace,
    source: { kind: "builtin", label: name },
  }));

  const state = {
    index: 0, model: null, player: C.createPlayer(), visible: [], timer: null,
    filters: { types: null, statuses: null, search: "" },
    panel: "timeline",
  };

  // Panel tab strip: at 360/390px the stacked panels are shown one at a time
  // (see explorer.css) so the mobile layout stays within the viewport without
  // horizontal scrolling. Desktop shows all panels; the strip only narrows.
  const PANELS = [
    ["timeline", "Timeline"], ["clock", "Clock"], ["detail", "Event"],
    ["filters", "Filters"], ["provenance", "Provenance"], ["import", "Import"],
  ];

  function renderPanelStrip() {
    const box = $("tabStrip");
    box.replaceChildren();
    PANELS.forEach(([name, label]) => {
      const button = el("button", null, label);
      button.type = "button";
      button.setAttribute("aria-pressed", String(name === state.panel));
      button.onclick = () => { state.panel = name; applyPanel(); };
      box.append(button);
    });
  }

  function applyPanel() {
    for (const section of document.querySelectorAll("section[data-tab]"))
      section.classList.toggle("panel-on", section.dataset.tab === state.panel);
    renderPanelStrip();
  }

  function selectedEventIndex() {
    return state.visible[state.player.cursor] ?? -1;
  }

  function refreshVisible() {
    state.visible = C.filterEvents(state.model, state.filters);
    state.player.cursor = Math.max(0, Math.min(state.player.cursor, state.visible.length - 1));
  }

  function stopPlay() {
    if (state.timer !== null) { clearInterval(state.timer); state.timer = null; }
  }

  function startPlay() {
    stopPlay();
    state.timer = setInterval(() => {
      state.player = C.playTick(state.player, state.visible.length);
      if (!state.player.playing) stopPlay();
      renderPlayer(); renderTimelineSelection(); renderClock(); renderDetail();
    }, 400);
  }

  // ---- renderers (all trace data via textContent) ----

  function renderTabs() {
    const box = $("traceTabs");
    box.replaceChildren();
    traces.forEach((entry, i) => {
      const button = el("button", null, entry.label);
      button.type = "button";
      button.setAttribute("aria-pressed", String(i === state.index));
      button.onclick = () => selectTrace(i);
      box.append(button);
    });
  }

  function renderStatus() {
    const model = state.model;
    $("traceStatus").textContent =
      model.instrument + " · " + (model.status ?? "?") + " · " + model.executionId;
  }

  // Only selected chips restrict the list. An empty set removes that filter.
  // Keep the focused button mounted when toggling it from the keyboard.
  function toggleFilter(group, value, chip) {
    const selected = new Set(state.filters[group] || []);
    if (selected.has(value)) selected.delete(value);
    else selected.add(value);
    state.filters[group] = selected.size ? selected : null;
    chip.setAttribute("aria-pressed", String(selected.has(value)));
    afterFilterChange();
  }

  function renderFilters() {
    const model = state.model;
    const types = [...new Set(model.events.map((ev) => ev.type))].sort();
    const statuses = [...new Set(model.events.map((ev) => ev.status))].sort();
    const typeBox = $("typeFilters");
    typeBox.replaceChildren(el("div", "tag", "Event types"));
    const typeChips = el("div", "chips");
    types.forEach((type) => {
      const chip = el("button", null, type);
      chip.type = "button";
      const on = state.filters.types ? state.filters.types.has(type) : false;
      chip.setAttribute("aria-pressed", String(!!on));
      chip.onclick = () => toggleFilter("types", type, chip);
      typeChips.append(chip);
    });
    typeBox.append(typeChips);
    const statusBox = $("statusFilters");
    statusBox.replaceChildren(el("div", "tag", "Status"));
    const statusChips = el("div", "chips");
    statuses.forEach((status) => {
      const chip = el("button", "s-" + status, status);
      chip.type = "button";
      const on = state.filters.statuses ? state.filters.statuses.has(status) : false;
      chip.setAttribute("aria-pressed", String(!!on));
      chip.onclick = () => toggleFilter("statuses", status, chip);
      statusChips.append(chip);
    });
    statusBox.append(statusChips);
  }

  function afterFilterChange() {
    stopPlay();
    state.player.playing = false;
    refreshVisible();
    renderPlayer(); renderTimeline(); renderClock(); renderDetail();
  }

  function renderPlayer() {
    const total = state.visible.length;
    $("cursor").textContent = total === 0 ? "0/0" : (state.player.cursor + 1) + "/" + total;
    const scrub = $("scrub");
    scrub.min = "0";
    scrub.max = String(Math.max(total - 1, 0));
    scrub.value = String(Math.max(state.player.cursor, 0));
    scrub.disabled = total === 0;
    const play = $("play");
    play.disabled = $("back").disabled = $("forward").disabled = total === 0;
    play.textContent = state.player.playing ? "⏸" : "▶";
    play.setAttribute("aria-pressed", String(state.player.playing));
    play.setAttribute("aria-label", state.player.playing ? "Pause" : "Play");
  }

  function renderTimeline() {
    const box = $("timeline");
    box.replaceChildren();
    const list = el("div", "tl");
    state.visible.forEach((eventIndex, position) => {
      const ev = state.model.events[eventIndex];
      const row = el("button");
      row.type = "button";
      row.dataset.position = String(position);
      row.setAttribute("aria-pressed", String(position === state.player.cursor));
      row.append(el("span", "idx", String(eventIndex)));
      row.append(el("span", "ty", ev.type));
      row.append(el("span", "st s-" + ev.status, ev.status));
      row.append(el("span", "lb", ev.label ?? ""));
      row.onclick = () => {
        stopPlay();
        state.player.playing = false;
        state.player.cursor = position;
        renderPlayer(); renderTimelineSelection(); renderClock(); renderDetail();
      };
      list.append(row);
    });
    box.append(list);
    $("timelineLabel").textContent =
      "Timeline · " + state.visible.length + " of " + state.model.events.length + " events visible";
  }

  function renderTimelineSelection() {
    for (const row of $("timeline").querySelectorAll("button"))
      row.setAttribute("aria-pressed", String(Number(row.dataset.position) === state.player.cursor));
  }

  function renderClock() {
    const model = state.model;
    const axis = C.clockAxis(model.trace);
    const box = $("clockView");
    box.replaceChildren();
    $("clockLabel").textContent = axis.known
      ? "Clock · " + axis.domain + " · " + axis.label + (axis.unit ? " (" + axis.unit + ")" : "")
      : "Clock · unknown domain";
    if (!axis.known) {
      box.append(el("p", "small", "The trace clock domain is not one of the three contract domains; no axis is drawn. Clocks are never converted between domains."));
      return;
    }
    box.append(el("p", "small", axis.semantics || "Domain-native clock; never converted between domains."));
    const selected = model.events[selectedEventIndex()];
    const value = selected && selected.clock ? selected.clock[axis.counter] : null;
    const span = (axis.max ?? 0) - (axis.min ?? 0);
    const frac = typeof value === "number" && span > 0 ? (value - axis.min) / span : 0;
    const track = el("div", "axis");
    track.setAttribute("aria-label", axis.label + " axis from " + axis.min + " to " + axis.max);
    for (let i = 0; i <= 10; i += 1) {
      const grid = el("div", "grid");
      grid.style.left = i * 10 + "%";
      track.append(grid);
    }
    if (typeof value === "number") {
      const mark = el("div", "mark");
      mark.style.left = "calc(" + (frac * 100).toFixed(3) + "% - 1px)";
      track.append(mark);
    }
    track.append(el("span", "end.l", String(axis.min)));
    track.append(el("span", "end.r", String(axis.max)));
    box.append(track);
    box.append(el("p", "small",
      typeof value === "number"
        ? "cursor: " + axis.label + " " + value + (axis.hasTimestamps ? " · rows may also carry wall-clock timestamps" : "")
        : "no event selected"));
    box.append(el("p", "small",
      "Domain-specific: " + axis.domain + " time is never equated with the clocks of the other instruments."));
  }

  function renderDetail() {
    const model = state.model;
    const index = selectedEventIndex();
    const box = $("detail");
    box.replaceChildren();
    if (index < 0) {
      box.append(el("p", "small", "No visible event. Adjust the filters."));
      $("detailLabel").textContent = "Event";
      return;
    }
    const ev = model.events[index];
    $("detailLabel").textContent = "Event " + ev.id + " · position " + index + " of " + model.events.length;
    const dl = el("dl");
    const add = (term, value) => { dl.append(el("dt", null, term), el("dd", null, value)); };
    add("type", ev.type);
    add("status", ev.status);
    add("clock", C.formatClock(model.trace, ev) || "—");
    if (ev.state) add("state transition", (ev.state.from ?? "∅") + " → " + ev.state.to);
    add("label", ev.label ?? "");
    add("evidence_ref", String(ev.evidence_ref ?? "—"));
    if (ev.provenance) add("provenance", C.payloadText(ev.provenance));
    box.append(dl);
    const info = C.causalInfo(model, index);
    if (info.parent !== null || info.children.length) {
      const wrap = el("div", "causal");
      wrap.append(el("span", "tag", "Causal"));
      if (info.parent !== null) {
        const parent = model.events[info.parent];
        const button = el("button", null, "parent " + parent.id + " · " + parent.type);
        button.type = "button";
        button.onclick = () => jumpToEvent(info.parent);
        wrap.append(button);
      }
      info.children.forEach((childIndex) => {
        const child = model.events[childIndex];
        const button = el("button", null, "child " + child.id + " · " + child.type);
        button.type = "button";
        button.onclick = () => jumpToEvent(childIndex);
        wrap.append(button);
      });
      box.append(wrap);
    }
    box.append(el("div", "tag", "Payload (text)"));
    box.append(el("pre", null, C.payloadPretty(ev.payload)));
  }

  function renderProvenance() {
    const summary = C.provenance(state.model);
    const dl = $("provenance");
    dl.replaceChildren();
    for (const [key, value] of Object.entries(summary))
      dl.append(el("dt", null, key), el("dd", "small", value));
  }

  function jumpToEvent(eventIndex) {
    stopPlay();
    state.player.playing = false;
    const position = state.visible.indexOf(eventIndex);
    if (position >= 0) {
      state.player.cursor = position;
    } else {
      // The target is filtered out: show everything and jump.
      state.filters = { types: null, statuses: null, search: "" };
      $("search").value = "";
      renderFilters();
      refreshVisible();
      state.player.cursor = Math.max(state.visible.indexOf(eventIndex), 0);
    }
    renderPlayer(); renderTimeline(); renderClock(); renderDetail();
  }

  function selectTrace(i) {
    stopPlay();
    state.index = i;
    state.model = C.createModel(traces[i].trace, traces[i].source);
    state.filters = { types: null, statuses: null, search: "" };
    $("search").value = "";
    state.player = C.createPlayer();
    renderTabs(); renderFilters(); applyPanel();
    refreshVisible();
    renderStatus(); renderPlayer(); renderTimeline(); renderClock(); renderDetail(); renderProvenance();
  }

  // ---- import: bounded, contract-validated, text-only ----

  function handleImportFile(file) {
    const msg = $("importMsg");
    if (!file) return;
    if (file.size > C.LIMITS.maxImportBytes) {
      msg.textContent = "Rejected: file exceeds the " + C.LIMITS.maxImportBytes + "-byte bound.";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      // TraceContract/TraceSchema are top-level const bindings of the single
      // combined classic script (a const creates no globalThis property).
      const result = C.validateImportText(String(reader.result), file.size,
        TraceContract.validateEnvelope, TraceSchema);
      if (!result.ok) {
        msg.textContent = "Rejected import:\n- " + result.errors.join("\n- ");
        return;
      }
      traces.push({
        label: file.name + " (imported)",
        trace: result.trace,
        source: { kind: "imported", label: file.name },
      });
      msg.textContent = "Accepted: " + file.name + " · " + result.trace.events.length +
        " events · " + result.trace.source.instrument + " · validated against trace-envelope/1.";
      selectTrace(traces.length - 1);
    };
    reader.onerror = () => { msg.textContent = "Rejected: file could not be read as text."; };
    reader.readAsText(file);
  }

  // ---- keyboard navigation ----

  function onKeydown(event) {
    const tag = event.target && event.target.tagName;
    const inField = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
    if (event.key === "Escape") {
      if (inField) {
        const target = event.target;
        // Setting .value programmatically fires no input event, so the
        // filter state must be synced here or the stale search would stick.
        if (target.id === "search" || target.tagName === "TEXTAREA") target.value = "";
        if (target.id === "search") state.filters.search = "";
        target.blur();
        afterFilterChange();
      }
      return;
    }
    if (inField) return;
    if (event.key === "/") {
      event.preventDefault();
      // The search field lives in the Filters panel, which is hidden on
      // narrow viewports unless it is the active panel; switching there
      // first keeps the "/" shortcut working from every panel.
      if (state.panel !== "filters") { state.panel = "filters"; applyPanel(); }
      $("search").focus();
      return;
    }
    if (event.key === " ") {
      if (tag === "BUTTON" || tag === "SUMMARY") return;
      event.preventDefault();
      if (!state.visible.length) return;
      state.player = C.togglePlay(state.player, state.visible.length);
      if (state.player.playing) startPlay(); else stopPlay();
      renderPlayer();
      return;
    }
    if (event.key === "ArrowRight") { event.preventDefault(); step(1); return; }
    if (event.key === "ArrowLeft") { event.preventDefault(); step(-1); return; }
    if (event.key === "Home") { event.preventDefault(); step(-Infinity); return; }
    if (event.key === "End") { event.preventDefault(); step(Infinity); return; }
  }

  function step(delta) {
    if (!state.visible.length) return;
    stopPlay();
    state.player.playing = false;
    if (delta === Infinity) state.player = C.jumpTo(state.player, state.visible.length - 1, state.visible.length);
    else if (delta === -Infinity) state.player = C.jumpTo(state.player, 0, state.visible.length);
    else if (delta > 0) state.player = C.stepForward(state.player, state.visible.length);
    else state.player = C.stepBackward(state.player, state.visible.length);
    renderPlayer(); renderTimelineSelection(); renderClock(); renderDetail();
  }

  // ---- init ----

  function init() {
    $("play").onclick = () => {
      state.player = C.togglePlay(state.player, state.visible.length);
      if (state.player.playing) startPlay(); else stopPlay();
      renderPlayer();
    };
    $("forward").onclick = () => step(1);
    $("back").onclick = () => step(-1);
    $("scrub").oninput = () => {
      stopPlay();
      state.player.playing = false;
      state.player = C.jumpTo(state.player, Number($("scrub").value), state.visible.length);
      renderPlayer(); renderTimelineSelection(); renderClock(); renderDetail();
    };
    $("search").oninput = () => { state.filters.search = $("search").value; afterFilterChange(); };
    $("importFile").onchange = () => handleImportFile($("importFile").files[0]);
    document.addEventListener("keydown", onKeydown);
    selectTrace(0);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();

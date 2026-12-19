// OGraf Playground. Copyright (c) 2026 Neurixmedia LLC. MIT License.
import { validateManifest } from "./vendor/validator.js";

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const EXAMPLES_BASE = params.get("examples") || "https://neurixone.github.io/ograf-templates/graphics/";
const EXAMPLES = [
  ["lower-third", "Lower Third"],
  ["ticker", "News Ticker"],
  ["scorebug", "Score Bug"],
  ["poll", "Poll Results"],
  ["studio-clock", "Studio Clock"],
];
const TYPES = { js: "text/javascript", mjs: "text/javascript", json: "application/json", css: "text/css", html: "text/html", svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", woff: "font/woff", woff2: "font/woff2", ttf: "font/ttf", otf: "font/otf", mp4: "video/mp4", webm: "video/webm", mp3: "audio/mpeg", wav: "audio/wav" };

let graphic = null;
let manifest = null;
let manifestUrl = null;
let data = {};
let tagCounter = 0;

// ---- Log -------------------------------------------------------------------

function log(text, cls = "") {
  const line = document.createElement("div");
  if (cls) line.className = cls;
  line.textContent = `${new Date().toLocaleTimeString("en-US", { hour12: false })}  ${text}`;
  $("log").prepend(line);
}

function expectedDuration(type, id) {
  const d = (manifest?.actionDurations || []).find((a) => a.type === type && (type !== "customAction" || a.customActionId === id));
  return d && d.duration >= 0 ? d.duration : undefined;
}

async function run(label, type, fn, id) {
  if (!graphic) return;
  const started = performance.now();
  try {
    const result = await fn();
    const ms = Math.round(performance.now() - started);
    const status = result && typeof result === "object" && "statusCode" in result ? result.statusCode : 200;
    const ok = status >= 200 && status < 300;
    const expected = expectedDuration(type, id);
    const late = expected !== undefined && ms > expected * 1.5 + 250;
    log(`${label} → ${JSON.stringify(result ?? { statusCode: 200 })} in ${ms} ms${expected !== undefined ? ` (manifest says ${expected} ms)` : ""}`, ok ? (late ? "warn" : "ok") : "err");
    if (result && "currentStep" in result) $("step").textContent = result.currentStep === undefined ? "Step: end" : `Step: ${result.currentStep}`;
    return result;
  } catch (err) {
    log(`${label} threw: ${err.message}`, "err");
    throw err;
  }
}

// ---- Loading ---------------------------------------------------------------

async function unload() {
  if (!graphic) return;
  try { await graphic.dispose?.(); } catch { /* ignore */ }
  graphic.remove();
  graphic = null;
}

async function loadFromUrl(url) {
  await unload();
  setControls(false);
  manifestUrl = new URL(url, location.href).href;
  try {
    const res = await fetch(manifestUrl, { cache: "no-cache" });
    if (!res.ok) throw new Error(`Could not fetch the manifest (HTTP ${res.status}).`);
    manifest = await res.json();
  } catch (err) {
    log(err.message.includes("JSON") ? "The manifest is not valid JSON." : err.message, "err");
    return;
  }
  showInfo();
  if (!manifest.main) { log("The manifest has no main file.", "err"); return; }

  let Graphic;
  try {
    const mod = await import(new URL(manifest.main, manifestUrl).href);
    Graphic = mod.default;
    if (typeof Graphic !== "function") throw new Error("The main file has no default export.");
  } catch (err) {
    log(`Could not load ${manifest.main}: ${err.message}`, "err");
    return;
  }

  const tag = `ograf-playground-${++tagCounter}`;
  customElements.define(tag, class extends Graphic {});
  graphic = document.createElement(tag);
  $("stage").append(graphic);
  data = defaultsFrom(manifest.schema);
  buildForm();
  buildCustomActions();
  const stage = $("stage").getBoundingClientRect();
  await run("load", "load", () => graphic.load({
    data: structuredClone(data),
    renderType: "realtime",
    renderCharacteristics: { resolution: { width: Math.round(stage.width), height: Math.round(stage.height) }, frameRate: 50 },
  }));
  setControls(true);
  $("checkPanel").hidden = false;
  $("checkResults").innerHTML = "";
  $("step").textContent = "";
}

function showInfo() {
  $("infoPanel").hidden = false;
  const rows = [
    ["Name", manifest.name], ["Id", manifest.id], ["Version", manifest.version], ["Author", manifest.author?.name],
    ["Real time", String(manifest.supportsRealTime)], ["Non real time", String(manifest.supportsNonRealTime)],
    ["Steps", manifest.stepCount ?? 1], ["Custom actions", (manifest.customActions || []).map((a) => a.name || a.id).join(", ") || "None"],
  ].filter(([, v]) => v !== undefined && v !== "undefined");
  const dl = document.createElement("dl");
  for (const [k, v] of rows) dl.append(Object.assign(document.createElement("dt"), { textContent: k }), Object.assign(document.createElement("dd"), { textContent: v }));
  $("info").replaceChildren(dl);

  const result = validateManifest(manifest);
  const box = $("validation");
  box.innerHTML = "";
  const badge = document.createElement("div");
  badge.className = `badge ${result.ok ? "pass" : "fail"}`;
  badge.textContent = result.ok ? "Valid EBU OGraf v1 manifest" : `${result.errors.length} schema problem${result.errors.length > 1 ? "s" : ""}`;
  box.append(badge);
  if (!result.ok) {
    const ul = document.createElement("ul");
    for (const e of result.errors.slice(0, 12)) ul.append(Object.assign(document.createElement("li"), { textContent: `${e.path} ${e.message}` }));
    box.append(ul);
  }
  log(result.ok ? `Manifest "${manifest.name}" is valid` : `Manifest has ${result.errors.length} schema problem(s)`, result.ok ? "ok" : "warn");
}

// ---- Local folders ----------------------------------------------------------

async function swReady() {
  if (!("serviceWorker" in navigator)) throw new Error("This browser cannot open local folders. Use a manifest address instead.");
  await navigator.serviceWorker.register("sw.js");
  await navigator.serviceWorker.ready;
  if (!navigator.serviceWorker.controller) {
    await new Promise((resolve) => {
      navigator.serviceWorker.addEventListener("controllerchange", resolve, { once: true });
      setTimeout(resolve, 3000);
    });
  }
  if (!navigator.serviceWorker.controller) throw new Error("Reload the page once, then open the folder again.");
}

async function loadLocal(files) {
  $("example").value = "";
  try { await swReady(); } catch (err) { log(err.message, "err"); return; }
  const session = Math.random().toString(36).slice(2, 10);
  const base = new URL(`local/${session}/`, location.href).href;
  const cache = await caches.open("nx-local");
  for (const key of await cache.keys()) await cache.delete(key);
  const manifests = [];
  for (const { path, file } of files) {
    const rel = path.split("/").slice(1).join("/") || path;
    const ext = rel.split(".").pop().toLowerCase();
    await cache.put(base + rel, new Response(file, { headers: { "content-type": TYPES[ext] || "application/octet-stream" } }));
    if (rel.endsWith(".ograf.json")) manifests.push(rel);
  }
  if (!manifests.length) { log("No *.ograf.json manifest found in that folder.", "err"); return; }
  if (manifests.length > 1) log(`Found ${manifests.length} manifests. Loading ${manifests[0]}.`, "warn");
  log(`Opened local folder with ${files.length} files`);
  await loadFromUrl(base + manifests[0]);
}

async function entriesToFiles(entries) {
  const out = [];
  const walk = async (entry, prefix) => {
    if (entry.isFile) {
      const file = await new Promise((res, rej) => entry.file(res, rej));
      out.push({ path: prefix + entry.name, file });
    } else if (entry.isDirectory) {
      const reader = entry.createReader();
      let batch;
      do {
        batch = await new Promise((res, rej) => reader.readEntries(res, rej));
        for (const child of batch) await walk(child, `${prefix}${entry.name}/`);
      } while (batch.length);
    }
  };
  for (const e of entries) await walk(e, "");
  return out;
}

// ---- Data form --------------------------------------------------------------

function defaultsFrom(schema) {
  const out = {};
  for (const [key, prop] of Object.entries(schema?.properties || {})) {
    if ("default" in prop) out[key] = structuredClone(prop.default);
  }
  return out;
}

function buildForm() {
  const form = $("form");
  form.innerHTML = "";
  const props = manifest.schema?.properties || {};
  if (!Object.keys(props).length) form.innerHTML = '<p class="hint">This graphic has no data fields.</p>';
  for (const [key, prop] of Object.entries(props)) {
    if (prop.hidden) continue;
    form.append(fieldFor(key, prop));
  }
  syncJson();
}

function fieldFor(key, prop) {
  const wrap = document.createElement("label");
  wrap.className = "field";
  const title = Object.assign(document.createElement("span"), { textContent: prop.title || key });
  const set = (v) => { data[key] = v; syncJson(); };
  let input;
  const type = Array.isArray(prop.type) ? prop.type[0] : prop.type;

  if (type === "boolean") {
    wrap.classList.add("check");
    input = Object.assign(document.createElement("input"), { type: "checkbox", checked: !!data[key] });
    input.onchange = () => set(input.checked);
    wrap.append(input, title);
    return wrap;
  }
  if (type === "string" && prop.gddType === "color-rrggbb") {
    input = Object.assign(document.createElement("input"), { type: "color", value: data[key] || "#000000" });
    input.oninput = () => set(input.value.toLowerCase());
  } else if (prop.enum) {
    input = document.createElement("select");
    for (const v of prop.enum) input.append(new Option(prop.gddOptions?.labels?.[v] || String(v), String(v)));
    input.value = String(data[key] ?? prop.enum[0]);
    input.onchange = () => set(type === "string" ? input.value : Number(input.value));
  } else if (type === "number" || type === "integer") {
    input = Object.assign(document.createElement("input"), { type: "number", value: data[key] ?? "", step: type === "integer" ? 1 : "any" });
    if (prop.minimum !== undefined) input.min = prop.minimum;
    if (prop.maximum !== undefined) input.max = prop.maximum;
    input.oninput = () => set(input.value === "" ? undefined : Number(input.value));
  } else if (type === "array" && (prop.items?.type === "string")) {
    input = document.createElement("div");
    input.className = "list";
    const draw = () => {
      input.innerHTML = "";
      const list = Array.isArray(data[key]) ? data[key] : [];
      list.forEach((value, i) => {
        const row = document.createElement("div");
        row.className = "rowitem";
        const t = Object.assign(document.createElement("input"), { value });
        t.oninput = () => { list[i] = t.value; set(list); };
        const rm = Object.assign(document.createElement("button"), { type: "button", textContent: "Remove", className: "rm" });
        rm.onclick = () => { list.splice(i, 1); set(list); draw(); };
        row.append(t, rm);
        input.append(row);
      });
      const add = Object.assign(document.createElement("button"), { type: "button", textContent: "Add item" });
      add.onclick = () => { set([...list, ""]); draw(); };
      input.append(add);
    };
    draw();
  } else if (type === "array" || type === "object") {
    input = Object.assign(document.createElement("textarea"), { value: JSON.stringify(data[key] ?? (type === "array" ? [] : {}), null, 2) });
    input.style.minHeight = "120px";
    input.oninput = () => { try { set(JSON.parse(input.value)); input.style.borderColor = ""; } catch { input.style.borderColor = "#e5484d"; } };
  } else if (prop.gddType === "multi-line") {
    input = Object.assign(document.createElement("textarea"), { value: data[key] ?? "" });
    input.style.minHeight = "80px";
    input.oninput = () => set(input.value);
  } else {
    input = Object.assign(document.createElement("input"), { value: data[key] ?? "" });
    input.oninput = () => set(input.value);
  }
  wrap.append(title, input);
  if (prop.description) wrap.append(Object.assign(document.createElement("small"), { textContent: prop.description }));
  return wrap;
}

function syncJson() {
  $("json").value = JSON.stringify(data, null, 2);
}

// ---- Custom actions -----------------------------------------------------------

function buildCustomActions() {
  const box = $("customActions");
  box.innerHTML = "";
  for (const action of manifest.customActions || []) {
    const b = Object.assign(document.createElement("button"), { textContent: action.name || action.id, title: action.description || "" });
    b.onclick = () => {
      let payload = {};
      if (action.schema) {
        const value = prompt(`Payload for "${action.name || action.id}" (JSON)`, JSON.stringify(defaultsFrom(action.schema)));
        if (value === null) return;
        try { payload = JSON.parse(value); } catch { log("That payload is not valid JSON.", "err"); return; }
      }
      run(`customAction ${action.id}`, "customAction", () => graphic.customAction({ id: action.id, payload, skipAnimation: $("skip").checked }), action.id);
    };
    box.append(b);
  }
}

// ---- Lifecycle check -------------------------------------------------------------

async function lifecycleCheck() {
  const out = $("checkResults");
  out.innerHTML = "";
  const step = async (name, fn, test) => {
    const li = document.createElement("li");
    li.textContent = `${name}…`;
    out.append(li);
    try {
      const r = await fn();
      const ok = test(r);
      li.className = ok ? "pass" : "fail";
      li.textContent = `${name}: ${ok ? "passed" : `failed (${JSON.stringify(r)})`}`;
      return ok;
    } catch (err) {
      li.className = "fail";
      li.textContent = `${name}: threw ${err.message}`;
      return false;
    }
  };
  const status = (r) => r === undefined || (r.statusCode >= 200 && r.statusCode < 300);
  const url = manifestUrl;
  await loadFromUrl(url);
  if (!graphic) return;
  let passed = 0;
  let total = 0;
  const t = async (...a) => { total++; if (await step(...a)) passed++; };
  const single = (manifest.stepCount ?? 1) === 1;
  await t("Play", () => graphic.playAction({}), (r) => status(r) && (manifest.stepCount === 0 || r?.currentStep === 0));
  await new Promise((r) => setTimeout(r, 800));
  await t("Update with the same data", () => graphic.updateAction({ data }), status);
  await t("Update without animation", () => graphic.updateAction({ data, skipAnimation: true }), status);
  for (const a of manifest.customActions || []) {
    await t(`Custom action ${a.id}`, () => graphic.customAction({ id: a.id, payload: defaultsFrom(a.schema) }), status);
  }
  await t("Unknown custom action returns an error", () => graphic.customAction({ id: "__unknown__", payload: {} }), (r) => r && r.statusCode >= 400);
  await t("Stop and play sent together", () => { graphic.stopAction({}); return graphic.playAction({ goto: 0 }); }, status);
  if (single) await t("Play again goes to the end", () => graphic.playAction({}), (r) => status(r) && r?.currentStep === undefined);
  await t("Stop", () => graphic.stopAction({ skipAnimation: true }), status);
  await t("Dispose", () => graphic.dispose(), status);
  const li = document.createElement("li");
  li.className = passed === total ? "pass" : "fail";
  li.textContent = `${passed} of ${total} checks passed`;
  out.append(li);
  log(`Lifecycle check: ${passed} of ${total} passed`, passed === total ? "ok" : "err");
  await loadFromUrl(url);
}

// ---- Wiring ----------------------------------------------------------------------

function setControls(on) {
  for (const id of ["play", "update", "stop"]) $(id).disabled = !on;
}

for (const [id, name] of EXAMPLES) $("example").append(new Option(name, id));
$("example").onchange = (e) => e.target.value && loadFromUrl(`${EXAMPLES_BASE}${e.target.value}/${e.target.value}.ograf.json`);
$("loadUrl").onclick = () => { if (!$("url").value.trim()) return; $("example").value = ""; loadFromUrl($("url").value.trim()); };
$("url").addEventListener("keydown", (e) => e.key === "Enter" && $("loadUrl").click());
$("folder").onchange = (e) => loadLocal([...e.target.files].map((file) => ({ path: file.webkitRelativePath || file.name, file })));
const drop = $("drop");
drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("over"); });
drop.addEventListener("dragleave", () => drop.classList.remove("over"));
drop.addEventListener("drop", async (e) => {
  e.preventDefault();
  drop.classList.remove("over");
  const entries = [...e.dataTransfer.items].map((i) => i.webkitGetAsEntry?.()).filter(Boolean);
  loadLocal(await entriesToFiles(entries));
});

$("play").onclick = () => run("playAction", "playAction", () => graphic.playAction({ skipAnimation: $("skip").checked }));
$("stop").onclick = () => run("stopAction", "stopAction", () => graphic.stopAction({ skipAnimation: $("skip").checked }));
$("update").onclick = () => run("updateAction", "updateAction", () => graphic.updateAction({ data: structuredClone(data), skipAnimation: $("skip").checked }));
$("applyJson").onclick = () => {
  try { data = JSON.parse($("json").value); buildForm(); log("Data replaced from JSON. Press Update to send it."); }
  catch { log("That JSON is not valid.", "err"); }
};
$("bg").onchange = (e) => { $("stage").className = `stage bg-${e.target.value}`; };
$("check").onclick = lifecycleCheck;

const start = params.get("manifest") || params.get("example");
if (params.get("manifest")) loadFromUrl(params.get("manifest"));
else if (start) { $("example").value = start; $("example").dispatchEvent(new Event("change")); }
else { $("example").value = "lower-third"; $("example").dispatchEvent(new Event("change")); }

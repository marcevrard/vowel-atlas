// Vowel Atlas's page: it draws what the game sends, and sends back the
// clicks. See src/game/engine.ts for the messages. The game runs in this
// tab (src/main.ts), and offers itself as globalThis.paulvoiceLocal before this
// module runs.

import { COLORS, VowelChart, f3Color } from "./chart.js?v=2b3b8049";
import { SpectrumChart } from "./spectrum.js?v=2b3b8049";

const $ = (selector) => document.querySelector(selector);
const page = {
  texts: null,
  lang: "en",
  settings: {},
  tab: "spectrum",
  panel: [],
  f3Range: [1800, 3600],
  persistRange: [0.1, 1],
  freqScales: ["Bark"],
  levelUnits: ["dB"],
};
/** The links of the welcome page, by placeholder in its texts. */
const LINKS = {
  license: ["CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/", "license"],
  saclay: ["Université Paris-Saclay", "https://www.universite-paris-saclay.fr/"],
  cnrs: ["CNRS", "https://www.cnrs.fr/"],
  lisn: ["LISN", "https://www.lisn.upsaclay.fr/"],
};
const chart = new VowelChart($("#chart"));
const spectrum = new SpectrumChart($("#spectrum"));
const local = globalThis.paulvoiceLocal;

const s = () => page.texts[page.lang];

function send(message) {
  local.send(message);
}

// ----- Connection -----

function connect() {
  local.connect(receive);
}

function receive(message) {
  if (message.type === "hello") {
    page.texts = message.texts;
    page.f3Range = message.f3Range;
    page.persistRange = message.persistRange;
    page.freqScales = message.freqScales;
    page.levelUnits = message.levelUnits;
  } else if (message.type === "state") {
    Object.assign(page, {
      lang: message.lang,
      settings: message.settings,
      tab: message.tab,
      panel: message.panel,
    });
    chart.setScale(message.settings.freq_scale);
    chart.setScene(message.scene);
    spectrum.setAxes(message.spectrumAxes);
    renderTexts();
    renderWelcome();
    renderPanel(message.panel);
    renderTabs();
    if ($("#settings").open) renderSettings();
  } else if (message.type === "frame") {
    showFrame(message);
  } else if (message.type === "save") {
    saveImage(message.name);
  } else if (message.type === "download") {
    download(message.files);
  }
}

// ----- Header, tabs, and status bar -----

function renderTexts() {
  const t = s();
  document.documentElement.lang = page.lang;
  document.title = t.title;
  $("#title").textContent = t.title;
  $("#meter-label").textContent = t.meter;
  $("#meter").title = t.meterTip;
  $("#settings-button").textContent = `⚙  ${t.settings}`;
  $("#home-button").textContent = `⌂  ${t.home}`;
  $("#chart").setAttribute("aria-label", t.chart);
  spectrum.setLegend(t.spectrumLegend);
  renderF3Legend();
}

function renderTabs() {
  const names = { chart: s().tabChart, spectrum: s().tabSpectrum };
  for (const button of document.querySelectorAll("#tabs button")) {
    button.textContent = names[button.dataset.tab];
    button.setAttribute("aria-selected", String(button.dataset.tab === page.tab));
  }
  $("#chart-frame").hidden = page.tab !== "chart";
  $("#spectrum-frame").hidden = page.tab !== "spectrum";
}

// ----- Welcome page -----

function renderWelcome() {
  const t = s();
  $("#welcome-title").textContent = t.title;
  $("#language-label").textContent = t.interfaceLang;
  $("#language").value = page.lang;
  $("#language").title = t.langInfo;
  $("#welcome-intro").textContent = t.welcomeIntro;
  $("#door-spectrum").textContent = t.tabSpectrum;
  $("#door-spectrum-text").textContent = t.welcomeSpectrumText;
  $("#door-chart").textContent = t.tabChart;
  $("#door-chart-text").textContent = t.welcomeChartText;
  $("#manual-title").textContent = t.manualTitle;
  $("#manual").replaceChildren(
    ...[1, 2, 3, 4, 5].map((k) => text("li", t[`manual${k}`])),
  );
  $("#manual-more").textContent = t.manualMore;
  $("#privacy-title").textContent = t.privacyTitle;
  const privacy = [t.privacyText, t.privacyBrowser, t.privacyHolds, t.privacyExport];
  $("#privacy").replaceChildren(...privacy.map((line) => text("p", line)));
  $("#credit-line").replaceChildren(...withLinks(t.credit));
}

/** A text's {placeholders} of LINKS, as links that open in a new tab. */
function withLinks(template) {
  return template.split(/\{(\w+)\}/).map((part, k) => {
    if (k % 2 === 0) return part;
    const [label, href, rel = ""] = LINKS[part];
    return Object.assign(document.createElement("a"), {
      href,
      textContent: label,
      target: "_blank",
      rel: `${rel} noopener`.trim(),
    });
  });
}

function showWelcome(on) {
  document.body.dataset.view = on ? "welcome" : "game";
}

$("#language").onchange = () => {
  send({ type: "setting", name: "lang", value: $("#language").value });
};

for (const door of document.querySelectorAll(".door")) {
  door.onclick = () => {
    page.tab = door.dataset.open;
    renderTabs();
    send({ type: "tab", name: page.tab });
    showWelcome(false);
  };
}

$("#home-button").onclick = () => showWelcome(true);

for (const button of document.querySelectorAll("#tabs button")) {
  button.onclick = () => {
    page.tab = button.dataset.tab;
    renderTabs();
    send({ type: "tab", name: page.tab });
  };
}

function renderF3Legend() {
  const legend = $("#f3-legend");
  legend.hidden = !page.settings.f3_color;
  if (legend.hidden) return;
  const who = page.settings.who || 0;
  const [low, high] = page.f3Range;
  const ramp = `linear-gradient(to right, ${f3Color(0, who)}, ${f3Color(1, who)})`;
  legend.innerHTML = "";
  legend.append(
    text("span", `${s().f3Legend}  ${low}`),
    Object.assign(document.createElement("span"), { className: "ramp", style: `background: ${ramp}` }),
    text("span", `${high} Hz`),
  );
}

function showFrame(frame) {
  for (const [key, value] of Object.entries(frame.live || {})) {
    const widget = document.querySelector(`[data-live="${key}"]`);
    if (!widget) continue;
    if (widget.tagName === "PROGRESS") widget.value = value;
    else widget.textContent = value;
  }
  $("#status-hint").textContent = frame.status.hint;
  $("#status-measured").textContent = frame.status.measured;
  $("#status-norm").textContent = frame.status.norm;
  $("#status-level").textContent = frame.status.level;
  showMeter(frame.meter);
  chart.setVoice(frame.voice);
  $("#chart-frame").classList.toggle("lit", frame.voice.lit);
  if ("spectrum" in frame) spectrum.setFrame(frame.spectrum);
}

function showMeter(meter) {
  const box = $("#meter");
  box.classList.toggle("off", !meter.on);
  if (!meter.on) return;
  const floor = -60;
  const at = (db) => `${Math.min(100, Math.max(0, (100 * (db - floor)) / -floor))}%`;
  const gate = meter.gate ?? floor;
  const color = meter.level > -3 ? "var(--level-clip)" : meter.level > gate ? "var(--ink)" : "var(--level-low)";
  const fill = box.querySelector(".fill");
  fill.style.width = at(meter.level);
  fill.style.background = color;
  box.querySelector(".peak").style.left = at(meter.peak);
  const mark = box.querySelector(".gate");
  mark.hidden = meter.gate == null;
  if (meter.gate != null) mark.style.left = at(meter.gate);
  box.setAttribute("aria-valuenow", String(Math.round(meter.level)));
}

// ----- Panel -----

function text(tag, content, className = "") {
  const element = document.createElement(tag);
  element.textContent = content;
  if (className) element.className = className;
  return element;
}

function renderPanel(nodes) {
  const panel = $("#panel");
  // Keep the text field being typed in, if the panel did not change its role.
  panel.replaceChildren(...nodes.map(node));
}

function node(n) {
  switch (n.kind) {
    case "label": {
      const p = text("p", n.text, n.style);
      if (n.live) p.dataset.live = n.live;
      if (n.lines) p.style.minHeight = `${n.lines * 1.3}em`;
      return p;
    }
    case "button": {
      const b = text("button", n.text, n.main ? "main" : "");
      b.type = "button";
      b.onclick = () => send({ type: "event", id: n.id });
      return b;
    }
    case "row":
    case "stack": {
      const box = document.createElement("div");
      box.className = n.kind;
      box.append(...n.children.map(node));
      return box;
    }
    case "choice": {
      const box = options(n.legend);
      const buttons = document.createElement("div");
      buttons.className = "buttons";
      n.options.forEach((label, k) => {
        const b = text("button", label);
        b.type = "button";
        b.setAttribute("aria-pressed", String(k === n.value));
        b.onclick = () => send({ type: "event", id: n.id, value: k });
        buttons.append(b);
      });
      box.append(buttons);
      return box;
    }
    case "dropdown": {
      const box = options(n.legend);
      const select = document.createElement("select");
      n.options.forEach((label, k) => select.append(new Option(label, k, false, k === n.value)));
      select.onchange = () => send({ type: "event", id: n.id, value: Number(select.value) });
      box.append(select);
      return box;
    }
    case "picker": {
      const select = document.createElement("select");
      select.name = n.name;
      select.append(new Option(n.placeholder, "", true, true));
      n.options.forEach((label, k) => select.append(new Option(label, k)));
      select.onchange = () => {
        if (select.value !== "") send({ type: "event", id: n.id, value: Number(select.value) });
      };
      return select;
    }
    case "input": {
      const input = document.createElement("input");
      Object.assign(input, { type: "text", value: n.text, placeholder: n.placeholder, maxLength: n.max });
      input.oninput = () => send({ type: "event", id: n.id, value: input.value });
      return input;
    }
    case "table": {
      const table = document.createElement("table");
      const head = table.insertRow();
      for (const h of n.header) head.append(text("th", h));
      for (const row of n.rows) {
        const tr = table.insertRow();
        for (const [content, style] of row) tr.append(text("td", content, style));
      }
      return table;
    }
    case "banner": {
      const p = text("p", n.text, "banner");
      const color = COLORS.voices[n.who];
      p.style.borderLeftColor = color;
      p.style.background = `${color}2e`;
      return p;
    }
    case "pill":
      return text("span", n.text, `pill ${n.state}`);
    case "import": {
      // A file picker for saved voices; the game reads the files' texts.
      const b = text("button", n.text);
      b.type = "button";
      b.onclick = () => {
        const input = Object.assign(document.createElement("input"), {
          type: "file",
          accept: ".json,application/json",
          multiple: true,
        });
        input.onchange = async () => {
          const texts = await Promise.all([...input.files].map((file) => file.text()));
          send({ type: "event", id: n.id, value: texts });
        };
        input.click();
      };
      return b;
    }
    case "progress": {
      const bar = document.createElement("progress");
      bar.max = 1000;
      bar.value = 0;
      bar.dataset.live = n.live;
      return bar;
    }
    default:
      return text("p", "");
  }
}

function options(legend) {
  const box = document.createElement("div");
  box.className = "options";
  box.append(text("p", legend, "legend"));
  return box;
}

// ----- Settings -----

$("#settings-button").onclick = () => {
  renderSettings();
  $("#settings").showModal();
};

function renderSettings() {
  const t = s();
  const set = page.settings;
  const dialog = $("#settings");
  const change = (name, value) => send({ type: "setting", name, value });
  const mapping = document.createElement("div");
  for (const value of ["corners", "shared"]) {
    const radio = Object.assign(document.createElement("input"), {
      type: "radio",
      name: "mapping",
      checked: set.mapping === value,
    });
    radio.onchange = () => change("mapping", value);
    const label = document.createElement("label");
    label.append(radio, t[`map${value[0].toUpperCase()}${value.slice(1)}`]);
    mapping.append(label);
  }
  const mappingInfo = [
    t.mappingInfo,
    `${t.mapCorners}. ${t.explainCorners}`,
    `${t.mapShared}. ${t.explainShared}`,
  ].join("\n\n");
  dialog.replaceChildren(
    text("h2", t.settings),
    setting(t.mapping, mapping, mappingInfo),
    checkbox(t.normalized, set.normalized, (on) => change("normalized", on), t.normInfo),
    checkbox(t.triangles, set.triangles, (on) => change("triangles", on), t.trianglesInfo),
    checkbox(t.f3Color, set.f3_color, (on) => change("f3_color", on), t.f3ColorInfo),
    setting(t.persistSetting, persistence(set.persist, change), t.persistInfo),
    setting(
      t.freqScale,
      menu(page.freqScales, set.freq_scale, (u) => t[`scale${u[0].toUpperCase()}${u.slice(1).toLowerCase()}`], (u) => change("freq_scale", u)),
      t.freqScaleInfo,
    ),
    setting(
      t.levelUnit,
      menu(page.levelUnits, set.level_unit, (u) => (u === "dB" ? "dB" : t.levelRaw), (u) => change("level_unit", u)),
      t.levelUnitInfo,
    ),
    closeButton(t.closePane, dialog),
  );
}

function setting(title, control, info) {
  const box = document.createElement("div");
  box.className = "setting";
  const head = document.createElement("div");
  head.className = "head";
  head.append(text("span", title, "legend"), infoButton(title, info));
  box.append(head, control);
  return box;
}

function checkbox(title, checked, onChange, info) {
  const box = document.createElement("div");
  box.className = "setting";
  const head = document.createElement("div");
  head.className = "head";
  const input = Object.assign(document.createElement("input"), { type: "checkbox", checked });
  input.onchange = () => onChange(input.checked);
  const label = document.createElement("label");
  label.append(input, title);
  head.append(label, infoButton(title, info));
  box.append(head);
  return box;
}

function persistence(seconds, change) {
  const [low, high] = page.persistRange;
  const box = document.createElement("div");
  box.className = "slider";
  const slider = Object.assign(document.createElement("input"), {
    type: "range",
    min: low,
    max: high,
    step: 0.1,
    value: seconds,
  });
  const value = text("span", "");
  const show = () => {
    const label = s().seconds.replace("{t:g}", String(Number(slider.value)));
    value.textContent = page.lang === "fr" ? label.replace(".", ",") : label;
  };
  slider.oninput = () => {
    show();
    page.settings.persist = Number(slider.value);
    change("persist", Number(slider.value));
  };
  show();
  box.append(slider, value);
  return box;
}

function menu(values, current, label, onChange) {
  const select = document.createElement("select");
  for (const value of values) select.append(new Option(label(value), value, false, value === current));
  select.onchange = () => onChange(select.value);
  return select;
}

function infoButton(title, info) {
  const button = text("button", "i", "info");
  button.type = "button";
  button.title = s().infoTip;
  button.setAttribute("aria-label", `${s().infoTip}: ${title}`);
  button.onclick = () => {
    const dialog = $("#info");
    dialog.querySelector("h2").textContent = title;
    dialog.querySelector("p").textContent = info;
    dialog.showModal();
  };
  return button;
}

function closeButton(label, dialog) {
  const box = document.createElement("div");
  box.className = "close";
  const button = text("button", label);
  button.type = "button";
  button.onclick = () => dialog.close();
  box.append(button);
  return box;
}

// ----- Saving the results -----

function saveImage(name) {
  // The chart, with the results table of the panel written below it.
  const source = $("#chart");
  const table = page.panel.find((n) => n.kind === "table");
  const rows = table ? [table.header, ...table.rows.map((r) => r.map(([c]) => c))] : [];
  const ratio = globalThis.devicePixelRatio || 1;
  const lineHeight = 30;
  const out = document.createElement("canvas");
  out.width = source.width;
  out.height = source.height + Math.round((rows.length * lineHeight + 24) * ratio);
  const ctx = out.getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(source, 0, 0);
  ctx.scale(ratio, ratio);
  ctx.fillStyle = COLORS.field;
  ctx.font = '20px "Latin Modern Sans", sans-serif';
  const columns = [20, 220, 320];
  rows.forEach((row, r) => {
    ctx.font = `${r ? 400 : 700} 20px "Latin Modern Sans", sans-serif`;
    row.forEach((cell, c) => ctx.fillText(cell, columns[c], source.height / ratio + 36 + r * lineHeight));
  });
  const link = document.createElement("a");
  link.download = name;
  link.href = out.toDataURL("image/png");
  link.click();
}

// ----- Downloading files -----

function download(files) {
  // One file at a time: browsers may ask once to allow several downloads.
  files.forEach((file, k) => {
    setTimeout(() => {
      const link = document.createElement("a");
      link.download = file.name;
      link.href = URL.createObjectURL(new Blob([file.text], { type: "application/json" }));
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    }, 300 * k);
  });
}

// ----- Drawing -----

function animate() {
  // Nothing to draw behind the welcome page.
  const shown = document.body.dataset.view !== "welcome";
  if (shown && page.tab === "chart") chart.draw();
  else if (shown) spectrum.draw();
  requestAnimationFrame(animate);
}

connect();
requestAnimationFrame(animate);

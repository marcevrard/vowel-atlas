// The vowel chart on a canvas, as in paulvoice/qt/vowel_chart.py: F1 down,
// F2 from right to left, spaced on a frequency scale (Bark by default), with
// ticks in Hz. The server sends the items (vowelatlas/view.py); this module
// only draws them.

export const COLORS = {
  field: "#63003c",
  target: "#d6dbdf",
  highlight: "#b9b1d7",
  axis: "#f0d9e6",
  voices: ["#5090cd", "#40b769"],
  // The F3 lightness ramps, dark to light, in each voice's hue.
  f3Ramps: [["#1b4a80", "#dcecfc"], ["#1a6638", "#d6f5e1"]],
};
const FONT = '"Latin Modern Sans", sans-serif';
const F1_RANGE = [200, 1300];
const F2_RANGE = [500, 3700];
const F1_TICKS = [300, 400, 500, 700, 900, 1200];
const F2_TICKS = [600, 800, 1000, 1500, 2000, 2500, 3000];
const MARGIN = { left: 70, right: 10, top: 10, bottom: 62 };
const TRAIL_S = 1.2;

export function bark(f) {
  return (26.81 * f) / (1960 + f) - 0.53;
}

export function unbark(z) {
  return (1960 * (z + 0.53)) / (26.28 - z);
}

// The frequency scales of paulvoice/core/scales.py, from Hz.
export const SCALES = {
  Hz: (f) => f,
  st: (f) => 12 * Math.log2(f / 100),
  Bark: bark,
  mel: (f) => 2595 * Math.log10(1 + f / 700),
};

// Points (F1, F2) in Hz around a zone, radii in Bark, as zone_outline() in
// vowelatlas/view.py: an ellipse in Bark, where the game measures distances.
export function zoneOutline(f1, f2, rx, ry, fraction = 1, n = 72) {
  const [b1, b2] = [bark(f1), bark(f2)];
  const points = [];
  for (let k = 0; k < n; k++) {
    const t = (2 * Math.PI * Math.min(1, fraction) * k) / (n - 1) - Math.PI / 2;
    points.push([unbark(b1 + ry * Math.sin(t)), unbark(b2 - rx * Math.cos(t))]);
  }
  return points;
}

export function rgba(hex, alpha = 1) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

export function mix(a, b, t) {
  const [x, y] = [a, b].map((h) => parseInt(h.slice(1), 16));
  const channel = (shift) => {
    const u = (x >> shift) & 255;
    const v = (y >> shift) & 255;
    return Math.round(u + t * (v - u));
  };
  return `rgb(${channel(16)}, ${channel(8)}, ${channel(0)})`;
}

export function f3Color(t, who) {
  const [dark, light] = COLORS.f3Ramps[who];
  return mix(dark, light, t);
}

// A canvas sized to its box, sharp on high-density screens.
export function fitCanvas(canvas) {
  const ratio = globalThis.devicePixelRatio || 1;
  const { width, height } = canvas.getBoundingClientRect();
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  return { ctx, width, height };
}

export class VowelChart {
  constructor(canvas) {
    this.canvas = canvas;
    this.scene = { axes: null, items: [] };
    this.voice = null;
    this.scale = "Bark";
  }

  setScale(scale) {
    if (scale in SCALES) this.scale = scale;
  }

  setScene(scene) {
    this.scene = scene;
  }

  setVoice(voice) {
    this.voice = voice;
  }

  // Frequencies in Hz to pixels, on the scale; F2 grows to the left, F1 down.
  layout(width, height) {
    const to = SCALES[this.scale];
    const w = width - MARGIN.left - MARGIN.right;
    const h = height - MARGIN.top - MARGIN.bottom;
    const [x2lo, x2hi] = F2_RANGE.map(to);
    const [y1lo, y1hi] = F1_RANGE.map(to);
    this.sx = w / (x2hi - x2lo);
    this.sy = h / (y1hi - y1lo);
    this.x = (f2) => MARGIN.left + (x2hi - to(f2)) * this.sx;
    this.y = (f1) => MARGIN.top + (to(f1) - y1lo) * this.sy;
    this.w = w;
    this.h = h;
    this.box = { left: MARGIN.left, top: MARGIN.top, right: MARGIN.left + w, bottom: MARGIN.top + h };
  }

  draw() {
    const { ctx, width, height } = fitCanvas(this.canvas);
    this.layout(width, height);
    ctx.fillStyle = COLORS.field;
    ctx.fillRect(0, 0, width, height);
    this.drawAxes(ctx);
    ctx.save();
    ctx.beginPath();
    const b = this.box;
    ctx.rect(b.left, b.top, b.right - b.left, b.bottom - b.top);
    ctx.clip();
    const voice = this.voice || {};
    const items = this.scene.items || [];
    for (const kind of ["ellipse", "triangle", "label"]) {
      for (const item of items) {
        if (item.kind === kind) this[kind](ctx, item, voice);
      }
    }
    this.drawVoice(ctx, voice);
    ctx.restore();
    this.drawRecognized(ctx, voice);
  }

  drawAxes(ctx) {
    const b = this.box;
    ctx.strokeStyle = rgba(COLORS.axis, 0.18);
    ctx.lineWidth = 1;
    ctx.fillStyle = COLORS.axis;
    ctx.font = `14px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const f of F2_TICKS) {
      const x = this.x(f);
      ctx.beginPath();
      ctx.moveTo(x, b.top);
      ctx.lineTo(x, b.bottom);
      ctx.stroke();
      ctx.fillText(String(f), x, b.bottom + 6);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const f of F1_TICKS) {
      const y = this.y(f);
      ctx.beginPath();
      ctx.moveTo(b.left, y);
      ctx.lineTo(b.right, y);
      ctx.stroke();
      ctx.fillText(String(f), b.left - 8, y);
    }
    ctx.strokeStyle = COLORS.axis;
    ctx.beginPath();
    ctx.moveTo(b.left, b.top);
    ctx.lineTo(b.left, b.bottom);
    ctx.lineTo(b.right, b.bottom);
    ctx.stroke();
    const axes = this.scene.axes;
    if (!axes) return;
    const gap = "        ";
    ctx.font = `600 17px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    const f2 = `← ${axes.front}${gap}${axes.name.replace("{n}", "2")}${gap}${axes.back} →`;
    ctx.fillText(f2, (b.left + b.right) / 2, b.bottom + 56);
    ctx.save();
    ctx.translate(18, (b.top + b.bottom) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textBaseline = "middle";
    const f1 = `← ${axes.open}${gap}${axes.name.replace("{n}", "1")}${gap}${axes.close} →`;
    ctx.fillText(f1, 0, 0);
    ctx.restore();
  }

  ellipse(ctx, item, voice) {
    const lit = item.role === "target" && item.vowel === voice.vowel;
    let stroke = rgba(COLORS.target, 0.5);
    let width = 1.5;
    let fill = null;
    if (lit) {
      stroke = COLORS.highlight;
      width = 5;
      fill = rgba(COLORS.highlight, 0.12 + 0.4 * (voice.pulse || 0));
    } else if (item.role === "current" || item.role === "aim") {
      stroke = COLORS.target;
      width = 3;
    } else if (item.role === "faded") {
      stroke = rgba(COLORS.axis, 0.2);
    }
    if (item.role === "aim") {
      const aim = voice.aim;
      fill = aim && aim.fill ? rgba(COLORS.highlight, aim.fill) : "rgba(255, 255, 255, 0.14)";
    }
    this.trace(ctx, zoneOutline(item.f1, item.f2, item.rx, item.ry));
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  label(ctx, item, voice) {
    const x = this.x(item.f2);
    const y = this.y(item.f1);
    ctx.font = `800 ${item.size}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const lit = item.role === "target" && item.vowel === voice.vowel;
    if (item.backdrop && !lit) {
      const w = ctx.measureText(item.text).width + 8;
      ctx.fillStyle = rgba(COLORS.field, 0.85);
      ctx.fillRect(x - w / 2, y - item.size * 0.55, w, item.size * 1.1);
    }
    ctx.fillStyle = item.role === "faded" ? rgba(COLORS.axis, 0.4) : COLORS.target;
    ctx.fillText(item.text, x, y);
  }

  triangle(ctx, item) {
    const color = rgba(COLORS.voices[item.who], item.faded ? 0.45 : 1);
    const points = item.corners.map(([f1, f2]) => [this.x(f2), this.y(f1)]);
    if (!points.length) return;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.setLineDash(item.who ? [10, 6] : []);
    ctx.beginPath();
    points.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    if (points.length === 3) ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = color;
    for (const [x, y] of points) marker(ctx, x, y, 12, item.who);
    if (points.length !== 3) return;
    // The name goes beside the open vowel, on a side that depends on the voice.
    const [x, y] = points[1];
    ctx.font = `600 16px ${FONT}`;
    ctx.fillStyle = COLORS.axis;
    ctx.textBaseline = "top";
    ctx.textAlign = item.who ? "left" : "right";
    ctx.fillText(item.name, x + (item.who ? 0.021 : -0.021) * this.w, y + 0.018 * this.h);
  }

  // A path through (F1, F2) points in Hz.
  trace(ctx, points) {
    ctx.beginPath();
    points.forEach(([f1, f2], k) => (k ? ctx.lineTo(this.x(f2), this.y(f1)) : ctx.moveTo(this.x(f2), this.y(f1))));
  }

  drawVoice(ctx, voice) {
    const who = voice.who || 0;
    for (const [point, age] of voice.trail || []) {
      ctx.fillStyle = rgba(COLORS.voices[who], 0.5 * (1 - age / TRAIL_S));
      marker(ctx, this.x(point[1]), this.y(point[0]), 12, who);
    }
    if (voice.raw) {
      ctx.fillStyle = rgba(COLORS.voices[who], 0.55);
      ctx.strokeStyle = "white";
      ctx.lineWidth = 1.5;
      marker(ctx, this.x(voice.raw[1]), this.y(voice.raw[0]), 12, who, true);
    }
    const aim = voice.aim;
    if (aim && aim.held > 0) {
      const [f1, f2] = aim.center;
      const [rx, ry] = aim.radii.map((r) => r + 0.15);
      ctx.strokeStyle = "white";
      ctx.lineWidth = 9;
      this.trace(ctx, zoneOutline(f1, f2, rx, ry, aim.held, 80));
      ctx.stroke();
    }
    if (voice.point) {
      const color = voice.f3 == null ? COLORS.voices[who] : f3Color(voice.f3, who);
      ctx.globalAlpha = voice.alpha;
      ctx.fillStyle = color;
      ctx.strokeStyle = "white";
      ctx.lineWidth = 3;
      marker(ctx, this.x(voice.point[1]), this.y(voice.point[0]), 30, who, true);
      ctx.globalAlpha = 1;
    }
  }

  drawRecognized(ctx, voice) {
    if (!voice.vowel) return;
    const b = this.box;
    const size = Math.round(84 * (1 + 0.25 * (voice.pulse || 0)));
    ctx.fillStyle = COLORS.highlight;
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.font = `800 24px ${FONT}`;
    ctx.fillText(voice.word, b.right - 16, b.bottom - 14);
    ctx.font = `800 ${size}px ${FONT}`;
    ctx.fillText(`/${voice.vowel}/`, b.right - 16, b.bottom - 44);
  }
}

// Voice 1 is a circle and voice 2 a diamond, so color is never the only cue.
function marker(ctx, x, y, size, who, outline = false) {
  const r = size / 2;
  ctx.beginPath();
  if (who) {
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r, y);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x - r, y);
    ctx.closePath();
  } else {
    ctx.arc(x, y, r, 0, 2 * Math.PI);
  }
  ctx.fill();
  if (outline) ctx.stroke();
}

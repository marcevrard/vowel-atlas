// The live spectrum, as in paulvoice/qt/spectrum_view.py: the thin spectrum,
// the smoothed envelope, and dashed lines at the formants. The server sends
// them in the chosen units, with the axes (vowelatlas/view.py).

import { COLORS, fitCanvas, rgba } from "./chart.js?v=2b3b8049";

const FONT = '"Latin Modern Sans", sans-serif';
const MARGIN = { left: 72, right: 10, top: 10, bottom: 52 };
// Raw amplitudes scale to what the plot shows, and shrink back slowly.
const RAW_HEADROOM = 1.15;
const RAW_SHRINK = 0.97;

export class SpectrumChart {
  constructor(canvas) {
    this.canvas = canvas;
    this.frame = null;
    this.legend = "";
    this.axes = null;
    this.top = 0.01;
  }

  setLegend(legend) {
    this.legend = legend;
  }

  setAxes(axes) {
    this.axes = axes;
    this.top = axes.y.range ? axes.y.range[1] : 0.01;
  }

  setFrame(frame) {
    this.frame = frame;
    if (frame && this.axes && !this.axes.y.range) {
      // Raw amplitudes: scale up at once, and back down slowly.
      const peak = RAW_HEADROOM * Math.max(...frame.spectrum, ...frame.envelope, 1e-4);
      this.top = Math.max(peak, RAW_SHRINK * this.top);
    }
  }

  draw() {
    const { ctx, width, height } = fitCanvas(this.canvas);
    ctx.fillStyle = COLORS.field;
    ctx.fillRect(0, 0, width, height);
    if (!this.axes) return;
    const b = {
      left: MARGIN.left,
      top: MARGIN.top,
      right: width - MARGIN.right,
      bottom: height - MARGIN.bottom,
    };
    const [x0, x1] = this.axes.x.range;
    const [y0, y1] = this.axes.y.range || [0, this.top];
    const x = (v) => b.left + ((v - x0) / (x1 - x0)) * (b.right - b.left);
    const y = (v) => b.top + ((y1 - Math.max(y0, v)) / (y1 - y0)) * (b.bottom - b.top);
    const yTicks = this.axes.y.ticks || niceTicks(y1);
    ctx.strokeStyle = rgba(COLORS.axis, 0.18);
    ctx.fillStyle = COLORS.axis;
    ctx.lineWidth = 1;
    ctx.font = `14px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const [value, label] of this.axes.x.ticks) {
      ctx.beginPath();
      ctx.moveTo(x(value), b.top);
      ctx.lineTo(x(value), b.bottom);
      ctx.stroke();
      ctx.fillText(label, x(value), b.bottom + 6);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const [value, label] of yTicks) {
      ctx.beginPath();
      ctx.moveTo(b.left, y(value));
      ctx.lineTo(b.right, y(value));
      ctx.stroke();
      ctx.fillText(label, b.left - 8, y(value));
    }
    ctx.font = `600 17px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(this.axes.x.name, (b.left + b.right) / 2, height - 6);
    ctx.save();
    ctx.translate(18, (b.top + b.bottom) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textBaseline = "middle";
    ctx.fillText(this.axes.y.name, 0, 0);
    ctx.restore();
    ctx.font = `15px ${FONT}`;
    ctx.textAlign = "right";
    ctx.textBaseline = "top";
    // Below the row of formant labels, which it must not hide.
    ctx.fillText(this.legend, b.right - 12, b.top + 36);
    const frame = this.frame;
    if (!frame) return;
    const curve = (values, color, lineWidth) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.beginPath();
      frame.x.forEach((v, k) => (k ? ctx.lineTo(x(v), y(values[k])) : ctx.moveTo(x(v), y(values[k]))));
      ctx.stroke();
    };
    curve(frame.spectrum, rgba(COLORS.axis, 0.55), 1);
    curve(frame.envelope, COLORS.highlight, 4);
    ctx.setLineDash([8, 6]);
    ctx.font = `800 18px ${FONT}`;
    ctx.textAlign = "center";
    frame.formants.forEach((found, k) => {
      if (!found) return;
      const [position, opacity] = found;
      ctx.globalAlpha = opacity;
      ctx.strokeStyle = COLORS.target;
      ctx.fillStyle = COLORS.target;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x(position), b.top);
      ctx.lineTo(x(position), b.bottom);
      ctx.stroke();
      ctx.fillText(`F${k + 1}`, x(position), b.top + 8);
    });
    ctx.globalAlpha = 1;
    ctx.setLineDash([]);
  }
}

// About five round ticks from 0 to top, for raw amplitudes.
function niceTicks(top) {
  const raw = top / 5;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * power).find((s) => s >= raw);
  const ticks = [];
  for (let v = 0; v <= top + 1e-12; v += step) {
    ticks.push([v, Number(v.toPrecision(3)).toString()]);
  }
  return ticks;
}

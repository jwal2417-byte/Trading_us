import { ghostTrader } from "./analysis";
import { weekdayShort } from "./date";
import { dnaFor } from "./discipline";
import { fmtR } from "./protocol";
import type { Stats } from "./stats";
import { getData } from "./store";

const DISPLAY = '"Bricolage", system-ui, sans-serif';
const BODY = '"Geist", system-ui, sans-serif';
const SERIF = 'italic 400 72px "Instrument", Georgia, serif';

/** A share poster: aurora background, big numbers, you vs. your ghost. */
export async function renderStatsImage(stats: Stats, name: string, dark: boolean): Promise<Blob> {
  await Promise.all([document.fonts.load(`800 80px ${DISPLAY}`), document.fonts.load(`500 28px ${BODY}`), document.fonts.load(SERIF)]).catch(() => {});

  const c = dark
    ? { bg: "#0a0712", card: "rgba(255,255,255,0.07)", line: "rgba(255,255,255,0.12)", ink: "#f7f4fd", muted: "#b3abc4", good: "#2ff0a8", bad: "#ff5d7e", glow: 0.55 }
    : { bg: "#fbf6f0", card: "rgba(255,255,255,0.75)", line: "rgba(46,22,78,0.1)", ink: "#1b1226", muted: "#6a6077", good: "#047857", bad: "#d1134a", glow: 0.45 };

  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const x = canvas.getContext("2d")!;

  const text = (s: string, px: number, py: number, font: string, color: string | CanvasGradient, align: CanvasTextAlign = "left") => {
    x.font = font;
    x.fillStyle = color;
    x.textAlign = align;
    x.fillText(s, px, py);
  };
  const panel = (px: number, py: number, w: number, h: number) => {
    x.beginPath();
    x.roundRect(px, py, w, h, 36);
    x.fillStyle = c.card;
    x.fill();
    x.strokeStyle = c.line;
    x.lineWidth = 2;
    x.stroke();
  };
  const blob = (px: number, py: number, r: number, color: string) => {
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "rgba(0,0,0,0)");
    x.globalAlpha = c.glow;
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
    x.globalAlpha = 1;
  };
  const brand = (x0: number, x1: number) => {
    const g = x.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, "#ffb020");
    g.addColorStop(0.55, "#ff4f8b");
    g.addColorStop(1, "#8b5cf6");
    return g;
  };

  x.fillStyle = c.bg;
  x.fillRect(0, 0, W, H);
  blob(60, 40, 700, "#ff8a1f");
  blob(W, 300, 650, "#7c3aed");
  blob(200, H, 700, "#06b6d4");

  text("R Protocol", 64, 104, `800 46px ${DISPLAY}`, c.ink);
  text(`${name} · ${new Date().toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" })}`, W - 64, 100, `500 28px ${BODY}`, c.muted, "right");

  text("Net result", 64, 190, `600 30px ${BODY}`, c.muted);
  text(fmtR(stats.netR), 58, 340, `800 170px ${DISPLAY}`, brand(64, 640));
  text(dnaFor(getData()).name, W - 64, 320, SERIF, c.ink, "right");

  const tiles: [string, string][] = [
    ["Trades", String(stats.total)],
    ["Win rate", stats.winRate === null ? "–" : `${stats.winRate}%`],
    ["Plan followed", stats.followedPct === null ? "–" : `${stats.followedPct}%`],
    ["On / off plan", `${stats.avgFollowed === null ? "–" : fmtR(stats.avgFollowed)} / ${stats.avgBroke === null ? "–" : fmtR(stats.avgBroke)}`],
  ];
  tiles.forEach(([label, value], i) => {
    const w = 229;
    const px = 64 + i * (w + 12);
    panel(px, 385, w, 150);
    text(label, px + 24, 432, `600 23px ${BODY}`, c.muted);
    text(value, px + 24, 500, `800 ${value.length > 8 ? 28 : 50}px ${DISPLAY}`, c.ink);
  });

  // You vs. ghost
  panel(64, 565, W - 128, 420);
  const ghost = ghostTrader(getData());
  text("You", 100, 620, `800 28px ${DISPLAY}`, "#ff6a5c");
  text("Disciplined ghost", 180, 620, `800 28px ${DISPLAY}`, c.good);
  text(`◆ rule break`, W - 100, 620, `500 22px ${BODY}`, c.muted, "right");
  const you = [0, ...ghost.points.map((p) => p.you)];
  const ghosted = [0, ...ghost.points.map((p) => p.ghost)];
  const min = Math.min(...you, ...ghosted, 0);
  const max = Math.max(...you, ...ghosted, 1);
  const gx = 100;
  const gw = W - 200;
  const gy = 650;
  const gh = 300;
  const X = (i: number) => gx + (you.length === 1 ? 0 : (i / (you.length - 1)) * gw);
  const Y = (v: number) => gy + gh - ((v - min) / (max - min || 1)) * gh;
  const trace = (values: number[]) => {
    x.beginPath();
    values.forEach((v, i) => (i ? x.lineTo(X(i), Y(v)) : x.moveTo(X(i), Y(v))));
  };
  x.lineJoin = "round";
  x.setLineDash([10, 10]);
  x.strokeStyle = c.good;
  x.lineWidth = 4;
  trace(ghosted);
  x.stroke();
  x.setLineDash([]);
  x.strokeStyle = brand(gx, gx + gw);
  x.lineWidth = 7;
  trace(you);
  x.stroke();
  ghost.points.forEach((p, i) => {
    if (!p.broke) return;
    const px = X(i + 1);
    const py = Y(p.you);
    x.fillStyle = c.bad;
    x.beginPath();
    x.moveTo(px, py - 11);
    x.lineTo(px + 11, py);
    x.lineTo(px, py + 11);
    x.lineTo(px - 11, py);
    x.closePath();
    x.fill();
  });

  // 7-day bars
  panel(64, 1015, W - 128, 260);
  text("Last 7 days", 100, 1064, `700 26px ${DISPLAY}`, c.muted);
  const peak = Math.max(1, ...stats.week.map((d) => Math.abs(d.netR)));
  const mid = 1150;
  stats.week.forEach((d, i) => {
    const slot = (W - 200) / 7;
    const cx = 100 + slot * i + slot / 2;
    const h = (Math.abs(d.netR) / peak) * 56;
    if (d.count) {
      x.fillStyle = d.netR > 0 ? c.good : d.netR < 0 ? c.bad : c.muted;
      x.beginPath();
      x.roundRect(cx - 30, d.netR >= 0 ? mid - Math.max(8, h) : mid, 60, Math.max(8, h), 14);
      x.fill();
    }
    text(d.count ? fmtR(d.netR) : "·", cx, 1232, `800 24px ${DISPLAY}`, c.ink, "center");
    text(weekdayShort(d.key), cx, 1260, `500 20px ${BODY}`, c.muted, "center");
  });

  text("Process over outcome.", W / 2, 1322, SERIF.replace("72px", "36px"), c.muted, "center");

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't render image"))), "image/png"));
}

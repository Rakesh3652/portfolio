import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";

const DISPLAY = '"Space Grotesk", system-ui, sans-serif';
const BODY = '"Inter", system-ui, sans-serif';
const MONO = '"JetBrains Mono", ui-monospace, monospace';

/** Web fonts must be ready before we draw them on a canvas. */
export function loadFonts() {
  const wanted = [`700 40px ${DISPLAY}`, `500 20px ${BODY}`, `500 20px ${MONO}`];
  const all = Promise.all(wanted.map((font) => document.fonts.load(font))).catch(() => {});
  const timeout = new Promise((resolve) => setTimeout(resolve, 2500));
  return Promise.race([all, timeout]);
}

function makeTexture(width, height, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d"), width, height);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Draw wrapped text and return the y position after the last line. */
function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 4) {
  const words = String(text).split(/\s+/);
  let line = "";
  let lines = 0;
  for (let i = 0; i < words.length; i++) {
    const next = line ? `${line} ${words[i]}` : words[i];
    if (line && ctx.measureText(next).width > maxWidth) {
      lines += 1;
      if (lines === maxLines) {
        ctx.fillText(`${line}…`, x, y);
        return y + lineHeight;
      }
      ctx.fillText(line, x, y);
      y += lineHeight;
      line = words[i];
    } else {
      line = next;
    }
  }
  ctx.fillText(line, x, y);
  return y + lineHeight;
}

function fitFont(ctx, text, weight, size, family, maxWidth) {
  let current = size;
  do {
    ctx.font = `${weight} ${current}px ${family}`;
    current -= 2;
  } while (ctx.measureText(text).width > maxWidth && current > 18);
}

export function woodTexture() {
  const texture = makeTexture(1024, 1024, (ctx, w, h) => {
    const rows = 8;
    const rowHeight = h / rows;
    const tones = ["#6b4a35", "#63442f", "#73513b", "#5c3f2c", "#694833"];
    for (let r = 0; r < rows; r++) {
      let x = -((r * 317) % 400);
      let i = r * 3;
      while (x < w) {
        const length = 360 + ((i * 97) % 220);
        ctx.fillStyle = tones[i % tones.length];
        ctx.fillRect(x, r * rowHeight, length, rowHeight);
        ctx.strokeStyle = "rgba(30,16,8,0.16)";
        ctx.lineWidth = 2;
        for (let g = 0; g < 5; g++) {
          const gy = r * rowHeight + 14 + g * 24;
          ctx.beginPath();
          ctx.moveTo(x, gy);
          ctx.bezierCurveTo(x + length / 3, gy + 8, x + length / 1.5, gy - 8, x + length, gy);
          ctx.stroke();
        }
        ctx.fillStyle = "rgba(18,9,4,0.6)";
        ctx.fillRect(x, r * rowHeight, 3, rowHeight);
        x += length;
        i += 1;
      }
      ctx.fillStyle = "rgba(18,9,4,0.6)";
      ctx.fillRect(0, r * rowHeight, w, 3);
    }
  });
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  return texture;
}

export function signTexture(text, color) {
  return makeTexture(1024, 192, (ctx, w, h) => {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    fitFont(ctx, text, 700, 120, DISPLAY, w - 100);
    ctx.shadowColor = color;
    ctx.shadowBlur = 34;
    ctx.fillStyle = color;
    ctx.fillText(text, w / 2, h / 2);
    ctx.shadowBlur = 10;
    ctx.fillStyle = "#ffffff";
    ctx.fillText(text, w / 2, h / 2);
  });
}

export function nameTexture(name, headline) {
  return makeTexture(2048, 512, (ctx, w) => {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    fitFont(ctx, name, 700, 230, DISPLAY, w - 160);
    ctx.shadowColor = "#22d3ee";
    ctx.shadowBlur = 40;
    ctx.fillStyle = "#e6fbff";
    ctx.fillText(name, w / 2, 190);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#c9bcff";
    fitFont(ctx, headline, 500, 84, BODY, w - 200);
    ctx.fillText(headline, w / 2, 390);
  });
}

export function projectTexture(project, index, accent) {
  return makeTexture(1024, 680, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, "#101a36");
    bg.addColorStop(1, "#080d1d");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, w, 14);

    ctx.globalAlpha = 0.12;
    ctx.font = `700 420px ${DISPLAY}`;
    ctx.textAlign = "right";
    ctx.fillText(String(index + 1), w - 30, h - 40);
    ctx.globalAlpha = 1;
    ctx.textAlign = "left";

    if (project.status) {
      ctx.font = `700 36px ${BODY}`;
      const width = ctx.measureText(project.status).width + 48;
      ctx.fillStyle = "#ffb454";
      ctx.beginPath();
      ctx.roundRect(w - width - 40, 40, width, 60, 30);
      ctx.fill();
      ctx.fillStyle = "#1c1206";
      ctx.fillText(project.status, w - width - 16, 83);
    }

    ctx.fillStyle = "#ffffff";
    fitFont(ctx, project.name, 700, 104, DISPLAY, project.status ? w - 400 : w - 120);
    ctx.fillText(project.name, 60, 160);

    ctx.fillStyle = "#c3cde2";
    ctx.font = `500 44px ${BODY}`;
    wrapText(ctx, project.summary, 60, 250, w - 120, 60, 4);

    ctx.font = `500 34px ${MONO}`;
    let x = 60;
    for (const tech of project.tech.slice(0, 4)) {
      const width = ctx.measureText(tech).width + 44;
      if (x + width > w - 50) break;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(x, h - 118, width, 62, 31);
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.fillText(tech, x + 22, h - 76);
      x += width + 18;
    }
  });
}

export function plaqueTexture({ when, title, place }, accent) {
  return makeTexture(720, 560, (ctx, w, h) => {
    ctx.fillStyle = "#f3ead8";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 18, h);
    ctx.fillStyle = "#6a5b45";
    ctx.font = `500 38px ${MONO}`;
    ctx.fillText(when, 60, 90);
    ctx.fillStyle = "#1c1a24";
    ctx.font = `700 60px ${DISPLAY}`;
    const y = wrapText(ctx, title, 60, 185, w - 110, 68, 4);
    ctx.fillStyle = "#5b4ab0";
    ctx.font = `500 42px ${BODY}`;
    wrapText(ctx, place, 60, y + 22, w - 110, 52, 2);
  });
}

export function certificateTexture(name, issuer) {
  return makeTexture(512, 360, (ctx, w, h) => {
    ctx.fillStyle = "#fbf6ea";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#c79a3b";
    ctx.lineWidth = 8;
    ctx.strokeRect(20, 20, w - 40, h - 40);
    ctx.textAlign = "center";
    ctx.fillStyle = "#1c1a24";
    ctx.font = `700 42px ${DISPLAY}`;
    const y = wrapText(ctx, name, w / 2, 130, w - 90, 50, 3);
    ctx.fillStyle = "#7a6a4d";
    ctx.font = `500 32px ${BODY}`;
    ctx.fillText(issuer, w / 2, y + 24);
  });
}

export function labelTexture(text, accent) {
  return makeTexture(512, 96, (ctx, w, h) => {
    ctx.fillStyle = "#0b1020";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = accent;
    ctx.fillRect(0, h - 8, w, 8);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    fitFont(ctx, text, 700, 52, DISPLAY, w - 40);
    ctx.fillText(text, w / 2, h / 2 - 2);
  });
}

export function leetcodeTexture(stats) {
  return makeTexture(1024, 640, (ctx, w, h) => {
    ctx.fillStyle = "#0a1022";
    ctx.fillRect(0, 0, w, h);
    const solved = stats?.solved ?? {};
    const parts = [
      ["Easy", solved.easy ?? 0, "#22d3ee"],
      ["Medium", solved.medium ?? 0, "#a78bfa"],
      ["Hard", solved.hard ?? 0, "#ffb454"],
    ];
    const total = solved.all ?? 0;
    let angle = -Math.PI / 2;
    ctx.lineWidth = 58;
    for (const [, count, color] of parts) {
      const sweep = total ? (count / total) * Math.PI * 2 : 0;
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.arc(290, 340, 180, angle, angle + sweep);
      ctx.stroke();
      angle += sweep;
    }
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffffff";
    ctx.font = `700 120px ${DISPLAY}`;
    ctx.fillText(total ? String(total) : "…", 290, 370);
    ctx.font = `500 38px ${BODY}`;
    ctx.fillText("solved", 290, 425);
    ctx.textAlign = "left";
    ctx.font = `700 64px ${DISPLAY}`;
    ctx.fillText("LeetCode", 570, 170);
    parts.forEach(([label, count, color], i) => {
      ctx.fillStyle = color;
      ctx.fillRect(570, 240 + i * 100, 34, 34);
      ctx.fillStyle = "#ffffff";
      ctx.font = `500 48px ${BODY}`;
      ctx.fillText(`${label}  ${count}`, 626, 274 + i * 100);
    });
  });
}

export function contactTexture() {
  return makeTexture(1024, 560, (ctx, w, h) => {
    ctx.fillStyle = "#f3ead8";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#c8322b";
    ctx.fillRect(0, 0, w, 22);
    ctx.fillStyle = "#1c1a24";
    ctx.font = `700 100px ${DISPLAY}`;
    ctx.fillText("Let's build", 70, 185);
    ctx.fillText("something.", 70, 295);
    ctx.font = `500 46px ${BODY}`;
    ctx.fillStyle = "#5c4f3c";
    ctx.fillText("Email · LinkedIn · GitHub", 70, 420);
  });
}

/** Night skyline seen through the window. */
export function skylineTexture() {
  return makeTexture(1024, 512, (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#0b1238");
    sky.addColorStop(0.65, "#3b2a6b");
    sky.addColorStop(1, "#d9785a");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#fff3cf";
    ctx.beginPath();
    ctx.arc(780, 110, 38, 0, Math.PI * 2);
    ctx.fill();
    let x = 0;
    let i = 0;
    while (x < w) {
      const width = 46 + ((i * 37) % 60);
      const height = 120 + ((i * 83) % 230);
      ctx.fillStyle = i % 2 ? "#111737" : "#182049";
      ctx.fillRect(x, h - height, width, height);
      for (let wy = h - height + 14; wy < h - 10; wy += 22) {
        for (let wx = x + 9; wx < x + width - 10; wx += 16) {
          if ((wx * 7 + wy * 13 + i) % 5 < 2) {
            ctx.fillStyle = "#ffcf7a";
            ctx.fillRect(wx, wy, 7, 10);
          }
        }
      }
      x += width + 4;
      i += 1;
    }
  });
}

export function rugTexture(inner, outer) {
  return makeTexture(512, 512, (ctx, w) => {
    const c = w / 2;
    const rings = [[1, outer], [0.9, inner], [0.82, outer], [0.79, inner], [0.5, outer], [0.47, inner]];
    for (const [r, color] of rings) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(c, c, c * r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

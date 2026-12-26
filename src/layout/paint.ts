import { OffscreenCanvas } from "nsh";
import type { CanvasRenderingContext2D } from "nsh";
import { paper } from "./document";
import type { ImageItem, Page } from "./document";
import { baselineOf } from "./measure";
import type { Measurer } from "./measure";
import { coverIn } from "./picture";

export const EXPORT_SCALE = 2;

export function roundedPath(cx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number): void {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  cx.beginPath();
  cx.moveTo(x + r, y);
  cx.arcTo(x + width, y, x + width, y + height, r);
  cx.arcTo(x + width, y + height, x, y + height, r);
  cx.arcTo(x, y + height, x, y, r);
  cx.arcTo(x, y, x + width, y, r);
  cx.closePath();
}

function drawPicture(cx: CanvasRenderingContext2D, item: ImageItem): void {
  const piece = coverIn(item.src, item.width, item.height);
  if (piece) cx.drawImage(item.src, piece.x, piece.y, piece.width, piece.height, item.x, item.y, item.width, item.height);
  else cx.drawImage(item.src, item.x, item.y, item.width, item.height);
}

export function paintPage(page: Page, cx: CanvasRenderingContext2D, measurer: Measurer): void {
  cx.fillStyle = paper.white;
  cx.fillRect(0, 0, page.width, page.height);
  for (const item of page.items) {
    switch (item.kind) {
      case "fill":
      case "rule":
        cx.fillStyle = item.color;
        if (item.radius > 0) {
          roundedPath(cx, item.x, item.y, item.width, item.height, item.radius);
          cx.fill();
        } else {
          cx.fillRect(item.x, item.y, item.width, item.height);
        }
        break;
      case "image":
        if (item.radius > 0) {
          roundedPath(cx, item.x, item.y, item.width, item.height, item.radius);
          cx.save();
          cx.clip();
          drawPicture(cx, item);
          cx.restore();
        } else {
          drawPicture(cx, item);
        }
        break;
      case "text": {
        cx.fillStyle = item.color;
        cx.font = `${item.face.italic ? "italic " : ""}${item.face.weight} ${item.face.size}px ${item.face.family}`;
        cx.textAlign = "left";
        cx.textBaseline = "alphabetic";
        const y = baselineOf(measurer, item.face, item.y, item.height);
        const tracking = item.face.tracking ?? 0;
        if (tracking) {
          let x = item.x;
          for (const char of item.text) {
            cx.fillText(char, x, y);
            x += measurer.width(char, { ...item.face, tracking: 0 }) + tracking;
          }
        } else {
          cx.fillText(item.text, item.x, y);
        }
        if (item.underline) {
          cx.fillRect(item.x, y + 0.8, item.width, Math.max(0.5, item.face.size / 14));
        }
        break;
      }
    }
  }
}

export async function pageToPng(page: Page, measurer: Measurer, scale = EXPORT_SCALE): Promise<Blob> {
  const canvas = new OffscreenCanvas(page.width, page.height);
  paintPage(page, canvas.getContext("2d"), measurer);
  return canvas.convertToBlob({ type: "image/png", scale });
}

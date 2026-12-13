// Runs drawing-host test cases that require a real canvas or browser layout:
// raster PNG exports, canvas portrait resizing, font settling and web list
// indentation.
import { OffscreenCanvas, Storage, Text, View, mount, platform, signal } from "nsh";
import "../ui/fonts";
import { plainRich } from "../domain/rich";
import type { RichText } from "../domain/rich";
import { createResume } from "../domain/resume";
import { RichTextField } from "../editor/RichTextField";
import { installTranslations } from "../i18n";
import type { Face } from "../layout/document";
import { Measurer, fontVersion, measurer, settleFonts } from "../layout/measure";
import { makeExport } from "../platform/exports";
import type { MadeFile } from "../platform/files";
import { decodePng } from "../platform/png";
import { photoFrom } from "../platform/portrait";

const SAMPLE_TEXT = "Il1 Wwm 1089 AW Mail";
const SAMPLE_FACE: Face = { family: "Inter, sans-serif", size: 40, weight: 700 };

// Prime the shared measurer cache before web fonts finish loading so
// `load-font` verifies that `settleFonts()` clears any fallback measurement.
measurer.width(SAMPLE_TEXT, SAMPLE_FACE);

/** What the actual PNG bytes contain at the very top of the blank margin. */
function inspectPng(file: MadeFile) {
  const { width, height, rgba } = decodePng(file.bytes, 0.001);
  return { name: file.name, type: file.type, width, height, corner: Array.from(rgba.subarray(0, 4)) };
}

/** Reads width and height from a PNG or JPEG data URL's decoded bytes. */
function imageSize(url: string): { width: number; height: number } | null {
  const bytes = Uint8Array.from(atob(url.slice(url.indexOf(",") + 1)), (char) => char.charCodeAt(0));
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return bytes.length >= 24 ? { width: view.getUint32(16), height: view.getUint32(20) } : null;
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  for (let at = 2; at + 9 < bytes.length; ) {
    if (bytes[at] !== 0xff) return null;
    const marker = bytes[at + 1];
    if (marker === 0xff) at += 1;
    else if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) at += 2;
    else {
      const frame = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      if (frame) return { height: view.getUint16(at + 5), width: view.getUint16(at + 7) };
      at += 2 + view.getUint16(at + 2);
    }
  }
  return null;
}

const NESTED_POINTS: RichText = [
  { runs: [{ text: "MMMMMMMM" }], list: "bullet", level: 0 },
  { runs: [{ text: "MMMMMMMM" }], list: "bullet", level: 1 },
];

function CanvasCases() {
  installTranslations();
  const status = signal("Ready");
  const portraitSize = signal("");
  const showPoints = signal(false);

  const runPng = async () => {
    try {
      const resume = createResume({ name: "PNG fixture", template: "classic" });
      resume.basics.name = "Sam Taylor";
      const single = (await makeExport(resume, "png")).map(inspectPng);
      resume.skills = plainRich(Array.from({ length: 60 }, (_, index) => `Skill ${index + 1}`).join("\n"));
      const multiple = (await makeExport(resume, "png")).map(inspectPng);
      await Storage.setItem("png-export-result", JSON.stringify({ single, multiple }));
      status.set("Done");
    } catch (error) {
      status.set(String(error));
    }
  };

  const runPdfPicture = async () => {
    try {
      const resume = createResume({ name: "PDF picture fixture", template: "classic" });
      // U+2794 is in none of the app's fonts: the PDF draws it as a picture.
      resume.summary = [{ runs: [{ text: "A ➔ B" }] }];
      const [file] = await makeExport(resume, "pdf");
      const header = String.fromCharCode(...file.bytes.subarray(0, 8));
      await Storage.setItem("pdf-picture-result", JSON.stringify({ header, length: file.bytes.length }));
      status.set("Done");
    } catch (error) {
      await Storage.setItem("pdf-picture-result", JSON.stringify({ error: String(error) }));
      status.set(String(error));
    }
  };

  const runPortrait = async () => {
    try {
      // Larger than 2× the 320px target side so `photoFrom` always takes the
      // canvas-redrawn image rather than the source bytes.
      const board = new OffscreenCanvas(800, 600);
      const cx = board.getContext("2d");
      cx.fillStyle = "#336699";
      cx.fillRect(0, 0, 800, 600);
      const blob = await board.convertToBlob({ type: "image/png", scale: 1 });
      const url = await photoFrom({ kind: "png", bytes: new Uint8Array(await blob.arrayBuffer()) });
      const size = url ? imageSize(url) : null;
      portraitSize.set(size ? `${size.width}×${size.height}` : "none");
    } catch (error) {
      portraitSize.set(String(error));
    }
  };

  const runFont = async () => {
    try {
      measurer.width(SAMPLE_TEXT, SAMPLE_FACE);
      const version = fontVersion();
      const ready = await settleFonts();
      const nextVersion = fontVersion();
      const after = measurer.width(SAMPLE_TEXT, SAMPLE_FACE);
      const fresh = new Measurer().width(SAMPLE_TEXT, SAMPLE_FACE);
      await Storage.setItem("font-result", JSON.stringify({ ready, after, fresh, version, nextVersion }));
    } catch (error) {
      status.set(String(error));
    }
  };

  return (
    <View class="flex-1 flex-col gap-1 bg-background p-2 text-foreground" testID="canvas-cases">
      <View class="flex-row flex-wrap items-center gap-2">
        <View onPress={() => void runPng()} testID="make-png"><Text>Export</Text></View>
        <View onPress={() => void runPdfPicture()} testID="make-pdf-picture"><Text>PDF picture</Text></View>
        <View onPress={() => void runPortrait()} testID="resize-portrait"><Text>Portrait</Text></View>
        <View onPress={() => void runFont()} testID="load-font"><Text>Font</Text></View>
        <View onPress={() => showPoints.set(true)} testID="show-points"><Text>Points</Text></View>
      </View>
      <View class="flex-row gap-2">
        <Text>{platform.os}</Text>
        <Text>{status()}</Text>
        <Text>{portraitSize()}</Text>
      </View>
      <If when={showPoints()}>
        <View class="bg-surface">
          <RichTextField
            value={() => NESTED_POINTS}
            onChange={() => {}}
            points
            minHeight={60}
            accessibilityLabel="points"
            history={{ undo: () => false, redo: () => false, canUndo: () => false, canRedo: () => false }}
            testID="points"
          />
        </View>
      </If>
    </View>
  );
}

mount(CanvasCases);

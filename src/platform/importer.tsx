// How a resume comes in from other tools: a text PDF, a Word file, a
// Markdown or plain text file, or a backup this app wrote. What is read
// becomes a new resume, opened in the editor to be looked over; nothing
// already there changes. A PDF's or a Word file's portrait comes with it,
// as the resume's photo.
import { Picker, Text, View, effect, signal } from "nsh";
import type { PickedFile } from "nsh";
import { DataError, coerceResume, parseBackup } from "../domain/backup";
import { fileStem, uid } from "../domain/resume";
import type { Resume } from "../domain/resume";
import { addResume, uniqueName } from "../store/library";
import { openResume } from "../store/session";
import { closeImport, importOpen } from "../shell/overlays";
import { Button } from "../ui/button";
import { Dialog } from "../ui/dialog";
import { Icon } from "../ui/icon";
import { Spinner } from "../ui/misc";
import { toast } from "../ui/toast";
import { tx } from "../i18n";
import type { MessageKey } from "../i18n";
import { assertReadable, parseMarkdown } from "./markdown";
import { docxToMarkdown, meritInPdf, pdfToMarkdown } from "./office";
import { portraitIn } from "./portrait";

/** The largest file read: twenty megabytes, many times any resume. */
const LIMIT = 20 * 1024 * 1024;

/** What is said for each way a file can fail to be a resume. */
const problems: Record<DataError["problem"], { title: MessageKey; body: MessageKey }> = {
  unsupported: { title: "import.unsupportedTitle", body: "import.unsupportedBody" },
  scanned: { title: "import.scannedTitle", body: "import.scannedBody" },
  corrupt: { title: "import.corruptTitle", body: "import.corruptBody" },
  docx: { title: "import.unsupportedTitle", body: "import.docxUnsupportedBody" },
  tooLarge: { title: "import.unsupportedTitle", body: "import.tooLarge" },
};

/** The kinds of file that are read, as the picker offers them. */
const kinds = ["PDF", "DOCX", "MD / TXT", "JSON"];

/** Reads a picked file into a new resume, its portrait with it where the file shows one. */
export async function importDocument(file: PickedFile): Promise<Resume> {
  if (file.status !== "read" || !file.file) throw new DataError("tooLarge", file.name);
  const bytes = new Uint8Array(await file.file.arrayBuffer());
  const resume = importBytes(file.name, bytes);
  // A photo is drawn and read back to be kept small, which takes a moment: it comes after what the file says.
  resume.basics.avatar = (await portraitIn(file.name, bytes)) ?? resume.basics.avatar;
  return resume;
}

/**
 * The resume in a file's bytes, as its name says the file is written.
 * Throws a `DataError` saying what is wrong with the file when it is not
 * one a resume can be read from. The words only: a portrait needs a canvas,
 * so `importDocument` brings it in.
 */
export function importBytes(name: string, bytes: Uint8Array): Resume {
  const extension = name.toLowerCase().split(".").pop() ?? "";
  const text = () => readText(bytes);
  if (extension === "json") {
    const restored = parseBackup(text());
    // A backup brings a resume back as a new one: its own id, its own times, a name nothing else has —
    // so importing what was exported from here never twins a resume already in the library.
    const now = Date.now();
    restored.id = uid();
    restored.createdAt = now;
    restored.updatedAt = now;
    restored.name = uniqueName(restored.name);
    return restored;
  }
  let resume: Resume | null;
  if (extension === "pdf") resume = fromMarkdown(pdfToMarkdown(bytes), name, meritInPdf(bytes));
  else if (extension === "docx") resume = fromMarkdown(docxToMarkdown(bytes), name);
  else if (extension === "md" || extension === "markdown" || extension === "txt") resume = fromMarkdown(text(), name);
  else throw new DataError("unsupported", extension);
  return resume;
}

/**
 * A resume from Markdown, named for its file unless the file's name says nothing.
 * `beside` is what the file says of itself beside its words — the app's own PDF's
 * envelope (D32), the template, the style and the sections' shape its pages cannot
 * carry. The words stay the words'; a field the envelope does not say falls back to
 * what the words say.
 */
function fromMarkdown(source: string, fileName: string, beside?: unknown): Resume {
  const content = parseMarkdown(source);
  assertReadable(content);
  const resume = coerceResume(withEnvelope(content, beside));
  if (!resume) throw new DataError("corrupt", "no resume in the text");
  const stem = fileStem(fileName.replace(/\.[^.]*$/, ""));
  const person = resume.basics.name.trim();
  // The file is named for what it is; the resume is named for who it is about, when the file says only "resume".
  resume.name = uniqueName(person && GENERIC_NAME.test(stem) ? person : stem);
  return resume;
}

/** The words of a file, with what its envelope says beside them. The envelope's fields are taken where it names them, so a foreign or broken one costs nothing. */
function withEnvelope(content: unknown, envelope: unknown): unknown {
  if (content === null || typeof content !== "object" || envelope === null || typeof envelope !== "object") return content;
  const said = envelope as Record<string, unknown>;
  const from = content as Record<string, unknown>;
  const basics = typeof from.basics === "object" && from.basics !== null ? (from.basics as Record<string, unknown>) : {};
  return { ...from, template: said.template, style: said.style, sectionOrder: said.sectionOrder, hidden: said.hidden, basics: { ...basics, showAvatar: said.showAvatar } };
}

/** A file's name that says what it holds, not whose it is: `resume.pdf`, `简历.docx`, `document.md`. */
const GENERIC_NAME = /^(?:resume|cv|curriculum\s*vitae|简历|个人简历|我的简历|untitled|document|未命名|新建(?:简历|文档)?|\d+)\s*(?:[（(]\d+[)）])?$/i;

/** UTF-16 text after its mark, a character from each pair of bytes: the least significant one first, or last. */
function utf16(bytes: Uint8Array, little: boolean): string {
  const units: number[] = [];
  for (let at = 2; at + 1 < bytes.length; at += 2) units.push(little ? bytes[at] | (bytes[at + 1] << 8) : (bytes[at] << 8) | bytes[at + 1]);
  const parts: string[] = [];
  // A call takes so many arguments, and no more.
  for (let at = 0; at < units.length; at += 0x4000) parts.push(String.fromCharCode(...units.slice(at, at + 0x4000)));
  return parts.join("");
}

/** A file as text: UTF-8, as Markdown and backups are written; UTF-16 where its mark says so, as Windows writes it; a Chinese file in an older encoding as that. */
function readText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return utf16(bytes, true);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return utf16(bytes, false);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    try {
      return new TextDecoder("gb18030").decode(bytes);
    } catch {
      return new TextDecoder("utf-8").decode(bytes);
    }
  }
}

export function ImportDialog() {
  const busy = signal(false);
  const problem = signal<DataError | null>(null);
  // Each time it opens it starts over: what went wrong with the last file is not said of the next.
  effect(() => {
    if (importOpen()) problem.set(null);
  });

  const close = (open: boolean) => {
    if (!open && busy() === false) closeImport();
  };

  const pick = async () => {
    if (busy()) return;
    busy.set(true);
    try {
      const [file] = await Picker.pickFiles({ filters: [{ name: tx("import.files"), extensions: ["pdf", "docx", "md", "markdown", "txt", "json"] }], maxSize: LIMIT });
      if (!file) return;
      const resume = await importDocument(file);
      addResume(resume);
      closeImport();
      openResume(resume.id);
      toast({ title: tx("import.doneTitle"), detail: tx("import.doneBody"), tone: "success" });
    } catch (error) {
      problem.set(error instanceof DataError ? error : new DataError("corrupt"));
    } finally {
      busy.set(false);
    }
  };

  const failed = () => problem();
  return (
    <Dialog
      open={importOpen()}
      onOpenChange={close}
      title={tx("import.title")}
      description={tx("import.description")}
      width={440}
      testID="import-dialog"
      footer={
        failed() ? (
          <>
            <Button variant="secondary" onPress={() => closeImport()} testID="import-failed-cancel">
              {tx("common.cancel")}
            </Button>
            <Button variant="primary" onPress={() => void pick()} testID="import-again">
              {tx("import.pickAnother")}
            </Button>
          </>
        ) : (
          <Button variant="secondary" onPress={() => closeImport()} disabled={busy()} testID="import-cancel">
            {tx("common.cancel")}
          </Button>
        )
      }
    >
      {failed() ? (
        <View class="flex-col items-center gap-2 py-2 text-center" testID="import-failed">
          <View class="size-10 items-center justify-center rounded-full bg-destructive/10">
            <Icon name="circle-alert" size={20} class="tint-destructive" />
          </View>
          <Text class="text-[14px] font-semibold text-foreground">{tx(problems[failed()!.problem].title)}</Text>
          <Text class="max-w-[320px] text-[12.5px] leading-5 text-muted-foreground">{tx(problems[failed()!.problem].body)}</Text>
        </View>
      ) : (
        <View class="flex-col items-center gap-3 rounded-xl border border-dashed border-input bg-well/50 px-6 py-7" testID="import-drop">
          <View class="size-12 items-center justify-center rounded-full bg-well">
            <Icon name="file-up" size={22} class="tint-muted-foreground" />
          </View>
          {busy() ? (
            <View class="h-8 flex-row items-center">
              <Spinner label={tx("import.parsing")} />
            </View>
          ) : (
            <Button variant="primary" size="md" icon="folder-open" onPress={() => void pick()} testID="import-pick">
              {tx("import.pick")}
            </Button>
          )}
          <View class="flex-row flex-wrap items-center justify-center gap-1.5">
            {kinds.map((kind) => (
              <View class="rounded-full border border-border px-2 py-0.5">
                <Text class="text-[11px] font-medium text-muted-foreground">{kind}</Text>
              </View>
            ))}
          </View>
        </View>
      )}
    </Dialog>
  );
}

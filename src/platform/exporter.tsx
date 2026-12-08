// How a resume leaves the app: as a PDF to send, as pictures, as text, or
// as a backup to come back by. Each is made from the pages the preview
// shows, so what goes out is what was on screen.
import { Button as BaseButton } from "nsh/base";
import { Clipboard, Text, View, effect, signal } from "nsh";
import { Button, IconButton } from "../ui/button";
import { Dialog } from "../ui/dialog";
import { Icon } from "../ui/icon";
import type { IconName } from "../ui/icon";
import { Spinner } from "../ui/misc";
import { toast } from "../ui/toast";
import { feedback } from "../ui/motion";
import { tx } from "../i18n";
import type { MessageKey } from "../i18n";
import { findResume } from "../store/library";
import { closeExport, exportRequest } from "../shell/overlays";
import { canWriteFiles, deliver } from "./files";
import { canShare, offer } from "./share";
import type { MadeFile } from "./files";
import { saveWithPanel, nameOfPath } from "./savePanel";
import { exportFormats, makeExport } from "./exports";
import type { ExportFormat } from "./exports";
import { fileStem } from "../domain/resume";
import { zipFiles } from "./zip";

interface Look {
  icon: IconName;
  label: MessageKey;
  description: MessageKey;
  /** Text through and through: it can be copied to the clipboard instead of saved. */
  copy?: boolean;
}

const looks: Record<ExportFormat, Look> = {
  pdf: { icon: "file-text", label: "export.pdf", description: "export.pdfDescription" },
  png: { icon: "image", label: "export.png", description: "export.pngDescription" },
  markdown: { icon: "align-left", label: "export.markdown", description: "export.markdownDescription", copy: true },
  json: { icon: "braces", label: "export.json", description: "export.jsonDescription", copy: true },
};

export function ExportDialog() {
  const resume = () => findResume(exportRequest() ?? "");
  const busy = signal<ExportFormat | null>(null);
  const failed = signal(false);
  const last = signal<ExportFormat | null>(null);
  // Each time it opens it starts over: a way out that failed last time is offered again as the others.
  effect(() => {
    if (resume() !== undefined) failed.set(false);
  });

  const close = () => {
    // While a file is being made the dialog stays: its result is what is told next.
    if (busy() === null) closeExport();
  };

  const run = async (format: ExportFormat) => {
    const current = resume();
    if (!current || busy() !== null) return;
    busy.set(format);
    last.set(format);
    try {
      const given = await give(await makeExport(current, format), fileStem(current.name));
      closeExport();
      // A cancelled save panel wrote nothing: nothing to tell.
      if (given.how === "cancelled") return;
      const body = given.how === "downloaded" ? "export.downloadedBody" : given.how === "panel" ? "export.savedBody" : "export.doneBody";
      const share = given.how === "exports" && canShare();
      toast({
        title: tx("export.doneTitle"),
        detail: tx(body, { names: given.names }),
        tone: "success",
        actionLabel: share ? tx("export.share") : undefined,
        onAction: share ? () => void offer(given.paths, current.name) : undefined,
      });
      // Where there was no save panel, the file is in the app's Exports folder; the system's sheet is where it goes on from there.
      if (given.how === "exports") await offer(given.paths, current.name);
    } catch {
      failed.set(true);
    } finally {
      busy.set(null);
    }
  };

  const copy = async (format: "markdown" | "json") => {
    const current = resume();
    if (!current || busy() !== null) return;
    try {
      const [file] = await makeExport(current, format);
      await Clipboard.writeText(new TextDecoder().decode(file.bytes));
      closeExport();
      toast({ title: tx("export.copied"), tone: "success" });
    } catch {
      failed.set(true);
    }
  };

  return (
    <Dialog
      open={resume() !== undefined}
      onOpenChange={close}
      title={tx("export.title")}
      description={resume()?.name}
      width={440}
      testID="export-dialog"
      footer={
        failed() ? (
          <>
            <Button variant="secondary" onPress={close} testID="export-failed-close">
              {tx("common.close")}
            </Button>
            <Button
              variant="primary"
              onPress={() => {
                failed.set(false);
                if (last()) void run(last()!);
              }}
              testID="export-retry"
            >
              {tx("common.retry")}
            </Button>
          </>
        ) : busy() !== null ? (
          <View class="flex-1 flex-row items-center">
            <Spinner label={tx("export.preparing")} />
          </View>
        ) : (
          <Button variant="secondary" onPress={close} testID="export-close">
            {tx("common.close")}
          </Button>
        )
      }
    >
      {failed() ? (
        <View class="flex-col items-center gap-2 py-3 text-center" testID="export-failed">
          <View class="size-10 items-center justify-center rounded-full bg-destructive/10">
            <Icon name="circle-alert" size={20} class="tint-destructive" />
          </View>
          <Text class="text-[14px] font-semibold text-foreground">{tx("export.failedTitle")}</Text>
          <Text class="max-w-[320px] text-[12.5px] leading-5 text-muted-foreground">{tx("export.failedBody")}</Text>
        </View>
      ) : (
        <View class="flex-col gap-0.5 rounded-lg bg-well p-1">
          {exportFormats.map((format) => {
            const look = looks[format];
            const working = busy() !== null;
            return (
              <View class="flex-row items-center rounded-md" testID={`export-row-${format}`}>
                <BaseButton
                  class={`group min-w-0 flex-1 flex-row items-center gap-3 rounded-md px-2.5 py-2 text-left ${feedback} hover:bg-surface focus-visible:bg-surface active:bg-surface ${working ? "pointer-events-none opacity-60" : ""}`}
                  onPress={() => void run(format)}
                  accessibilityLabel={`${tx(look.label)}: ${tx(look.description)}`}
                  testID={`export-${format}`}
                >
                  <View class="size-8 shrink-0 items-center justify-center rounded-md bg-accent group-hover:bg-well">
                    <Icon name={look.icon} size={16} class="tint-foreground" />
                  </View>
                  <View class="min-w-0 flex-1 flex-col gap-0.5">
                    <Text class="text-[13px] font-medium leading-4 text-foreground">{tx(look.label)}</Text>
                    <Text class="text-[12px] leading-4 text-muted-foreground">{tx(look.description)}</Text>
                  </View>
                  {busy() === format ? (
                    <View class="w-5 items-center justify-center" accessibilityLabel={tx("export.preparing")}>
                      <Spinner size={15} />
                    </View>
                  ) : (
                    <Icon name="chevron-right" size={15} class="tint-faint-foreground group-hover:tint-muted-foreground" />
                  )}
                </BaseButton>
                {look.copy ? (
                  <IconButton
                    icon="copy"
                    label={tx("common.copy")}
                    iconSize={14}
                    box={28}
                    class={working ? "mr-1 opacity-40" : "mr-1"}
                    disabled={working}
                    onPress={() => void copy(format as "markdown" | "json")}
                    testID={`export-copy-${format}`}
                  />
                ) : null}
              </View>
            );
          })}
        </View>
      )}
    </Dialog>
  );
}

/** How the files went: where the user chose, in the app's folder where there is no save panel, or to the browser. */
type Delivery = "panel" | "exports" | "downloaded" | "cancelled";

/** Hands the files to the user: to the system's save panel on the desktops, to the browser on the web as one when there are several, to the app's Exports folder where there is no save panel. Says how they went, and by what names, which the folder or the user may have changed. */
async function give(files: MadeFile[], stem: string): Promise<{ how: Delivery; paths: string[]; names: string }> {
  if (!canWriteFiles()) {
    const out = files.length > 1 ? [zipFiles(files, `${stem}.zip`)] : files;
    const given = await deliver(out);
    return {
      how: "downloaded",
      paths: given.flatMap((file) => (file.path ? [file.path] : [])),
      names: given.map((file) => file.name).join(", "),
    };
  }
  try {
    const saved = await saveWithPanel(files, tx("export.saveTitle"), tx("export.saveButton"));
    if (saved.cancelled) return { how: "cancelled", paths: [], names: "" };
    return { how: "panel", paths: saved.paths, names: saved.paths.map(nameOfPath).join(", ") };
  } catch {
    // A platform without the dialog (or one that could not show it) keeps the app's own folder as the way out.
    const given = await deliver(files);
    return {
      how: "exports",
      paths: given.flatMap((file) => (file.path ? [file.path] : [])),
      names: given.map((file) => file.name).join(", "),
    };
  }
}

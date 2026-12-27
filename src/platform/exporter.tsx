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
import { defaultDestination, deliver } from "./files";
import { canShare, offer } from "./share";
import type { Destination, MadeFile } from "./files";
import { saveWithPanel, nameOfPath } from "./savePanel";
import { exportFormats, makeExport } from "./exports";
import type { ExportFormat } from "./exports";
import { fileStem } from "../domain/resume";
import { zipFiles } from "./zip";

interface Look {
  icon: IconName;
  label: MessageKey;
  description: MessageKey;
  copy?: boolean;
}

const looks: Record<ExportFormat, Look> = {
  pdf: { icon: "file-text", label: "export.pdf", description: "export.pdfDescription" },
  png: { icon: "image", label: "export.png", description: "export.pngDescription" },
  markdown: { icon: "align-left", label: "export.markdown", description: "export.markdownDescription", copy: true },
  json: { icon: "braces", label: "export.json", description: "export.jsonDescription", copy: true },
};

export function ExportDialog(props: { destination?: Destination }) {
  const resume = () => findResume(exportRequest() ?? "");
  const busy = signal<ExportFormat | null>(null);
  const failed = signal<{ format: ExportFormat; copy: boolean } | null>(null);
  effect(() => {
    if (exportRequest() === null) failed.set(null);
  });

  const close = () => {
    if (busy() === null) closeExport();
  };

  const run = async (format: ExportFormat, copy = false) => {
    const current = resume();
    if (!current || busy() !== null) return;
    busy.set(format);
    failed.set(null);
    try {
      const files = await makeExport(current, format);
      if (copy) {
        const result = await Clipboard.writeText(new TextDecoder().decode(files[0].bytes));
        if (result === "failed") {
          failed.set({ format, copy });
          return;
        }
        closeExport();
        toast({ title: tx(result === "written" ? "export.copied" : "export.copyRequested"), tone: result === "written" ? "success" : "info" });
        return;
      }
      const given = await give(files, fileStem(current.name), props.destination ?? defaultDestination());
      closeExport();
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
      if (given.how === "exports") await offer(given.paths, current.name);
    } catch {
      failed.set({ format, copy });
    } finally {
      busy.set(null);
    }
  };

  return (
    <Dialog
      open={resume() !== undefined}
      onOpenChange={close}
      busy={busy() !== null}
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
                const retry = failed();
                if (retry) void run(retry.format, retry.copy);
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
          <Text class="text-[14px] font-semibold text-foreground">{tx(failed()?.copy ? "export.copyFailedTitle" : "export.failedTitle")}</Text>
          <Text class="max-w-[320px] text-[12.5px] leading-5 text-muted-foreground">{tx(failed()?.copy ? "export.copyFailedBody" : "export.failedBody")}</Text>
        </View>
      ) : (
        <View class="flex-col gap-0.5 rounded-lg bg-well p-1">
          {exportFormats.map((format) => {
            const look = looks[format];
            return (
              <View class="flex-row items-center rounded-md" testID={`export-row-${format}`}>
                <BaseButton
                  class={`group min-w-0 flex-1 flex-row items-center gap-3 rounded-md px-2.5 py-2 text-left ${feedback} hover:bg-surface focus-visible:bg-surface active:bg-surface ${busy() !== null ? "pointer-events-none opacity-60" : ""}`}
                  disabled={busy() !== null}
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
                    <Icon name="chevron-right" size={15} class="tint-faint-control group-hover:tint-muted-control" />
                  )}
                </BaseButton>
                {look.copy ? (
                  <IconButton
                    icon="copy"
                    label={tx("export.copyFormat", { format: tx(look.label) })}
                    iconSize={14}
                    box={28}
                    class="mr-1 disabled:opacity-40"
                    disabled={busy() !== null}
                    onPress={() => void run(format, true)}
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

type Delivery = "panel" | "exports" | "downloaded" | "cancelled";

async function give(files: MadeFile[], stem: string, destination: Destination): Promise<{ how: Delivery; paths: string[]; names: string }> {
  if (destination === "web") {
    const out = files.length > 1 ? [zipFiles(files, `${stem}.zip`)] : files;
    const given = await deliver(out, destination);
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
    const given = await deliver(files, destination);
    return {
      how: "exports",
      paths: given.flatMap((file) => (file.path ? [file.path] : [])),
      names: given.map((file) => file.name).join(", "),
    };
  }
}

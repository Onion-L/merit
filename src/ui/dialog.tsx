import { Dialog as BaseDialog } from "nsh/base";
import { Text, View, signal, windowSize } from "nsh";
import type { JSX } from "nsh";
import { Button, IconButton } from "./button";
import { tx } from "../i18n";

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  width?: number;
  alert?: boolean;
  busy?: boolean;
  footer?: JSX.Element;
  children?: JSX.Element;
  testID?: string;
}

export function Dialog(props: DialogProps) {
  return (
    <BaseDialog
      open={props.open}
      animation="fade"
      closeOnEscape={!props.busy}
      closeOnBackdropPress={!props.busy}
      onOpenChange={(e) => props.onOpenChange(e.open)}
      backdropClass="bg-black/45"
      role={props.alert ? "alertdialog" : "dialog"}
      accessibilityLabel={props.title}
      accessibilityDescription={props.description}
      class="m-auto flex-col gap-4 overflow-hidden rounded-xl border border-border bg-surface p-5 shadow-dialog"
      style={{ width: Math.min(props.width ?? 420, windowSize().width - 24) }}
      testID={props.testID}
    >
      <View class="relative flex-col gap-1.5 pr-6">
        <Text class="text-[15px] font-semibold leading-5 text-foreground">{props.title}</Text>
        {props.description ? <Text class="text-[12.5px] leading-5 text-muted-foreground">{props.description}</Text> : null}
        <If when={!props.footer}>
          <IconButton icon="x" box={26} label={tx("common.close")} onPress={() => props.onOpenChange(false)} class="absolute -right-1 -top-1" testID={`${props.testID}-close`} />
        </If>
      </View>
      {props.children}
      {props.footer ? <View class="flex-row items-center justify-end gap-2 pt-1">{props.footer}</View> : null}
    </BaseDialog>
  );
}

export type Answer = "confirm" | "cancel" | "aside";

interface Question {
  title: string;
  body?: string;
  confirmLabel: string;
  cancelLabel?: string;
  asideLabel?: string;
  destructive?: boolean;
  answer: (choice: Answer) => void;
}

const question = signal<Question | null>(null);

export function choose(options: { title: string; body?: string; confirmLabel: string; cancelLabel?: string; asideLabel?: string; destructive?: boolean }): Promise<Answer> {
  return new Promise<Answer>((resolve) => {
    question.set({ ...options, answer: resolve });
  });
}

export function confirm(options: { title: string; body?: string; confirmLabel: string; cancelLabel?: string; destructive?: boolean }): Promise<boolean> {
  return choose(options).then((choice) => choice === "confirm");
}

export function ConfirmHost() {
  const close = (choice: Answer) => {
    const asked = question();
    question.set(null);
    asked?.answer(choice);
  };
  const asked = () => question();
  return (
    <Dialog
      open={asked() !== null}
      onOpenChange={(open) => {
        if (!open) close("cancel");
      }}
      alert
      width={380}
      title={asked()?.title ?? ""}
      description={asked()?.body}
      footer={
        <>
          <If when={asked()?.asideLabel !== undefined}>
            <Button variant="secondary" onPress={() => close("aside")} testID="confirm-aside">
              {asked()?.asideLabel}
            </Button>
          </If>
          <View class="flex-1" />
          <Button variant="secondary" onPress={() => close("cancel")} testID="confirm-cancel">
            {asked()?.cancelLabel ?? tx("common.cancel")}
          </Button>
          <Button variant={asked()?.destructive ? "danger" : "primary"} onPress={() => close("confirm")} testID="confirm-ok">
            {asked()?.confirmLabel}
          </Button>
        </>
      }
      testID="confirm"
    />
  );
}

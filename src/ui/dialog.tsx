// What the app asks of the user over everything else: a dialog, and a
// question with two answers, or three. Both wrap `nsh/base`'s dialog, which
// owns the modal state, the focus and Escape.
import { Dialog as BaseDialog } from "nsh/base";
import { Text, View, signal } from "nsh";
import type { JSX } from "nsh";
import { Button } from "./button";
import { tx } from "../i18n";

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** What screen readers call the dialog, shown as its heading. */
  title: string;
  /** A line under the heading. */
  description?: string;
  /** The dialog's width in points (420). */
  width?: number;
  /** Whether it asks the user to confirm something. */
  alert?: boolean;
  /** The actions at its end, right-aligned. */
  footer?: JSX.Element;
  children?: JSX.Element;
  testID?: string;
}

/** A modal card over a dimmed window. Escape and a press outside close it. */
export function Dialog(props: DialogProps) {
  return (
    <BaseDialog
      open={props.open}
      animation="fade"
      onOpenChange={(e) => props.onOpenChange(e.open)}
      backdropClass="bg-black/45"
      role={props.alert ? "alertdialog" : "dialog"}
      accessibilityLabel={props.title}
      accessibilityDescription={props.description}
      class="m-auto flex-col gap-4 overflow-hidden rounded-xl border border-border bg-surface p-5 shadow-dialog"
      style={{ width: props.width ?? 420 }}
      testID={props.testID}
    >
      <View class="flex-col gap-1.5 pr-6">
        <Text class="text-[15px] font-semibold leading-5 text-foreground">{props.title}</Text>
        {props.description ? <Text class="text-[12.5px] leading-5 text-muted-foreground">{props.description}</Text> : null}
      </View>
      {props.children}
      {props.footer ? <View class="flex-row items-center justify-end gap-2 pt-1">{props.footer}</View> : null}
    </BaseDialog>
  );
}

/** The ways a question is answered: as it asked to be, by going back, or by the third way it offers. */
export type Answer = "confirm" | "cancel" | "aside";

interface Question {
  title: string;
  body?: string;
  confirmLabel: string;
  cancelLabel?: string;
  /** A third answer, apart at the left: neither what was asked nor going back, as giving changes up is between saving them and staying. */
  asideLabel?: string;
  destructive?: boolean;
  answer: (choice: Answer) => void;
}

const question = signal<Question | null>(null);

/** Asks the user a question with two answers, or three where `asideLabel` names the third, and resolves with the one chosen. One question at a time; a new one replaces the last. */
export function choose(options: { title: string; body?: string; confirmLabel: string; cancelLabel?: string; asideLabel?: string; destructive?: boolean }): Promise<Answer> {
  return new Promise<Answer>((resolve) => {
    question.set({ ...options, answer: resolve });
  });
}

/** Asks the user to confirm something, and resolves with whether they did. */
export function confirm(options: { title: string; body?: string; confirmLabel: string; cancelLabel?: string; destructive?: boolean }): Promise<boolean> {
  return choose(options).then((choice) => choice === "confirm");
}

/** Where the app's question is shown. Put once, at the root. */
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
          {/* The room between keeps the third answer at the left and the other two where every dialog has them. */}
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

// What the app tells the user about how something went, briefly, at the
// bottom of the window: saved, exported, deleted. A toast can carry the one
// action that follows from it, such as undoing what was just done.
import { Button as BaseButton } from "nsh/base";
import { Overlay, Text, View, createMotion, effect, signal } from "nsh";
import { tx } from "../i18n";
import { Icon } from "./icon";
import type { IconName } from "./icon";
import { feedback } from "./motion";

export type ToastTone = "info" | "success" | "error";

export interface ToastOptions {
  title: string;
  /** A line under the title: which file, what to do next. */
  detail?: string;
  tone?: ToastTone;
  /** An action offered from the toast, and its label. */
  actionLabel?: string;
  onAction?: () => void;
  /** How long it stays, in milliseconds (4500; 7500 with an action). */
  duration?: number;
}

interface Shown extends ToastOptions {
  id: number;
}

const shown = signal<Shown[]>([]);
let next = 1;
/** The most a stack holds; the oldest goes first. */
const LIMIT = 3;

/**
 * Shows a toast. Resolves nothing; returns a function that dismisses it.
 */
export function toast(options: ToastOptions): () => void {
  const item: Shown = { ...options, id: next++ };
  shown.set([...shown(), item].slice(-LIMIT));
  return () => dismiss(item.id);
}

function dismiss(id: number) {
  shown.set(shown().filter((item) => item.id !== id));
}

const toneIcon: Record<ToastTone, { icon: IconName; tint: string }> = {
  info: { icon: "info", tint: "tint-info" },
  success: { icon: "circle-check", tint: "tint-success" },
  error: { icon: "circle-alert", tint: "tint-destructive" },
};

function Card(props: { item: Shown }) {
  const item = props.item;
  const motion = createMotion({ enter: "fadeInUp" });
  let leaving = false;
  let disposed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const leave = async () => {
    if (leaving || disposed) return;
    leaving = true;
    clearTimeout(timer);
    timer = undefined;
    await motion.play("fadeOutDown");
    if (!disposed) dismiss(item.id);
  };
  effect(() => {
    timer = setTimeout(() => void leave(), item.duration ?? (item.onAction && item.actionLabel ? 7500 : 4500));
    return () => {
      disposed = true;
      clearTimeout(timer);
      timer = undefined;
    };
  });
  const look = toneIcon[item.tone ?? "info"];
  return (
    <View
      style={motion.style}
      class="pointer-events-auto flex-row items-center gap-3 rounded-lg border border-border bg-surface py-2 pl-3 pr-1.5 shadow-toast"
      testID={`toast-${item.id}`}
    >
      <Icon name={look.icon} size={15} class={look.tint} />
      <View class="max-w-[360px] flex-col gap-0.5 py-0.5">
        <Text class="text-xs font-medium text-foreground">{item.title}</Text>
        {item.detail ? <Text class="text-[11.5px] leading-4 text-muted-foreground">{item.detail}</Text> : null}
      </View>
      {item.onAction && item.actionLabel ? (
        <BaseButton
          class={`rounded-(--radius) bg-primary px-2.5 py-1 ${feedback} active:scale-95`}
          onPress={() => {
            item.onAction?.();
            void leave();
          }}
          accessibilityLabel={item.actionLabel}
          testID={`toast-action-${item.id}`}
        >
          <Text class="text-xs text-primary-foreground">{item.actionLabel}</Text>
        </BaseButton>
      ) : null}
      <BaseButton
        class={`flex-row items-center justify-center rounded-md p-1 ${feedback} hover:bg-accent active:scale-95`}
        onPress={() => void leave()}
        accessibilityLabel={tx("common.close")}
        testID={`toast-close-${item.id}`}
      >
        <Icon name="x" size={13} class="tint-muted-foreground" />
      </BaseButton>
    </View>
  );
}

/** Where the app's toasts show. Put once, at the root. */
export function ToastHost() {
  return (
    <Overlay class="pointer-events-none absolute inset-x-0 bottom-10 items-center" testID="toasts">
      <View class="flex-col items-center gap-2">
        <Each of={shown()} key={(item) => item.id}>
          {(item) => <Card item={item()} />}
        </Each>
      </View>
    </Overlay>
  );
}

// The toolbar that floats over the paper: what acts on the resume, in its order.
import type { Accessor } from "nsh";
import { FloatingPanel, IconButton } from "../ui";
import type { IconName } from "../ui";

export interface Tool {
  id: string;
  icon: IconName;
  /** What screen readers say: the tool has no text of its own. */
  label: string;
}

export const tools: readonly Tool[] = [
  { id: "sidebar", icon: "panel-left", label: "切换侧栏" },
  { id: "text", icon: "type", label: "插入文本" },
  { id: "section", icon: "file-text", label: "插入段落" },
  { id: "download", icon: "download", label: "下载" },
  { id: "copy", icon: "copy", label: "复制" },
  { id: "edit", icon: "square-pen", label: "编辑" },
  { id: "preview", icon: "eye", label: "预览" },
  { id: "home", icon: "house", label: "返回主页" },
];

export function FloatToolbar(props: {
  tool: Accessor<string>;
  onToolChange: (id: string) => void;
  class?: string;
  testID?: string;
}) {
  return (
    <FloatingPanel class={props.class} testID={props.testID}>
      <Each of={tools} key={(tool) => tool.id}>
        {(tool) => (
          <IconButton
            variant="filled"
            icon={tool().icon}
            iconSize={14}
            box={30}
            selected={props.tool() === tool().id}
            onPress={() => props.onToolChange(tool().id)}
            label={tool().label}
            testID={`tool-${tool().id}`}
          />
        )}
      </Each>
    </FloatingPanel>
  );
}

// The line under the editor: the document's state on the left, zoom on the right.
import { Text, View } from "nsh";
import { IconButton, Micro } from "../ui";

export function StatusBar(props: { testID?: string }) {
  return (
    <View
      class="h-7 shrink-0 flex-row items-center justify-between border-t border-border bg-sidebar px-4"
      testID={props.testID}
    >
      <Micro>Edited</Micro>
      <View class="flex-row items-center gap-3">
        <IconButton icon="search" iconSize={12} box={20} label="搜索" testID="search" />
        <View class="flex-row items-center gap-1.5" testID="zoom">
          <IconButton icon="minus" iconSize={12} box={18} label="缩小" />
          <Text class="text-[11px] font-medium text-foreground">100%</Text>
          <IconButton icon="plus" iconSize={12} box={18} label="放大" />
        </View>
      </View>
    </View>
  );
}

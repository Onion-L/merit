// What the user chooses for the app itself: the language of its words, its
// appearance, and whether a change is written as it is made. Each takes
// effect at once.
import { Text, View, appInfo } from "nsh";
import { tx } from "../i18n";
import { appearanceChoice, autoSaveChoice, chooseAppearance, chooseAutoSave, chooseLanguage, languageChoice } from "../store/settings";
import type { Appearance, LanguageChoice } from "../store/settings";
import { Dialog, FieldRow, SegmentedControl, Toggle } from "../ui";
import { settingsOpen, showSettings } from "./overlays";

// Asked for when drawn: the words are those of the language shown then, not the one when the app loaded.
const languageItems = () => [
  { id: "system", label: tx("settings.languageSystem") },
  { id: "zh", label: "简体中文" },
  { id: "en", label: "English" },
];

const appearanceItems = () => [
  { id: "system", label: tx("settings.appearanceSystem") },
  { id: "light", label: tx("settings.light") },
  { id: "dark", label: tx("settings.dark") },
];

export function SettingsDialog() {
  return (
    <Dialog open={settingsOpen()} onOpenChange={(open) => showSettings(open)} title={tx("settings.title")} width={400} testID="settings-dialog">
      <View class="flex-col gap-1 rounded-lg bg-well p-1">
        <FieldRow label={tx("settings.language")} height={34} class="px-2.5" testID="setting-language">
          <SegmentedControl size="sm" items={languageItems()} value={languageChoice()} onChange={(id) => chooseLanguage(id as LanguageChoice)} accessibilityLabel={tx("settings.language")} testID="language" />
        </FieldRow>
        <View class="h-px bg-border" />
        <FieldRow label={tx("settings.appearance")} height={34} class="px-2.5" testID="setting-appearance">
          <SegmentedControl size="sm" items={appearanceItems()} value={appearanceChoice()} onChange={(id) => chooseAppearance(id as Appearance)} accessibilityLabel={tx("settings.appearance")} testID="appearance" />
        </FieldRow>
        <View class="h-px bg-border" />
        <FieldRow label={tx("settings.autoSave")} height={34} class="px-2.5" testID="setting-autosave">
          <Toggle checked={autoSaveChoice()} onChange={chooseAutoSave} accessibilityLabel={tx("settings.autoSave")} testID="autosave" />
        </FieldRow>
      </View>
      <View class="flex-col gap-1">
        <Text class="text-xs text-muted-foreground">{tx("settings.localFirst")}</Text>
        <Text class="text-[11px] text-faint-foreground">{tx("settings.autoSaveHint")}</Text>
        <Text class="text-[11px] text-faint-foreground">{tx("settings.version", { version: appInfo().version ?? "" })}</Text>
      </View>
    </Dialog>
  );
}

// The entry: the app's one window, its title bar and the screen shown.
import { mount, View } from "nsh";
import "./src/ui/fonts";
import { AppTitleBar } from "./src/components/AppTitleBar";
import { homeTab, openDocuments } from "./src/data/library";
import { resume } from "./src/data/resume";
import { Home } from "./src/pages/Home";
import { Editor } from "./src/pages/Editor";
import { currentTab, openTab } from "./src/store";
import { installScrollbars } from "./src/ui";

installScrollbars();

function App() {
  return (
    <View class="flex-1 flex-col bg-background text-foreground" testID="app">
      <AppTitleBar tabs={[homeTab, ...openDocuments]} active={currentTab()} onSelect={openTab} testID="app-title-bar" />
      <If when={currentTab() === "home"}>
        <Home testID="home" />
      </If>
      <If when={currentTab() !== "home"}>
        <Editor resume={resume} onHome={() => openTab("home")} testID="editor" />
      </If>
    </View>
  );
}

mount(App);

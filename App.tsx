// The entry: the app's one window, its header and the screen shown.
import { mount, View } from "nsh";
import "./src/ui/fonts";
import { AppHeader } from "./src/components/AppHeader";
import { documents, homeTab } from "./src/data/library";
import { resume } from "./src/data/resume";
import { Home } from "./src/pages/Home";
import { Editor } from "./src/pages/Editor";
import { closeTab, currentTab, openTab, openTabs } from "./src/store";
import { installScrollbars } from "./src/ui";

installScrollbars();

function App() {
  const shown = currentTab;
  const tabs = () => [homeTab, ...documents.filter((doc) => openTabs().includes(doc.id))];
  const title = () => documents.find((doc) => doc.id === shown())?.title ?? "merit";
  return (
    <View class="flex-1 flex-col bg-background text-foreground" testID="app">
      <AppHeader tabs={tabs()} active={shown()} onSelect={openTab} onClose={closeTab} title={title()} testID="app-header" />
      <If when={shown() === "home"}>
        <Home testID="home" />
      </If>
      <If when={shown() !== "home"}>
        <Editor resume={resume} onHome={() => openTab("home")} testID="editor" />
      </If>
    </View>
  );
}

mount(App);

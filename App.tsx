// The entry: the app's one window. What it reads from the device (the
// resumes, the session, the user's choices) is read once before the first
// screen shows.
import { mount, View } from "nsh";
import "./src/ui/fonts";
import { Shell } from "./src/shell/Shell";
import { appReady, startApp } from "./src/store";
import { installScrollbars } from "./src/ui/scroll";

installScrollbars();
void startApp();

function App() {
  return (
    <View class="flex-1 flex-col bg-background text-foreground" testID="app">
      <If when={appReady()}>
        <Shell />
      </If>
    </View>
  );
}

mount(App);

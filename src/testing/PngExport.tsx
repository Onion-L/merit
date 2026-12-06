// Runs the production PNG export inside the host, where a canvas draws.
import { Storage, Text, View, mount, signal } from "nsh";
import { createResume } from "../domain/resume";
import { installTranslations } from "../i18n";
import { makeExport } from "../platform/exports";
import type { MadeFile } from "../platform/files";
import { decodePng } from "../platform/png";

/** What the actual PNG bytes contain at the very top of the blank margin. */
function inspect(file: MadeFile) {
  const { width, height, rgba } = decodePng(file.bytes, 0.001);
  return { name: file.name, type: file.type, width, height, corner: Array.from(rgba.subarray(0, 4)) };
}

function PngExport() {
  installTranslations();
  const status = signal("Ready");

  const run = async () => {
    try {
      const resume = createResume({ name: "PNG fixture", template: "classic" });
      resume.basics.name = "Sam Taylor";
      const single = (await makeExport(resume, "png")).map(inspect);
      resume.skills = Array.from({ length: 60 }, (_, index) => ({ id: `skill-${index}`, name: `Skill ${index + 1}`, level: "" }));
      const multiple = (await makeExport(resume, "png")).map(inspect);
      await Storage.setItem("png-export-result", JSON.stringify({ single, multiple }));
      status.set("Done");
    } catch (error) {
      status.set(String(error));
    }
  };

  return (
    <View class="flex-1">
      <View onPress={() => void run()} testID="make-png"><Text>Export</Text></View>
      <Text>{status()}</Text>
    </View>
  );
}

mount(PngExport);

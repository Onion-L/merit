// A resume's pages as a screen keeps them: laid out again when the resume
// changes, and once the app's fonts are all there to measure with.
import { computed } from "nsh";
import type { Accessor } from "nsh";
import type { Resume } from "../domain/resume";
import { layoutResume } from "./compose";
import type { LaidOut } from "./compose";
import { fontVersion, measurer } from "./measure";

export function laidOut(resume: Accessor<Resume>): Accessor<LaidOut> {
  return computed(() => {
    void fontVersion();
    return layoutResume(resume(), measurer);
  });
}

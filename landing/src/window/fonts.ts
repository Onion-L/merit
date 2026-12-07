/* The app's Inter, which everything here measures with and is set in: the weights the window and the site's pages use. */
const WEIGHTS = [400, 500, 600, 700];
let ready: Promise<void> | null = null;

/** Resolves once every weight of the app's font is there. Nothing is measured before it: a width taken in the font that stands in for it would stay. */
export function appFonts(): Promise<void> {
  return (ready ??= (async () => {
    try {
      await Promise.all(WEIGHTS.map((weight) => document.fonts.load(`${weight} 13px MeritInter`)));
      await document.fonts.ready;
    } catch {
      // a font that does not come leaves the page measured in the one that stands in for it
    }
  })());
}

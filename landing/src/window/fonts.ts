const WEIGHTS = [400, 500, 600, 700];
let ready: Promise<void> | null = null;

export function appFonts(): Promise<void> {
  return (ready ??= (async () => {
    try {
      await Promise.all(WEIGHTS.map((weight) => document.fonts.load(`${weight} 13px MeritInter`)));
      await document.fonts.ready;
    } catch {
    }
  })());
}

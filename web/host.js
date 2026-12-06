// The page's host on the web: what only the page can do for the app — offer
// a file to download.
// Restart the development server after editing this module. It loads the host at startup.
/** Offers `bytes` to the browser as a file called `name`. */
function download({ name, base64, type }) {
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  return true;
}

const functions = new Map([["files.download", download]]);

/** What the app's `host.call` reaches on this page. */
export async function createHost() {
  return {
    call(name, args) {
      const fn = functions.get(name);
      if (!fn) throw new Error(`no host function ${name}`);
      return fn(args);
    },
  };
}

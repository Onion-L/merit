// Files made by hand for the tests that read what other tools write: a PDF
// from its objects. Small on purpose — what matters is the shape, not the
// bytes — so that a test says in a line or two which quirk of a format it
// stands for.
import { deflateSync } from "zlib";

/** Bytes of a text, as a file holds it. */
export const bytesOf = (text: string) => new TextEncoder().encode(text);

/** A stream compressed as PDFs compress their text and pictures. */
export const deflated = (content: string | Uint8Array) => new Uint8Array(deflateSync(typeof content === "string" ? bytesOf(content) : content));

/** A PDF written from the objects given, each with its stream where it has one. The reader only walks the objects. */
export function pdfOf(objects: { number: number; dict: string; stream?: Uint8Array }[]): Uint8Array {
  const chunks: Uint8Array[] = [bytesOf("%PDF-1.7\n")];
  for (const object of objects) {
    chunks.push(bytesOf(`${object.number} 0 obj\n${object.dict}\n`));
    if (object.stream) chunks.push(bytesOf("stream\n"), object.stream, bytesOf("\nendstream\n"));
    chunks.push(bytesOf("endobj\n"));
  }
  chunks.push(bytesOf("trailer\n<< /Root 1 0 R >>\n%%EOF\n"));
  let length = 0;
  for (const chunk of chunks) length += chunk.length;
  const out = new Uint8Array(length);
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.length;
  }
  return out;
}


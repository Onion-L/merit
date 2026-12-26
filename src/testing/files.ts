import { deflateSync } from "zlib";

export const bytesOf = (text: string) => new TextEncoder().encode(text);

export const deflated = (content: string | Uint8Array) => new Uint8Array(deflateSync(typeof content === "string" ? bytesOf(content) : content));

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

export function imageOf(number: number, width: number, height: number, paint: (x: number, y: number) => number[], keys = "") {
  const bytes = new Uint8Array(width * height * 3);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) bytes.set(paint(x, y).slice(0, 3), (y * width + x) * 3);
  const data = deflated(bytes);
  return { number, dict: `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 ${keys}/Length ${data.length} /Filter /FlateDecode >>`, stream: data };
}

export function pageWith(picture: { number: number; dict: string; stream?: Uint8Array }, others: { number: number; dict: string; stream?: Uint8Array }[] = [], name = "Ada Lovelace"): Uint8Array {
  const content = deflated(`BT /F1 12 Tf 72 700 Td (${name}) Tj ET q 60 0 0 80 48 720 cm /Face Do Q`);
  return pdfOf([
    { number: 1, dict: "<< /Type /Catalog /Pages 2 0 R >>" },
    { number: 2, dict: "<< /Type /Pages /Count 1 /Kids [3 0 R] >>" },
    { number: 3, dict: `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 6 0 R >> /XObject << /Face ${picture.number} 0 R >> >> >>` },
    { number: 4, dict: `<< /Length ${content.length} /Filter /FlateDecode >>`, stream: content },
    picture,
    { number: 6, dict: "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>" },
    ...others,
  ]);
}

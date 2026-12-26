export function pictureSize(src: string): { width: number; height: number } | null {
  const mark = ";base64,";
  const at = src.indexOf(mark);
  if (at === -1) return null;
  let bytes: Uint8Array;
  try {
    const text = atob(src.slice(at + mark.length));
    bytes = new Uint8Array(text.length);
    for (let n = 0; n < text.length; n++) bytes[n] = text.charCodeAt(n);
  } catch {
    return null;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return bytes.length >= 24 ? { width: view.getUint32(16), height: view.getUint32(20) } : null;
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  for (let at = 2; at + 9 < bytes.length; ) {
    if (bytes[at] !== 0xff) return null;
    const marker = bytes[at + 1];
    if (marker === 0xff) at += 1;
    else if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) at += 2;
    else {
      const frame = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      if (frame) return { height: view.getUint16(at + 5), width: view.getUint16(at + 7) };
      at += 2 + view.getUint16(at + 2);
    }
  }
  return null;
}

export function coverIn(src: string, width: number, height: number): { x: number; y: number; width: number; height: number } | null {
  const size = pictureSize(src);
  if (!size || size.width <= 0 || size.height <= 0) return null;
  const scale = Math.max(width / size.width, height / size.height);
  return { x: (size.width - width / scale) / 2, y: (size.height - height / scale) / 2, width: width / scale, height: height / scale };
}

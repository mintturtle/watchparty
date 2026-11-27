import { ApiError } from './errors.ts';

export const customAvatarId = /^custom-[0-9a-f]{24}$/;
const invalid = () => new ApiError(400, 'INVALID_PROFILE');

// Accept only still WebP image chunks emitted by canvas. Check both the canvas
// and the embedded frame dimensions before storing any client-supplied bytes.
export function avatarBytes(value: unknown): Buffer {
  if (typeof value !== 'string' || value.length > 65536) throw invalid();
  const bytes = Buffer.from(value, 'base64');
  if (bytes.length < 30 || bytes.toString('base64') !== value ||
      bytes.toString('latin1', 0, 4) !== 'RIFF' || bytes.toString('latin1', 8, 12) !== 'WEBP' ||
      bytes.readUInt32LE(4) !== bytes.length - 8) throw invalid();
  const chunks: string[] = [];
  let flags = 0;
  let offset = 12;
  while (offset + 8 <= bytes.length && chunks.length < 4) {
    const type = bytes.toString('latin1', offset, offset + 4);
    const size = bytes.readUInt32LE(offset + 4);
    const start = offset + 8;
    offset = start + size + (size % 2);
    if (size === 0 || offset > bytes.length) throw invalid();
    if (type === 'VP8 ') {
      if (size <= 10 || (bytes[start] & 1) || bytes.readUIntLE(start + 3, 3) !== 0x2a019d ||
          bytes.readUInt16LE(start + 6) !== 256 || bytes.readUInt16LE(start + 8) !== 256) throw invalid();
    } else if (type === 'VP8L') {
      if (size <= 5 || bytes[start] !== 0x2f) throw invalid();
      const bits = bytes.readUInt32LE(start + 1);
      if ((bits & 0x3fff) !== 255 || ((bits >>> 14) & 0x3fff) !== 255 || bits >>> 29) throw invalid();
    } else if (type === 'VP8X') {
      if (size !== 10) throw invalid();
      flags = bytes.readUInt32LE(start);
      if ((flags & ~0x30) !== 0 ||
          bytes.readUIntLE(start + 4, 3) !== 255 || bytes.readUIntLE(start + 7, 3) !== 255) throw invalid();
    } else if (type !== 'ALPH' && type !== 'ICCP') throw invalid();
    chunks.push(type);
  }
  const frame = chunks.at(-1);
  if (frame !== 'VP8 ' && frame !== 'VP8L') throw invalid();
  const expected = [];
  if (chunks[0] === 'VP8X') expected.push('VP8X');
  if (flags & 0x20) expected.push('ICCP');
  if ((flags & 0x10) && frame === 'VP8 ') expected.push('ALPH');
  expected.push(frame);
  if (offset !== bytes.length || chunks.join(',') !== expected.join(',')) throw invalid();
  return bytes;
}

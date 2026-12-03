/** The image type according to the file's first bytes, not its declared MIME type. */
export function imageSignature(data: Buffer): string | undefined {
  const ascii = (start: number, end: number) => data.toString('latin1', start, end);

  if (data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg';
  if (ascii(0, 8) === '\x89PNG\r\n\x1a\n') return 'image/png';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp';
  if (ascii(4, 8) === 'ftyp' && ['avif', 'avis'].includes(ascii(8, 12))) {
    return 'image/avif';
  }
  return undefined;
}

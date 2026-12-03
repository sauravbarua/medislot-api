import { describe, expect, it } from 'vitest';
import { imageSignature } from './image-signature.js';

const bytes = (text: string) => Buffer.from(text, 'latin1');

describe('imageSignature', () => {
  it.each([
    ['\xff\xd8\xff\xe0', 'image/jpeg'],
    ['\x89PNG\r\n\x1a\n', 'image/png'],
    ['RIFF0000WEBP', 'image/webp'],
    ['\x00\x00\x00\x20ftypavif', 'image/avif'],
    ['<svg></svg>', undefined],
    ['GIF89a', undefined],
  ])('reads %j', (content, type) => {
    expect(imageSignature(bytes(content))).toBe(type);
  });
});

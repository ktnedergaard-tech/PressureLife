import { test, expect } from 'vitest';
import { exifDate } from './photoTime';

// Minimal JPEG med EXIF (little endian) og DateTimeOriginal i Exif-IFD.
function jpegWithExif(date: string) {
  const tiff: number[] = [];
  const w16 = (n: number) => tiff.push(n & 0xff, n >> 8);
  const w32 = (n: number) => { w16(n & 0xffff); w16(n >>> 16); };
  tiff.push(0x49, 0x49); w16(42); w32(8);            // header, IFD0 @8
  w16(1); w16(0x8769); w16(4); w32(1); w32(26); w32(0); // IFD0: ExifIFD @26
  w16(1); w16(0x9003); w16(2); w32(20); w32(44); w32(0); // Exif-IFD: DateTimeOriginal @44
  for (const c of date) tiff.push(c.charCodeAt(0)); tiff.push(0);
  const app1 = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff];
  const len = app1.length + 2;
  return new Uint8Array([0xff, 0xd8, 0xff, 0xe1, len >> 8, len & 0xff, ...app1, 0xff, 0xd9]).buffer;
}

test('læser DateTimeOriginal fra EXIF', () => {
  const d = exifDate(jpegWithExif('2026:12:09 16:21:05'))!;
  expect([d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes()]).toEqual([2026, 12, 9, 16, 21]);
});

test('ingen EXIF giver null', () => {
  expect(exifDate(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]).buffer)).toBeNull();
  expect(exifDate(new Uint8Array([1, 2, 3, 4]).buffer)).toBeNull();
});

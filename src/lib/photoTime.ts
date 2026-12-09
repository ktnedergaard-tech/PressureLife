// Tidspunkt for et foto ud fra telefonens egne data: EXIF DateTimeOriginal (når billedet blev taget),
// ellers filens ændringstidspunkt. Blodtryksmålerens eget ur bruges ikke (det er ofte aldrig stillet).

/** Læser EXIF DateTimeOriginal (eller DateTime) fra en JPEG. Returnerer lokal tid eller null. */
export function exifDate(buf: ArrayBuffer): Date | null {
  const v = new DataView(buf);
  if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return null;
  let o = 2;
  while (o + 4 <= v.byteLength) {
    const marker = v.getUint16(o);
    const len = v.getUint16(o + 2);
    if (marker === 0xffe1 && o + 10 <= v.byteLength && v.getUint32(o + 4) === 0x45786966) return readTiff(v, o + 10);
    if ((marker & 0xff00) !== 0xff00 || marker === 0xffda) return null;
    o += 2 + len;
  }
  return null;
}

function readTiff(v: DataView, t: number): Date | null {
  const le = v.getUint16(t) === 0x4949;
  const u16 = (p: number) => v.getUint16(p, le), u32 = (p: number) => v.getUint32(p, le);
  const str = (p: number, n: number) => { let s = ''; for (let i = 0; i < n && p + i < v.byteLength; i++) { const c = v.getUint8(p + i); if (!c) break; s += String.fromCharCode(c); } return s; };
  const ifd = (start: number) => {
    const out: Record<number, number> = {};
    if (start + 2 > v.byteLength) return out;
    const n = u16(start);
    for (let i = 0; i < n; i++) { const e = start + 2 + i * 12; if (e + 12 > v.byteLength) break; out[u16(e)] = e; }
    return out;
  };
  const ifd0 = ifd(t + u32(t + 4));
  const strAt = (e: number) => str(t + u32(e + 8), 19);
  let s: string | null = null;
  if (ifd0[0x8769]) { const ex = ifd(t + u32(ifd0[0x8769] + 8)); if (ex[0x9003]) s = strAt(ex[0x9003]); }
  if (!s && ifd0[0x0132]) s = strAt(ifd0[0x0132]);
  const m = s?.match(/^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/);
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
  return isNaN(d.getTime()) || d.getFullYear() < 2000 ? null : d;
}

/** Hvornår billedet blev taget: EXIF → filens tidspunkt → nu. Aldrig i fremtiden. */
export async function photoTime(f: File, now = new Date()): Promise<Date> {
  let d: Date | null = null;
  try { d = exifDate(await f.slice(0, 256 * 1024).arrayBuffer()); } catch { /* ignorér */ }
  if (!d && f.lastModified) d = new Date(f.lastModified);
  if (!d || d.getTime() > now.getTime() + 5 * 60000) return now;
  return d;
}

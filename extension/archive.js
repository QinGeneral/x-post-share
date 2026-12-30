'use strict';
((S) => {
  // PNGs are already compressed. Store them verbatim in one classic ZIP, retaining
  // only blobs and the small directory (never all decoded canvases) between pages.
  const table = Uint32Array.from({ length: 256 }, (_, n) => {
    for (let i = 0; i < 8; i++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1;
    return n;
  });
  function crc32(bytes) {
    let n = 0xffffffff;
    for (const byte of bytes) n = (n >>> 8) ^ table[(n ^ byte) & 255];
    return (n ^ 0xffffffff) >>> 0;
  }

  async function archive(count, makePage) {
    const entries = [], directory = [], enc = new TextEncoder();
    let offset = 0, dirSize = 0;
    const now = new Date();
    const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    for (let i = 0; i < count; ++i) {
      const { filename, blob } = await makePage(i);
      const name = enc.encode(filename);
      const checksum = crc32(new Uint8Array(await blob.arrayBuffer()));
      function header(central) {
        const h = new DataView(new ArrayBuffer(central ? 46 : 30));
        const shift = central ? 6 : 4;
        const u16 = (off, value) => h.setUint16(off, value, true);
        const u32 = (off, value) => h.setUint32(off, value, true);
        u32(0, central ? 0x02014b50 : 0x04034b50);
        if (central) { u16(4, 20); u32(42, offset); }
        u16(shift, 20);
        u16(shift + 2, 0x0800);
        u16(shift + 6, time);
        u16(shift + 8, date);
        u32(shift + 10, checksum);
        u32(shift + 14, blob.size);
        u32(shift + 18, blob.size);
        u16(shift + 22, name.length);
        return h;
      }
      entries.push(header(false), name, blob);
      directory.push(header(true), name);
      offset += 30 + name.length + blob.size;
      dirSize += 46 + name.length;
      if (offset + dirSize > 0xffffffff || count > 0xffff) throw new Error('文件过大，请改用 Markdown');
    }
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, count, true);
    end.setUint16(10, count, true);
    end.setUint32(12, dirSize, true);
    end.setUint32(16, offset, true);
    return new Blob([...entries, ...directory, end], { type: 'application/zip' });
  }

  S.archive = archive;
})(globalThis.Shitie);

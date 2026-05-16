import { once } from "events";
import { Readable } from "stream";

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let j = 0; j < 8; j += 1) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function updateCrc32(crc, chunk) {
  let next = crc >>> 0;
  for (let i = 0; i < chunk.length; i += 1) {
    next = CRC_TABLE[(next ^ chunk[i]) & 0xff] ^ (next >>> 8);
  }
  return next >>> 0;
}

function toDosDateTime(date = new Date()) {
  const year = Math.max(date.getFullYear(), 1980);
  const dosTime =
    (date.getHours() << 11) |
    (date.getMinutes() << 5) |
    Math.floor(date.getSeconds() / 2);
  const dosDate =
    ((year - 1980) << 9) |
    ((date.getMonth() + 1) << 5) |
    date.getDate();
  return { dosTime, dosDate };
}

function makeZip64Extra(values) {
  const valueBuffer = Buffer.alloc(values.length * 8);
  values.forEach((value, index) => {
    valueBuffer.writeBigUInt64LE(BigInt(value), index * 8);
  });

  const extra = Buffer.alloc(4 + valueBuffer.length);
  extra.writeUInt16LE(0x0001, 0);
  extra.writeUInt16LE(valueBuffer.length, 2);
  valueBuffer.copy(extra, 4);
  return extra;
}

function minUInt32(value) {
  const n = BigInt(value);
  return n > 0xffffffffn ? 0xffffffff : Number(n);
}

function minUInt16(value) {
  const n = BigInt(value);
  return n > 0xffffn ? 0xffff : Number(n);
}

function bufferFromString(value) {
  return Buffer.from(String(value), "utf8");
}

export function sanitizeZipPath(value, fallback = "file") {
  const cleaned = String(value || fallback)
    .split("/")
    .map((part) => part.replace(/[\\<>:"|?*\x00-\x1f]/g, "_").trim())
    .filter(Boolean)
    .join("/");

  const normalized = cleaned.replace(/^\.+\//g, "").replace(/\/\.\.\//g, "/");
  return normalized || fallback;
}

export function uniqueZipPath(pathValue, usedNames) {
  const original = sanitizeZipPath(pathValue);
  if (!usedNames.has(original)) {
    usedNames.add(original);
    return original;
  }

  const slashIndex = original.lastIndexOf("/");
  const folder = slashIndex >= 0 ? original.slice(0, slashIndex + 1) : "";
  const basename = slashIndex >= 0 ? original.slice(slashIndex + 1) : original;
  const dotIndex = basename.lastIndexOf(".");
  const stem = dotIndex > 0 ? basename.slice(0, dotIndex) : basename;
  const ext = dotIndex > 0 ? basename.slice(dotIndex) : "";

  let index = 2;
  let candidate = `${folder}${stem}-${index}${ext}`;
  while (usedNames.has(candidate)) {
    index += 1;
    candidate = `${folder}${stem}-${index}${ext}`;
  }

  usedNames.add(candidate);
  return candidate;
}

export class ZipStreamWriter {
  constructor(res) {
    this.res = res;
    this.offset = 0n;
    this.records = [];
  }

  async write(buffer) {
    if (!buffer || buffer.length === 0) return;
    if (this.res.destroyed || this.res.writableEnded) return;

    const canContinue = this.res.write(buffer);
    this.offset += BigInt(buffer.length);
    if (!canContinue) {
      await once(this.res, "drain");
    }
  }

  async addBuffer(zipPath, inputBuffer) {
    const source = Readable.from([Buffer.from(inputBuffer)]);
    await this.addStream(zipPath, source);
  }

  async addStream(zipPath, inputStream) {
    const nameBuffer = bufferFromString(zipPath);
    const localOffset = this.offset;
    const { dosTime, dosDate } = toDosDateTime();
    const localExtra = makeZip64Extra([0n, 0n]);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(45, 4);
    localHeader.writeUInt16LE(0x0808, 6); // UTF-8 names + data descriptor.
    localHeader.writeUInt16LE(0, 8);
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(0, 14);
    localHeader.writeUInt32LE(0xffffffff, 18);
    localHeader.writeUInt32LE(0xffffffff, 22);
    localHeader.writeUInt16LE(nameBuffer.length, 26);
    localHeader.writeUInt16LE(localExtra.length, 28);

    await this.write(localHeader);
    await this.write(nameBuffer);
    await this.write(localExtra);

    let crc = 0xffffffff;
    let size = 0n;

    for await (const chunk of inputStream) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      crc = updateCrc32(crc, buffer);
      size += BigInt(buffer.length);
      await this.write(buffer);
    }

    const finalCrc = (crc ^ 0xffffffff) >>> 0;
    const descriptor = Buffer.alloc(24);
    descriptor.writeUInt32LE(0x08074b50, 0);
    descriptor.writeUInt32LE(finalCrc, 4);
    descriptor.writeBigUInt64LE(size, 8);
    descriptor.writeBigUInt64LE(size, 16);
    await this.write(descriptor);

    this.records.push({
      nameBuffer,
      crc: finalCrc,
      compressedSize: size,
      uncompressedSize: size,
      localOffset,
      dosTime,
      dosDate,
    });
  }

  async finish() {
    const centralDirectoryOffset = this.offset;

    for (const record of this.records) {
      const extra = makeZip64Extra([
        record.uncompressedSize,
        record.compressedSize,
        record.localOffset,
      ]);
      const centralHeader = Buffer.alloc(46);
      centralHeader.writeUInt32LE(0x02014b50, 0);
      centralHeader.writeUInt16LE(45, 4);
      centralHeader.writeUInt16LE(45, 6);
      centralHeader.writeUInt16LE(0x0808, 8);
      centralHeader.writeUInt16LE(0, 10);
      centralHeader.writeUInt16LE(record.dosTime, 12);
      centralHeader.writeUInt16LE(record.dosDate, 14);
      centralHeader.writeUInt32LE(record.crc, 16);
      centralHeader.writeUInt32LE(0xffffffff, 20);
      centralHeader.writeUInt32LE(0xffffffff, 24);
      centralHeader.writeUInt16LE(record.nameBuffer.length, 28);
      centralHeader.writeUInt16LE(extra.length, 30);
      centralHeader.writeUInt16LE(0, 32);
      centralHeader.writeUInt16LE(0, 34);
      centralHeader.writeUInt16LE(0, 36);
      centralHeader.writeUInt32LE(0, 38);
      centralHeader.writeUInt32LE(0xffffffff, 42);

      await this.write(centralHeader);
      await this.write(record.nameBuffer);
      await this.write(extra);
    }

    const centralDirectorySize = this.offset - centralDirectoryOffset;
    const zip64EocdOffset = this.offset;
    const totalEntries = BigInt(this.records.length);

    const zip64Eocd = Buffer.alloc(56);
    zip64Eocd.writeUInt32LE(0x06064b50, 0);
    zip64Eocd.writeBigUInt64LE(44n, 4);
    zip64Eocd.writeUInt16LE(45, 12);
    zip64Eocd.writeUInt16LE(45, 14);
    zip64Eocd.writeUInt32LE(0, 16);
    zip64Eocd.writeUInt32LE(0, 20);
    zip64Eocd.writeBigUInt64LE(totalEntries, 24);
    zip64Eocd.writeBigUInt64LE(totalEntries, 32);
    zip64Eocd.writeBigUInt64LE(centralDirectorySize, 40);
    zip64Eocd.writeBigUInt64LE(centralDirectoryOffset, 48);
    await this.write(zip64Eocd);

    const zip64Locator = Buffer.alloc(20);
    zip64Locator.writeUInt32LE(0x07064b50, 0);
    zip64Locator.writeUInt32LE(0, 4);
    zip64Locator.writeBigUInt64LE(zip64EocdOffset, 8);
    zip64Locator.writeUInt32LE(1, 16);
    await this.write(zip64Locator);

    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0);
    eocd.writeUInt16LE(0, 4);
    eocd.writeUInt16LE(0, 6);
    eocd.writeUInt16LE(minUInt16(totalEntries), 8);
    eocd.writeUInt16LE(minUInt16(totalEntries), 10);
    eocd.writeUInt32LE(minUInt32(centralDirectorySize), 12);
    eocd.writeUInt32LE(minUInt32(centralDirectoryOffset), 16);
    eocd.writeUInt16LE(0, 20);
    await this.write(eocd);

    if (!this.res.writableEnded) {
      this.res.end();
    }
  }
}

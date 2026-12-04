import { inflateRawSync } from "node:zlib";

export const MAX_MATERIAL_BYTES = 4 * 1024 * 1024;
const MAX_UNPACKED = 24 * 1024 * 1024;
const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export function validateMaterial(bytes: Uint8Array, name: string, mime: string): "pdf" | "docx" {
  if (!bytes.length || bytes.length > MAX_MATERIAL_BYTES) throw new Error("File exceeds 4 MB.");
  const buffer = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const extension = name.split(".").pop()?.toLowerCase();
  if (extension === "pdf") {
    if (mime && mime !== "application/pdf" && mime !== "application/octet-stream") throw new Error("MIME mismatch.");
    if (buffer.subarray(0, 5).toString("ascii") !== "%PDF-") throw new Error("Invalid PDF signature.");
    return "pdf";
  }
  if (extension !== "docx" || (mime && mime !== DOCX_MIME && mime !== "application/octet-stream")) throw new Error("Unsupported format.");
  if (buffer.length < 22 || buffer.readUInt32LE(0) !== 0x04034b50) throw new Error("Invalid DOCX signature.");
  let end = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65557); i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50 && i + 22 + buffer.readUInt16LE(i + 20) === buffer.length) { end = i; break; }
  }
  if (end < 0) throw new Error("Missing ZIP directory.");
  const count = buffer.readUInt16LE(end + 10);
  if (!count || count > 1000 || buffer.readUInt16LE(end + 4) || buffer.readUInt16LE(end + 6) || buffer.readUInt16LE(end + 8) !== count) throw new Error("Unsupported archive.");
  let offset = buffer.readUInt32LE(end + 16);
  const directoryEnd = offset + buffer.readUInt32LE(end + 12);
  if (directoryEnd !== end) throw new Error("Invalid ZIP directory bounds.");
  const entries = new Set<string>();
  let total = 0;
  for (let i = 0; i < count; i++) {
    if (offset + 46 > directoryEnd || buffer.readUInt32LE(offset) !== 0x02014b50) throw new Error("Invalid ZIP entry.");
    const flags = buffer.readUInt16LE(offset + 8), method = buffer.readUInt16LE(offset + 10);
    const packed = buffer.readUInt32LE(offset + 20), unpacked = buffer.readUInt32LE(offset + 24);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const next = offset + 46 + nameLength + buffer.readUInt16LE(offset + 30) + buffer.readUInt16LE(offset + 32);
    if (next > directoryEnd || flags & 1 || ![0,8].includes(method)) throw new Error("Unsupported ZIP entry.");
    const entry = buffer.subarray(offset + 46, offset + 46 + nameLength).toString("utf8");
    if (entries.has(entry) || entry.includes("..") || entry.startsWith("/") || entry.includes("\\")) throw new Error("Unsafe ZIP path.");
    entries.add(entry);
    total += unpacked;
    if (total > MAX_UNPACKED || unpacked > Math.max(packed * 200, 1024 * 1024)) throw new Error("Archive expansion limit.");
    const local = buffer.readUInt32LE(offset + 42);
    if (local + 30 > buffer.readUInt32LE(end + 16) || buffer.readUInt32LE(local) !== 0x04034b50 || buffer.readUInt16LE(local + 8) !== method || buffer.readUInt16LE(local + 6) !== flags) throw new Error("Invalid local ZIP header.");
    const localNameLength = buffer.readUInt16LE(local + 26);
    if (buffer.subarray(local + 30, local + 30 + localNameLength).toString("utf8") !== entry) throw new Error("ZIP filename mismatch.");
    const dataStart = local + 30 + localNameLength + buffer.readUInt16LE(local + 28);
    if (dataStart + packed > buffer.readUInt32LE(end + 16)) throw new Error("Invalid ZIP data bounds.");
    // Enforce actual expansion, even if an attacker lies in the directory sizes.
    const data = buffer.subarray(dataStart, dataStart + packed);
    const decoded = method === 8 ? inflateRawSync(data, { maxOutputLength: Math.max(1, unpacked) }) : data;
    if (decoded.length !== unpacked) throw new Error("ZIP size mismatch.");
    offset = next;
  }
  if (offset !== directoryEnd || !entries.has("[Content_Types].xml") || !entries.has("word/document.xml")) throw new Error("Not a Word document.");
  return "docx";
}

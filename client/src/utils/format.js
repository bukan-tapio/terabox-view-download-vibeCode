export function formatSize(bytes) {
  const n = parseInt(bytes, 10);
  if (!n) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(2)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}

export function parseSurl(input) {
  try {
    if (input.includes("surl=")) return new URL(input).searchParams.get("surl");
    if (input.includes("/s/")) return input.split("/s/")[1].split("?")[0];
  } catch {
    // fall through
  }
  return input;
}

export const IMAGE_EXTS = new Set([
  "jpg", "jpeg", "png", "webp", "gif", "bmp", "tiff", "heic",
]);

export const VIDEO_EXTS = new Set([
  "mp4", "mkv", "avi", "mov", "wmv", "flv", "webm", "m4v", "ts", "rmvb",
]);

const EXT_LABEL = {
  pdf: "PDF",
  zip: "ZIP", rar: "RAR", "7z": "7Z",
  mp3: "AUD", wav: "AUD", flac: "AUD", aac: "AUD", ogg: "AUD",
  txt: "TXT", doc: "DOC", docx: "DOC",
  xls: "XLS", xlsx: "XLS",
  ppt: "PPT", pptx: "PPT",
};

export function getFileTypeLabel(name = "") {
  const ext = name.split(".").pop().toLowerCase();
  if (IMAGE_EXTS.has(ext)) return "IMG";
  if (VIDEO_EXTS.has(ext)) return "VID";
  return EXT_LABEL[ext] || "FILE";
}

export function getThumbUrl(file) {
  if (!file.thumbs) return null;
  if (typeof file.thumbs === "string") return file.thumbs;
  return file.thumbs.url3 || file.thumbs.url2 || file.thumbs.url1 || null;
}

export function isDir(file) {
  return file.isdir == 1 || file.isdir === "1";
}

export function sortFiles(list) {
  const folders = list.filter(isDir);
  const files = list.filter((f) => !isDir(f));
  return [...folders, ...files];
}

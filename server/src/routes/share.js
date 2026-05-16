import { Router } from "express";
import { Readable } from "stream";
import { pipeline } from "stream/promises";
import { teraboxClient } from "../services/terabox.js";
import { ZipStreamWriter, sanitizeZipPath, uniqueZipPath } from "../utils/zipStream.js";

export const shareRouter = Router();

const DOWNLOAD_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Referer": "https://www.terabox.com/",
  "Origin": "https://www.terabox.com",
};

function isDir(file) {
  return file?.isdir == 1 || file?.isdir === "1";
}

function normaliseDir(dir = "") {
  if (!dir || dir === "/") return "";
  return dir.startsWith("/") ? dir : `/${dir}`;
}

function safeFolderName(dir = "") {
  const normalized = normaliseDir(dir);
  if (!normalized) return "terabox-folder";
  const last = normalized.split("/").filter(Boolean).pop();
  return sanitizeZipPath(last || "terabox-folder").replace(/\//g, "-");
}

function makeChildDir(parentDir, item) {
  if (item?.path) return item.path;
  const name = item?.server_filename || "folder";
  const prefix = normaliseDir(parentDir);
  return `${prefix}/${name}`.replace(/\/+/g, "/");
}

function makeZipChildPath(parentZipPath, name) {
  const safeName = sanitizeZipPath(name || "file");
  return parentZipPath ? `${parentZipPath}/${safeName}` : safeName;
}

function getDlinkFromResponse(dl) {
  const dlinkEntry = Array.isArray(dl?.dlink) ? dl.dlink[0] : dl?.dlink;
  if (typeof dlinkEntry === "string") return dlinkEntry;
  return dlinkEntry?.dlink || null;
}

function safeAttachmentName(name = "download") {
  const safe = sanitizeZipPath(name || "download").split("/").filter(Boolean).pop() || "download";
  return safe.replace(/["\r\n]/g, "_");
}

function inferContentTypeFromName(name = "") {
  const ext = String(name).split(".").pop().toLowerCase();
  const map = {
    jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif",
    mp4: "video/mp4", mkv: "video/x-matroska", webm: "video/webm", mov: "video/quicktime",
    mp3: "audio/mpeg", wav: "audio/wav", flac: "audio/flac",
    pdf: "application/pdf", zip: "application/zip", rar: "application/vnd.rar",
    txt: "text/plain; charset=utf-8",
  };
  return map[ext] || "application/octet-stream";
}

async function resolveShareDlink(surl, fsId) {
  let dl;
  try {
    dl = await teraboxClient.client.shortUrlDownload(surl, [fsId]);
  } catch {
    dl = await teraboxClient.client.download([fsId]);
  }
  return getDlinkFromResponse(dl);
}

async function collectShareFiles({ surl, dir = "", zipBase = "", files = [], depth = 0, maxFiles = 500 }) {
  if (depth > 12) {
    const err = new Error("Struktur folder terlalu dalam untuk diproses otomatis");
    err.status = 413;
    throw err;
  }

  if (files.length >= maxFiles) {
    const err = new Error(`Terlalu banyak file untuk ZIP otomatis. Batas saat ini ${maxFiles} file.`);
    err.status = 413;
    throw err;
  }

  const data = await teraboxClient.client.shortUrlList(surl, dir || "");
  const list = Array.isArray(data?.list) ? data.list : [];

  for (const item of list) {
    if (files.length >= maxFiles) {
      const err = new Error(`Terlalu banyak file untuk ZIP otomatis. Batas saat ini ${maxFiles} file.`);
      err.status = 413;
      throw err;
    }

    const name = item?.server_filename || item?.filename || "file";
    if (isDir(item)) {
      await collectShareFiles({
        surl,
        dir: makeChildDir(dir, item),
        zipBase: makeZipChildPath(zipBase, name),
        files,
        depth: depth + 1,
        maxFiles,
      });
    } else {
      files.push({
        fsId: item?.fs_id,
        dlink: item?.dlink || null,
        size: item?.size || 0,
        zipPath: makeZipChildPath(zipBase, name),
      });
    }
  }

  return files;
}

async function fetchDownloadStream(dlink) {
  const upstream = await fetch(dlink, {
    headers: DOWNLOAD_HEADERS,
    redirect: "follow",
  });

  if (!upstream.ok && upstream.status !== 206) {
    const body = await upstream.text().catch(() => "");
    throw new Error(`Upstream error ${upstream.status}: ${body.slice(0, 120)}`);
  }

  if (!upstream.body) {
    throw new Error("Download stream tidak tersedia");
  }

  return Readable.fromWeb(upstream.body);
}

/** GET /api/share/info?surl=xxx */
shareRouter.get("/info", async (req, res, next) => {
  try {
    const { surl } = req.query;
    if (!surl) {
      const err = new Error("surl is required");
      err.status = 400;
      throw err;
    }
    const info = await teraboxClient.client.shortUrlInfo(surl);
    res.json(info);
  } catch (err) {
    next(err);
  }
});

/** GET /api/share/zip-info?surl=xxx&dir=/folder — calculate folder ZIP metadata before confirmation */
shareRouter.get("/zip-info", async (req, res, next) => {
  try {
    const { surl, dir } = req.query;
    if (!surl) {
      const err = new Error("surl is required");
      err.status = 400;
      throw err;
    }

    const maxFiles = Number.parseInt(process.env.MAX_ZIP_FILES || "500", 10);
    const currentDir = normaliseDir(dir || "");
    const files = await collectShareFiles({ surl, dir: currentDir, maxFiles });
    if (files.length === 0) {
      const err = new Error("Tidak ada file yang bisa dimasukkan ke ZIP");
      err.status = 404;
      throw err;
    }

    const totalSize = files.reduce((sum, file) => sum + (Number.parseInt(file.size, 10) || 0), 0);
    const archiveName = `${safeFolderName(currentDir)}.zip`;

    res.json({
      archiveName,
      totalFiles: files.length,
      totalSize,
    });
  } catch (err) {
    next(err);
  }
});

/** GET /api/share/download-file?surl=xxx&fs_id=yyy&name=file.ext — stream one share file through backend */
shareRouter.get("/download-file", async (req, res, next) => {
  try {
    const { surl, fs_id, name, dlink: dlinkParam } = req.query;
    if (!surl || (!fs_id && !dlinkParam)) {
      const err = new Error("surl and fs_id or dlink are required");
      err.status = 400;
      throw err;
    }

    const filename = safeAttachmentName(name || "download");
    let dlink = dlinkParam || null;
    if (!dlink) {
      dlink = await resolveShareDlink(surl, fs_id);
    }

    if (!dlink || typeof dlink !== "string") {
      const err = new Error("link download tidak tersedia");
      err.status = 404;
      throw err;
    }

    const headers = { ...DOWNLOAD_HEADERS };
    if (req.headers.range) headers.Range = req.headers.range;

    const upstream = await fetch(dlink, {
      headers,
      redirect: "follow",
    });

    if (!upstream.ok && upstream.status !== 206) {
      const body = await upstream.text().catch(() => "");
      throw new Error(`Upstream error ${upstream.status}: ${body.slice(0, 120)}`);
    }

    if (!upstream.body) {
      throw new Error("Download stream tidak tersedia");
    }

    const contentType = upstream.headers.get("content-type") || inferContentTypeFromName(filename);
    const contentLength = upstream.headers.get("content-length");
    const contentRange = upstream.headers.get("content-range");
    const status = req.headers.range && upstream.status === 206 ? 206 : 200;

    res.status(status);
    res.setHeader("Content-Type", contentType);
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`);
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (contentLength) res.setHeader("Content-Length", contentLength);
    if (contentRange) res.setHeader("Content-Range", contentRange);

    const nodeStream = Readable.fromWeb(upstream.body);
    req.on("close", () => nodeStream.destroy());
    await pipeline(nodeStream, res).catch(() => {});
  } catch (err) {
    next(err);
  }
});

/** GET /api/share/download-zip?surl=xxx&dir=/folder — stream current folder as ZIP from backend */
shareRouter.get("/download-zip", async (req, res, next) => {
  try {
    const { surl, dir } = req.query;
    if (!surl) {
      const err = new Error("surl is required");
      err.status = 400;
      throw err;
    }

    const maxFiles = Number.parseInt(process.env.MAX_ZIP_FILES || "500", 10);
    const currentDir = normaliseDir(dir || "");
    const files = await collectShareFiles({ surl, dir: currentDir, maxFiles });

    if (files.length === 0) {
      const err = new Error("Tidak ada file yang bisa dimasukkan ke ZIP");
      err.status = 404;
      throw err;
    }

    const archiveName = `${safeFolderName(currentDir)}.zip`;
    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", `attachment; filename="${archiveName}"; filename*=UTF-8''${encodeURIComponent(archiveName)}`);
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");

    const zip = new ZipStreamWriter(res);
    const usedNames = new Set();
    const errors = [];


    for (const file of files) {
      if (res.destroyed || res.writableEnded) return;
      if (!file.fsId && !file.dlink) {
        errors.push(`${file.zipPath}: fs_id tidak tersedia`);
        continue;
      }

      const zipPath = uniqueZipPath(file.zipPath, usedNames);

      try {
        const dlink = file.dlink || await resolveShareDlink(surl, file.fsId);
        if (!dlink) throw new Error("link download tidak tersedia");

        const stream = await fetchDownloadStream(dlink);
        await zip.addStream(zipPath, stream);
      } catch (err) {
        errors.push(`${zipPath}: ${err.message}`);
      }
    }

    if (errors.length > 0 && !res.destroyed && !res.writableEnded) {
      await zip.addBuffer("download-errors.txt", Buffer.from(errors.join("\n"), "utf8"));
    }

    if (!res.destroyed && !res.writableEnded) {
      await zip.finish();
    }
  } catch (err) {
    next(err);
  }
});

/** GET /api/share/download?surl=xxx&fs_id=yyy — download link for share file
 *  MUST be registered BEFORE the "/" catch-all route */
shareRouter.get("/download", async (req, res, next) => {
  try {
    const { surl, fs_id } = req.query;
    if (!surl || !fs_id) {
      const err = new Error("surl and fs_id are required");
      err.status = 400;
      throw err;
    }
    let dl;
    try {
      dl = await teraboxClient.client.shortUrlDownload(surl, [fs_id]);
    } catch {
      dl = await teraboxClient.client.download([fs_id]);
    }
    res.json(dl);
  } catch (err) {
    next(err);
  }
});

/** GET /api/share?surl=xxx&dir=yyy — list files in share
 *  MUST be last — "/" catches everything */
shareRouter.get("/", async (req, res, next) => {
  try {
    const { surl, dir } = req.query;
    if (!surl) {
      const err = new Error("surl is required");
      err.status = 400;
      throw err;
    }
    const files = await teraboxClient.client.shortUrlList(surl, dir || "");
    res.json(files);
  } catch (err) {
    next(err);
  }
});

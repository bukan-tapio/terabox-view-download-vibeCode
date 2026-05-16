import { Router } from "express";
import { teraboxClient } from "../services/terabox.js";

export const fileRouter = Router();

/** GET /api/files?dir=/ */
fileRouter.get("/", async (req, res, next) => {
  try {
    const dir = req.query.dir || "/";
    const files = await teraboxClient.client.getRemoteDir(dir);
    res.json(files);
  } catch (err) {
    next(err);
  }
});

/** GET /api/files/download?fs_id=xxx */
fileRouter.get("/download", async (req, res, next) => {
  try {
    const { fs_id } = req.query;
    if (!fs_id) {
      const err = new Error("fs_id is required");
      err.status = 400;
      throw err;
    }
    const dl = await teraboxClient.client.download([fs_id]);
    res.json(dl);
  } catch (err) {
    next(err);
  }
});

/** Infer a video content-type from file extension */
function inferVideoContentType(url) {
  try {
    const pathname = new URL(url).pathname.toLowerCase();
    if (pathname.endsWith(".mkv")) return "video/x-matroska";
    if (pathname.endsWith(".webm")) return "video/webm";
    if (pathname.endsWith(".avi")) return "video/x-msvideo";
    if (pathname.endsWith(".mov")) return "video/quicktime";
    if (pathname.endsWith(".ts")) return "video/mp2t";
  } catch {
    // ignore
  }
  return "video/mp4";
}

/** GET /api/files/stream?fs_id=xxx&name=filename.ext — proxy stream video */
fileRouter.get("/stream", async (req, res, next) => {
  try {
    const { fs_id, name, dlink: dlinkParam } = req.query;

    // dlink can be pre-resolved by client (share mode / file.dlink from listing)
    // fs_id is required only when dlink is not provided
    if (!fs_id && !dlinkParam) {
      const err = new Error("fs_id or dlink is required");
      err.status = 400;
      throw err;
    }

    let dlink = dlinkParam || null;
    if (!dlink) {
      // Resolve dlink via Terabox API using fs_id
      const dl = await teraboxClient.client.download([fs_id]);
      const dlinkEntry = Array.isArray(dl.dlink) ? dl.dlink[0] : dl.dlink;
      dlink = dlinkEntry?.dlink ?? dlinkEntry ?? null;
    }

    if (!dlink || typeof dlink !== "string") {
      throw new Error("No download link available");
    }

    console.log(`[stream] fs_id=${fs_id} dlink=${dlink.substring(0, 80)}...`);

    // Proxy the request to Terabox with proper headers, following redirects
    const range = req.headers.range;
    const fetchHeaders = {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "Referer": "https://www.terabox.com/",
      "Origin": "https://www.terabox.com",
    };
    if (range) fetchHeaders["Range"] = range;

    const upstream = await fetch(dlink, {
      headers: fetchHeaders,
      redirect: "follow",   // ← critical: follow Terabox CDN redirects
    });

    if (!upstream.ok && upstream.status !== 206) {
      const body = await upstream.text();
      console.error(`[stream] upstream error ${upstream.status}:`, body.substring(0, 200));
      throw new Error(`Upstream error ${upstream.status}: ${body.substring(0, 100)}`);
    }

    // Determine correct content-type
    // Terabox sometimes returns "text/plain" for video — fix it
    let contentType = upstream.headers.get("content-type") || "";
    const isInvalidType = !contentType || contentType.startsWith("text/") || contentType === "application/octet-stream";
    if (isInvalidType) {
      // Try to infer from the filename hint or the final redirect URL
      const finalUrl = upstream.url || dlink;
      const hintName = name || "";
      const ext = hintName.split(".").pop().toLowerCase();
      const extMap = {
        mkv: "video/x-matroska", webm: "video/webm",
        avi: "video/x-msvideo", mov: "video/quicktime",
        ts: "video/mp2t", m4v: "video/mp4", wmv: "video/x-ms-wmv",
        flv: "video/x-flv",
      };
      contentType = extMap[ext] || inferVideoContentType(finalUrl);
    }

    const status = range ? (upstream.status === 206 ? 206 : 200) : 200;
    const contentLength = upstream.headers.get("content-length");
    const contentRange = upstream.headers.get("content-range");

    res.setHeader("Content-Type", contentType);
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Cache-Control", "no-store");
    if (contentLength) res.setHeader("Content-Length", contentLength);
    if (contentRange) res.setHeader("Content-Range", contentRange);

    res.status(status);

    // Stream body efficiently using Node.js pipeline
    if (upstream.body) {
      const { pipeline } = await import("stream");
      const { promisify } = await import("util");
      const pipe = promisify(pipeline);

      // Convert Web ReadableStream → Node Readable
      const { Readable } = await import("stream");
      const nodeStream = Readable.fromWeb(upstream.body);

      req.on("close", () => nodeStream.destroy());
      await pipe(nodeStream, res).catch(() => {});
    } else {
      res.end();
    }

  } catch (err) {
    next(err);
  }
});

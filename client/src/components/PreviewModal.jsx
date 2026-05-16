import { useEffect, useRef, useState } from "react";
import { IMAGE_EXTS, VIDEO_EXTS } from "../utils/format.js";

const overlay = {
  position: "fixed",
  inset: 0,
  background: "rgba(9, 60, 93, 0.86)",
  zIndex: 1000,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  backdropFilter: "blur(4px)",
  animation: "fadeIn 0.2s ease both",
};

const box = {
  position: "relative",
  background: "var(--surface)",
  borderRadius: 16,
  boxShadow: "0 20px 60px rgba(0,0,0,0.6)",
  maxWidth: "90vw",
  maxHeight: "90vh",
  overflow: "hidden",
  display: "flex",
  flexDirection: "column",
};

const header = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  padding: "0.75rem 1rem",
  borderBottom: "1px solid var(--border)",
  background: "var(--surface2)",
};

const titleStyle = {
  fontSize: "0.875rem",
  fontWeight: 800,
  color: "var(--text)",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  maxWidth: "60vw",
};

const headerActions = {
  display: "flex",
  alignItems: "center",
  gap: "0.5rem",
  flexShrink: 0,
};

const downloadBtn = {
  background: "#093C5D",
  border: "none",
  color: "#fff",
  fontSize: "0.78rem",
  fontWeight: 900,
  cursor: "pointer",
  lineHeight: 1,
  padding: "0.5rem 0.75rem",
  borderRadius: 8,
  boxShadow: "0 8px 18px rgba(9,60,93,0.18)",
  flexShrink: 0,
};

const closeBtn = {
  background: "transparent",
  border: "none",
  color: "var(--text-secondary)",
  fontSize: "0.78rem",
  fontWeight: 900,
  cursor: "pointer",
  lineHeight: 1,
  padding: "0.5rem 0.75rem",
  borderRadius: 6,
  flexShrink: 0,
};

const mediaContainer = {
  flex: 1,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "1rem",
  overflow: "auto",
  minWidth: "50vw",
  minHeight: "30vh",
};

/** Resolve fs_id — Terabox uses different field names in different contexts */
function resolveFsId(file) {
  return file.fs_id || file.fid || file.fsId || file.file_id || null;
}

export function PreviewModal({ file, onClose, onDownload, mode, surl }) {
  const videoRef = useRef(null);
  const [streamSrc, setStreamSrc] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [resolving, setResolving] = useState(false);

  useEffect(() => {
    const handleKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [onClose]);

  useEffect(() => {
    return () => {
      if (videoRef.current) {
        videoRef.current.pause();
        videoRef.current.src = "";
      }
    };
  }, []);

  // Resolve stream source whenever file changes
  useEffect(() => {
    if (!file) { setStreamSrc(null); return; }

    const name = file.server_filename || "";
    const ext = name.split(".").pop().toLowerCase();

    if (!VIDEO_EXTS.has(ext)) { setStreamSrc(null); return; }

    setLoadError(null);
    setStreamSrc(null);

    const fsId = resolveFsId(file);
    const fileDlink = file.dlink || null; // Terabox often includes dlink in listing


    if (!fsId && !fileDlink) {
      setLoadError("File tidak dapat di-stream: fs_id dan dlink tidak tersedia.");
      return;
    }

    // Strategy:
    // 1. If file already has dlink → send it to /stream?dlink=... (server proxies it, no extra API call)
    // 2. If no dlink but has fs_id → let server resolve via download API
    if (fileDlink && fsId) {
      // Best case: have both, pass dlink to stream endpoint
      const src = `/api/files/stream?fs_id=${encodeURIComponent(fsId)}&name=${encodeURIComponent(name)}&dlink=${encodeURIComponent(fileDlink)}`;
      setStreamSrc(src);
    } else if (fileDlink) {
      // Have dlink but no fs_id — use a dummy fs_id placeholder, server will use dlink
      const src = `/api/files/stream?fs_id=0&name=${encodeURIComponent(name)}&dlink=${encodeURIComponent(fileDlink)}`;
      setStreamSrc(src);
    } else if (fsId) {
      // Have fs_id but no dlink — if share mode, try to get dlink from share/download endpoint first
      if (mode === "share" && surl) {
        setResolving(true);
        fetch(`/api/share/download?surl=${encodeURIComponent(surl)}&fs_id=${encodeURIComponent(fsId)}`)
          .then((r) => {
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            return r.json();
          })
          .then((data) => {
            const dlinkEntry = Array.isArray(data.dlink) ? data.dlink[0] : data.dlink;
            const resolvedDlink = dlinkEntry?.dlink ?? (typeof dlinkEntry === "string" ? dlinkEntry : null);
            if (resolvedDlink) {
              setStreamSrc(`/api/files/stream?fs_id=${encodeURIComponent(fsId)}&name=${encodeURIComponent(name)}&dlink=${encodeURIComponent(resolvedDlink)}`);
            } else {
              // Fallback: let stream endpoint try with fs_id
              setStreamSrc(`/api/files/stream?fs_id=${encodeURIComponent(fsId)}&name=${encodeURIComponent(name)}`);
            }
          })
          .catch((err) => {
            setStreamSrc(`/api/files/stream?fs_id=${encodeURIComponent(fsId)}&name=${encodeURIComponent(name)}`);
          })
          .finally(() => setResolving(false));
      } else {
        // My files: let stream endpoint handle it directly
        setStreamSrc(`/api/files/stream?fs_id=${encodeURIComponent(fsId)}&name=${encodeURIComponent(name)}`);
      }
    }
  }, [file, mode, surl]);

  if (!file) return null;

  const name = file.server_filename || "";
  const ext = name.split(".").pop().toLowerCase();
  const isVideo = VIDEO_EXTS.has(ext);
  const isImage = IMAGE_EXTS.has(ext);
  const thumbUrl = file.thumbs?.url3 || file.thumbs?.url2 || file.thumbs?.url1 || null;

  // Duration from Terabox metadata
  const rawDuration = file.duration || file.video_info?.duration || null;
  const durationStr = (() => {
    if (!rawDuration || rawDuration <= 0) return null;
    const h = Math.floor(rawDuration / 3600);
    const m = Math.floor((rawDuration % 3600) / 60);
    const s = Math.floor(rawDuration % 60);
    if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    return `${m}:${String(s).padStart(2, "0")}`;
  })();

  const handleOverlayClick = (e) => {
    if (e.target === e.currentTarget) onClose();
  };

  return (
    <div style={overlay} onClick={handleOverlayClick}>
      <div style={box}>
        <div style={header}>
          <div style={{ minWidth: 0, overflow: "hidden" }}>
            <div style={titleStyle}>{name}</div>
            {isVideo && durationStr && (
              <div style={{ fontSize: "0.72rem", color: "var(--text-secondary)", marginTop: "2px", fontVariantNumeric: "tabular-nums" }}>
                Durasi {durationStr} &nbsp;·&nbsp; Full video
              </div>
            )}
          </div>
          <div style={headerActions}>
            <button
              type="button"
              style={downloadBtn}
              onClick={() => onDownload?.(file)}
            >
              Download
            </button>
            <button style={closeBtn} onClick={onClose} title="Tutup (Esc)">Tutup</button>
          </div>
        </div>

        <div style={mediaContainer}>
          {/* Video: resolving state */}
          {isVideo && resolving && (
            <div style={{ color: "var(--text-secondary)", textAlign: "center", padding: "2rem" }}>
              <div style={{ fontSize: "0.72rem", fontWeight: 900, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: "0.75rem" }}>Loading</div>
              <p style={{ fontSize: "0.875rem" }}>Mempersiapkan stream...</p>
            </div>
          )}

          {/* Video: ready to play */}
          {isVideo && !resolving && streamSrc && (
            <video
              ref={videoRef}
              key={streamSrc}
              src={streamSrc}
              controls
              autoPlay
              playsInline
              style={{
                maxWidth: "80vw",
                maxHeight: "75vh",
                borderRadius: 8,
                background: "#000",
              }}
              onError={(e) => {
                const err = e.target.error;
                setLoadError(`Gagal memuat video: ${err?.message || "format tidak didukung browser"} (code ${err?.code})`);
                setStreamSrc(null);
              }}
            />
          )}

          {/* Video: error / no src */}
          {isVideo && !resolving && !streamSrc && (
            <div style={{ color: "var(--text-secondary)", textAlign: "center", padding: "2rem", maxWidth: 380 }}>
              <div style={{ fontSize: "0.72rem", fontWeight: 900, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: "1rem" }}>Error</div>
              <p style={{ fontSize: "0.875rem", lineHeight: 1.6 }}>
                {loadError || "Video tidak dapat diputar."}
              </p>
              {file.dlink && (
                <a
                  href={file.dlink}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: "inline-block",
                    marginTop: "1rem",
                    padding: "0.5rem 1.25rem",
                    background: "var(--navy)",
                    color: "#fff",
                    borderRadius: 8,
                    fontSize: "0.8rem",
                    textDecoration: "none",
                  }}
                >
                  Buka / Download Langsung
                </a>
              )}
            </div>
          )}

          {/* Image */}
          {isImage && thumbUrl && (
            <img
              src={thumbUrl}
              alt={name}
              style={{ maxWidth: "80vw", maxHeight: "75vh", borderRadius: 8, objectFit: "contain" }}
              onError={(e) => { e.target.style.display = "none"; }}
            />
          )}

          {isImage && !thumbUrl && (
            <div style={{ color: "var(--text-secondary)", textAlign: "center", padding: "2rem" }}>
              <div style={{ fontSize: "0.72rem", fontWeight: 900, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: "1rem" }}>Preview</div>
              <p>Preview tidak tersedia</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

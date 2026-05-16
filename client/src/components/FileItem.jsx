import { memo } from "react";
import {
  IMAGE_EXTS,
  VIDEO_EXTS,
  getFileTypeLabel,
  getThumbUrl,
  formatSize,
  isDir,
} from "../utils/format.js";

const s = {
  item: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) auto auto",
    alignItems: "center",
    gap: "1rem",
    padding: "0.78rem 1rem",
    borderBottom: "1px solid var(--border)",
    cursor: "pointer",
    transition: "background 0.15s",
  },
  fileName: {
    display: "flex",
    alignItems: "center",
    gap: "0.75rem",
    minWidth: 0,
  },
  iconWrap: {
    width: 92,
    height: 72,
    borderRadius: 14,
    flexShrink: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    position: "relative",
    background: "linear-gradient(135deg, var(--surface2), var(--surface3))",
    border: "1px solid var(--border)",
    boxShadow: "0 8px 18px rgba(9,60,93,0.08)",
  },
  typeBadge: {
    minWidth: 44,
    padding: "0.35rem 0.5rem",
    borderRadius: 999,
    background: "rgba(9,60,93,0.92)",
    color: "#fff",
    fontFamily: "Inter, Fira Sans, sans-serif",
    fontSize: "0.68rem",
    fontWeight: 900,
    letterSpacing: "0.05em",
    textAlign: "center",
  },
  folderBadge: {
    background: "linear-gradient(135deg, var(--accent), var(--highlight))",
    color: "var(--primary)",
  },
  thumb: { width: "100%", height: "100%", objectFit: "cover" },
  playBadge: {
    position: "absolute",
    inset: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "rgba(9,60,93,0.32)",
    color: "#fff",
    flexDirection: "column",
    gap: "6px",
  },
  playCircle: {
    width: 34,
    height: 34,
    borderRadius: "50%",
    background: "rgba(255,255,255,0.9)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0 8px 18px rgba(0,0,0,0.24)",
  },
  playTriangle: {
    width: 0,
    height: 0,
    borderTop: "7px solid transparent",
    borderBottom: "7px solid transparent",
    borderLeft: "11px solid var(--primary)",
    marginLeft: 3,
  },
  durationBadge: {
    fontFamily: "Inter, Fira Sans, sans-serif",
    fontSize: "0.66rem",
    fontWeight: 800,
    background: "rgba(0,0,0,0.5)",
    padding: "2px 6px",
    borderRadius: 999,
    fontVariantNumeric: "tabular-nums",
  },
  labelWrap: {
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    gap: "0.2rem",
  },
  label: {
    fontSize: "0.9rem",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  meta: {
    fontFamily: "Inter, Fira Sans, sans-serif",
    fontSize: "0.7rem",
    fontWeight: 700,
    color: "var(--muted)",
    textTransform: "uppercase",
    letterSpacing: "0.4px",
  },
  folderLabel: { color: "var(--primary)", fontWeight: 800 },
  fileLabel: { color: "var(--text)", fontWeight: 500 },
  size: {
    fontFamily: "Inter, Fira Sans, sans-serif",
    fontSize: "0.75rem",
    fontWeight: 600,
    color: "var(--muted)",
    whiteSpace: "nowrap",
    textAlign: "right",
  },
  downloadBtn: {
    border: "1px solid rgba(9,60,93,0.14)",
    borderRadius: 10,
    background: "#093C5D",
    color: "#fff",
    minHeight: 36,
    padding: "0.45rem 0.75rem",
    fontFamily: "League Spartan, Fira Sans, sans-serif",
    fontSize: "0.83rem",
    fontWeight: 850,
    boxShadow: "0 8px 18px rgba(9,60,93,0.16)",
    whiteSpace: "nowrap",
  },
  actionPlaceholder: {
    width: 82,
  },
  duration: {
    fontSize: "0.7rem",
    color: "var(--secondary)",
    marginTop: "2px",
    fontVariantNumeric: "tabular-nums",
  },
};

function formatDuration(seconds) {
  if (!seconds || seconds <= 0) return null;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const sec = Math.floor(seconds % 60);
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  return `${m}:${String(sec).padStart(2, "0")}`;
}

function FileTypeBadge({ label, folder = false }) {
  return <span style={{ ...s.typeBadge, ...(folder ? s.folderBadge : {}) }}>{label}</span>;
}

function FileIcon({ file, priority = false }) {
  const name = file.server_filename || "";
  const ext = name.split(".").pop().toLowerCase();
  const isImage = IMAGE_EXTS.has(ext);
  const isVideo = VIDEO_EXTS.has(ext);
  const typeLabel = getFileTypeLabel(name);
  const thumbUrl = getThumbUrl(file);
  const dur = formatDuration(file.duration || file.video_info?.duration);

  if ((isImage || isVideo) && thumbUrl) {
    return (
      <div style={s.iconWrap}>
        <img
          src={thumbUrl}
          alt={name}
          style={s.thumb}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={priority ? "high" : "low"}
          onError={(e) => {
            e.target.style.display = "none";
          }}
        />
        {isVideo && (
          <div style={s.playBadge}>
            <span style={s.playCircle} aria-hidden="true">
              <span style={s.playTriangle} />
            </span>
            {dur && <span style={s.durationBadge}>{dur}</span>}
          </div>
        )}
      </div>
    );
  }

  return (
    <div style={s.iconWrap}>
      <FileTypeBadge label={typeLabel} />
    </div>
  );
}

function FileItemComponent({ file, index, onEnterFolder, onDownload, onPreview, mode }) {
  const folder = isDir(file);
  const name = file.server_filename || "";
  const ext = name.split(".").pop().toLowerCase();
  const isVideo = VIDEO_EXTS.has(ext);
  const isImage = IMAGE_EXTS.has(ext);
  const dur = formatDuration(file.duration || file.video_info?.duration);

  const handleClick = () => {
    if (folder) {
      onEnterFolder(file.path, file.server_filename);
    } else if (isVideo || isImage) {
      onPreview(file);
    }
  };

  const handleDownloadClick = (event) => {
    event.stopPropagation();
    if (!folder) onDownload(file);
  };

  return (
    <div
      className="tb-file-item"
      style={s.item}
      onClick={handleClick}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = "var(--surface2)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = "transparent";
      }}
    >
      <div style={s.fileName}>
        {folder ? (
          <div style={s.iconWrap}>
            <FileTypeBadge label="DIR" folder />
          </div>
        ) : (
          <FileIcon file={file} priority={index < 8} />
        )}
        <span style={s.labelWrap}>
          <span style={{ ...s.label, ...(folder ? s.folderLabel : s.fileLabel) }}>
            {file.server_filename}
          </span>
          <span style={s.meta}>{folder ? "Folder" : getFileTypeLabel(name)}</span>
        </span>
      </div>

      <div className="tb-file-item-size" style={s.size}>
        {folder ? "—" : formatSize(file.size)}
        {isVideo && dur && <div style={s.duration}>{dur}</div>}
      </div>

      {folder ? (
        <div className="tb-file-item-action" style={s.actionPlaceholder} />
      ) : (
        <div className="tb-file-item-action">
          <button
            type="button"
            style={s.downloadBtn}
            onClick={handleDownloadClick}
            onMouseEnter={(e) => {
              e.currentTarget.style.opacity = "0.9";
              e.currentTarget.style.transform = "translateY(-1px)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.opacity = "1";
              e.currentTarget.style.transform = "translateY(0)";
            }}
          >
            Download
          </button>
        </div>
      )}
    </div>
  );
}

export const FileItem = memo(FileItemComponent);

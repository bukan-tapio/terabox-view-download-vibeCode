import { FileItem } from "./FileItem.jsx";
import { Breadcrumb } from "./Breadcrumb.jsx";
import { IMAGE_EXTS, VIDEO_EXTS, isDir } from "../utils/format.js";

// Inject responsive helper once for inline-style components.
if (typeof document !== "undefined" && !document.getElementById("tb-file-browser-style")) {
  const sheet = document.createElement("style");
  sheet.id = "tb-file-browser-style";
  sheet.textContent = `
    @media (min-width: 640px) {
      .tb-input-section { flex-direction: row !important; }
      .tb-input-wrap { flex: 1 !important; }
    }

    @media (max-width: 560px) {
      .tb-file-item {
        grid-template-columns: 1fr !important;
        gap: 0.55rem !important;
      }
      .tb-file-item-size,
      .tb-file-item-action {
        margin-left: 107px !important;
        text-align: left !important;
      }
      .tb-file-item-action button {
        width: 100% !important;
      }
      .tb-list-header {
        grid-template-columns: 1fr auto !important;
      }
      .tb-list-header-action {
        display: none !important;
      }
    }
  `;
  document.head.appendChild(sheet);
}

const s = {
  inputSection: {
    background: "linear-gradient(135deg, var(--surface), var(--surface2))",
    border: "1px solid var(--border)",
    borderRadius: 16,
    padding: "1rem",
    marginBottom: "0.85rem",
    display: "flex",
    flexDirection: "column",
    gap: "0.65rem",
    boxShadow: "var(--shadow-sm)",
  },
  inputLabel: {
    fontFamily: "Inter, Fira Sans, sans-serif",
    fontSize: "0.74rem",
    fontWeight: 800,
    color: "var(--text-secondary)",
    textTransform: "uppercase",
    letterSpacing: "0.6px",
  },
  inputRow: {
    display: "flex",
    gap: "0.6rem",
    alignItems: "stretch",
    flexDirection: "column",
  },
  inputRowDesktop: {
    display: "flex",
    gap: "0.6rem",
    alignItems: "stretch",
    flexDirection: "row",
  },
  inputWrap: { flex: 1 },
  input: {
    width: "100%",
    background: "var(--surface)",
    border: "1.5px solid var(--border)",
    borderRadius: 12,
    padding: "0.75rem 1rem",
    color: "var(--text)",
    fontFamily: "Fira Sans, Inter, sans-serif",
    fontSize: "0.9rem",
    outline: "none",
    boxSizing: "border-box",
  },
  loadBtn: {
    padding: "0.75rem 1.45rem",
    borderRadius: 12,
    border: "none",
    background: "linear-gradient(135deg, var(--primary), var(--secondary))",
    color: "#fff",
    fontWeight: 900,
    fontSize: "0.86rem",
    boxShadow: "0 8px 20px rgba(9,60,93,0.22)",
    transition: "all 0.2s",
    whiteSpace: "nowrap",
    width: "100%",
  },
  summary: {
    background: "linear-gradient(135deg, rgba(9,60,93,0.98), rgba(59,117,151,0.96))",
    border: "1px solid rgba(111,209,215,0.28)",
    borderRadius: 18,
    padding: "1rem",
    marginBottom: "0.85rem",
    boxShadow: "var(--shadow-md)",
    color: "#fff",
    overflow: "hidden",
    position: "relative",
  },
  summaryGlow: {
    position: "absolute",
    width: 160,
    height: 160,
    borderRadius: "50%",
    right: -60,
    top: -70,
    background: "rgba(93,248,216,0.26)",
    filter: "blur(2px)",
    pointerEvents: "none",
  },
  summaryLabel: {
    position: "relative",
    fontFamily: "Inter, Fira Sans, sans-serif",
    fontSize: "0.72rem",
    fontWeight: 800,
    letterSpacing: "0.7px",
    textTransform: "uppercase",
    color: "rgba(255,255,255,0.78)",
    marginBottom: "0.45rem",
  },
  summaryMain: {
    position: "relative",
    fontFamily: "League Spartan, Fira Sans, sans-serif",
    fontSize: "2rem",
    fontWeight: 800,
    lineHeight: 1,
    letterSpacing: "-0.03em",
    marginBottom: "0.5rem",
  },
  summaryDetail: {
    position: "relative",
    fontSize: "0.92rem",
    lineHeight: 1.55,
    color: "rgba(255,255,255,0.88)",
    marginBottom: "0.85rem",
  },
  summaryGrid: {
    position: "relative",
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(115px, 1fr))",
    gap: "0.55rem",
  },
  summaryStat: {
    background: "rgba(255,255,255,0.1)",
    border: "1px solid rgba(255,255,255,0.14)",
    borderRadius: 14,
    padding: "0.65rem 0.75rem",
    backdropFilter: "blur(6px)",
  },
  summaryNum: {
    display: "block",
    fontFamily: "League Spartan, Fira Sans, sans-serif",
    fontSize: "1.35rem",
    fontWeight: 800,
    lineHeight: 1,
    color: "var(--highlight)",
    marginBottom: "0.18rem",
  },
  summaryName: {
    display: "block",
    fontFamily: "Inter, Fira Sans, sans-serif",
    fontSize: "0.7rem",
    fontWeight: 800,
    color: "rgba(255,255,255,0.74)",
    textTransform: "uppercase",
    letterSpacing: "0.5px",
  },
  downloadSection: {
    marginBottom: "0.85rem",
  },
  downloadBtn: {
    width: "100%",
    border: "none",
    borderRadius: 14,
    padding: "0.88rem 1rem",
    background: "#093C5D",
    color: "#fff",
    fontFamily: "League Spartan, Fira Sans, sans-serif",
    fontSize: "1rem",
    fontWeight: 850,
    letterSpacing: "0.01em",
    boxShadow: "0 12px 26px rgba(9,60,93,0.16)",
    cursor: "pointer",
    transition: "transform 0.18s ease, box-shadow 0.18s ease, opacity 0.18s ease",
  },
  downloadHint: {
    margin: "0.42rem 0 0",
    fontFamily: "Inter, Fira Sans, sans-serif",
    fontSize: "0.72rem",
    lineHeight: 1.45,
    color: "var(--muted)",
    textAlign: "center",
  },
  fileList: {
    background: "var(--surface)",
    border: "1px solid var(--border)",
    borderRadius: 16,
    overflow: "hidden",
    boxShadow: "var(--shadow-sm)",
  },
  listHeader: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) auto auto",
    gap: "1rem",
    padding: "0.68rem 1rem",
    background: "linear-gradient(135deg, var(--surface2), var(--surface3))",
    borderBottom: "1px solid var(--border)",
    fontFamily: "Inter, Fira Sans, sans-serif",
    fontSize: "0.72rem",
    fontWeight: 800,
    color: "var(--muted)",
    textTransform: "uppercase",
    letterSpacing: "0.6px",
  },
  empty: { padding: "3.5rem 1.5rem", textAlign: "center", fontWeight: 300 },
  emptyBadge: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    minWidth: 74,
    minHeight: 34,
    padding: "0.3rem 0.75rem",
    marginBottom: "0.8rem",
    borderRadius: 999,
    background: "var(--surface2)",
    border: "1px solid var(--border)",
    color: "var(--secondary)",
    fontFamily: "Inter, Fira Sans, sans-serif",
    fontSize: "0.72rem",
    fontWeight: 900,
    letterSpacing: "0.6px",
    textTransform: "uppercase",
  },
  emptyText: { fontWeight: 400, color: "var(--text-secondary)", fontSize: "0.9rem" },
  spinner: {
    width: 26,
    height: 26,
    border: "3px solid var(--border)",
    borderTopColor: "var(--accent)",
    borderRadius: "50%",
    animation: "spin 0.7s linear infinite",
    margin: "0 auto 1rem",
  },
  loading: { padding: "2.5rem 1.5rem", textAlign: "center", color: "var(--text-secondary)", fontSize: "0.9rem" },
};

function getExt(file) {
  return (file.server_filename || "").split(".").pop().toLowerCase();
}

function formatBreakdown({ images, videos, others }) {
  const parts = [];
  if (images > 0) parts.push(`${images} Gambar`);
  if (videos > 0) parts.push(`${videos} Video`);
  if (others > 0) parts.push(`${others} File lain`);
  if (parts.length === 0) return "Tidak ada file di folder ini.";
  if (parts.length === 1) return parts[0];
  return `${parts.slice(0, -1).join(", ")} dan ${parts[parts.length - 1]}`;
}

export function FileBrowser({
  files, loading, error,
  surlInput, setSurlInput,
  onLoad, onEnterFolder, onDownload, onPreview,
  breadcrumb, onNavigate, onDownloadFolder,
  isDesktop,
}) {
  const folders = files.filter(isDir);
  const fileItems = files.filter((f) => !isDir(f));
  const imageFiles = fileItems.filter((file) => IMAGE_EXTS.has(getExt(file)));
  const videoFiles = fileItems.filter((file) => VIDEO_EXTS.has(getExt(file)));
  const otherFiles = fileItems.length - imageFiles.length - videoFiles.length;
  const hasFiles = files.length > 0;
  const breakdown = formatBreakdown({
    images: imageFiles.length,
    videos: videoFiles.length,
    others: otherFiles,
  });

  const handleKeyDown = (e) => {
    if (e.key === "Enter") onLoad();
  };

  return (
    <>
      <div style={s.inputSection}>
        <div style={s.inputLabel}>Share Link TeraBox</div>
        <div style={isDesktop ? s.inputRowDesktop : s.inputRow}>
          <div style={s.inputWrap}>
            <input
              style={s.input}
              type="text"
              value={surlInput}
              onChange={(e) => setSurlInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="https://terabox.com/s/xxx"
              onFocus={(e) => {
                e.target.style.borderColor = "var(--accent)";
                e.target.style.boxShadow = "0 0 0 3px rgba(111,209,215,0.16)";
              }}
              onBlur={(e) => {
                e.target.style.borderColor = "var(--border)";
                e.target.style.boxShadow = "none";
              }}
            />
          </div>
          <button
            style={{
              ...s.loadBtn,
              ...(isDesktop ? { width: "auto" } : {}),
              ...(loading ? { opacity: 0.72, cursor: "wait" } : {}),
            }}
            onClick={() => onLoad()}
            disabled={loading}
          >
            {loading ? "Memuat..." : "Muat"}
          </button>
        </div>
      </div>

      {hasFiles && (
        <section style={s.summary} aria-label="Ringkasan isi folder">
          <div style={s.summaryGlow} />
          <div style={s.summaryLabel}>Ringkasan isi folder</div>
          <div style={s.summaryMain}>Total file: {fileItems.length}</div>
          <div style={s.summaryDetail}>{breakdown}</div>
          <div style={s.summaryGrid}>
            <div style={s.summaryStat}>
              <span style={s.summaryNum}>{imageFiles.length}</span>
              <span style={s.summaryName}>Gambar</span>
            </div>
            <div style={s.summaryStat}>
              <span style={s.summaryNum}>{videoFiles.length}</span>
              <span style={s.summaryName}>Video</span>
            </div>
            <div style={s.summaryStat}>
              <span style={s.summaryNum}>{otherFiles}</span>
              <span style={s.summaryName}>File lain</span>
            </div>
            <div style={s.summaryStat}>
              <span style={s.summaryNum}>{folders.length}</span>
              <span style={s.summaryName}>Folder</span>
            </div>
          </div>
        </section>
      )}

      <Breadcrumb stack={breadcrumb} onNavigate={onNavigate} />

      {hasFiles && (
        <div style={s.downloadSection}>
          <button
            type="button"
            style={{
              ...s.downloadBtn,
              ...(loading ? { opacity: 0.7, cursor: "wait" } : {}),
            }}
            onClick={onDownloadFolder}
            disabled={loading}
            onMouseEnter={(e) => {
              if (!loading) {
                e.currentTarget.style.transform = "translateY(-1px)";
                e.currentTarget.style.boxShadow = "0 16px 30px rgba(9,60,93,0.2)";
              }
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = "translateY(0)";
              e.currentTarget.style.boxShadow = "0 12px 26px rgba(9,60,93,0.16)";
            }}
          >
            Download folder sebagai ZIP
          </button>
        </div>
      )}

      <div style={s.fileList}>
        {loading && (
          <div style={s.loading}>
            <div style={s.spinner} />
            Memuat...
          </div>
        )}

        {!loading && error && (
          <div style={s.empty}>
            <div style={s.emptyBadge}>Error</div>
            <p style={s.emptyText}>{error}</p>
          </div>
        )}

        {!loading && !error && !hasFiles && (
          <div style={s.empty}>
            <div style={s.emptyBadge}>Mulai</div>
            <p style={s.emptyText}>Masukkan share link dan klik Muat</p>
          </div>
        )}

        {!loading && !error && hasFiles && (
          <>
            <div className="tb-list-header" style={s.listHeader}>
              <div>Nama</div>
              <div>Ukuran</div>
              <div className="tb-list-header-action">Aksi</div>
            </div>
            {files.map((file, i) => (
              <FileItem
                key={file.fs_id || file.path || i}
                file={file}
                index={i}
                mode="share"
                onEnterFolder={onEnterFolder}
                onDownload={onDownload}
                onPreview={onPreview}
              />
            ))}
          </>
        )}
      </div>
    </>
  );
}

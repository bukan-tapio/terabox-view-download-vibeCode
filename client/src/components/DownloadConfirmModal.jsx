import { useEffect } from "react";
import { formatSize } from "../utils/format.js";

const s = {
  overlay: {
    position: "fixed",
    inset: 0,
    zIndex: 1200,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "1rem",
    background: "rgba(9, 60, 93, 0.72)",
    backdropFilter: "blur(5px)",
    animation: "fadeIn 0.18s ease both",
  },
  modal: {
    width: "min(100%, 440px)",
    background: "var(--surface)",
    border: "1px solid var(--border)",
    borderRadius: 18,
    boxShadow: "0 24px 70px rgba(9,60,93,0.34)",
    overflow: "hidden",
  },
  header: {
    padding: "1rem 1.1rem 0.8rem",
    background: "linear-gradient(135deg, var(--surface2), var(--surface3))",
    borderBottom: "1px solid var(--border)",
  },
  label: {
    fontFamily: "Inter, Fira Sans, sans-serif",
    fontSize: "0.7rem",
    fontWeight: 900,
    letterSpacing: "0.08em",
    textTransform: "uppercase",
    color: "var(--secondary)",
    marginBottom: "0.3rem",
  },
  title: {
    fontFamily: "League Spartan, Fira Sans, sans-serif",
    fontSize: "1.45rem",
    lineHeight: 1,
    fontWeight: 850,
    color: "var(--primary)",
  },
  body: {
    padding: "1.1rem",
  },
  infoBox: {
    display: "grid",
    gap: "0.75rem",
    padding: "0.95rem",
    borderRadius: 14,
    background: "var(--surface2)",
    border: "1px solid var(--border)",
  },
  infoLabel: {
    display: "block",
    marginBottom: "0.22rem",
    fontFamily: "Inter, Fira Sans, sans-serif",
    fontSize: "0.68rem",
    fontWeight: 900,
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    color: "var(--muted)",
  },
  fileName: {
    color: "var(--text)",
    fontWeight: 750,
    fontSize: "0.92rem",
    lineHeight: 1.45,
    wordBreak: "break-word",
  },
  size: {
    color: "var(--primary)",
    fontFamily: "Inter, Fira Sans, sans-serif",
    fontWeight: 850,
    fontSize: "0.9rem",
    fontVariantNumeric: "tabular-nums",
  },
  error: {
    marginTop: "0.75rem",
    color: "#9b1c1c",
    background: "rgba(155, 28, 28, 0.08)",
    border: "1px solid rgba(155, 28, 28, 0.16)",
    borderRadius: 12,
    padding: "0.7rem 0.85rem",
    fontSize: "0.8rem",
    lineHeight: 1.45,
  },
  actions: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "0.65rem",
    padding: "0 1.1rem 1.1rem",
  },
  button: {
    border: "none",
    borderRadius: 12,
    padding: "0.78rem 1rem",
    fontFamily: "League Spartan, Fira Sans, sans-serif",
    fontSize: "0.98rem",
    fontWeight: 850,
    transition: "opacity 0.18s ease, transform 0.18s ease",
  },
  cancelButton: {
    background: "var(--surface2)",
    color: "var(--primary)",
    border: "1px solid var(--border)",
  },
  downloadButton: {
    background: "#093C5D",
    color: "#fff",
    boxShadow: "0 10px 22px rgba(9,60,93,0.24)",
  },
};

export function DownloadConfirmModal({ request, onCancel, onConfirm }) {
  useEffect(() => {
    if (!request) return undefined;
    const handleKey = (event) => {
      if (event.key === "Escape") onCancel();
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [request, onCancel]);

  if (!request) return null;

  const sizeLabel = request.resolvingSize
    ? "Menghitung ukuran..."
    : formatSize(request.size);
  const canDownload = Boolean(request.url) && !request.resolvingSize && !request.error;

  const handleOverlayClick = (event) => {
    if (event.target === event.currentTarget) onCancel();
  };

  return (
    <div style={s.overlay} onClick={handleOverlayClick} role="presentation">
      <section
        style={s.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="download-confirm-title"
      >
        <header style={s.header}>
          <div style={s.label}>Konfirmasi download</div>
          <h2 id="download-confirm-title" style={s.title}>{request.type === "folder" ? "Download folder" : "Download file"}</h2>
        </header>

        <div style={s.body}>
          <div style={s.infoBox}>
            <div>
              <span style={s.infoLabel}>{request.type === "folder" ? "Nama folder ZIP" : "Nama file"}</span>
              <div style={s.fileName}>{request.name}</div>
            </div>
            <div>
              <span style={s.infoLabel}>Ukuran</span>
              <div style={s.size}>Ukuran: {sizeLabel}</div>
            </div>
          </div>

          {request.error && <div style={s.error}>{request.error}</div>}
        </div>

        <footer style={s.actions}>
          <button
            type="button"
            style={{ ...s.button, ...s.cancelButton }}
            onClick={onCancel}
          >
            Cancel
          </button>
          <button
            type="button"
            style={{
              ...s.button,
              ...s.downloadButton,
              ...(!canDownload ? { opacity: 0.55, cursor: "not-allowed" } : {}),
            }}
            onClick={onConfirm}
            disabled={!canDownload}
          >
            Download
          </button>
        </footer>
      </section>
    </div>
  );
}

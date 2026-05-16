const s = {
  breadcrumb: {
    display: "flex",
    alignItems: "center",
    gap: "0.25rem",
    marginBottom: "0.85rem",
    flexWrap: "wrap",
    fontSize: "0.8rem",
    padding: "0.55rem 0.75rem",
    background: "var(--surface)",
    border: "1px solid var(--border)",
    borderRadius: 12,
    boxShadow: "var(--shadow-sm)",
  },
  label: {
    marginRight: "0.25rem",
    fontFamily: "Inter, Fira Sans, sans-serif",
    fontSize: "0.68rem",
    color: "var(--muted)",
    fontWeight: 800,
    textTransform: "uppercase",
    letterSpacing: "0.5px",
  },
  item: {
    color: "var(--secondary)",
    fontWeight: 800,
    cursor: "pointer",
    padding: "0.22rem 0.45rem",
    borderRadius: 7,
    transition: "background 0.15s, color 0.15s",
  },
  sep: { color: "var(--muted)", userSelect: "none", padding: "0 2px" },
};

export function Breadcrumb({ stack, onNavigate }) {
  if (!stack || stack.length <= 1) return null;

  return (
    <nav style={s.breadcrumb} aria-label="Lokasi folder">
      <span style={s.label}>Lokasi</span>
      {stack.map((item, i) => (
        <span key={i} style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}>
          {i > 0 && <span style={s.sep}>/</span>}
          <span
            style={s.item}
            onClick={() => onNavigate(i)}
            onMouseEnter={(e) => {
              e.target.style.background = "rgba(111,209,215,0.18)";
              e.target.style.color = "var(--primary)";
            }}
            onMouseLeave={(e) => {
              e.target.style.background = "transparent";
              e.target.style.color = "var(--secondary)";
            }}
          >
            {item.label}
          </span>
        </span>
      ))}
    </nav>
  );
}

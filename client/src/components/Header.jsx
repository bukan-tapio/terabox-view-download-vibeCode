const s = {
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: "1.25rem",
    padding: "1rem 1.25rem",
    background: "linear-gradient(135deg, var(--surface), var(--surface2))",
    borderRadius: "18px",
    border: "1px solid var(--border)",
    boxShadow: "var(--shadow-md)",
  },
  logo: { display: "flex", alignItems: "center", gap: "0.75rem" },
  logoIcon: {
    width: 42,
    height: 42,
    background: "linear-gradient(135deg, var(--primary), var(--secondary))",
    borderRadius: 12,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "0.8rem",
    fontWeight: 900,
    letterSpacing: "0.04em",
    color: "#fff",
    boxShadow: "0 8px 22px rgba(9,60,93,0.24)",
    flexShrink: 0,
  },
  logoText: { display: "flex", flexDirection: "column", gap: 1 },
  h1: {
    fontFamily: "League Spartan, Fira Sans, sans-serif",
    fontSize: "1.35rem",
    fontWeight: 800,
    letterSpacing: "-0.4px",
    color: "var(--primary)",
    lineHeight: 1,
  },
  sub: {
    fontFamily: "Inter, Fira Sans, sans-serif",
    fontSize: "0.68rem",
    fontWeight: 700,
    color: "var(--text-secondary)",
    letterSpacing: "0.9px",
    textTransform: "uppercase",
  },
};

export function Header() {
  return (
    <header style={s.header}>
      <div style={s.logo}>
        <div style={s.logoIcon}>TB</div>
        <div style={s.logoText}>
          <h1 style={s.h1}>TeraBox Browser</h1>
          <div style={s.sub}>File Manager</div>
        </div>
      </div>
    </header>
  );
}

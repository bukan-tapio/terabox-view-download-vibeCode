import { useState, useEffect } from "react";

const s = {
  btn: {
    position: "fixed",
    bottom: "3rem",
    right: "max(3rem, calc((100vw - var(--content-max-width)) / 2 - 6.25rem))",
    width: 52,
    height: 52,
    borderRadius: 14,
    border: "1px solid rgba(255,255,255,0.32)",
    background: "linear-gradient(135deg, var(--primary), var(--secondary))",
    color: "#fff",
    fontFamily: "Inter, Fira Sans, sans-serif",
    fontSize: "0.72rem",
    fontWeight: 900,
    letterSpacing: "0.08em",
    textTransform: "uppercase",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0 14px 34px rgba(9,60,93,0.24)",
    cursor: "pointer",
    transition: "opacity 0.25s, transform 0.25s, background 0.2s",
    zIndex: 999,
  },
  hidden: {
    opacity: 0,
    pointerEvents: "none",
    transform: "translateY(10px)",
  },
  visible: {
    opacity: 1,
    pointerEvents: "auto",
    transform: "translateY(0)",
  },
};

export function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 300);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const scrollTop = () => window.scrollTo({ top: 0, behavior: "smooth" });

  return (
    <button
      style={{ ...s.btn, ...(visible ? s.visible : s.hidden) }}
      onClick={scrollTop}
      aria-label="Kembali ke atas"
      title="Kembali ke atas"
      onMouseEnter={(e) => {
        e.currentTarget.style.background = "linear-gradient(135deg, var(--secondary), var(--accent))";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = "linear-gradient(135deg, var(--primary), var(--secondary))";
      }}
    >
      Top
    </button>
  );
}

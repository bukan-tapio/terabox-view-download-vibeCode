import { useState, useCallback, useRef } from "react";

const styles = {
  toast: {
    position: "fixed",
    bottom: "1.75rem",
    right: "1.75rem",
    background: "linear-gradient(135deg, var(--primary), var(--secondary))",
    borderRadius: "12px",
    padding: "0.85rem 1.4rem",
    fontFamily: "Inter, Fira Sans, sans-serif",
    fontSize: "0.8rem",
    fontWeight: 800,
    color: "#fff",
    zIndex: 1000,
    maxWidth: "360px",
    wordBreak: "break-all",
    boxShadow: "var(--shadow-lg)",
    borderLeft: "4px solid var(--highlight)",
    animation: "slideUp 0.3s ease",
  },
};

if (typeof document !== "undefined" && !document.getElementById("tb-toast-style")) {
  const sheet = document.createElement("style");
  sheet.id = "tb-toast-style";
  sheet.textContent = `
    @keyframes slideUp {
      from { transform: translateY(12px); opacity: 0; }
      to   { transform: translateY(0);    opacity: 1; }
    }
  `;
  document.head.appendChild(sheet);
}

export function useToast() {
  const [message, setMessage] = useState(null);
  const timerRef = useRef(null);

  const showToast = useCallback((msg) => {
    clearTimeout(timerRef.current);
    setMessage(msg);
    timerRef.current = setTimeout(() => setMessage(null), 3500);
  }, []);

  return { message, showToast };
}

export function Toast({ message }) {
  if (!message) return null;
  return <div style={styles.toast}>{message}</div>;
}

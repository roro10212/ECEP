// Piezas de interfaz del repaso espaciado, compartidas por DEA y los demás bancos.
import { fechaLegible } from "../lib/useRepaso.js";

/** Bloque del inicio de cada área: "Repaso de hoy (N)" + enlace "Repasar todos mis errores (N)". */
export function BloqueRepaso({ repaso, onRepasoHoy, onRepasarTodos }) {
  const nHoy = repaso.idsHoy.length;
  const nTodos = repaso.idsTodos.length;
  if (nTodos === 0) return null;
  return (
    <div style={{ marginBottom: 14 }}>
      {nHoy > 0 ? (
        <button
          onClick={onRepasoHoy}
          style={{ width: "100%", padding: 14, borderRadius: 12, background: "rgba(245,158,11,0.15)", border: "1px solid rgba(245,158,11,0.4)", color: "#fbbf24", fontWeight: 700, fontSize: 14, cursor: "pointer" }}
        >
          🔁 Repaso de hoy ({nHoy})
        </button>
      ) : (
        <p style={{ color: "#94a3b8", fontSize: 13, textAlign: "center", margin: 0, padding: "10px 12px", borderRadius: 12, background: "rgba(255,255,255,0.04)" }}>
          ✅ Nada para hoy · próximo repaso: {fechaLegible(repaso.proxima)}
        </p>
      )}
      <button
        onClick={onRepasarTodos}
        style={{ display: "block", margin: "8px auto 0", background: "none", border: "none", color: "#94a3b8", fontSize: 12, textDecoration: "underline", cursor: "pointer" }}
      >
        Repasar todos mis errores ({nTodos})
      </button>
    </div>
  );
}

const CAUSAS = [
  ["no-sabia", "No lo sabía"],
  ["confundi", "Confundí conceptos"],
  ["lei-mal", "Leí mal"],
];

/** Botones opcionales para anotar por qué se falló. No bloquean "Siguiente". */
export function BotonesCausa({ actual, onElegir }) {
  return (
    <div style={{ marginTop: 10 }}>
      <p style={{ color: "#94a3b8", fontSize: 11, margin: "0 0 6px" }}>¿Por qué fallaste? (opcional)</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {CAUSAS.map(([id, texto]) => (
          <button
            key={id}
            onClick={() => onElegir(id)}
            style={{
              flex: "1 1 auto",
              padding: "6px 10px",
              borderRadius: 99,
              fontSize: 12,
              cursor: "pointer",
              border: `1px solid ${actual === id ? "#60a5fa" : "rgba(255,255,255,0.15)"}`,
              background: actual === id ? "rgba(59,130,246,0.25)" : "rgba(255,255,255,0.05)",
              color: actual === id ? "#bfdbfe" : "#cbd5e1",
            }}
          >
            {texto}
          </button>
        ))}
      </div>
    </div>
  );
}

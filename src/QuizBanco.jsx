import { useState, useEffect, useMemo, useRef } from "react";
import { indexar, canonico } from "./lib/repaso.js";
import { leerListaAntigua } from "./lib/repasoStorage.js";
import { useRepaso } from "./lib/useRepaso.js";
import { BloqueRepaso, BotonesCausa } from "./components/RepasoUI.jsx";

// Quiz genérico para cualquier banco de preguntas en src/data/bancos/<id>.json
// Formato del banco: { id, nivel, nombre, fuente, años: { "2024": { preguntas: [{ n, q, opts[4], answer, area, exp?, origen }] , pendientes_por_imagen: [] } } }

const leer = (k, def) => {
  try {
    const v = localStorage.getItem(k);
    return v ? JSON.parse(v) : def;
  } catch {
    return def;
  }
};
const guardar = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* sin almacenamiento disponible */
  }
};
const barajar = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const pct = (n, t) => (t ? Math.round((n / t) * 100) : 0);
const color = (p) => (p >= 70 ? "#4ade80" : p >= 50 ? "#f59e0b" : "#f87171");
const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

const caja = { background: "rgba(255,255,255,0.06)", borderRadius: 14, padding: 16, marginBottom: 14 };
const etiqueta = { color: "#94a3b8", fontSize: 11, fontWeight: 700, letterSpacing: 1, margin: "0 0 10px", textTransform: "uppercase" };
const chip = (activo) => ({
  flex: 1,
  padding: "10px 8px",
  borderRadius: 10,
  border: `1px solid ${activo ? "#3b82f6" : "rgba(255,255,255,0.1)"}`,
  background: activo ? "rgba(59,130,246,0.2)" : "rgba(255,255,255,0.05)",
  color: activo ? "#60a5fa" : "#94a3b8",
  cursor: "pointer",
  fontSize: 13,
  fontWeight: 700,
});

export default function QuizBanco({ banco, onSalir }) {
  const K = (s) => `banco:${banco.id}:${s}`;
  const años = useMemo(() => Object.keys(banco.años).sort((a, b) => b - a), [banco]);
  const todas = useMemo(() => {
    const vistas = new Set();
    const out = [];
    años.forEach((a) =>
      banco.años[a].preguntas.forEach((q) => {
        const id = q.origen || `${a}-${q.n}`;
        if (vistas.has(id)) return;
        vistas.add(id);
        out.push({ ...q, id, año: Number(a) });
      })
    );
    return out;
  }, [banco, años]);
  const areas = useMemo(() => [...new Set(todas.map((q) => q.area))], [todas]);
  // Repaso espaciado: índice con todas las preguntas, de la más antigua a la más nueva, para que un año
  // agregado después no cambie el id canónico de las preguntas que ya estaban.
  const indice = useMemo(
    () => indexar([...años].reverse().flatMap((a) => banco.años[a].preguntas.map((q) => ({ ...q, id: q.origen || `${a}-${q.n}`, año: Number(a) }))), (q) => q.id),
    [banco, años]
  );
  const pendientes = años.reduce((s, a) => s + (banco.años[a].pendientes_por_imagen || []).length, 0);

  const [pantalla, setPantalla] = useState("inicio");
  const [modo, setModo] = useState("practica");
  const [cantidad, setCantidad] = useState("10");
  const [area, setArea] = useState("Todas");
  const [sesion, setSesion] = useState({ titulo: "", preguntas: [] });
  const [actual, setActual] = useState(0);
  const [elegida, setElegida] = useState(null);
  const [respuestas, setRespuestas] = useState([]);
  // La clave antigua banco:<id>:errores se conserva; solo se lee una vez para migrarla al repaso.
  const repaso = useRepaso(banco.id, indice, () => leerListaAntigua(K("errores")).map((id) => canonico(indice, id)));
  const [historial, setHistorial] = useState(() => leer(K("historial"), []));
  const [tiempo, setTiempo] = useState(0);
  const reloj = useRef(null);

  const iniciar = (titulo, lista, { sinFiltro = false } = {}) => {
    let qs = sinFiltro || area === "Todas" ? lista : lista.filter((q) => q.area === area);
    qs = barajar(qs);
    if (!sinFiltro && cantidad !== "Todas") qs = qs.slice(0, Number(cantidad));
    if (!qs.length) {
      alert("No hay preguntas con esos filtros.");
      return;
    }
    setSesion({ titulo, preguntas: qs });
    setActual(0);
    setElegida(null);
    setRespuestas([]);
    setTiempo(0);
    setPantalla("quiz");
  };

  // Repaso espaciado: sin filtros de eje ni cantidad, siempre en modo Práctica.
  const iniciarRepaso = (titulo, ids) => {
    setModo("practica");
    iniciar(titulo, repaso.preguntas(ids), { sinFiltro: true });
  };

  const delAño = (a) =>
    banco.años[a].preguntas.map((q) => ({ ...q, id: q.origen || `${a}-${q.n}`, año: Number(a) }));

  // Cronómetro (solo modo examen): 2,5 minutos por pregunta, como en la prueba real.
  const limite = modo === "examen" ? Math.round(sesion.preguntas.length * 2.5 * 60) : null;
  useEffect(() => {
    if (pantalla !== "quiz" || modo !== "examen") return;
    reloj.current = setInterval(() => setTiempo((t) => t + 1), 1000);
    return () => clearInterval(reloj.current);
  }, [pantalla, modo]);

  const q = sesion.preguntas[actual];
  const confirmada = !!respuestas[actual];

  const confirmar = () => {
    if (!elegida || confirmada) return;
    const r = { id: q.id, elegida, correcta: elegida === q.answer };
    repaso.responder(q.id, r.correcta ? "acierto" : "fallo");
    setRespuestas((prev) => {
      const n = [...prev];
      n[actual] = r;
      return n;
    });
  };

  const terminar = (resp = respuestas, { porTiempo = false } = {}) => {
    clearInterval(reloj.current);
    if (porTiempo) {
      // Tiempo agotado: las no respondidas cuentan como omitidas sobre el total de la sesión.
      resp = sesion.preguntas.map((p, i) => resp[i] || { id: p.id, elegida: null, correcta: false, omitida: true });
      setRespuestas(resp);
    }
    // Cada respuesta ya quedó registrada en el repaso al confirmarla; las omitidas no lo cambian.
    const contestadas = resp.filter(Boolean);
    const buenas = contestadas.filter((r) => r.correcta);
    if (contestadas.length) {
      const h = [{ fecha: new Date().toLocaleDateString("es-CL"), titulo: sesion.titulo, buenas: buenas.length, total: contestadas.length }, ...historial].slice(0, 30);
      setHistorial(h);
      guardar(K("historial"), h);
    }
    setPantalla("resultados");
  };

  const avanzar = () => {
    if (actual < sesion.preguntas.length - 1) {
      setActual(actual + 1);
      setElegida(respuestas[actual + 1]?.elegida ?? null);
    } else terminar();
  };
  const retroceder = () => {
    if (actual === 0) return;
    setActual(actual - 1);
    setElegida(respuestas[actual - 1]?.elegida ?? null);
  };

  useEffect(() => {
    if (modo === "examen" && limite && tiempo >= limite && pantalla === "quiz") terminar(respuestas, { porTiempo: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tiempo]);

  // Atajos de teclado
  useEffect(() => {
    if (pantalla !== "quiz") return;
    const f = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const m = { a: "A", b: "B", c: "C", d: "D", 1: "A", 2: "B", 3: "C", 4: "D" }[e.key.toLowerCase()];
      if (m && !confirmada) setElegida(m);
      else if (e.key === "Enter") {
        e.preventDefault();
        if (!confirmada) confirmar();
        else avanzar();
      } else if (e.key === "ArrowLeft") retroceder();
      else if (e.key === "ArrowRight" && confirmada) avanzar();
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  });

  const fondo = { minHeight: "100vh", background: "linear-gradient(135deg, #0f172a 0%, #1e3a5f 100%)", padding: "24px 16px", fontFamily: "system-ui, sans-serif" };
  const volver = { background: "rgba(255,255,255,0.08)", border: "none", color: "#94a3b8", borderRadius: 8, padding: "6px 12px", cursor: "pointer", fontSize: 12 };

  if (pantalla === "inicio") {
    const totalHist = historial.reduce((s, h) => s + h.total, 0);
    const buenasHist = historial.reduce((s, h) => s + h.buenas, 0);
    return (
      <div style={fondo}>
        <div style={{ maxWidth: 680, margin: "0 auto" }}>
          <button onClick={onSalir} style={volver}>← Todas las áreas</button>
          <div style={{ textAlign: "center", margin: "16px 0 28px" }}>
            <p style={{ color: "#60a5fa", fontSize: 12, fontWeight: 700, letterSpacing: 1, textTransform: "uppercase", margin: 0 }}>{banco.nivel}</p>
            <h1 style={{ color: "white", fontSize: 26, fontWeight: 800, margin: "6px 0" }}>Quiz ECEP — {banco.nombre}</h1>
            <p style={{ color: "#64748b", fontSize: 12, margin: 0 }}>
              {todas.length} preguntas distintas de pruebas anteriores, con claves oficiales del CPEIP
            </p>
            {totalHist > 0 && (
              <p style={{ color: color(pct(buenasHist, totalHist)), fontSize: 13, fontWeight: 700, marginTop: 10 }}>
                Tu acierto histórico: {pct(buenasHist, totalHist)}% ({buenasHist}/{totalHist})
              </p>
            )}
          </div>

          <div style={caja}>
            <p style={etiqueta}>Modo</p>
            <div style={{ display: "flex", gap: 10 }}>
              <button style={chip(modo === "practica")} onClick={() => setModo("practica")}>🎯 Práctica<br /><span style={{ fontSize: 10, fontWeight: 400 }}>Ves la respuesta al confirmar</span></button>
              <button style={chip(modo === "examen")} onClick={() => setModo("examen")}>⏱️ Examen<br /><span style={{ fontSize: 10, fontWeight: 400 }}>Con cronómetro, resultados al final</span></button>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 14 }}>
            <div style={{ ...caja, marginBottom: 0 }}>
              <p style={etiqueta}>Eje</p>
              <select value={area} onChange={(e) => setArea(e.target.value)} style={{ width: "100%", background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.15)", color: "white", borderRadius: 8, padding: "8px 10px", fontSize: 13 }}>
                {["Todas", ...areas].map((a) => (
                  <option key={a} value={a} style={{ background: "#1e293b" }}>{a === "Todas" ? "Todos los ejes" : a}</option>
                ))}
              </select>
            </div>
            <div style={{ ...caja, marginBottom: 0 }}>
              <p style={etiqueta}>Cantidad</p>
              <div style={{ display: "flex", gap: 6 }}>
                {["10", "20", "Todas"].map((c) => (
                  <button key={c} style={{ ...chip(cantidad === c), padding: "8px 4px", fontSize: 12 }} onClick={() => setCantidad(c)}>{c}</button>
                ))}
              </div>
            </div>
          </div>

          <button
            onClick={() => iniciar("Todos los años", todas)}
            style={{ width: "100%", padding: 16, borderRadius: 14, background: "linear-gradient(135deg, #6366f1, #8b5cf6)", border: "none", color: "white", fontSize: 16, fontWeight: 800, cursor: "pointer", marginBottom: 12 }}
          >
            🎲 Todos los años — {todas.length} preguntas
          </button>

          <p style={{ ...etiqueta, textAlign: "center", marginTop: 18 }}>O elige un año</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))", gap: 10, marginBottom: 14 }}>
            {años.map((a) => (
              <button key={a} onClick={() => iniciar(`Año ${a}`, delAño(a))} style={{ ...caja, marginBottom: 0, border: "1px solid rgba(255,255,255,0.1)", cursor: "pointer", textAlign: "center" }}>
                <div style={{ color: "#a78bfa", fontSize: 22, fontWeight: 900 }}>{a}</div>
                <div style={{ color: "#94a3b8", fontSize: 11 }}>{banco.años[a].preguntas.length} preguntas</div>
              </button>
            ))}
          </div>

          <BloqueRepaso repaso={repaso} onRepasoHoy={() => iniciarRepaso("Repaso de hoy", repaso.idsHoy)} onRepasarTodos={() => iniciarRepaso("Repaso de todos mis errores", repaso.idsTodos)} />

          {pendientes > 0 && (
            <p style={{ color: "#475569", fontSize: 11, textAlign: "center", lineHeight: 1.5 }}>
              Hay {pendientes} preguntas de estas pruebas que dependen de figuras o gráficos; se irán agregando con sus imágenes.
              <br />Fuente: {banco.fuente}.
            </p>
          )}
        </div>
      </div>
    );
  }

  if (pantalla === "quiz" && q) {
    const r = respuestas[actual];
    const buenas = respuestas.filter((x) => x?.correcta).length;
    const malas = respuestas.filter((x) => x && !x.correcta).length;
    const mostrar = confirmada && modo === "practica";
    return (
      <div style={{ ...fondo, background: "#0f172a" }}>
        <div style={{ maxWidth: 680, margin: "0 auto" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <button
              style={volver}
              onClick={() => {
                const n = respuestas.filter(Boolean).length;
                if (n && n < sesion.preguntas.length && !window.confirm(`Llevas ${n} de ${sesion.preguntas.length} respondidas. ¿Terminar y ver resultados?`)) return;
                if (n) terminar();
                else setPantalla("inicio");
              }}
            >
              ⌂ Inicio
            </button>
            <span style={{ color: "#94a3b8", fontSize: 13 }}>
              {actual + 1} / {sesion.preguntas.length}
              {modo === "practica" && (
                <>
                  {"  "}<b style={{ color: "#4ade80" }}>✓ {buenas}</b>{"  "}<b style={{ color: "#f87171" }}>✗ {malas}</b>
                </>
              )}
            </span>
            {modo === "examen" ? <span style={{ color: limite - tiempo < 300 ? "#f87171" : "#94a3b8", fontSize: 13, fontWeight: 700 }}>⏱ {fmt(Math.max(0, limite - tiempo))}</span> : <span />}
          </div>
          <div style={{ height: 4, background: "rgba(255,255,255,0.1)", borderRadius: 99, marginBottom: 14 }}>
            <div style={{ height: "100%", width: `${((actual + 1) / sesion.preguntas.length) * 100}%`, background: "#3b82f6", borderRadius: 99 }} />
          </div>
          <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
            <span style={{ background: "rgba(59,130,246,0.2)", color: "#60a5fa", borderRadius: 99, padding: "3px 10px", fontSize: 11, fontWeight: 700 }}>{q.año}</span>
            <span style={{ background: "rgba(255,255,255,0.08)", color: "#94a3b8", borderRadius: 99, padding: "3px 10px", fontSize: 11 }}>{q.area}</span>
          </div>
          <div style={{ ...caja, color: "white", fontSize: 15, lineHeight: 1.6, fontWeight: 600 }}>{q.q}</div>
          {q.opts.map((o, i) => {
            const L = "ABCD"[i];
            let borde = "rgba(255,255,255,0.1)";
            let fondoOp = "rgba(255,255,255,0.04)";
            if (mostrar && L === q.answer) {
              borde = "#4ade80";
              fondoOp = "rgba(74,222,128,0.1)";
            } else if (mostrar && L === r?.elegida) {
              borde = "#f87171";
              fondoOp = "rgba(248,113,113,0.1)";
            } else if (elegida === L) {
              borde = "#3b82f6";
              fondoOp = "rgba(59,130,246,0.15)";
            }
            return (
              <button
                key={L}
                disabled={confirmada}
                onClick={() => setElegida(L)}
                style={{ display: "flex", gap: 12, alignItems: "flex-start", width: "100%", textAlign: "left", padding: "12px 14px", marginBottom: 8, borderRadius: 10, border: `1.5px solid ${borde}`, background: fondoOp, color: "#e2e8f0", fontSize: 14, lineHeight: 1.5, cursor: confirmada ? "default" : "pointer" }}
              >
                <b style={{ color: "#94a3b8", minWidth: 16 }}>{L}</b>
                <span>{o}</span>
              </button>
            );
          })}
          {mostrar && (
            <div style={{ ...caja, border: `1px solid ${r.correcta ? "#4ade80" : "#f87171"}`, marginTop: 6 }}>
              <p style={{ color: r.correcta ? "#4ade80" : "#f87171", fontWeight: 800, margin: "0 0 6px" }}>
                {r.correcta ? "✓ Correcto" : `✗ Incorrecto — clave oficial: ${q.answer}`}
              </p>
              <p style={{ color: "#cbd5e1", fontSize: 13, margin: 0, lineHeight: 1.5 }}>{q.exp || "Respuesta según la clave oficial del CPEIP."}</p>
              {!r.correcta && <BotonesCausa actual={repaso.causa(q.id)} onElegir={(c) => repaso.anotar(q.id, c)} />}
            </div>
          )}
          <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
            <button onClick={retroceder} disabled={actual === 0} style={{ flex: 1, padding: 12, borderRadius: 10, background: "rgba(255,255,255,0.06)", border: "none", color: actual === 0 ? "#475569" : "#94a3b8", cursor: "pointer" }}>‹ Anterior</button>
            {!confirmada ? (
              <button onClick={confirmar} disabled={!elegida} style={{ flex: 2, padding: 12, borderRadius: 10, background: elegida ? "#3b82f6" : "rgba(255,255,255,0.06)", border: "none", color: elegida ? "white" : "#475569", fontWeight: 800, cursor: "pointer" }}>Confirmar</button>
            ) : (
              <button onClick={avanzar} style={{ flex: 2, padding: 12, borderRadius: 10, background: "#3b82f6", border: "none", color: "white", fontWeight: 800, cursor: "pointer" }}>
                {actual < sesion.preguntas.length - 1 ? "Siguiente ›" : "Ver resultados"}
              </button>
            )}
          </div>
          <p className="kbd-hint" style={{ color: "#475569", fontSize: 11, textAlign: "center", marginTop: 14 }}>Atajos: A–D o 1–4 · Enter confirma/avanza · ← →</p>
        </div>
      </div>
    );
  }

  // Resultados
  const resp = respuestas.map((r, i) => r && { ...r, q: sesion.preguntas[i] }).filter(Boolean);
  const buenas = resp.filter((r) => r.correcta).length;
  const omitidas = resp.filter((r) => r.omitida).length;
  const p = pct(buenas, resp.length);
  const porArea = {};
  resp.forEach((r) => {
    porArea[r.q.area] = porArea[r.q.area] || { b: 0, t: 0 };
    porArea[r.q.area].t++;
    if (r.correcta) porArea[r.q.area].b++;
  });
  return (
    <div style={{ ...fondo, background: "#0f172a" }}>
      <div style={{ maxWidth: 680, margin: "0 auto" }}>
        <div style={{ textAlign: "center", marginBottom: 20 }}>
          <div style={{ fontSize: 52 }}>{p >= 70 ? "🏆" : p >= 50 ? "📚" : "💪"}</div>
          <h2 style={{ color: "white", fontSize: 20, margin: "4px 0" }}>Resultados — {sesion.titulo}</h2>
          <div style={{ fontSize: 44, fontWeight: 900, color: color(p) }}>{p}%</div>
          <p style={{ color: "#94a3b8", fontSize: 13, margin: 0 }}>{buenas} de {resp.length} correctas{modo === "examen" ? ` • Tiempo: ${fmt(tiempo)}` : ""}</p>
          {omitidas > 0 && <p style={{ color: "#f59e0b", fontSize: 12, margin: "4px 0 0" }}>⏱️ Se agotó el tiempo: {omitidas} sin responder (cuentan como omitidas)</p>}
        </div>
        <div style={caja}>
          <p style={{ color: "white", fontSize: 13, fontWeight: 700, margin: "0 0 10px" }}>📊 Rendimiento por eje</p>
          {Object.entries(porArea)
            .sort((a, b) => pct(a[1].b, a[1].t) - pct(b[1].b, b[1].t))
            .map(([a, s]) => (
              <div key={a} style={{ marginBottom: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                  <span style={{ color: "#cbd5e1" }}>{a}</span>
                  <b style={{ color: color(pct(s.b, s.t)) }}>{s.b}/{s.t} ({pct(s.b, s.t)}%)</b>
                </div>
                <div style={{ height: 4, background: "rgba(255,255,255,0.1)", borderRadius: 99, marginTop: 3 }}>
                  <div style={{ height: "100%", width: `${pct(s.b, s.t)}%`, background: color(pct(s.b, s.t)), borderRadius: 99 }} />
                </div>
              </div>
            ))}
        </div>
        {resp.some((r) => !r.correcta && !r.omitida) && (
          <div style={caja}>
            <p style={{ color: "white", fontSize: 13, fontWeight: 700, margin: "0 0 10px" }}>📝 Para reforzar</p>
            {resp
              .filter((r) => !r.correcta && !r.omitida)
              .map((r) => (
                <div key={r.id} style={{ background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.2)", borderRadius: 10, padding: 12, marginBottom: 10 }}>
                  <p style={{ color: "#e2e8f0", fontSize: 13, margin: "0 0 6px", lineHeight: 1.5 }}>{r.q.q}</p>
                  <p style={{ color: "#f87171", fontSize: 12, margin: "0 0 3px" }}>Tu respuesta: {r.elegida}) {r.q.opts["ABCD".indexOf(r.elegida)]}</p>
                  <p style={{ color: "#4ade80", fontSize: 12, margin: "0 0 3px" }}>Correcta: {r.q.answer}) {r.q.opts["ABCD".indexOf(r.q.answer)]}</p>
                  {r.q.exp && <p style={{ color: "#94a3b8", fontSize: 12, margin: 0 }}>{r.q.exp}</p>}
                </div>
              ))}
          </div>
        )}
        <button onClick={() => setPantalla("inicio")} style={{ width: "100%", padding: 14, borderRadius: 12, background: "#3b82f6", border: "none", color: "white", fontWeight: 800, cursor: "pointer" }}>Volver al inicio de {banco.nombre}</button>
      </div>
    </div>
  );
}

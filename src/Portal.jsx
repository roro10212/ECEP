import { useState, useEffect, lazy, Suspense } from "react";

const QuizDEA = lazy(() => import("./App.jsx"));
const QuizBanco = lazy(() => import("./QuizBanco.jsx"));

// Bancos generados por herramientas/construir_banco.py. Cada uno se descarga solo al abrirlo.
import indiceBancos from "./data/bancos/indice.json";
import { fechaLocal, paraHoy } from "./lib/repaso.js";
import { leerRepaso } from "./lib/repasoStorage.js";
const archivosBanco = import.meta.glob(["./data/bancos/*.json", "!./data/bancos/indice.json"]);

// Áreas por nivel. Las que ya tienen banco en indice.json aparecen como tarjeta
// automáticamente; el resto se muestra como "Próximamente". Un área nueva que no
// esté en esta lista igual aparece, al final de su nivel.
const NIVELES = [
  {
    id: "especial",
    nombre: "Educación Especial",
    icono: "🧩",
    areas: [
      { id: "dea", nombre: "Dificultades Específicas del Aprendizaje (DEA)", detalle: "350 preguntas · 2017–2024 · ensayo tipo ECEP", tipo: "dea" },
      { id: "especial-di", nombre: "Discapacidad Intelectual" },
      { id: "especial-tel", nombre: "Trastorno Específico del Lenguaje" },
      { id: "especial-tea", nombre: "Trastorno del Espectro Autista" },
      { id: "especial-da", nombre: "Discapacidad Auditiva" },
      { id: "especial-dv", nombre: "Discapacidad Visual" },
      { id: "especial-dm", nombre: "Discapacidad Múltiple" },
    ],
  },
  {
    id: "basica",
    nombre: "Educación Básica",
    icono: "📘",
    areas: [
      { id: "basica-matematica", nombre: "Matemática" },
      { id: "basica-lenguaje", nombre: "Lenguaje y Comunicación" },
      { id: "basica-generalista", nombre: "Generalista" },
      { id: "basica-historia", nombre: "Historia, Geografía y Cs. Sociales" },
      { id: "basica-ciencias", nombre: "Ciencias Naturales" },
    ],
  },
  {
    id: "media",
    nombre: "Educación Media",
    icono: "📗",
    areas: [
      { id: "media-lengua", nombre: "Lengua y Literatura" },
      { id: "media-matematica", nombre: "Matemática" },
      { id: "media-historia", nombre: "Historia, Geografía y Cs. Sociales" },
      { id: "media-biologia", nombre: "Biología" },
    ],
  },
  {
    id: "parvularia",
    nombre: "Educación Parvularia",
    icono: "🧸",
    areas: [{ id: "parvularia", nombre: "Educación Parvularia" }],
  },
];

// Une el catálogo con los bancos disponibles en indice.json.
for (const b of indiceBancos) {
  let nivel = NIVELES.find((n) => n.nombre === b.nivel);
  if (!nivel) {
    nivel = { id: b.nivel, nombre: b.nivel, icono: "📙", areas: [] };
    NIVELES.push(nivel);
  }
  let a = nivel.areas.find((x) => x.id === b.id);
  if (!a) nivel.areas.push((a = { id: b.id, nombre: b.nombre }));
  const archivo = archivosBanco[`./data/bancos/${b.id}.json`];
  if (archivo) {
    a.cargar = archivo;
    a.detalle = `${b.preguntas} preguntas · ${b.años}`;
  }
}

const todasLasAreas = NIVELES.flatMap((n) => n.areas.map((a) => ({ ...a, nivel: n.nombre })));
const disponible = (a) => a.tipo === "dea" || !!a.cargar;
const areaDesdeHash = () => {
  const id = window.location.hash.replace("#", "");
  const a = todasLasAreas.find((x) => x.id === id);
  return a && disponible(a) ? a : null;
};

const Cargando = () => (
  <div style={{ minHeight: "100vh", background: "#0f172a", color: "#94a3b8", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "system-ui, sans-serif" }}>Cargando…</div>
);

export default function Portal() {
  const [area, setArea] = useState(areaDesdeHash);
  const [banco, setBanco] = useState(null);

  // Cada área tiene su propio enlace: quiz-dea.netlify.app/#basica-matematica
  useEffect(() => {
    const f = () => setArea(areaDesdeHash());
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);

  useEffect(() => {
    setBanco(null);
    if (area?.cargar) area.cargar().then((m) => setBanco(m.default || m));
    window.scrollTo(0, 0);
  }, [area]);

  const abrir = (a) => {
    window.location.hash = a.id;
  };
  const salir = () => {
    history.pushState("", document.title, window.location.pathname + window.location.search);
    setArea(null);
  };

  if (area?.tipo === "dea")
    return (
      <Suspense fallback={<Cargando />}>
        <QuizDEA onSalir={salir} />
      </Suspense>
    );
  if (area)
    return banco ? (
      <Suspense fallback={<Cargando />}>
        <QuizBanco banco={banco} onSalir={salir} />
      </Suspense>
    ) : (
      <Cargando />
    );

  const nDisponibles = todasLasAreas.filter(disponible).length;
  // Preguntas del repaso espaciado que tocan hoy en cada área (se lee cada vez que se vuelve a la portada).
  const repaso = leerRepaso();
  const hoy = fechaLocal();
  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(135deg, #0f172a 0%, #1e3a5f 100%)", padding: "32px 16px", fontFamily: "system-ui, sans-serif" }}>
      <div style={{ maxWidth: 760, margin: "0 auto" }}>
        <header style={{ textAlign: "center", marginBottom: 32 }}>
          <div style={{ fontSize: 48 }}>🧠</div>
          <h1 style={{ color: "white", fontSize: 30, fontWeight: 900, margin: "8px 0" }}>Quiz ECEP</h1>
          <p style={{ color: "#cbd5e1", fontSize: 15, margin: "0 0 6px" }}>Practica con preguntas de pruebas ECEP anteriores y sus claves oficiales.</p>
          <p style={{ color: "#64748b", fontSize: 12, margin: 0 }}>Gratis · sin registro · tu progreso queda guardado en este dispositivo</p>
        </header>

        {NIVELES.map((n) => (
          <section key={n.id} style={{ marginBottom: 24, textAlign: "left" }}>
            <h2 style={{ color: "white", fontSize: 17, fontWeight: 800, margin: "0 0 10px" }}>
              {n.icono} {n.nombre}
            </h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 10 }}>
              {n.areas.filter(disponible).map((a) => (
                <button
                  key={a.id}
                  onClick={() => abrir(a)}
                  style={{ textAlign: "left", padding: "14px 16px", borderRadius: 14, border: "1px solid rgba(99,102,241,0.6)", background: "linear-gradient(135deg, rgba(99,102,241,0.25), rgba(139,92,246,0.2))", cursor: "pointer" }}
                >
                  <div style={{ color: "white", fontSize: 14, fontWeight: 700 }}>{a.nombre}</div>
                  <div style={{ color: "#a5b4fc", fontSize: 11, marginTop: 4 }}>{a.detalle}</div>
                  {paraHoy(repaso, a.id, hoy).length > 0 && (
                    <div style={{ display: "inline-block", marginTop: 6, color: "#fbbf24", background: "rgba(245,158,11,0.15)", borderRadius: 99, padding: "2px 8px", fontSize: 11, fontWeight: 700 }}>
                      🔁 {paraHoy(repaso, a.id, hoy).length} para repasar hoy
                    </div>
                  )}
                </button>
              ))}
            </div>
            {n.areas.some((a) => !disponible(a)) && (
              <p style={{ color: "#64748b", fontSize: 12, margin: "8px 2px 0", lineHeight: 1.5 }}>
                <b style={{ color: "#94a3b8" }}>Próximamente:</b> {n.areas.filter((a) => !disponible(a)).map((a) => a.nombre).join(" · ")}
              </p>
            )}
          </section>
        ))}

        <footer style={{ color: "#475569", fontSize: 11, textAlign: "center", lineHeight: 1.6, marginTop: 32 }}>
          {nDisponibles} áreas disponibles · se agregan más de forma progresiva.
          <br />
          Preguntas de instrumentos ECEP publicados del CPEIP. Herramienta de práctica independiente, no oficial.
        </footer>
      </div>
    </div>
  );
}

// Repaso espaciado: lógica pura, sin React ni localStorage.
// Todas las funciones reciben la fecha de hoy como texto "AAAA-MM-DD" y devuelven objetos nuevos.
//
// Estado guardado en la clave "repaso:v1":
// {
//   "dea": { "2021-4": { "etapa": 0, "proxima": "2027-01-03", "fallos": 1, "causa": null } },
//   "especial-di": { ... },
//   "_migrado": { "dea": true, "especial-di": true }
// }

export const INTERVALOS = [2, 5, 10, 17];
export const CAUSAS = ["no-sabia", "confundi", "lei-mal"];
const CLAVE_MIGRACION = "_migrado";
const FECHA_RE = /^\d{4}-\d{2}-\d{2}$/;

const dos = (n) => String(n).padStart(2, "0");

/** Fecha local "AAAA-MM-DD". No usa toISOString() porque en Chile adelanta el día por la noche. */
export const fechaLocal = (d = new Date()) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;

/** Suma días a una fecha "AAAA-MM-DD" respetando cambios de mes y de año. */
export const sumarDias = (fecha, dias) => {
  const [a, m, d] = fecha.split("-").map(Number);
  return fechaLocal(new Date(a, m - 1, d + dias));
};

// ---------- Identificadores ----------

/** Texto normalizado para comparar preguntas: minúsculas, sin tildes ni espacios repetidos. */
export const normalizar = (s) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/** Huella de una pregunta: enunciado normalizado más sus alternativas, en orden. */
export const huella = (q) => [normalizar(q.q), ...(q.opts || []).map(normalizar)].join("\u241f");

/**
 * Índice de un banco. Preguntas con la misma huella (iguales en años distintos) comparten un solo
 * identificador canónico: el id de la primera que aparece en `preguntas`.
 * @param {Array} preguntas  lista con todas las preguntas del área (incluidas las repetidas)
 * @param {(q) => string} getId  id propio de cada pregunta (qid en DEA, id en los otros bancos)
 */
export const indexar = (preguntas, getId) => {
  const porId = new Map(); // id canónico -> pregunta
  const canon = new Map(); // cualquier id -> id canónico
  const porHuella = new Map();
  const porTexto = new Map(); // enunciado normalizado -> id canónico (para migrar datos antiguos)
  for (const q of preguntas) {
    const id = getId(q);
    if (id == null || canon.has(id)) continue;
    const h = huella(q);
    let c = porHuella.get(h);
    if (!c) {
      c = id;
      porHuella.set(h, c);
      porId.set(c, q);
    }
    canon.set(id, c);
    const t = normalizar(q.q);
    if (!porTexto.has(t)) porTexto.set(t, c);
  }
  return { porId, canon, porTexto };
};

/** Id canónico de una pregunta, o null si no está en el banco. */
export const canonico = (indice, id) => indice.canon.get(id) ?? null;

// ---------- Estado ----------

const entradaValida = (e) =>
  e &&
  typeof e === "object" &&
  Number.isInteger(e.etapa) &&
  e.etapa >= 0 &&
  e.etapa < INTERVALOS.length &&
  typeof e.proxima === "string" &&
  FECHA_RE.test(e.proxima);

/** Limpia datos leídos del almacenamiento: descarta todo lo que no tenga la forma esperada. */
export const sanear = (raw) => {
  const out = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [area, items] of Object.entries(raw)) {
    if (!items || typeof items !== "object" || Array.isArray(items)) continue;
    if (area === CLAVE_MIGRACION) {
      const m = {};
      for (const [k, v] of Object.entries(items)) if (v === true) m[k] = true;
      out[area] = m;
      continue;
    }
    const limpio = {};
    for (const [id, e] of Object.entries(items)) {
      if (!entradaValida(e)) continue;
      limpio[id] = {
        etapa: e.etapa,
        proxima: e.proxima,
        fallos: Number.isInteger(e.fallos) && e.fallos >= 0 ? e.fallos : 0,
        causa: CAUSAS.includes(e.causa) ? e.causa : null,
      };
    }
    out[area] = limpio;
  }
  return out;
};

/**
 * Registra una respuesta.
 * @param {object} estado  estado completo (todas las áreas)
 * @param {string} area    "dea", "especial-di", ...
 * @param {string} id      id canónico de la pregunta
 * @param {"fallo"|"acierto"|"omitida"} resultado
 * @param {string} hoy     "AAAA-MM-DD"
 */
export const registrar = (estado, area, id, resultado, hoy) => {
  if (!id || resultado === "omitida") return estado;
  const items = estado[area] || {};
  const e = items[id];
  if (resultado === "fallo") {
    const nueva = { etapa: 0, proxima: sumarDias(hoy, INTERVALOS[0]), fallos: (e?.fallos || 0) + 1, causa: null };
    return { ...estado, [area]: { ...items, [id]: nueva } };
  }
  if (resultado === "acierto") {
    if (!e || e.proxima > hoy) return estado; // no está agendada o todavía no tocaba
    const etapa = e.etapa + 1;
    if (etapa >= INTERVALOS.length) {
      const { [id]: _salio, ...resto } = items;
      return { ...estado, [area]: resto };
    }
    return { ...estado, [area]: { ...items, [id]: { ...e, etapa, proxima: sumarDias(hoy, INTERVALOS[etapa]) } } };
  }
  return estado;
};

/** Guarda por qué se falló una pregunta agendada ("no-sabia", "confundi", "lei-mal"). */
export const anotarCausa = (estado, area, id, causa) => {
  const e = estado[area]?.[id];
  if (!e || !CAUSAS.includes(causa)) return estado;
  return { ...estado, [area]: { ...estado[area], [id]: { ...e, causa } } };
};

/** Ids agendados del área. Con `existe`, ignora los que ya no están en el banco. */
export const agendadas = (estado, area, existe = () => true) => Object.keys(estado[area] || {}).filter(existe);

/** Ids que tocan hoy (proxima <= hoy). */
export const paraHoy = (estado, area, hoy, existe = () => true) =>
  agendadas(estado, area, existe).filter((id) => estado[area][id].proxima <= hoy);

/** Fecha del próximo repaso (la más cercana), o null si no hay nada agendado. */
export const proximoRepaso = (estado, area, existe = () => true) => {
  const fechas = agendadas(estado, area, existe).map((id) => estado[area][id].proxima).sort();
  return fechas[0] || null;
};

export const migrado = (estado, area) => !!estado[CLAVE_MIGRACION]?.[area];

/**
 * Migra los errores guardados con el sistema antiguo, una sola vez por área.
 * Cada id entra en etapa 0 con próxima = hoy. No toca preguntas que ya estén agendadas.
 * @param {string[]} ids  ids canónicos ya resueltos (los no encontrados se omiten antes de llamar)
 */
export const migrar = (estado, area, ids, hoy) => {
  if (migrado(estado, area)) return estado;
  const items = { ...(estado[area] || {}) };
  for (const id of ids) {
    if (id && !items[id]) items[id] = { etapa: 0, proxima: hoy, fallos: 1, causa: null };
  }
  return { ...estado, [area]: items, [CLAVE_MIGRACION]: { ...(estado[CLAVE_MIGRACION] || {}), [area]: true } };
};

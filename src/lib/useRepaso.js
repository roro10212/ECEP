// Hook de React que conecta la lógica pura del repaso con localStorage para un área.
import { useState, useEffect, useMemo } from "react";
import { fechaLocal, canonico, registrar, anotarCausa, paraHoy, agendadas, proximoRepaso, migrar, migrado } from "./repaso.js";
import { leerRepaso, guardarRepaso } from "./repasoStorage.js";

/**
 * @param {string} area                "dea", "especial-di", ...
 * @param {object} indice              resultado de indexar(...) con todas las preguntas del área
 * @param {() => string[]} idsAntiguos devuelve los ids canónicos de los errores guardados con el
 *                                     sistema anterior; solo se llama la primera vez (migración)
 */
export function useRepaso(area, indice, idsAntiguos) {
  const hoy = useMemo(() => fechaLocal(), []);
  const [estado, setEstado] = useState(() => {
    const e = leerRepaso();
    return migrado(e, area) ? e : migrar(e, area, idsAntiguos().filter(Boolean), hoy);
  });

  useEffect(() => {
    guardarRepaso(estado);
  }, [estado]);

  const existe = (id) => indice.porId.has(id);
  const idsHoy = paraHoy(estado, area, hoy, existe);
  const idsTodos = agendadas(estado, area, existe);

  return {
    hoy,
    idsHoy,
    idsTodos,
    proxima: proximoRepaso(estado, area, existe),
    preguntas: (ids) => ids.map((id) => indice.porId.get(id)).filter(Boolean),
    /** resultado: "fallo" | "acierto" | "omitida"; id: el id propio de la pregunta (qid o id del banco) */
    responder: (id, resultado) => {
      const c = canonico(indice, id);
      if (c) setEstado((prev) => registrar(prev, area, c, resultado, hoy));
    },
    causa: (id) => estado[area]?.[canonico(indice, id)]?.causa ?? null,
    anotar: (id, causa) => {
      const c = canonico(indice, id);
      if (c) setEstado((prev) => anotarCausa(prev, area, c, causa));
    },
  };
}

/** "2027-01-03" -> "3 de enero" */
export const fechaLegible = (f) => {
  if (!f) return "";
  const [a, m, d] = f.split("-").map(Number);
  return new Date(a, m - 1, d).toLocaleDateString("es-CL", { day: "numeric", month: "long" });
};

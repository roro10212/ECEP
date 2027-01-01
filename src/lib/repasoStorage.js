// Lectura y escritura del repaso espaciado en localStorage.
// Si el navegador no permite guardar o los datos están dañados, la app sigue funcionando.
import { sanear } from "./repaso.js";

export const CLAVE_REPASO = "repaso:v1";

export const leerRepaso = () => {
  try {
    const v = localStorage.getItem(CLAVE_REPASO);
    return v ? sanear(JSON.parse(v)) : {};
  } catch {
    return {};
  }
};

export const guardarRepaso = (estado) => {
  try {
    localStorage.setItem(CLAVE_REPASO, JSON.stringify(estado));
  } catch {
    /* sin almacenamiento disponible: el repaso dura solo esta sesión */
  }
};

/** Lee una clave antigua en JSON (wrongQuestions, banco:<id>:errores); devuelve [] si falla. */
export const leerListaAntigua = (clave) => {
  try {
    const v = JSON.parse(localStorage.getItem(clave) || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  INTERVALOS,
  fechaLocal,
  sumarDias,
  indexar,
  canonico,
  sanear,
  registrar,
  anotarCausa,
  paraHoy,
  proximoRepaso,
  agendadas,
  migrar,
  migrado,
} from "./repaso.js";

const A = "dea";

test("fallar agenda la pregunta en etapa 0 para dentro de 2 días y suma un fallo", () => {
  const e = registrar({}, A, "2021-4", "fallo", "2027-01-01");
  assert.deepEqual(e[A]["2021-4"], { etapa: 0, proxima: "2027-01-03", fallos: 1, causa: null });
  const e2 = registrar(e, A, "2021-4", "fallo", "2027-01-02");
  assert.equal(e2[A]["2021-4"].fallos, 2);
  assert.equal(e2[A]["2021-4"].proxima, "2027-01-04");
});

test("acertar en la fecha sube de etapa y usa el intervalo siguiente", () => {
  let e = registrar({}, A, "x", "fallo", "2027-01-01");
  e = registrar(e, A, "x", "acierto", "2027-01-03");
  assert.equal(e[A].x.etapa, 1);
  assert.equal(e[A].x.proxima, sumarDias("2027-01-03", INTERVALOS[1]));
});

test("acertar después de la fecha también cuenta como repaso", () => {
  let e = registrar({}, A, "x", "fallo", "2027-01-01");
  e = registrar(e, A, "x", "acierto", "2027-01-20");
  assert.equal(e[A].x.etapa, 1);
  assert.equal(e[A].x.proxima, "2027-01-25");
});

test("acertar antes de tiempo no cambia nada", () => {
  const e = registrar({}, A, "x", "fallo", "2027-01-01");
  const e2 = registrar(e, A, "x", "acierto", "2027-01-02");
  assert.deepEqual(e2, e);
});

test("acertar una pregunta que no está agendada no cambia nada", () => {
  const e = registrar({}, A, "otra", "acierto", "2027-01-01");
  assert.deepEqual(e, {});
});

test("omitir por tiempo agotado no cambia nada", () => {
  const e = registrar({}, A, "x", "fallo", "2027-01-01");
  assert.deepEqual(registrar(e, A, "x", "omitida", "2027-01-05"), e);
  assert.deepEqual(registrar({}, A, "y", "omitida", "2027-01-05"), {});
});

test("recorrer todas las etapas hasta salir del repaso", () => {
  let hoy = "2027-01-01";
  let e = registrar({}, A, "x", "fallo", hoy);
  for (let etapa = 0; etapa < INTERVALOS.length; etapa++) {
    assert.equal(e[A].x.etapa, etapa);
    hoy = e[A].x.proxima;
    e = registrar(e, A, "x", "acierto", hoy);
  }
  assert.equal(e[A].x, undefined);
  assert.deepEqual(agendadas(e, A), []);
  assert.equal(proximoRepaso(e, A), null);
});

test("volver a fallar en una etapa avanzada reinicia a etapa 0", () => {
  let e = registrar({}, A, "x", "fallo", "2027-01-01");
  e = registrar(e, A, "x", "acierto", "2027-01-03"); // etapa 1
  e = registrar(e, A, "x", "acierto", "2027-01-08"); // etapa 2
  assert.equal(e[A].x.etapa, 2);
  e = registrar(e, A, "x", "fallo", "2027-01-10");
  assert.deepEqual(e[A].x, { etapa: 0, proxima: "2027-01-12", fallos: 2, causa: null });
});

test("cambio de mes, de año y años bisiestos", () => {
  assert.equal(sumarDias("2027-01-30", 2), "2027-02-01");
  assert.equal(sumarDias("2026-12-30", 5), "2027-01-04");
  assert.equal(sumarDias("2027-02-27", 2), "2027-03-01");
  assert.equal(sumarDias("2028-02-27", 2), "2028-02-29");
  const e = registrar({}, A, "x", "fallo", "2026-12-31");
  assert.equal(e[A].x.proxima, "2027-01-02");
});

test("fechaLocal usa la fecha local, no UTC", () => {
  // 23:30 del 31 de diciembre en hora local: debe seguir siendo 31, aunque en UTC ya sea 1 de enero.
  assert.equal(fechaLocal(new Date(2026, 11, 31, 23, 30)), "2026-12-31");
  assert.equal(fechaLocal(new Date(2027, 0, 5, 0, 10)), "2027-01-05");
});

test("paraHoy y proximoRepaso", () => {
  let e = registrar({}, A, "a", "fallo", "2027-01-01"); // toca el 03
  e = registrar(e, A, "b", "fallo", "2027-01-04"); // toca el 06
  assert.deepEqual(paraHoy(e, A, "2027-01-02"), []);
  assert.equal(proximoRepaso(e, A), "2027-01-03");
  assert.deepEqual(paraHoy(e, A, "2027-01-03"), ["a"]);
  assert.deepEqual(paraHoy(e, A, "2027-01-10").sort(), ["a", "b"]);
  // ids que ya no existen en el banco se ignoran
  assert.deepEqual(paraHoy(e, A, "2027-01-10", (id) => id !== "b"), ["a"]);
});

test("las áreas se guardan por separado", () => {
  let e = registrar({}, "dea", "1", "fallo", "2027-01-01");
  e = registrar(e, "especial-di", "1", "fallo", "2027-01-01");
  e = registrar(e, "dea", "1", "acierto", "2027-01-03");
  assert.equal(e.dea["1"].etapa, 1);
  assert.equal(e["especial-di"]["1"].etapa, 0);
});

test("anotarCausa guarda solo causas válidas en preguntas agendadas", () => {
  let e = registrar({}, A, "x", "fallo", "2027-01-01");
  e = anotarCausa(e, A, "x", "lei-mal");
  assert.equal(e[A].x.causa, "lei-mal");
  assert.equal(anotarCausa(e, A, "x", "otra cosa")[A].x.causa, "lei-mal");
  assert.deepEqual(anotarCausa(e, A, "no-existe", "confundi"), e);
});

test("migración: se hace una sola vez por área y no pisa lo ya agendado", () => {
  let e = registrar({}, A, "ya", "fallo", "2027-01-01");
  e = migrar(e, A, ["ya", "nueva", null], "2027-01-05");
  assert.equal(migrado(e, A), true);
  assert.equal(e[A].nueva.proxima, "2027-01-05");
  assert.equal(e[A].nueva.etapa, 0);
  assert.equal(e[A].ya.proxima, "2027-01-03"); // no se reemplaza
  const e2 = migrar(e, A, ["otra"], "2027-02-01");
  assert.deepEqual(e2, e); // segunda vez: no hace nada
  assert.equal(migrado(e2, "especial-di"), false);
  // las preguntas migradas tocan hoy
  assert.ok(paraHoy(e, A, "2027-01-05").includes("nueva"));
});

test("datos dañados: sanear descarta lo inválido sin fallar", () => {
  assert.deepEqual(sanear(null), {});
  assert.deepEqual(sanear("texto"), {});
  assert.deepEqual(sanear([1, 2]), {});
  const s = sanear({
    dea: {
      ok: { etapa: 1, proxima: "2027-01-03", fallos: 2, causa: "confundi" },
      sinFecha: { etapa: 0 },
      etapaMala: { etapa: 9, proxima: "2027-01-03" },
      fechaMala: { etapa: 0, proxima: "3 de enero" },
      causaRara: { etapa: 0, proxima: "2027-01-03", fallos: -3, causa: "x" },
      nulo: null,
    },
    basura: "hola",
    lista: [1],
    _migrado: { dea: true, di: "si" },
  });
  assert.deepEqual(Object.keys(s.dea).sort(), ["causaRara", "ok"]);
  assert.deepEqual(s.dea.causaRara, { etapa: 0, proxima: "2027-01-03", fallos: 0, causa: null });
  assert.equal(s.basura, undefined);
  assert.deepEqual(s._migrado, { dea: true });
  // y se puede seguir registrando sobre el estado saneado
  const e = registrar(s, A, "ok", "acierto", "2027-01-03");
  assert.equal(e[A].ok.etapa, 2);
});

test("indexar: preguntas iguales comparten id; mismo enunciado con otras alternativas, no", () => {
  const qs = [
    { id: "2020-1", q: "¿Qué es el DUA?", opts: ["A", "B", "C", "D"] },
    { id: "2021-7", q: "  ¿Qué es el  DÚA? ", opts: ["a", "b", "c", "d"] }, // igual, otra forma de escribir
    { id: "2022-3", q: "¿Qué es el DUA?", opts: ["W", "X", "Y", "Z"] }, // mismo enunciado, otras alternativas
  ];
  const ix = indexar(qs, (q) => q.id);
  assert.equal(canonico(ix, "2020-1"), "2020-1");
  assert.equal(canonico(ix, "2021-7"), "2020-1");
  assert.equal(canonico(ix, "2022-3"), "2022-3");
  assert.equal(canonico(ix, "no-existe"), null);
  assert.equal(ix.porId.size, 2);
  assert.equal(ix.porTexto.get("¿que es el dua?"), "2020-1");
});

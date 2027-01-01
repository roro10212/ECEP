# Cambios: rama `repaso-espaciado`

## Parte 1. Errores corregidos

| # | Error | Cambio | Archivo |
|---|---|---|---|
| 1 | El modo Examen de DEA mostraba ✓/✗ en la letra | Las marcas solo aparecen fuera del modo `exam` | `src/App.jsx` |
| 2 | "Repasar errores" de DEA nunca se vaciaba | Reemplazado por el repaso espaciado (Parte 2): acertar en fecha avanza y, al final, la pregunta sale | `src/App.jsx` |
| 3 | `wrongQuestions` guardaba la pregunta completa | El repaso guarda solo el id canónico y busca la pregunta vigente en el banco. `wrongQuestions` ya no se escribe (se conserva para la migración) | `src/App.jsx` |
| 4 | Tiempo agotado en DEA guardaba `time: 0` y llamaba a `finishQuiz` dentro de actualizadores | El intervalo solo suma segundos; un efecto aparte detecta el límite con el estado vigente y `autoFinishExam` ya no usa actualizadores | `src/App.jsx` |
| 5 | En los bancos, con tiempo agotado las no respondidas no contaban | Cuentan como omitidas sobre el total de la sesión (resultado, rendimiento por eje e historial) y se muestra cuántas fueron. Terminar antes por decisión propia sigue igual | `src/QuizBanco.jsx` |
| 6 | Discapacidad Intelectual aparecía dos veces en la portada | Ids `di`, `tel`, `tea`, `da`, `dv`, `dm` → `especial-*` (`dea` sin cambios). Es el mismo cambio que el commit local `b7d5392` | `src/Portal.jsx` |
| 7 | El modo Estudio contaminaba las estadísticas | No guarda en `quizHistory` ni agenda errores | `src/App.jsx` |

## Parte 2. Repaso espaciado

- **Lógica pura:** `src/lib/repaso.js` (sin React ni `localStorage`; recibe la fecha de hoy).
- **Almacenamiento:** `src/lib/repasoStorage.js` (clave `repaso:v1`; si falla o hay datos dañados, la app sigue).
- **Hook:** `src/lib/useRepaso.js`. **Interfaz compartida:** `src/components/RepasoUI.jsx`.
- **Reglas:** intervalos `[2, 5, 10, 17]` días. Fallar → etapa 0, vuelve en 2 días y suma 1 fallo. Acertar cuando ya toca → etapa siguiente; en la última etapa sale del repaso. Acertar antes de tiempo u omitir por tiempo → sin cambios. Fechas locales `AAAA-MM-DD`, sin `toISOString()`.
- **Cuándo se registra:** al confirmar cada respuesta, en Práctica y en Examen (en DEA y en los bancos). El modo Estudio no registra.
- **Identificador canónico:** enunciado normalizado (minúsculas, sin tildes ni espacios repetidos) más las 4 alternativas. Las preguntas iguales en años distintos comparten una entrada, guardada con el id de la más antigua (`qid` en DEA, `id` en los bancos). Se usa la más antigua para que un año nuevo no cambie los ids ya guardados. Los ids que ya no existen en el banco se ignoran.
- **Migración (una vez por área, marcada en `_migrado`):** `wrongQuestions` y `banco:<id>:errores` pasan a etapa 0 con próxima = hoy. Las claves antiguas no se borran.
- **Interfaz:**
  - "Repaso de hoy (N)" (siempre en Práctica, sin filtros de eje ni cantidad).
  - "Nada para hoy · próximo repaso: <fecha>".
  - Enlace "Repasar todos mis errores (N)".
  - Contador "🔁 N para repasar hoy" en las tarjetas de la portada.
  - Botones opcionales **No lo sabía / Confundí conceptos / Leí mal** al fallar en Práctica; guardan `causa`.

## Cómo probarlo

```
npm install
npm test          # 16 pruebas de src/lib/repaso.test.js
npm run build
npm run lint      # 13 advertencias, todas anteriores (antes eran 15); ninguna nueva
npm run dev
```

Prueba manual: en DEA (Práctica, un año), falla una pregunta y elige una causa. Al recargar aparece "Nada para hoy · próximo repaso: <fecha en 2 días>". Adelanta la fecha del computador 2 días: la tarjeta de la portada muestra "1 para repasar hoy" y en el área aparece "Repaso de hoy (1)". Acierta y queda en etapa 1 (+5 días). En Discapacidad Intelectual funciona igual.

## Lo que probé (Playwright, a 390 px, con el reloj del navegador simulado)

- **DEA y Discapacidad Intelectual:** fallar → agendada en +2 días con causa; recargar → "Nada para hoy"; adelantar la fecha → contador en la portada y "Repaso de hoy (1)"; acertar → etapa 1, +5 días. El repaso fuerza el modo Práctica aunque estuviera elegido Examen, e ignora el filtro de cantidad.
- **Examen DEA:** sin ✓/✗ en las letras. Con tiempo agotado, el historial guarda `time` > 0 y `timedOut: true`.
- **Modo Estudio:** muestra resultados, pero no guarda historial ni agenda errores.
- **Bancos con tiempo agotado:** "1 de 10 correctas" y "9 sin responder"; historial con `total: 10`.
- **Migración:**
  - Se encuentra por el texto aunque el `qid` sea otro.
  - Un `qid` cuyo texto no coincide no se usa.
  - No se repite, y las claves antiguas se conservan.
- **Datos dañados** (`{roto`, texto, lista, entradas inválidas) y `localStorage` bloqueado: la portada, DEA y DI siguen funcionando, sin errores de JavaScript.

## Pendiente o con dudas

- **Script de pruebas:** quedó `"test": "node --test \"src/**/*.test.js\""` y no solo `node --test`, porque en el repositorio hay una copia antigua de un proyecto de ejemplo (`quiz-ecep/src/App.test.js`) que `node --test` también ejecuta y que falla. No toqué esa carpeta; convendría borrarla.
- **Migración DEA:** además de buscar por `qid`, compruebo que el enunciado coincida antes de usarlo, porque DEA 2021 fue reemplazado por la prueba real y un `qid` antiguo de 2021 apuntaría a otra pregunta. Si no coincide, se busca por texto; si tampoco hay coincidencia, se omite.
- **Contador de la portada:** cuenta lo agendado sin cargar los bancos, así que un id que ya no existe en un banco podría sumarse ahí (dentro del área sí se ignora).
- **La fecha "de hoy"** se calcula al abrir el área: si la app queda abierta pasada la medianoche, toma la nueva fecha recién al recargar.
- **Repaso espaciado e historial:** las sesiones de repaso se guardan en el historial (`quizHistory` o `banco:<id>:historial`) como cualquier otra sesión.
- **Sin probar:** el reparto entre pestañas abiertas al mismo tiempo (la última que guarda gana) y navegadores distintos de Chromium.

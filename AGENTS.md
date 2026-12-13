# Instrucciones para el agente — Banco de preguntas Quiz ECEP

Este proyecto es una app React/Vite (https://quiz-dea.netlify.app) para practicar la
Prueba de Conocimientos ECEP del CPEIP (Chile) con preguntas de pruebas anteriores
y sus **claves oficiales**. Tu trabajo es transcribir pruebas a bancos de preguntas,
**un área por ciclo**, sin inventar nada.

Responde siempre en español.

## Dónde está cada cosa

| Carpeta / archivo | Qué es |
|---|---|
| `pruebas-fuente/` | PDFs de pruebas y claves descargados del Drive (NO se suben a GitHub). |
| `datos-fuente/<id>/meta.json` | Nombre y nivel del área. |
| `datos-fuente/<id>/<año>.json` | Preguntas transcritas de un año + su clave oficial. **Esto es lo que tú escribes.** |
| `herramientas/extraer.py` | Saca el texto de PDFs (con OCR si están escaneados), XLSX y DOCX. |
| `herramientas/construir_banco.py` | Verifica todo contra la clave oficial y genera el banco. |
| `src/data/bancos/<id>.json` + `indice.json` | Bancos generados. No los edites a mano. |
| `PROGRESO.md` | Lista de áreas y su estado. Léela al empezar y actualízala al terminar. |

La landing (`src/Portal.jsx`) muestra automáticamente cada área que esté en `indice.json`.
No hace falta tocar código de React para agregar un área.

**No toques** `src/App.jsx` (quiz DEA, tiene su propio formato) salvo que te lo pidan.

## Un ciclo (un área)

1. Abre `PROGRESO.md` y toma la **primera área con estado `pendiente`**. Cámbiala a `en curso`.
2. Ubica su carpeta en `pruebas-fuente/`. Si no está, márcala `falta descargar` y pasa a la siguiente.
3. Extrae el texto:
   `python herramientas/extraer.py "pruebas-fuente/<ruta del área>"`
   Crea un `.txt` junto a cada PDF y una carpeta `_paginas/` con imágenes de cada página.
4. Identifica cada año: el cuadernillo y su clave. Nombres habituales: `EB-M(24).pdf`
   (prueba 2024) y `EB-M(24)_claves.pdf` o `.xlsx`. A veces el archivo de 2023 es
   **idéntico** al de 2022 (misma prueba): si los textos coinciden, usa solo uno y anótalo.
5. Crea `datos-fuente/<id>/meta.json`:
   ```json
   {"id": "media-biologia", "nivel": "Educación Media", "nombre": "Biología",
    "fuente": "Instrumentos ECEP del CPEIP con sus claves oficiales"}
   ```
   - `id`: minúsculas con guiones, prefijo del nivel: `basica-`, `media-`, `especial-`, `parvularia`, `tp-`, `epja-`, `indigena-`.
   - `nivel`: exactamente uno de `Educación Especial`, `Educación Básica`, `Educación Media`,
     `Educación Parvularia`, `Técnico Profesional`, `Educación de Personas Jóvenes y Adultas`, `Lenguas Indígenas`.
6. Por cada año crea `datos-fuente/<id>/<año>.json` (formato abajo). Copia la clave oficial
   **tal cual** desde el archivo de claves en `clave_oficial`.
7. Ejecuta `python herramientas/construir_banco.py <id>`.
   Si muestra errores, corrígelos y vuelve a ejecutarlo hasta que diga `✓ Banco listo`.
8. Ejecuta `npm run build` para confirmar que compila.
9. Actualiza `PROGRESO.md` (estado `listo`, años, preguntas incluidas/pendientes, notas).
10. Haz commit: `git add datos-fuente src/data/bancos PROGRESO.md` y
    `git commit -m "Banco <nombre del área>: años ..., N preguntas"`. **No hagas push**; lo hace Rodrigo.
11. Pasa a la siguiente área pendiente, salvo que te hayan pedido solo una.

## Formato de `datos-fuente/<id>/<año>.json`

```json
{
  "año": 2024,
  "cuadernillo": "EB-M(24).pdf",
  "total_cuadernillo": 60,
  "clave_oficial": "1 D 2 A 3 C 4 B ... 60 A",
  "pendientes": [7, 15, 33],
  "compartidas": {"12": "2022-5"},
  "preguntas": [
    {
      "n": 1,
      "q": "Enunciado completo de la pregunta…",
      "opts": ["Texto alternativa A", "Texto B", "Texto C", "Texto D"],
      "answer": "D",
      "area": "Números y operaciones",
      "exp": "Opcional: explicación breve y correcta."
    }
  ]
}
```

- Cada número de 1 a `total_cuadernillo` debe estar en **uno solo** de: `preguntas`, `pendientes` o `compartidas`.
- `opts`: siempre 4, en orden A, B, C, D, **sin** la letra delante.
- `answer`: la letra de la clave oficial. El verificador rechaza cualquier diferencia.
- `area`: el eje temático de la pregunta, con pocos nombres por área (4 a 8), los mismos en todos los años.
  Usa los ejes del temario de esa especialidad si los conoces.
- `compartidas`: si la pregunta 12 de este año es la misma que la 5 de 2022, no la copies: pon `"12": "2022-5"`.
  El año de referencia debe tener esa pregunta transcrita.
- Preguntas abiertas (sin alternativas, ej. 2017–2019 tienen 2) van en `pendientes`.

## Reglas que no se rompen

- **Nunca inventes** enunciados, alternativas ni respuestas. Si una parte no se lee, mira la imagen
  de la página en `_paginas/`; si aun así no se puede, la pregunta va a `pendientes`.
- **Solo claves oficiales.** Si una clave te parece incorrecta, igual usa la oficial y anótalo en
  `PROGRESO.md` como "clave dudosa: año #n — motivo". No la cambies.
- **Preguntas que dependen de una figura** (gráfico, tabla, imagen, plano, partitura, mapa) cuyo
  contenido no se puede escribir fielmente en texto → `pendientes`. Una tabla simple sí se puede
  escribir en el enunciado.
- Los textos de lectura largos que comparten varias preguntas se copian al inicio de cada pregunta
  que los usa (o un resumen fiel que no cambie la respuesta, marcado como "Texto:").
- Revisa el OCR: corrige errores evidentes de letras (`N*` → `N°`, `1a` → `la`), pero no reescribas.
- `exp` es opcional. Si la escribes, debe ser correcta y breve; si no estás seguro, omítela.
- No borres ni modifiques áreas que ya estén `listo` salvo que te lo pidan.
- No subas `pruebas-fuente/` a git (está en `.gitignore`).

## Si el contexto se te llena

Trabaja año por año: termina, guarda y verifica un año antes de leer el siguiente. Si una
prueba es muy larga, transcribe en tramos (1–20, 21–40, 41–60) guardando el archivo entre tramos.
Antes de parar, deja en `PROGRESO.md` exactamente dónde quedaste (área, año, última pregunta).

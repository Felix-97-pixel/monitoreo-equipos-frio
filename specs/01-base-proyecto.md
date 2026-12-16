# Spec 01: Base del Proyecto y Entorno (Opción 1 - Node.js Nativo)

## 1. Objetivo y alcance

Preparar la estructura base y el entorno de ejecución para una aplicación web Full Stack usando **Node.js nativo** (sin dependencias externas) y frontend estático HTML/CSS/JS.

### En alcance
- Configuración mínima de proyecto Node.js con ES Modules (`package.json` sin dependencias).
- Estructura de carpetas separando servidor/lógica (`src/`), frontend (`public/`) y pruebas (`test/`).
- Servidor HTTP nativo (`node:http`) que sirva archivos estáticos desde `public/` y exponga un endpoint de verificación `GET /api/health`.
- Página base en `public/` que verifique comunicación con el backend.
- Test de humo automatizado con `node --test`.
- Archivo `.gitignore` mínimo.

### Fuera de alcance (próximas specs)
- Lectura y parseo de `equipos.csv` y `lecturas.csv`.
- Cálculo de métricas por equipo (última, mínima, máxima, promedio) y detección de eventos fuera de límite.
- Endpoints de datos de negocio (`/api/...`).
- Tabla de equipos, gráfico con Chart.js y listado de eventos.
- `README.md` final y `NOTAS.md`.

---

## 2. Stack y requisitos de entorno

- **Runtime:** Node.js >= 22 (entorno actual: `v22.23.4`).
- **Módulos:** ES Modules (`"type": "module"` en `package.json`).
- **Dependencias externas:** Ninguna (0 paquetes en `dependencies` y `devDependencies`; no requiere `npm install`).
- **Testing:** Runner nativo `node:test` + `node:assert/strict`.
- **Configuración de puerto:** Variable de entorno `PORT`, con valor por defecto `3000`.
- **Portabilidad:** Uso de `node:path` y `node:url` (`fileURLToPath`) para funcionar igual en Windows, macOS y Linux.

---

## 3. Estructura de archivos propuesta

```text
.
├── ENUNCIADO.md          # (existente, no modificar)
├── equipos.csv           # (existente, no modificar)
├── lecturas.csv          # (existente, no modificar)
├── .agents/              # (existente)
├── specs/
│   └── 01-base-proyecto.md
├── .gitignore
├── package.json
├── src/
│   └── server.js
├── public/
│   ├── index.html
│   ├── styles.css
│   └── app.js
└── test/
    └── server.test.js
```

---

## 4. Contratos mínimos

### `package.json`
- `"type": "module"`
- Scripts:
  - `"start": "node src/server.js"`
  - `"test": "node --test"`

### Servidor HTTP (`src/server.js`)
Debe exportar una función `createAppServer()` (para poder levantar el servidor en un puerto efímero durante los tests) y solo hacer `.listen(PORT)` cuando el archivo se ejecute directamente como entrypoint.

Rutas iniciales:
1. `GET /api/health`
   - Status: `200`
   - Header: `Content-Type: application/json; charset=utf-8`
   - Body: `{"status":"ok"}`
2. `GET /`
   - Sirve `public/index.html` con `200` y `Content-Type: text/html; charset=utf-8`.
3. Archivos estáticos en `public/` (`*.html`, `*.css`, `*.js`)
   - Servidos con su `Content-Type` correspondiente (`charset=utf-8`).
   - Validación de ruta resuelta para impedir path traversal fuera de `public/`.
4. Cualquier otra ruta o método no soportado
   - Status: `404` (`application/json` si comienza con `/api/`, texto plano en el resto).

### Frontend base (`public/`)
- `index.html`: estructura HTML5 mínima con título "Monitoreo de Equipos de Frío" y un indicador de estado del backend.
- `styles.css`: estilos base limpios y mínimos.
- `app.js`: hace `fetch('/api/health')` al cargar y muestra que la conexión con el servidor está activa.

---

## 5. Criterios de aceptación y verificación

1. **Cero instalación:** `npm test` y `npm start` funcionan directamente sin ejecutar `npm install`.
2. **Tests pasan:** `node --test` ejecuta `test/server.test.js` y verifica:
   - `GET /api/health` responde `200` con `{ status: "ok" }`.
   - `GET /` responde `200` con HTML válido.
   - `GET /api/no-existe` responde `404`.
   - Un intento de path traversal (ej. `/../equipos.csv`) responde `403` o `404` (nunca expone archivos fuera de `public/`).
3. **Arranque limpio:** `npm start` levanta el servidor en `http://localhost:3000` e imprime la URL en consola.
4. **Datos intactos:** `equipos.csv`, `lecturas.csv` y `ENUNCIADO.md` permanecen sin cambios.

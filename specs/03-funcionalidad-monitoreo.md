# Spec 03: Funcionalidad de Monitoreo de Equipos de Frío

## 1. Objetivo y alcance

Implementar toda la funcionalidad solicitada en `ENUNCIADO.md`:
1. **Tabla de equipos** con métricas del día y resaltado en rojo de equipos con al menos un evento fuera de límite.
2. **Gráfico del día completo** (`00:00` a `23:55`) del equipo seleccionado, con una línea horizontal en su límite de temperatura.
3. **Lista de eventos fuera de límite** con equipo, hora de inicio, hora de fin y duración en minutos.

### Hallazgos de los datos reales (Fase 1)
- `equipos.csv`: **6 equipos** en 3 locales (`Local Norte`, `Local Centro`, `Local Sur`), con límites `-15.0 °C` (congelado) y `8.0 °C` (refrigerado).
  - **Detalle detectado:** `EQ_01` (*Local Norte*) y `EQ_06` (*Local Sur*) comparten el mismo `nombre` (`Camara de congelados`). En el selector del gráfico y en la lista de eventos se mostrará identificador/local junto al nombre para evitar ambigüedad.
- `lecturas.csv`: **1.728 lecturas** del `2026-12-15` (288 por equipo, cada 5 minutos desde `00:00:00` hasta `23:55:00`, saltos de línea `\r\n`, decimal `.`).
- **Eventos presentes en el dataset real:** 3 eventos cerrados en total (`EQ_01`: 45 min, `EQ_03`: 20 min, `EQ_05`: 65 min); `EQ_02`, `EQ_04` y `EQ_06` sin eventos. Ninguna lectura coincide exactamente con `limite_c` ni queda abierta a las `23:55`.

---

## 2. Arquitectura y compatibilidad (Local / Docker / GitHub Pages)

- **Lógica pura compartida (`public/analytics.js`):** módulo ES sin dependencias de Node ni del DOM. Se reutiliza en:
  1. El backend (`src/server.js`) para exponer `GET /api/dashboard`.
  2. Los tests unitarios (`test/analytics.test.js`) con `node --test`.
  3. El frontend (`public/app.js`) como fallback estático si `/api/dashboard` no existe (por ejemplo en GitHub Pages).
- **Gráfico:** Chart.js v4 vía CDN (`chart.umd.min.js`). La línea horizontal del límite se dibuja como un dataset constante (`limite_c` en todos los puntos `00:00`–`23:55`) con línea punteada roja y `pointRadius: 0`, sin requerir plugins adicionales.

---

## 3. Reglas de negocio y casos borde

### 3.1 Parseo de CSV
- Soportar saltos de línea `\r\n` y `\n`, ignorando líneas vacías al final.
- `limite_c` y `temperatura_c` se parsean como `Number`.
- Para evitar desfases de zona horaria al calcular minutos, los timestamps `YYYY-MM-DD HH:MM:SS` se parsean explícitamente con `Date.UTC(año, mes - 1, día, hora, min, seg)`.

### 3.2 Métricas por equipo (Tabla)
Para las lecturas del equipo (ya ordenadas cronológicamente; por seguridad la lógica asume orden ascendente por `fecha_hora`):
- **Última temperatura:** `temperatura_c` de la última lectura del día (`23:55`).
- **Mínima:** `Math.min(...)` de las temperaturas del día.
- **Máxima:** `Math.max(...)` de las temperaturas del día.
- **Promedio:** media aritmética (`suma / cantidad`).
- **Visualización:** mostrar temperaturas con **2 decimales** y unidad `°C` (ej. `-19.69 °C`; límite con 1 decimal o 2 consistente, ej. `-15.0 °C`).
- **Marca visual:** toda fila cuyo equipo tenga `eventos.length > 0` (`tiene_evento: true`) se marca en **rojo** (fondo rojizo suave + indicador visual claro).

### 3.3 Detección de eventos fuera de límite
Condición de fuera de límite: estrictamente mayor (`temperatura_c > limite_c`).
- **Inicio:** `fecha_hora` de la primera lectura donde `temperatura_c > limite_c` cuando no hay evento activo.
- **Fin:** `fecha_hora` de la primera lectura posterior donde `temperatura_c <= limite_c`.
- **Duración (minutos):** `(timestamp(fin) - timestamp(inicio)) / 60000`.
- **Casos borde contemplados explícitamente:**
  - `temperatura_c === limite_c`: **NO** inicia evento y **SÍ** cierra un evento activo (según enunciado: *"sobre el límite"* y *"igual o bajo el límite"*).
  - Múltiples eventos separados en un mismo equipo: se registran como eventos independientes.
  - Evento aún abierto al finalizar el día (última lectura sigue `> limite_c`): se registra con `fin: null`, `abierto: true` y `duracion_min: null` (mostrando `"En curso"` en UI).
- **Orden de la lista de eventos:** ordenados cronológicamente por hora de inicio ascendente (y por `equipo_id` en caso de empate).

---

## 4. Contrato de API (`src/server.js`)

### `GET /api/dashboard`
- Status: `200`, `Content-Type: application/json; charset=utf-8`
- Respuesta:
```json
{
  "fecha": "2026-12-15",
  "equipos": [
    {
      "equipo_id": "EQ_01",
      "local": "Local Norte",
      "nombre": "Camara de congelados",
      "tipo": "congelado",
      "limite_c": -15,
      "ultima_c": -19.46,
      "minima_c": -21.18,
      "maxima_c": -12.22,
      "promedio_c": -19.6899,
      "tiene_evento": true,
      "cantidad_eventos": 1
    }
  ],
  "eventos": [
    {
      "equipo_id": "EQ_03",
      "local": "Local Centro",
      "nombre": "Camara de carnes",
      "inicio": "09:30",
      "fin": "09:50",
      "inicio_iso": "2026-12-15 09:30:00",
      "fin_iso": "2026-12-15 09:50:00",
      "duracion_min": 20,
      "abierto": false
    }
  ],
  "seriesPorEquipo": {
    "EQ_01": [
      { "hora": "00:00", "temperatura_c": -19.94 }
    ]
  }
}
```
- Se mantiene `GET /api/health` → `200 {"status":"ok"}`.

---

## 5. Requisitos de interfaz (`public/`)

1. **Sección 1 — Tabla de equipos:**
   - Columnas: Local, Nombre (con `equipo_id`), Tipo, Límite (°C), Última (°C), Mínima (°C), Máxima (°C), Promedio (°C).
   - Equipos con al menos un evento fuera de límite resaltados en **rojo**.
   - Hacer clic en una fila selecciona ese equipo en el gráfico (además del selector desplegable).
2. **Sección 2 — Gráfico del día completo (00:00 a 23:55):**
   - Selector desplegable (`<select>`) con todos los equipos (`EQ_01 — Local Norte · Camara de congelados`, etc.). Por defecto selecciona el primer equipo (`EQ_01`).
   - Gráfico de líneas con eje X de `00:00` a `23:55` (288 lecturas) y eje Y en `°C`.
   - Curva de temperatura + línea horizontal roja punteada en `limite_c` (siempre visible en la escala del eje Y).
3. **Sección 3 — Eventos fuera de límite:**
   - Tabla/lista con columnas: Equipo (ID, local y nombre), Hora de inicio (`HH:MM`), Hora de fin (`HH:MM`), Duración (minutos).
   - Ordenada cronológicamente por hora de inicio.

---

## 6. Criterios de aceptación y verificación

1. **Tests unitarios (`test/analytics.test.js`):**
   - Parseo de CSV con `\r\n` y `\n`.
   - Cálculo exacto de `ultima_c`, `minima_c`, `maxima_c` y `promedio_c`.
   - Detección de eventos: caso normal, igualdad exacta (`temp === limite_c` no abre y sí cierra), múltiples eventos en un mismo equipo, y evento abierto al final del día.
   - Verificación contra los archivos reales `equipos.csv` y `lecturas.csv`: exactamente **3 eventos**:
     - `EQ_03`: `09:30` → `09:50` (`20 min`)
     - `EQ_01`: `13:10` → `13:55` (`45 min`)
     - `EQ_05`: `18:00` → `19:05` (`65 min`)
2. **Tests de integración (`test/server.test.js`):**
   - `GET /api/dashboard` responde `200` con 6 equipos, 3 equipos marcados con `tiene_evento: true`, 3 eventos y 288 puntos por equipo en `seriesPorEquipo`.
3. **Verificación independiente:**
   - Comprobación independiente en Python sobre `equipos.csv` y `lecturas.csv` contrastando que los números (min, max, promedio, última, inicios, fines y duraciones) coincidan 100% con el backend.
4. **Verificación visual en navegador:**
   - Levantar el servidor y comprobar que la tabla (con filas rojas en EQ_01, EQ_03, EQ_05), el gráfico (cambiando de equipo y viendo la línea del límite) y la lista de eventos rendericen sin errores en consola.

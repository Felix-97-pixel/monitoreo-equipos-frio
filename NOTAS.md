# Notas de la Prueba Técnica

## 1. ¿Qué le corregiste o rechazaste a la IA, y por qué?

- **Flujo de trabajo (Spec-Driven Development):** Antes de dejar que la IA generara código directamente, se creó una skill dedicada (`.agents/skills/spec-driven-development/SKILL.md`) y se exigió trabajar por fases incrementales con specs y planes aprobados antes de implementar (base del proyecto → Git/Docker → funcionalidad → documentación).
- **Selección de stack y alcance:** Se solicitaron alternativas de stack antes de partir para elegir Node.js nativo sin dependencias externas (evitando setup pesado en una prueba de 1 hora). Más adelante se descartó agregar GitHub Pages para no desviar tiempo del requisito principal del enunciado (página web local con instrucciones simples de arranque).
- **Corrección en test de seguridad:** Durante la Spec 01 falló el test de *path traversal* (`/%2e%2e/equipos.csv`) porque el parser `URL` de Node normaliza segmentos `%2e` antes de llegar al chequeo; se ajustó el test para enviar una petición HTTP cruda con `/%2e%2e%2fequipos.csv` y comprobar efectivamente la respuesta `403`.

## 2. ¿Cómo comprobaste que los eventos fuera de límite están bien calculados?

- **Pruebas unitarias (`test/analytics.test.js`):** Se ejecutó `npm test` (`node --test`) validando tanto los CSV reales como casos borde sintéticos: lectura exactamente igual al límite (`temperatura_c === limite_c`, que no inicia evento y sí cierra uno abierto), múltiples eventos separados en un mismo equipo y un evento abierto al finalizar el día (`23:55`).
- **Verificación independiente en Python:** Se ejecutó un script independiente en Python (`csv` + `datetime`) directamente sobre `equipos.csv` y `lecturas.csv`, confirmando coincidencia exacta en todas las métricas (`ultima`, `minima`, `maxima`, `promedio`) y en los 3 eventos:
  - `EQ_03` (Camara de carnes): `09:30` a `09:50` (**20 min**)
  - `EQ_01` (Camara de congelados, Local Norte): `13:10` a `13:55` (**45 min**)
  - `EQ_05` (Vitrina de fiambres): `18:00` a `19:05` (**65 min**)
- **Verificación visual en navegador:** Se abrió la aplicación en vivo y se contrastó en el gráfico que los tramos donde la curva supera la línea roja punteada del límite coinciden con las horas y duraciones de la tabla de eventos, y que `EQ_01`, `EQ_03` y `EQ_05` aparecen marcados en rojo en la tabla principal.

## 3. Si tuvieras una hora más, ¿qué harías?

- **Validar y endurecer Docker:** Correr el build y el contenedor con Docker Desktop encendido para verificar el arranque end-to-end y agregar un `HEALTHCHECK` sobre `/api/health` en el `Dockerfile`.
- **Mejorar análisis visual:** Sombrear directamente en el gráfico las franjas horarias de cada evento fuera de límite, agregar filtros por local/tipo y permitir exportar la tabla de eventos a CSV.
- **Robustez ante datos reales:** Soportar carga de nuevos CSV desde la interfaz, múltiples días de histórico y manejo explícito de datos imperfectos (huecos entre lecturas, filas duplicadas o desordenadas).

# Spec 04: Documentación de Entrega (`README.md` y `NOTAS.md`)

## 1. Objetivo y alcance

Generar la documentación requerida en `ENUNCIADO.md` para la entrega en GitHub:
1. **`README.md`**: instrucciones claras de cómo ejecutar el programa en **5 líneas o menos** (requisito explícito del enunciado).
2. **`NOTAS.md`**: respuestas breves, honestas y concretas a las 3 preguntas del enunciado.

### Fuera de alcance
- Configuración de GitHub Pages (descartada para enfocarse en la entrega local + Docker pedida en el enunciado).
- Publicación / `git push` a GitHub (se hará en el paso posterior junto con la exportación de la conversación).

---

## 2. Especificación de `README.md`

### Restricción estricta del enunciado
> *"un `README.md` corto: cómo se corre, en 5 líneas o menos."*

### Contenido propuesto (exactamente 5 líneas)
1. Requisito y arranque local con Node.js (sin `npm install`): `npm start` (o `node src/server.js`) y URL `http://localhost:3000`.
2. Opción alternativa con puerto personalizado (`PORT=3005 node src/server.js`) si el `3000` está ocupado.
3. Opción alternativa con Docker: `docker compose up --build` (abre en `http://localhost:3000`).
4. Cómo correr las pruebas automatizadas: `npm test` (`node --test`).
5. Nota mínima: requiere Node.js >= 22 (sin dependencias externas).

*(Se validará contando las líneas del archivo que `README.md` tenga `<= 5` líneas no vacías y `<= 5` líneas totales).*

---

## 3. Especificación de `NOTAS.md`

Debe incluir exactamente las 3 preguntas de `ENUNCIADO.md` con respuestas breves y basadas en el trabajo real de esta sesión:

1. **¿Qué le corregiste o rechazaste a la IA, y por qué?**
   - Se impuso trabajar con **Spec-Driven Development** (creando primero una skill dedicada y exigiendo spec + plan de implementación aprobados antes de escribir código) en vez de generar la solución de golpe.
   - Se pidieron alternativas de stack antes de iniciar para elegir Node.js nativo sin dependencias y se dividió el avance en specs incrementales (base → Git/Docker → funcionalidad → documentación).
   - Se descartó agregar GitHub Pages para priorizar el requisito real del enunciado (página web local con arranque claro en el README) dentro del límite de 1 hora.
   - Se corrigió el test de *path traversal* (`/%2e%2e/` normalizado por el parser `URL` de Node → probado con `/%2e%2e%2fequipos.csv` vía `http.get` crudo).

2. **¿Cómo comprobaste que los eventos fuera de límite están bien calculados?**
   - **Tests unitarios (`test/analytics.test.js`):** pruebas con `node --test` cubriendo datos reales y casos borde (`temperatura_c === limite_c` no abre evento y sí cierra uno activo, múltiples eventos en un mismo equipo, y evento abierto al final del día).
   - **Verificación independiente en Python:** script separado leyendo `equipos.csv` y `lecturas.csv` que recalculó todas las métricas (última, mínima, máxima, promedio) y confirmó exactamente los mismos 3 eventos (`EQ_03`: 09:30–09:50 / 20 min, `EQ_01`: 13:10–13:55 / 45 min, `EQ_05`: 18:00–19:05 / 65 min).
   - **Validación visual en navegador:** cruce entre los picos sobre la línea roja del límite en el gráfico y las horas mostradas en la tabla de eventos.

3. **Si tuvieras una hora más, ¿qué harías?**
   - Validar el build/corrida de Docker con Docker Desktop activo y agregar `HEALTHCHECK` al `Dockerfile`.
   - Sombrear las franjas de eventos fuera de límite directamente sobre el gráfico, agregar filtros por local/tipo y botón para exportar eventos a CSV.
   - Soportar múltiples días, carga de CSV desde la UI y manejo defensivo de datos sucios (huecos de lectura, duplicados o desorden).

---

## 4. Criterios de aceptación y verificación

1. `README.md` existe en la raíz y tiene **5 líneas o menos** (verificado con conteo de líneas).
2. `NOTAS.md` existe en la raíz y responde con claridad las 3 preguntas exactas de `ENUNCIADO.md`.
3. `npm test` sigue pasando 100% (9/9 tests).
4. Los cambios de Spec 03 y Spec 04 quedan listos para commitear en Git de forma ordenada.

# Spec 02: Inicialización de Git y Contenerización con Docker

## 1. Objetivo y alcance

Inicializar el control de versiones con **Git** y agregar configuración **Docker** portable para que la aplicación pueda construirse y ejecutarse de forma idéntica en cualquier máquina sin depender de la versión local de Node.js.

### En alcance
- Inicialización de repositorio Git local con rama principal `main` y primer commit limpio.
- Revisión de `.gitignore` para asegurar que se versionen código, datos CSV, specs y la skill de `.agents/`, ignorando basura del entorno.
- Creación de `Dockerfile` ligero basado en `node:22-alpine`.
- Creación de `.dockerignore` para mantener limpio y rápido el contexto de build.
- Creación de `docker-compose.yml` para levantar el servicio con un solo comando (`docker compose up --build`).
- Ajuste menor en `src/server.js` (si es necesario) para escuchar explícitamente en `HOST` (`0.0.0.0` por defecto) y manejar señales de apagado (`SIGINT`/`SIGTERM`) limpiamente dentro del contenedor.

### Fuera de alcance
- Creación de repositorio remoto en GitHub o `git push`.
- Lógica de negocio de CSV, métricas, eventos o gráfico (Spec 03).
- CI/CD o publicación de imágenes en registros remotos.

---

## 2. Requisitos de entorno detectados

- **Git:** instalado (`git version 2.44.0.windows.1`), repositorio `.git` aún no inicializado.
- **Docker:** instalado (`Docker version 29.2.1`). *(En la verificación se comprobará si el daemon de Docker está activo; si no estuviera corriendo, se reportará explícitamente).*

---

## 3. Especificación de Git

1. **Inicialización:**
   - Ejecutar `git init -b main` en la raíz del proyecto.
2. **`.gitignore`:**
   - Mantener ignorados: `node_modules/`, `.DS_Store`, `Thumbs.db`, `*.log`, `.env`.
   - Asegurar que **sí** queden trackeados: `ENUNCIADO.md`, `equipos.csv`, `lecturas.csv`, `.agents/`, `specs/`, `src/`, `public/`, `test/`, `package.json`, `Dockerfile`, `.dockerignore`, `docker-compose.yml`.
3. **Commit inicial:**
   - Verificar que `user.name` y `user.email` existan en la configuración de Git.
   - Crear un commit inicial limpio tras verificar la configuración Docker:
     `chore: inicializar proyecto base, specs y configuración Docker`

---

## 4. Especificación de Docker

### `Dockerfile`
- **Imagen base:** `node:22-alpine` (liviana y alineada con Node 22 ESM).
- **Directorio de trabajo:** `/app`.
- **Archivos copiados:** `package.json`, `src/`, `public/`, `equipos.csv`, `lecturas.csv` (los CSV se incluyen desde ya para que la siguiente spec funcione dentro del contenedor sin cambios de infraestructura).
- **Seguridad:** ejecutar con usuario no root (`USER node`).
- **Variables y red:**
  - `ENV PORT=3000`
  - `ENV HOST=0.0.0.0`
  - `EXPOSE 3000`
- **Comando de arranque:** `CMD ["node", "src/server.js"]` (forma exec para recibir correctamente `SIGTERM`).

### `.dockerignore`
Excluir del contexto de build:
- `.git`
- `.agents`
- `specs`
- `test`
- `node_modules`
- `*.log`
- `.DS_Store`
- `Thumbs.db`
- `ENUNCIADO.md`
- `README.md`
- `NOTAS.md`

### `docker-compose.yml`
- Servicio `app`:
  - `build: .`
  - `ports: ["3000:3000"]`
  - `environment: ["PORT=3000", "HOST=0.0.0.0"]`

### Ajuste menor en `src/server.js`
- Leer `HOST = process.env.HOST || '0.0.0.0'` y pasar `(port, host)` a `server.listen`.
- Escuchar `SIGTERM` y `SIGINT` para cerrar el servidor con `server.close()` (apagado rápido al detener el contenedor).

---

## 5. Criterios de aceptación y verificación

1. **Git:**
   - `git status` muestra rama `main` y árbol de trabajo limpio (`nothing to commit, working tree clean`).
   - `git log -1` muestra el commit inicial con todos los archivos esperados (incluidos `.agents/` y `specs/`).
2. **Tests locales:**
   - `npm test` sigue pasando 100% tras el ajuste en `src/server.js`.
3. **Docker:**
   - `docker build -t monitoreo-equipos-frio .` construye la imagen sin errores.
   - Al correr el contenedor (`docker run --rm -p 3000:3000 monitoreo-equipos-frio`), `GET http://localhost:3000/api/health` responde `200 {"status":"ok"}` y `GET http://localhost:3000/` responde `200` con el HTML base.
   - Al detener el contenedor (`docker stop`), termina limpiamente sin esperar timeout de 10s.

---
name: spec-driven-development
description: >-
  Guides feature and project implementation using Spec-Driven Development (SDD).
  Use this skill when building software from requirements so that real input data
  is inspected first, a concise verifiable SPEC.md is drafted and approved by the
  user before coding, and the final implementation is validated against the spec.
---

# Spec-Driven Development (SDD)

Workflow disciplinado y ligero para construir software guiado por una especificación verificable. **Regla principal: no escribir código de implementación hasta que exista un `SPEC.md` revisado y aprobado por el usuario.**

## Fase 1: Descubrimiento y validación de datos

Antes de proponer diseño o código:

1. Leer los requisitos completos (por ejemplo `ENUNCIADO.md`).
2. Inspeccionar los datos reales de entrada (cabeceras, tipos, rangos, valores extremos y casos borde).
3. Identificar ambigüedades o casos límite explícitos (por ejemplo: comparaciones estrictas `>` vs `>=`, eventos que inician antes o siguen abiertos al final del período, redondeos, formatos de fecha/hora).

## Fase 2: Redacción de `SPEC.md` (Gate de aprobación)

Crear `SPEC.md` en la raíz del proyecto con las siguientes secciones concretas y breves:

1. **Objetivo y alcance**: Qué se construye y qué queda fuera de alcance.
2. **Stack y estructura**: Lenguaje, librerías y estructura de archivos mínima necesaria.
3. **Modelo de datos y reglas de negocio**:
   - Esquema de entrada y tipos.
   - Definición exacta de cada cálculo (fórmulas, redondeo, unidades).
   - Reglas de detección de eventos y manejo explícito de casos borde.
4. **Requisitos de interfaz / API**: Qué debe mostrar o exponer cada vista o endpoint.
5. **Criterios de aceptación y verificación**:
   - Lista verificable de condiciones que prueban que la implementación cumple la spec.
   - Estrategia de validación independiente (tests unitarios + verificación directa sobre los datos reales).

**Gate obligatorio:** Presentar `SPEC.md` (resaltando decisiones y casos borde) y esperar aprobación o ajustes del usuario antes de pasar a la Fase 3.

## Fase 3: Implementación guiada por la Spec

1. Implementar estrictamente lo definido en `SPEC.md`, sin agregar alcance no especificado.
2. Separar la **lógica de negocio pura** (cálculos, agregaciones, detección de eventos) de la **capa de presentación/UI** para que pueda probarse de forma aislada.
3. Si durante la implementación aparece un caso borde no contemplado, actualizar `SPEC.md` primero y avisar al usuario.

## Fase 4: Verificación contra la Spec

1. Escribir y ejecutar pruebas automatizadas sobre la lógica de negocio (incluyendo casos borde definidos en `SPEC.md`).
2. Ejecutar una comprobación independiente sobre los datos reales y contrastar que los números coincidan exactamente con lo que muestra la aplicación.
3. Validar el funcionamiento de punta a punta de la aplicación (arranque limpio y verificación visual/funcional).
4. Recorrer cada criterio de aceptación de `SPEC.md` y confirmar su cumplimiento.

## Fase 5: Cierre

1. Asegurar que `SPEC.md`, el código y el `README.md` reflejen exactamente cómo correr y verificar el proyecto.
2. Mantener el repositorio limpio de archivos temporales innecesarios.

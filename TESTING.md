# 🧪 Guía de Pruebas - Atlas Fit

Este documento explica las pruebas automatizadas para cada sección de la aplicación Atlas Fit.

## 📋 Descripción General

La suite Vitest contiene **173 pruebas** en **8 archivos**. Son principalmente pruebas unitarias/de flujo con datos simulados; no certifican la cobertura del código ni sustituyen la validación en producción.

- ✅ **Autenticación** (auth.test.ts)
- ✅ **Gestión de Clientes** (clients.test.ts)
- ✅ **Gestión de Ejercicios** (exercises.test.ts)
- ✅ **Gestión de Rutinas** (routines.test.ts)
- ✅ **Asignaciones de Rutinas** (assignments.test.ts)
- ✅ **Registro de Entrenamientos** (workoutlogs.test.ts)
- ✅ **Pruebas de Integración** (integration.test.ts)

## 🚀 Cómo Ejecutar las Pruebas

### Instalar dependencias
```bash
npm install
```

### Ejecutar todas las pruebas
```bash
npm run test:run
```

### Ver pruebas en interfaz gráfica
```bash
npm run test:ui
```

### Ejecutar pruebas con cobertura
```bash
npm run test:coverage
```

### Ejecutar pruebas en modo watch (desarrollo)
```bash
npm run test
```

## 📁 Estructura de Pruebas

### 1. **auth.test.ts** - Autenticación (10 pruebas)
Valida los flujos de autenticación y gestión de contraseñas:
- ✓ Sign in de entrenadores
- ✓ Validación de credenciales
- ✓ Cambio de contraseña
- ✓ Sign out
- ✓ Cambio de contraseña forzado

**Ubicación:** `tests/auth.test.ts`

### 2. **clients.test.ts** - Gestión de Clientes (20 pruebas)
Pruebas completas del ciclo de vida de clientes:
- ✓ Obtener listado de clientes
- ✓ Crear nuevos clientes
- ✓ Validación de datos de cliente
- ✓ Actualizar información del cliente
- ✓ Cambiar estado (activo/inactivo)
- ✓ Cambiar nivel de membresía
- ✓ Validación de email y teléfono
- ✓ Vinculación de cuenta de usuario
- ✓ Validación de tipo de membresía

**Ubicación:** `tests/clients.test.ts`

**Campos probados:**
```typescript
- id: ID único del cliente
- name: Nombre del cliente
- email: Email del cliente
- phone: Teléfono
- goal: Objetivo fitness
- level: Nivel (beginner, intermediate, advanced)
- startDate: Fecha de inicio
- status: Estado (active, inactive)
- membership: Tipo de membresía (basica, premium, premium_plus)
- membershipStatus: Estado de membresía
- hasAccount: Si tiene cuenta vinculada
```

### 3. **exercises.test.ts** - Gestión de Ejercicios (22 pruebas)
Validación de ejercicios en la base de datos:
- ✓ Obtener listado de ejercicios
- ✓ Filtrar por grupo muscular
- ✓ Filtrar por equipamiento
- ✓ Crear nuevos ejercicios
- ✓ Validar campos requeridos
- ✓ Detectar duplicados
- ✓ Validar URLs de video/media
- ✓ Buscar ejercicios
- ✓ Búsqueda case-insensitive

**Ubicación:** `tests/exercises.test.ts`

**Grupos musculares validados:**
- Pecho, Espalda, Piernas, Hombros, Brazos, Core

### 4. **routines.test.ts** - Gestión de Rutinas (29 pruebas)
Pruebas completas de rutinas de entrenamiento:
- ✓ Obtener rutinas activas
- ✓ Crear nueva rutina
- ✓ Validar duración (1-52 semanas)
- ✓ Gestión de días de rutina
- ✓ Agregar/remover ejercicios
- ✓ Actualizar parámetros de ejercicio
- ✓ Archivado de rutinas
- ✓ Clonado de rutinas
- ✓ Validar secuencia de días

**Ubicación:** `tests/routines.test.ts`

**Parámetros de ejercicio probados:**
- Sets, reps, descanso (segundos)
- Tempo de movimiento
- Carga sugerida

### 5. **assignments.test.ts** - Asignaciones de Rutinas (31 pruebas)
Gestión de asignaciones de rutinas a clientes:
- ✓ Obtener asignaciones por cliente
- ✓ Filtrar activas/inactivas
- ✓ Crear asignaciones
- ✓ Validar rango de fechas
- ✓ Validar no hay superposición
- ✓ Cambiar estado (activar/desactivar)
- ✓ Extender fecha de fin
- ✓ Calcular duración en semanas
- ✓ Detectar asignaciones expiradas
- ✓ Detectar asignaciones próximas
- ✓ Cambios sequenciales de rutina

**Ubicación:** `tests/assignments.test.ts`

**Validaciones:**
- Fecha de inicio < fecha de fin
- Formato de fecha (YYYY-MM-DD)
- Clientes y rutinas existentes
- Duración razonable (máx 365 días)

### 6. **workoutlogs.test.ts** - Registro de Entrenamientos (43 pruebas)
Rastreo completo de entrenamientos realizados:
- ✓ Obtener logs de entrenamiento
- ✓ Filtrar por cliente
- ✓ Filtrar por rango de fechas
- ✓ Crear nuevo registro
- ✓ Agregar entradas de ejercicio
- ✓ Remover entradas
- ✓ Actualizar comentarios
- ✓ Validar timestamp
- ✓ Calcular progresión
- ✓ Frecuencia de entrenamientos
- ✓ Grupos musculares más trabajados
- ✓ Adherencia a plan

**Ubicación:** `tests/workoutlogs.test.ts`

**Estadísticas calculadas:**
- Total de series por grupo muscular
- Progresión de peso
- Frecuencia de entrenamientos
- Grupos musculares más trabajados

### 7. **integration.test.ts** - Pruebas de Integración (20 pruebas)
Flujos completos que cruzan múltiples secciones:
- ✓ Onboarding completo de cliente
- ✓ Asignación de rutina
- ✓ Registro de entrenamientos
- ✓ Dashboard del entrenador
- ✓ Portal del cliente
- ✓ Consistencia de datos entre secciones
- ✓ Manejo de errores

**Ubicación:** `tests/integration.test.ts`

## 🧪 Resultados de las Pruebas

```
✅ Test Files  8 passed (8)
✅ Tests       173 passed (173)
⏱️  Duration    ~2 segundos
```

## 📊 Cobertura por Sección

| Sección | Pruebas | Estado |
|---------|---------|--------|
| Autenticación | 10 | ✅ Pasando |
| Clientes | 20 | ✅ Pasando |
| Ejercicios | 22 | ✅ Pasando |
| Rutinas | 29 | ✅ Pasando |
| Asignaciones | 31 | ✅ Pasando |
| Entrenamientos | 43 | ✅ Pasando |
| Integración | 20 | ✅ Pasando |
| Automatización y correcciones | 9 | ✅ Pasando |
| **TOTAL** | **173** | **✅ Pasando** |

## 🔍 Tipos de Pruebas

### Unit Tests
Validan funciones individuales:
- Validación de datos
- Transformaciones
- Cálculos matemáticos

### Integration Tests
Validan flujos completos:
- Onboarding de cliente
- Asignación de rutina
- Registro de entrenamientos
- Cambio de rutina

### Validation Tests
Verifican reglas de negocio:
- Restricciones de fecha
- Tipos de membresía válidos
- Niveles de cliente
- Grupos musculares

### Edge Cases
Manejan situaciones especiales:
- Datos incompletos
- Duplicados
- Superposiciones de fechas
- Listas vacías

## 🛠️ Tecnología Utilizada

- **Framework:** Vitest
- **Lenguaje:** TypeScript
- **Mocking:** Vitest's vi
- **Assertions:** Vitest's expect

## 📝 Notas Importantes

### Datos de Prueba
- Todos los datos de prueba son **ficticios** y solo para pruebas
- Las fechas se generan dinámicamente para evitar problemas de zona horaria
- Los IDs utilizan prefijos para identificar el tipo de entidad

### Validaciones Implementadas
- ✓ Validación de email
- ✓ Validación de teléfono
- ✓ Validación de contraseña
- ✓ Validación de rangos de fecha
- ✓ Validación de enumeraciones
- ✓ Validación de números positivos

### Futuras Mejoras
- [ ] Pruebas E2E con Playwright
- [ ] Pruebas de rendimiento
- [ ] Pruebas de seguridad
- [ ] Cobertura de código al 100%
- [ ] Pruebas de accesibilidad

## 🐛 Reporte de Problemas

Si encuentras un fallo en las pruebas:

1. Ejecuta: `npm run test:run` para ver el resumen
2. Revisa el mensaje de error
3. Verifica los datos de prueba en el archivo correspondiente
4. Consulta el tipo de dato esperado en `src/types.ts`

## 📚 Referencias

- Documentación de Vitest: https://vitest.dev/
- Tipos TypeScript: `src/types.ts`
- Backend API: `src/lib/backend.ts`

---

**Última actualización:** 29 de noviembre de 2026
**Estado:** ✅ Todas las pruebas pasando

# SplitPay — Documentación de cambios (v2)

**Rama:** `feature/recurrentes-estado-cuenta-multigrupo-ios` (creada a partir de `develop`, commit `77d4cd3`)
**Fecha:** 02/12/2026

## Resumen

| # | Función nueva | Backend (API .NET 10) | Frontend (Expo / React Native) |
|---|---|---|---|
| 1 | **Pagos periódicos** (renta, internet, luz…) | Tabla `GastosRecurrentes`, `RecurrenteService`, `RecurrentesController` | `RecurringPaymentsScreen`, `CreateRecurringScreen` |
| 2 | **Estado de cuenta** entre fechas y grupos seleccionados | `EstadoCuentaService`, `EstadoCuentaController` | `AccountStatementScreen` (con botón *Compartir*) |
| 3 | **Gestión multigrupo** | Tabla `UsuarioGrupos`, `GrupoService`, `GrupoControllerBase`, header `X-Grupo-Id` | `GroupsScreen`, grupo activo en `AuthContext` |
| 4 | **Frontend estilo iOS** | — | Tema `theme/ios.ts`, componentes `components/IOS.tsx`, todas las pantallas rediseñadas |

**Totales:** 43 archivos · **+2,013** líneas agregadas · **−498** líneas eliminadas (sin contar `package-lock.json`).
24 archivos nuevos, 19 modificados.

---

## Metodología

Se buscó **no usar métodos complejos** y respetar la arquitectura que ya tenía el proyecto:

1. **Misma arquitectura por capas** del backend: `Controller → Service → (Repository) → DbContext`. Cada función nueva tiene su propio *Service* con interfaz (`IGrupoService`, `IRecurrenteService`, `IEstadoCuentaService`) registrado con inyección de dependencias en `Program.cs`, igual que `GastoService`.
2. **Reutilizar antes de crear.** Los pagos periódicos **no** tienen su propia lógica de prorrateo: cuando toca cobrarlos llaman al método existente `CrearGastoConProrrateoAsync`, así un pago periódico genera un gasto normal con sus cuotas.
3. **Generación "perezosa" (lazy) de pagos periódicos.** En lugar de un servicio en segundo plano, cron o Hangfire, los gastos vencidos se generan cuando alguien consulta el grupo (resumen, lista de gastos o estado de cuenta). Es un ciclo `while` sencillo: *mientras la próxima fecha ya pasó → crear gasto → avanzar la fecha*. Tope de 24 por plantilla para evitar ciclos largos.
4. **Compatibilidad hacia atrás.** Si la app no manda el header `X-Grupo-Id`, la API usa el `GrupoId` del token (como antes). Los usuarios que ya existían obtienen su registro en `UsuarioGrupos` mediante el script de migración o, si no se corrió, automáticamente al iniciar sesión.
5. **Sin dependencias nuevas** en la app móvil: fechas con `TextInput` (formato `AAAA-MM-DD`) más botones de rango rápido, compartir con `Share` de React Native y switches con `Switch` nativo. No hubo que instalar nada con `npm` ni `NuGet`.
6. **Diseño iOS con un tema central.** Colores, tamaños de letra y radios están en un solo archivo (`theme/ios.ts`) y 5 componentes reutilizables (`Section`, `Row`, `Field`, `Button`, `Segmented`) en `components/IOS.tsx`. Las pantallas solo combinan esos componentes.
7. **Comentarios `// NUEVO` y `// CAMBIO`** en el código para ubicar rápido qué se agregó o modificó.

### Verificación realizada
- `dotnet build` → **0 errores** (4 advertencias `NU1902/NU1903` del paquete `System.Security.Cryptography.Pkcs`, que ya existían antes del cambio).
- `npx tsc --noEmit` (typecheck de TypeScript) → **sin errores**.
- **No se probó** contra una base de datos SQL Server real ni en un dispositivo/emulador.

---

## 1. Base de datos

### Archivos
| Archivo | Cambio | Líneas |
|---|---|---|
| `Base de datos/SplitPayDB.sql` | Se agregaron las 2 tablas nuevas al DDL (para instalaciones desde cero) | +26 / −1 |
| `Base de datos/SplitPayDB_migracion_v2.sql` | **Nuevo.** Migración para una base que **ya existe**: crea tablas y copia la pertenencia actual de `Usuarios.GrupoId` a `UsuarioGrupos`. Se puede ejecutar más de una vez | +45 |

### Tablas nuevas
```sql
UsuarioGrupos (UsuarioGrupoId PK, UsuarioId FK, GrupoId FK, Rol 'Admin'|'Miembro', FechaUnion,
               UNIQUE(UsuarioId, GrupoId))

GastosRecurrentes (RecurrenteId PK, GrupoId FK, CreadoPorId FK, Concepto, Descripcion, MontoTotal,
                   Frecuencia 'Semanal'|'Quincenal'|'Mensual', ProximaFecha, Activo BIT)
```
> `Usuarios.GrupoId` y `Usuarios.Rol` **se conservan** y ahora significan "grupo principal" (el del registro). El rol real en cada grupo se lee de `UsuarioGrupos`.

**Pasos para actualizar una base existente:** ejecutar `SplitPayDB_migracion_v2.sql` en SQL Server Management Studio.

---

## 2. Backend — API (`SplitPay.API/SplitPay.API`)

### 2.1 Archivos nuevos

| Archivo | Líneas | Propósito |
|---|---|---|
| `Controllers/GrupoControllerBase.cs` | 34 | Clase base: obtiene el `UsuarioId` del token y el grupo solicitado del header `X-Grupo-Id` (o del token si no viene). Respuestas 403 estándar |
| `Controllers/RecurrentesController.cs` | 70 | CRUD de pagos periódicos |
| `Controllers/EstadoCuentaController.cs` | 42 | Generar estado de cuenta |
| `DTOs/GrupoDtos.cs` | 28 | `MiGrupoDto`, `CrearGrupoDto`, `UnirseGrupoDto` |
| `DTOs/RecurrenteDtos.cs` | 40 | `CrearRecurrenteDto` (con validación de frecuencia), `CambiarEstadoRecurrenteDto`, `RecurrenteResponseDto` |
| `DTOs/EstadoCuentaDtos.cs` | 35 | `EstadoCuentaDto` → `EstadoCuentaGrupoDto` → `MovimientoEstadoCuentaDto` |
| `Services/GrupoService.cs` | 98 | Membresía, listar mis grupos (con deuda en cada uno), crear grupo, unirse con código |
| `Services/RecurrenteService.cs` | 144 | Listar/crear/pausar/eliminar plantillas y `GenerarGastosPendientesAsync` |
| `Services/EstadoCuentaService.cs` | 97 | Arma el estado de cuenta filtrando por fechas y grupos |

### 2.2 Archivos modificados

| Archivo | Líneas (+/−) | Qué cambió |
|---|---|---|
| `Models/Entities.cs` | +34 / −1 | Entidades `UsuarioGrupo` y `GastoRecurrente` |
| `Data/AppDbContext.cs` | +5 / −1 | `DbSet` de las dos tablas nuevas |
| `Program.cs` | +4 | Registro de `IGrupoService`, `IRecurrenteService`, `IEstadoCuentaService` |
| `Repositories/GastoRepository.cs` | +13 / −1 | `ObtenerMiembrosGrupoAsync` ahora lee los miembros desde `UsuarioGrupos`. Nuevo `ObtenerMembresiasGrupoAsync` |
| `Repositories/IGastoRepository.cs` | +1 | Firma del método nuevo |
| `Services/IGastoService.cs` | +2 / −1 | `CrearGastoConProrrateoAsync` acepta `DateTime? fecha = null` (opcional) |
| `Services/GastoService.cs` | +4 / −3 | Usa la fecha opcional; el rol de cada miembro en el resumen se toma de `UsuarioGrupos` |
| `Services/AuthService.cs` | +11 | Al registrarse se crea la membresía; al iniciar sesión se crea si faltaba (usuarios antiguos) |
| `Controllers/GastosController.cs` | +32 / −30 | Hereda de `GrupoControllerBase`; valida membresía y rol **por grupo** (antes `[Authorize(Roles="Admin")]` con el rol del token). Genera pagos periódicos vencidos antes de listar |
| `Controllers/GruposController.cs` | +41 / −13 | Igual que arriba + endpoints `mis-grupos`, crear grupo y unirse |

### 2.3 Endpoints

Todos requieren `Authorization: Bearer <token>`. Los marcados con 🏷 usan el header opcional `X-Grupo-Id`.

| Método | Ruta | Rol | Descripción |
|---|---|---|---|
| GET | `/api/Grupos/mis-grupos` | Cualquiera | **Nuevo.** Lista mis grupos con rol, miembros y mi deuda |
| POST | `/api/Grupos` | Cualquiera | **Nuevo.** `{ "nombreGrupo": "..." }` → crea grupo, quedo como Admin |
| POST | `/api/Grupos/unirse` | Cualquiera | **Nuevo.** `{ "codigoInvitacion": "ABC123" }` |
| GET | `/api/Grupos/resumen` 🏷 | Miembro | Ya existía; ahora respeta el grupo seleccionado |
| GET/POST/PUT/DELETE | `/api/Gastos...` 🏷 | Miembro / Admin | Ya existían; ahora respetan el grupo seleccionado |
| GET | `/api/Recurrentes` 🏷 | Miembro | **Nuevo.** Lista pagos periódicos del grupo |
| POST | `/api/Recurrentes` 🏷 | Admin | **Nuevo.** `{ concepto, descripcion?, montoTotal, frecuencia, fechaInicio? }` |
| PUT | `/api/Recurrentes/{id}/estado` 🏷 | Admin | **Nuevo.** `{ "activo": false }` pausa / `true` reanuda |
| DELETE | `/api/Recurrentes/{id}` 🏷 | Admin | **Nuevo.** Borra la plantilla (los gastos generados se quedan) |
| GET | `/api/EstadoCuenta?desde=2026-11-01&hasta=2026-11-30&grupoIds=1&grupoIds=3` | Cualquiera | **Nuevo.** Si no se manda `grupoIds` se usan todos mis grupos. Solo incluye grupos a los que pertenezco |

### 2.4 Lógica principal (explicada simple)

**Pagos periódicos – `RecurrenteService.GenerarGastosPendientesAsync`:**
```
para cada plantilla activa del grupo cuya ProximaFecha <= hoy:
    mientras ProximaFecha <= hoy (máximo 24 veces):
        crear gasto normal con prorrateo (fecha = ProximaFecha)
        ProximaFecha = ProximaFecha + 7 días | 15 días | 1 mes
guardar cambios
```

**Estado de cuenta – `EstadoCuentaService.GenerarAsync`:**
```
grupos = grupos pedidos ∩ grupos a los que pertenezco
para cada grupo:
    gastos del grupo con fecha entre [desde, hasta] (hasta incluye todo el día)
    por cada gasto, mi cuota → movimiento (fecha, concepto, total, mi parte, estado)
    totales: asignado, pagado, pendiente
totales generales = suma de los grupos
```

**Multigrupo – cada petición:**
```
grupoId = header X-Grupo-Id ó GrupoId del token
membresía = UsuarioGrupos(usuario, grupoId)  → si no existe: 403
si la acción es de Admin y membresía.Rol != "Admin" → 403
```

---

## 3. Frontend — App móvil (`SplitPayMobile/src`)

### 3.1 Guía de estética iOS aplicada
Basada en las *Human Interface Guidelines* de Apple:
- **Colores de sistema** iOS: azul `#007AFF` (acciones), verde `#34C759` (pagado), rojo `#FF3B30` (pendiente/destructivo), naranja, índigo, teal.
- **Fondo agrupado** gris `#F2F2F7` con **listas "inset grouped"**: tarjetas blancas con esquinas de 12 px, separadores finos (*hairline*) y encabezados de sección en mayúsculas grises.
- **Títulos grandes** (*Large Titles*) que se encogen al hacer scroll (`headerLargeTitle` de `native-stack`).
- **Formularios como hoja modal** (`presentation: 'modal'`) para "Nuevo gasto" y "Nuevo pago periódico".
- **Control segmentado** (como `UISegmentedControl`) en lugar de botones tipo píldora.
- Celdas de mínimo 44 pt de alto, chevron `›` en filas navegables, ✓ azul para selección, iconos en cuadritos de color.
- Escala tipográfica de iOS (34 / 22 / 20 / 17 / 15 / 13 / 12) y números con `tabular-nums` para que los montos se alineen.
- Confirmaciones destructivas con `Alert` estilo iOS (botón rojo "Cerrar sesión" / "Eliminar").

### 3.2 Archivos nuevos

| Archivo | Líneas | Propósito |
|---|---|---|
| `theme/ios.ts` | 61 | Paleta, radios, espaciado, tipografía, sombra suave y `formatMoney()` |
| `components/IOS.tsx` | 163 | `Section`, `Row`, `Field`, `Button`, `Segmented` |
| `utils/fechas.ts` | 29 | Formato `AAAA-MM-DD`, validación y rangos rápidos (este mes, mes pasado, 3 meses) |
| `types/grupos.ts` | 9 | `MiGrupo` |
| `types/recurrentes.ts` | 20 | `GastoRecurrente`, `CrearRecurrenteRequest`, `Frecuencia` |
| `types/estadoCuenta.ts` | 30 | `EstadoCuenta` y sub-tipos |
| `services/grupoService.ts` | 20 | `misGrupos`, `crearGrupo`, `unirse` |
| `services/recurrenteService.ts` | 23 | `listar`, `crear`, `cambiarEstado`, `eliminar` |
| `services/estadoCuentaService.ts` | 12 | `generar(desde, hasta, grupoIds)` |
| `screens/GroupsScreen.tsx` | 116 | Lista de mis grupos (✓ en el activo), crear grupo, unirse con código |
| `screens/RecurringPaymentsScreen.tsx` | 122 | Lista con `Switch` para pausar; mantener presionado para eliminar; botón `+` (solo Admin) |
| `screens/CreateRecurringScreen.tsx` | 75 | Formulario: concepto, monto, notas, frecuencia (segmentado) y fecha del primer cobro |
| `screens/AccountStatementScreen.tsx` | 181 | Periodo (rápido o manual), selección de varios grupos, resumen, detalle por grupo y **Compartir** como texto |

### 3.3 Archivos modificados

| Archivo | Líneas (+/−) | Qué cambió |
|---|---|---|
| `api/apiClient.ts` | +7 / −1 | Agrega el header `X-Grupo-Id` con el grupo activo guardado en `SecureStore` |
| `context/AuthContext.tsx` | +36 / −2 | Nuevo estado `grupoActivo`, función `cambiarGrupo()` y bandera `esAdmin` (rol del grupo activo, ya no del usuario) |
| `navigation/AppNavigator.tsx` | +47 / −25 | Tema iOS, Large Titles, modales y 4 pantallas nuevas registradas |
| `screens/HomeScreen.tsx` | +80 / −118 | Rediseño: selector de grupo, tarjeta de saldo, menú de acciones (gastos, nuevo gasto, pagos periódicos, estado de cuenta, mis grupos), cerrar sesión con confirmación |
| `screens/LoginScreen.tsx` | +81 / −97 | Rediseño con segmentados y formulario agrupado (misma lógica de login/registro) |
| `screens/ExpensesListScreen.tsx` | +25 / −46 | Segmentado Todos/Pendientes y lista agrupada |
| `screens/CreateExpenseScreen.tsx` | +24 / −88 | Formulario agrupado y vista previa de prorrateo grande (misma lógica) |
| `components/ExpenseCard.tsx` | +36 / −62 | Ahora es una celda de lista; barra de progreso delgada; icono `↻` si viene de un pago periódico |
| `components/StatusBadge.tsx` | +10 / −8 | Colores de sistema iOS con fondo *tinted* |

### 3.4 Flujo de navegación
```
Login ──► Inicio (SplitPay)
            ├─ [grupo activo] ─► Mis grupos ─► (crear / unirse / cambiar)
            ├─ Gastos del grupo
            ├─ Nuevo gasto (modal, solo Admin)
            ├─ Pagos periódicos ─► Nuevo pago periódico (modal, solo Admin)
            ├─ Estado de cuenta
            └─ Cerrar sesión
```

---

## 4. Cómo probar

1. **Base de datos:** ejecutar `Base de datos/SplitPayDB_migracion_v2.sql` (o `SplitPayDB.sql` si es una base nueva).
2. **API:** `cd SplitPay.API/SplitPay.API` → `dotnet run`. En Swagger:
   - `POST /api/Auth/login` → copiar token → *Authorize*.
   - `POST /api/Grupos` con `{ "nombreGrupo": "Viaje" }` → `GET /api/Grupos/mis-grupos` debe mostrar 2 grupos.
   - `POST /api/Recurrentes` con `fechaInicio` de hace 2 meses y frecuencia `Mensual` → `GET /api/Gastos` debe mostrar 3 gastos generados (hace 2 meses, hace 1 mes y hoy).
   - `GET /api/EstadoCuenta?desde=2026-01-01&hasta=2026-12-31` → totales de todos mis grupos.
3. **App:** `cd SplitPayMobile` → `npm install` → `npx expo start`. Ajustar `API_URL` en `src/api/apiClient.ts` con la IP de tu PC.

## 5. Limitaciones conocidas / siguientes pasos sugeridos
- Las fechas se capturan como texto `AAAA-MM-DD` (para no agregar dependencias). Se podría usar `@react-native-community/datetimepicker` más adelante.
- Los pagos periódicos se generan al consultar el grupo; si nadie abre la app, el gasto aparece la próxima vez que alguien entre (con la fecha correcta).
- Al unirse a un grupo, el nuevo miembro solo participa en gastos creados **después** de unirse (igual que antes).
- El estado de cuenta se comparte como texto; exportar a PDF quedaría como mejora futura.

# Rama mig3: una app que se sienta viva, fácil de seguir y que valga la pena abrir

Fecha: 4 de diciembre de 2026 · Rama base: `damc` (mig2 + alertas del equipo)

## 1. Para qué

Hoy SplitPay funciona, pero se siente como una lista de herramientas:

- No hay barra de pestañas. Todo sale de Inicio y para cambiar de sección hay que volver atrás, así que es fácil perderse.
- Alguien nuevo no sabe por dónde empezar ni qué le conviene hacer primero.
- Aparte de anotar y cobrar, la app no le da a la persona nada que la haga volver.

mig3 busca que la app se sienta **viva**, que **nadie se pierda** y que se vuelva **esencial**: que la persona la abra porque le dice algo útil de su dinero.

## 2. Metas

1. **Orientación:** barra de pestañas fija abajo, un botón "+" siempre a la mano y una lista de "Primeros pasos" en Inicio.
2. **Valor:** resumen del mes por categoría, presupuesto mensual con anillo de avance y comparación con el mes pasado.
3. **Vida:** saludo según la hora, vibración al guardar o pagar, animación de éxito, números que cuentan al aparecer y pantallas vacías que dicen qué hacer.

## 3. Lo que no se hará (por ahora)

- Una tabla de categorías en la base de datos o elegir la categoría a mano. La categoría se sigue adivinando por el nombre, con las mismas reglas de los íconos.
- Un servidor de notificaciones push.
- Modo oscuro.
- Insignias, rachas o puntos: se ven infantiles para una app de dinero.

**Sería un fracaso aunque funcione si:** aparecen emojis, degradados llamativos o colores fuera de la paleta; hay opciones repetidas (por ejemplo, la misma acción en la barra y en Inicio); o hay secciones vacías.

## 4. Reglas que se mantienen

- Estilo iOS con los componentes de `src/components/IOS.tsx`: `Section`, `Row`, `Pressy`, `FadeIn`, `IconTile`, `Progress` y `tap`.
- Paleta: azul y sus variantes (azul, índigo, verde azulado). Verde, rojo y naranja solo para estados.
- Métodos simples. Cambios de base de datos con un script de migración, como hasta ahora (v7).
- Expo SDK 58 compatible con Expo Go: solo módulos que Expo Go incluye.
- Commits en español, estilo `feat(app): ...`, **sin líneas de coautoría**. Preguntar antes de cada push.
- Un Word propio, `DOCUMENTACION_MIG3.docx`, con la misma estructura que el de mig2.

## 5. Enfoque elegido

**A. Presupuesto en la base de datos (elegido).**
- Columna `Grupos.PresupuestoMensual`. En un grupo el presupuesto es compartido: lo define el admin y todos ven el mismo. En "Mis gastos" es personal.
- El resumen por categoría lo calcula la app con los gastos que ya descarga.
- No se pierde al cambiar de teléfono.

**B. Presupuesto guardado solo en el teléfono (descartado).**
- Sin migración, pero cada miembro vería un presupuesto distinto del mismo grupo y se perdería al cambiar de teléfono.

## 6. Diseño

### 6.1 Navegación con pestañas

- Se usa `@react-navigation/bottom-tabs`, la librería oficial, que funciona en Expo Go.
- La barra tiene: **Inicio · Gastos · (+) · Resumen · Perfil**.
  - El botón **+** del centro es un círculo azul. Abre "Nuevo gasto" como hoja modal y no cambia de pestaña.
  - **Mis grupos** sale de la barra: se abre desde la fila "Grupo" de Inicio y desde Perfil. Se usa menos que las demás y así Resumen tiene lugar.
  - **Periódicos, Estado de cuenta y Por aprobar** siguen abriéndose desde Inicio.
- Las pantallas de detalle y las hojas (detalle del gasto, nuevo pago periódico, etc.) siguen en el navegador de pila, encima de las pestañas.
- Sin grupo activo se muestra la bienvenida "¿Cómo quieres empezar?" **sin** barra, como ahora.
- Para no repetir opciones, Inicio pierde los accesos que ya están en la barra (Gastos y Nuevo gasto).
- El avatar de arriba en Inicio ya no abre Perfil, porque eso ya está en la barra.

### 6.2 Primeros pasos

Una tarjeta en Inicio con 4 pasos. Cada paso se marca solo al detectar que ya se hizo y se puede tocar para ir a hacerlo. Muestra "2 de 4" con una barra de avance.

| Paso | En un grupo | En "Mis gastos" | Se marca cuando |
|---|---|---|---|
| 1 | Anota tu primer gasto | igual | hay al menos 1 gasto |
| 2 | Define el presupuesto del mes | igual | el grupo tiene presupuesto |
| 3 | Agrega un pago periódico | igual | hay al menos 1 pago periódico |
| 4 | Invita a alguien | Revisa tu resumen del mes | el grupo tiene más de 1 miembro / se abrió Resumen (se guarda en el teléfono) |

- Cuando los 4 están completos, la tarjeta dice "¡Listo!" una vez y desaparece.
- Tiene un botón "Ocultar" que la quita para siempre. Se guarda por usuario en el teléfono.
- Si el miembro no es admin, el paso 2 dice "Pídele al admin un presupuesto" y no lleva a ninguna parte.

### 6.3 Resumen del mes (pestaña nueva)

1. **Selector de mes** arriba: `‹ Diciembre 2026 ›`. No se puede ir a meses futuros.
2. **Anillo del presupuesto** (`react-native-svg`):
   - Muestra lo gastado contra el presupuesto y el porcentaje.
   - Colores: azul hasta 79 %, naranja de 80 % a 100 %, rojo si se pasa. Son colores de estado, permitidos.
   - Sin presupuesto, el anillo se cambia por la fila "Define un presupuesto" (solo para el admin).
   - El admin lo edita desde una fila "Presupuesto mensual" que abre un campo de monto con los botones Guardar y Quitar.
3. **Comparación:** "Gastaste $X menos que en noviembre" (en verde) o "$X más" (en naranja). Si el mes anterior no tiene gastos, no se muestra.
4. **Por categoría:** barras horizontales hechas con `View`, ordenadas de mayor a menor. Cada una lleva el ícono, el nombre de la categoría, el monto y el porcentaje. Se muestran las 6 mayores y el resto se junta en "Otros".
5. **Tu gasto más grande del mes:** una fila que abre el detalle de ese gasto.

**Qué monto se suma:**
- En un grupo se suma el `montoTotal` del gasto (lo que gastó el grupo), con una línea extra "Tu parte: $Y".
- En "Mis gastos" se suma el `montoTotal`.

**Categorías:**
- `iconos.ts` agrega a cada regla el nombre de su categoría: Comida, Casa y servicios, Transporte, Viajes, Entretenimiento, Salud, Escuela, Compras, Mascotas, Regalos, Finanzas y Otros.
- `categoriaDeGasto(concepto)` regresa `{ nombre, icon, tint }`. Así el ícono y la categoría siempre coinciden.

**Datos:**
- Se usa `gastoService.listarGastos()`, que ya existe, y se agrupa por mes de la fecha del gasto en la app.

### 6.4 Presupuesto (API y base de datos)

- **Migración v7:** `Grupos.PresupuestoMensual DECIMAL(12,2) NULL`, con IF NOT EXISTS. También se actualiza `SplitPayDB.sql`.
- **Nueva ruta** `PUT /api/Grupos/{id}/presupuesto`, con cuerpo `{ monto: number | null }`.
  - Solo el admin del grupo puede usarla (en "Mis gastos" la persona siempre es admin).
  - El monto debe ser mayor que 0 o `null`, que lo quita.
- `GrupoResumenDto` agrega `PresupuestoMensual`, y la app lo agrega a su tipo `GrupoResumen`.
- **Pruebas unitarias nuevas:** el admin puede definirlo; un miembro recibe "prohibido"; un monto de 0 o negativo se rechaza.
- **Aviso al guardar un gasto:** si con ese gasto el mes cruza el 80 % o el 100 % del presupuesto, aparece un aviso con el sistema de alertas del equipo (`avisar` de `utils/alerta.ts`), por ejemplo: "Llevas 85 % del presupuesto de diciembre".

### 6.5 Que se sienta viva

- **Saludo en Inicio** según la hora: "Buenos días" hasta las 12:00, "Buenas tardes" hasta las 19:00 y "Buenas noches" después, seguido del nombre.
- **Vibración** con `expo-haptics`, que ya está instalado:
  - de éxito al guardar un gasto, avisar un pago, aprobar o guardar el presupuesto;
  - de advertencia al rechazar o borrar.
  - Se agrega una función `vibrar('exito' | 'aviso')` junto a `tap` en `IOS.tsx`. En la web no hace nada.
- **Animación de éxito** al guardar un gasto: una palomita azul que crece y se desvanece en unos 0.7 s antes de cerrar la hoja. No aparece si el teléfono tiene "Reducir movimiento" activo (`useReducedMotion`).
- **Números que cuentan:** el monto grande de Inicio y el porcentaje del anillo suben de 0 a su valor en unos 0.6 s la primera vez que aparecen, también respetando "Reducir movimiento".
- **Pantallas vacías con acción:** Gastos, Periódicos, Por aprobar y Resumen muestran un ícono, una línea de texto y un botón para hacer lo que falta. Por ejemplo, en Resumen sin gastos: "Aún no hay gastos este mes" con el botón "Anotar un gasto".
- **Deslizar para actualizar** también en Resumen. Las demás listas ya lo tienen.

### 6.6 Tutorial

- El tutorial de mig2 se adapta a la barra: el paso de "Nuevo gasto" señala el botón +, y se agrega un paso que muestra Resumen.
- El tutorial explica cómo se usa la app; Primeros pasos lleva a hacer las cosas. Se complementan.

## 7. Documentación

`DOCUMENTACION_MIG3.docx` tendrá las mismas secciones que el Word de mig2:

1. Portada
2. Resumen
3. Metodología (métodos simples)
4. Base de datos (v7)
5. API (ruta nueva)
6. App (cada pantalla cambiada)
7. Pruebas
8. Líneas por archivo
9. Capturas (antes y después)
10. Limitaciones

`COMO_EJECUTAR.md` agrega la migración v7.

## 8. Verificación

- `npx tsc --noEmit` sin errores y `dotnet test` con las pruebas nuevas.
- Prueba contra la API con cuentas de prueba desechables: definir, ver y quitar el presupuesto; un miembro no lo puede cambiar.
- En la app web: la barra de pestañas, el botón +, Primeros pasos (que se marquen solos), Resumen (meses, anillo, categorías, comparación), el aviso del 80 % y las pantallas vacías.
- Pendiente para el iPhone: la vibración y la sensación de las animaciones.

## 9. Lo que decide quien lo construya

- Los textos exactos de cada línea, respetando el tono que ya tiene la app.
- El tamaño del anillo, el grosor de las barras y la duración exacta de las animaciones, dentro de lo dicho arriba.
- A qué categoría va cada regla de íconos. Si alguna regla no encaja, va a "Otros".

## 10. Monto por persona en gastos de grupo (agregado)

**Por qué:** no todos consumen lo mismo; en una cena alguien pide menos y no es justo partir en partes iguales.

**Cómo se ve (sección "Cuenta" → "Entre"):**

- Cada miembro tiene una casilla (cuadro) en lugar de la palomita, para que se entienda que es una lista de selección.
- Cada fila, marcada o no, tiene un botón "…" con: *Poner un monto*, *Volver a parte igual* (solo si tiene monto) y *Quitar de la cuenta* / *Agregar a la cuenta*. Poner un monto a alguien sin marcar lo marca.
- Lo que no está fijado se reparte en partes iguales entre los demás marcados (ej. cena de $750, Leo fijo en $150 → los $600 restantes entre los demás).
- Si lo fijado pasa del total, o si todos tienen monto y no suman el total, se avisa en rojo y no deja guardar.
- "Prorrateo automático" dice "Partes iguales" o "Varía por persona" con la lista.

**API:** `CreateGastoDto.Montos` (opcional): lista de `{ usuarioId, monto }` solo para los montos fijados. `ReglasPago.Repartir` valida (participante, mayor a 0, suma exacta) y reparte el resto con `Prorratear`. Sin `Montos`, todo queda igual que antes. Sin cambios en la base de datos: `CuotaIndividual.MontoAsignado` ya guarda el monto de cada quien.

**Fuera de esto:** los pagos periódicos siguen en partes iguales; editar un gasto no cambia montos (solo concepto y notas).

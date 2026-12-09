# Cómo ejecutar SplitPay en tu PC

Necesitas: **.NET 10 SDK**, **Node.js**, y **SQL Server LocalDB** (`MSSQLLocalDB`). Las tres cosas ya están instaladas en esta PC.

## 1. Base de datos (solo la primera vez)

La base `SplitPayDB` ya está creada en `(localdb)\MSSQLLocalDB`, con todas sus tablas.

Si algún día necesitas crearla de nuevo, abre `Base de datos/SplitPayDB.sql` en SQL Server Management Studio o en VS Code (extensión *SQL Server (mssql)*) y ejecútalo con el servidor `(localdb)\MSSQLLocalDB`.

> Si ya tenías una base **anterior** a la v2, ejecuta `Base de datos/SplitPayDB_migracion_v2.sql`.
> Si tu base es de la v2, ejecuta `Base de datos/SplitPayDB_migracion_v3.sql` (registro de pagos).
> Después ejecuta `Base de datos/SplitPayDB_migracion_v4.sql` (crear cuenta sin grupo).
> Rama mig2: ejecuta también `Base de datos/SplitPayDB_migracion_v5.sql` (pagos mixtos: quién pagó la cuenta) y `Base de datos/SplitPayDB_migracion_v6.sql` (Mis gastos sin grupo y comprobante de pago).
> Rama mig3: ejecuta también `Base de datos/SplitPayDB_migracion_v7.sql` (presupuesto mensual del grupo).
> Rama damc2 y mig4: ejecuta también `Base de datos/SplitPayDB_migracion_v8.sql` (descripción del grupo).
> Rama mig4: ejecuta también `Base de datos/SplitPayDB_migracion_v9.sql` (enlaces de invitación que vencen) y `Base de datos/SplitPayDB_migracion_v10.sql` (cada gasto lo pagó alguien).
> Para las categorías elegidas manualmente, ejecuta también `Base de datos/SplitPayDB_migracion_v11.sql`.
> Para los datos para que te paguen y la foto del ticket, ejecuta también `Base de datos/SplitPayDB_migracion_v12.sql`.
> Para elegir para qué es el grupo (plantillas), ejecuta también `Base de datos/SplitPayDB_migracion_v13.sql`.

Los pagos periódicos ahora son recordatorios: cada persona debe confirmar «Ya pagué» para registrar el gasto. Los gastos periódicos generados anteriormente se conservan y deben revisarse si no representan pagos reales.

## 2. API (terminal 1)

```powershell
cd "SplitPay.API\SplitPay.API"
dotnet run --launch-profile http
```
- Queda escuchando en `http://localhost:5000`.
- Swagger: http://localhost:5000/swagger
- Pruebas unitarias: en la carpeta `SplitPay.API` ejecuta `dotnet test`.

## 3. App (terminal 2)

```powershell
cd SplitPayMobile
npm install
npx expo start
```
Luego elige una opción:
- **`w`**: la abre en el **navegador de la PC** (http://localhost:8081). Para verla como celular, abre las herramientas de desarrollador (F12) y activa la vista de dispositivo (Ctrl+Shift+M).
- **Teléfono con Expo Go** (en la misma red Wi-Fi): escanea el QR. Antes, pon la IP de tu PC en `SplitPayMobile/src/api/apiClient.ts` (en `API_URL` para móvil). La sacas con `ipconfig` → "Dirección IPv4". Si el teléfono no conecta, permite `dotnet` en el Firewall de Windows (red privada).

## Cuentas de prueba (solo existen en tu LocalDB)

| Usuario | Correo | Contraseña | Rol |
|---|---|---|---|
| Ana Prueba | `ana@test.local` | `prueba123` | Admin de "Depa 4B" y de "Viaje Oaxaca" |
| Beto Prueba | `beto@test.local` | `prueba123` | Miembro de "Depa 4B" |

Datos de ejemplo cargados: una renta mensual de $9,000 (pago periódico desde el 02/10/2026, ya generó 3 gastos) en "Depa 4B", y un gasto "Hotel" de $2,500 en "Viaje Oaxaca".

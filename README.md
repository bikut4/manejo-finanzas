# Manejo de Finanzas

App personal para turnos y recargos, nómina por quincenas, cuentas, gastos, presupuesto y pagos recurrentes.
Se instala en el celular y en el computador, funciona sin internet y sincroniza tus datos entre dispositivos.
Todo con servicios gratuitos.

## Cómo está organizada

| Pieza | Dónde vive | Quién la ve |
|---|---|---|
| La app (este repositorio) | `manejo-finanzas`, publicado con GitHub Pages | Pública, pero **no contiene datos** |
| Tus datos | `manejo-finanzas-datos` (repositorio **privado**), archivos `data.json` y `resumen.json` | Solo tú |
| Copia local | Almacenamiento del navegador de cada dispositivo | Solo ese dispositivo |

La app guarda cada cambio primero en el dispositivo y, si está conectada, lo sube a GitHub unos segundos después.
Al abrirla en otro dispositivo, trae lo más reciente. Si dos dispositivos cambian cosas distintas, se combinan por mes.

## Instalar en cada dispositivo

1. Abre `https://TU-USUARIO.github.io/manejo-finanzas/`.
2. **iPhone:** Safari → Compartir → *Agregar a inicio*.
   **Android:** Chrome → menú ⋮ → *Instalar app*.
   **Computador:** ícono de instalar en la barra de direcciones de Chrome o Edge.
3. En la app: **Ajustes → Sincronizar entre dispositivos**, escribe tu usuario, el repositorio `manejo-finanzas-datos` y tu token.

## Token de acceso (una sola vez)

GitHub → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → *Generate new token*:

- **Repository access:** *Only select repositories* → `manejo-finanzas-datos`
- **Permissions → Repository → Contents:** *Read and write*
- **Expiration:** la que prefieras (al vencer, crea otro y pégalo de nuevo en cada dispositivo)

El token solo puede leer y escribir ese repositorio de datos. Guárdalo en tu gestor de contraseñas.

## Widgets

**Dentro de la app:** la pestaña *Inicio* son widgets del mes: neto y quincenas, presupuesto con anillo de progreso,
saldo de cuentas, próximos pagos con botón *Pagar*, gastos por categoría, próximo turno e ingresos frente a gastos.

**Accesos directos:** mantén presionado el ícono de la app para *Registrar gasto*, *Resumen del mes* y *Turnos*.
El resumen (`#widget`) es una vista compacta, ideal para anclarla también como acceso directo propio.

**iPhone, widget real en la pantalla de inicio:**
1. Instala **Scriptable** (gratis) desde la App Store.
2. Crea un script nuevo y pega el contenido de [`widgets/iphone-scriptable.js`](widgets/iphone-scriptable.js).
3. Ejecútalo una vez y elige *Configurar* (usuario, repositorio de datos, token y dirección de la app).
4. Agrega un widget de Scriptable (pequeño, mediano o grande) y elige este script.
   Se actualiza solo cada 30 minutos aprox. y al tocarlo abre la app.

**Android:** Chrome no permite widgets de apps web. Lo más cercano y gratuito es instalar la app y usar sus accesos
directos (incluido *Resumen del mes*), que abren el resumen en un toque.

## Actualizar la app

Cada cambio que se sube a la rama `main` se publica solo en GitHub Pages en 1–2 minutos.
Si cambias archivos, sube también el número de `VERSION` en `sw.js` para que los dispositivos tomen la versión nueva.

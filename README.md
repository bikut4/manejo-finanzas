# Manejo de Finanzas

App personal para turnos y recargos, nómina por quincenas, cuentas, gastos, presupuesto y pagos recurrentes.
Se instala en el celular y en el computador, funciona sin internet y sincroniza tus datos entre dispositivos.
Todo con servicios gratuitos.

## Cómo está organizada

| Pieza | Dónde vive | Quién la ve |
|---|---|---|
| La app (este repositorio) | `manejo-finanzas`, publicado con GitHub Pages | Pública, pero **no contiene datos** |
| Tus datos (con cuentas activadas) | Firestore, en la ruta de tu cuenta de Google | Solo tú |
| Tus datos (sincronización opcional) | `manejo-finanzas-datos` (repositorio **privado**), archivos `data.json` y `resumen.json` | Solo tú |
| Copia local | Almacenamiento del navegador de cada dispositivo | Solo ese dispositivo |

La app guarda cada cambio primero en el dispositivo y, si está conectada, lo sube a GitHub unos segundos después.
Al abrirla en otro dispositivo, trae lo más reciente. Si dos dispositivos cambian cosas distintas, se combinan por mes.

## Cuentas privadas con Google

Con las cuentas activadas, la app pide **entrar con Google** antes de mostrar nada. Cada persona ve solo sus propios turnos,
ingresos, gastos y ajustes, y quien entra por primera vez empieza con la app vacía. Si tu cuenta de Google tiene
**llave de acceso (passkey)**, Google te la pide al entrar.

- **Dónde quedan los datos:** en Firestore (Firebase, plan gratuito Spark), en `users/<id de la cuenta>/partes/...`.
  Las reglas de [`firestore.rules`](firestore.rules) solo dejan leer y escribir esa ruta a su dueño.
- **En cada dispositivo:** la copia local se guarda aparte por cuenta. Al **cerrar sesión** (Ajustes → Tu cuenta) se borra
  la copia de ese dispositivo; los datos siguen en la cuenta. Si prestas el celular, cierra sesión antes.
- **Datos de antes:** la primera vez que alguien entra en un dispositivo que ya tenía datos, la app pregunta si son suyos.
  Si dice que sí, pasan a su cuenta y dejan de estar disponibles para cualquier otra persona en ese dispositivo.
- La sincronización con GitHub y el widget de iPhone siguen funcionando, ahora configurados por cuenta.

### Activarlas (una sola vez, gratis)

1. Entra a [console.firebase.google.com](https://console.firebase.google.com/) → **Crear proyecto** (puedes elegir el mismo
   proyecto de Google Cloud que usas para Gmail). Google Analytics no hace falta.
2. **Authentication → Comenzar → Método de acceso → Google → Habilitar** y guarda.
3. **Authentication → Configuración → Dominios autorizados → Agregar dominio:** `bikut4.github.io`.
4. **Firestore Database → Crear base de datos** (modo producción, la ubicación que prefieras).
   En la pestaña **Reglas** pega el contenido de `firestore.rules` y pulsa **Publicar**.
5. **Configuración del proyecto (⚙️) → Tus apps → Web (`</>`)**: registra la app y copia `apiKey`, `authDomain`,
   `projectId` y `appId` en [`config.js`](config.js). Estos valores no son secretos; lo que protege los datos son las reglas.

Mientras `config.js` tenga `null`, la app funciona como antes: sin inicio de sesión y todo guardado en el dispositivo.

## Instalar en cada dispositivo

1. Abre `https://bikut4.github.io/manejo-finanzas/`.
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

## Importar turnos desde Excel, CSV o calendario

En **Turnos → 📥 Importar turnos** eliges un archivo y la app muestra una vista previa antes de guardar.
Todo se procesa en el teléfono; el archivo no se sube a ningún lado.

- **Excel (.xlsx) o CSV:** una fila por día con las columnas `Fecha` y `Turno` (las demás se ignoran; se leen todas las hojas).
  - `Fecha`: `15/01/2027`, `2027-01-15` o fecha de Excel (día/mes/año).
  - `Turno`: un horario (`22:00 - 06:00`), una sigla de tus turnos (`M`, `T`, `N`, `12D`…) o `L` / `LIB` / `Libre` para descanso.
    También sirven columnas separadas `Entrada` y `Salida`. Sin títulos, la columna A es la fecha y la B el turno.
- **Calendario (.ics):** Google Calendar → Configuración → Importar y exportar → Exportar. El turno se reconoce por el nombre
  del evento o por su horario; se respetan zonas horarias, eventos de varios días y repeticiones semanales o diarias.

Los horarios que coinciden con un turno (por ejemplo `22:00 - 06:00` = N) se asignan solos; si no, se elige el más parecido y se
conserva el horario del archivo. En la vista previa cada día aparece como *Nuevo*, *Reemplaza* o *Ya está* (desmarcado), y las
fechas repetidas en el archivo se marcan para no duplicar. *Descargar plantilla* da un CSV de ejemplo. ↩️ Deshacer revierte la importación completa.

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

## Importar movimientos desde el correo (Gmail)

La app puede leer los correos de notificación de **Bancolombia**, **Nu** y **Davivienda** y proponerte los gastos,
ingresos y transferencias. Tú los revisas y apruebas antes de que se guarden.

- **Solo lectura:** el permiso de Google (`gmail.readonly`) no deja enviar, borrar ni cambiar correos.
- **Se queda en tu dispositivo:** los correos se leen directamente desde el navegador y no se guardan.
  El permiso dura una hora y tampoco se guarda. Solo se guardan los movimientos que apruebes.
- **Sin duplicados:** cada movimiento recuerda de qué correo vino; al volver a importar, esos correos se saltan.
  Si un movimiento igual (misma fecha y monto) ya lo habías anotado a mano, aparece desmarcado.
- **Varias cuentas de Gmail:** si un banco te escribe a otro correo, usa *Usar otra cuenta de Gmail* y repite.

### Configuración (una sola vez, gratis)

1. Entra a [console.cloud.google.com](https://console.cloud.google.com/) y crea un proyecto (por ejemplo «Finanzas»).
2. Busca **Gmail API** y pulsa **Habilitar**.
3. Abre **Google Auth Platform** (pantalla de consentimiento): tipo **Externo**, nombre de la app y tu correo.
   En **Público → Usuarios de prueba** agrega cada Gmail donde te llegan los correos del banco.
4. En **Acceso a los datos** agrega el permiso `https://www.googleapis.com/auth/gmail.readonly`.
5. En **Clientes** crea uno de tipo **Aplicación web**. En **Orígenes autorizados de JavaScript** pon
   `https://bikut4.github.io`.
6. Copia el **ID de cliente** y pégalo en la app: **Ajustes → Movimientos desde el correo**.
7. Al conectar, Google avisa que la app «no está verificada» porque la creaste tú: pulsa **Continuar**.

En **Ajustes** escribe también tus apellidos o llaves (por ejemplo `Ocampo, @mi-llave`): así la app reconoce las
transferencias entre tus propias cuentas y no las cuenta como gasto o ingreso.

Para usarlo: **Finanzas → Importar del correo**. Si algún correo del banco tiene un formato que la app no conoce,
igual aparece en la lista, desmarcado y con un pedazo de su texto: escribes o corriges el monto, eliges el tipo y lo agregas.

Las pruebas del lector se corren con `node tests/bancos.test.js`.

## Ahorro y avisos

**Ahorro** (pestaña 🎯) sugiere métodos con la mediana de tus últimos 6 meses completos: deuda primero, págate primero, 50/30/20,
sobres, ahorrar recargos y el reto de 26 quincenas. Al activar uno, define el tope del mes y cuánto apartar en cada quincena.
También tiene metas con aportes y un simulador de deudas (avalancha y bola de nieve). La tasa de cada tarjeta y su día de pago
se ponen al editar la cuenta; sin tasa se usa 29,27 % E.A. (usura de consumo de diciembre de 2026).

**Avisos** (Inicio y Ajustes → Avisos y notificaciones): presupuesto, topes, ritmo de gasto, gastos grandes, pagos, tarjetas,
quincenas, días sin registrar, resumen semanal y saldo bajo. Las reglas están en `alertas.js`.
- No hay servidor: la app guarda una foto de los números en el dispositivo (IndexedDB) y se borra al cerrar sesión.
- Con la app cerrada usan *Periodic Background Sync*: solo Chrome con la app instalada, y Chrome decide la hora.
- Las preferencias se sincronizan; el permiso de notificaciones se da en cada dispositivo.

Pruebas: `node tests/alertas.test.js`.

## Actualizar la app

Cada cambio que se sube a la rama `main` se publica solo en GitHub Pages en 1–2 minutos.
Si cambias archivos, sube también el número de `VERSION` en `sw.js` para que los dispositivos tomen la versión nueva.

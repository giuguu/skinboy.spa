# SkinBody Spa: sitio web, agenda y pagos

## ⚡ Cómo abrir el sitio (importante)
Haz doble clic en **INICIAR-SITIO.bat**. Se abre el navegador en `http://localhost:3000` y **no cierres la ventana negra** mientras lo uses.
Si abres `index.html` con doble clic, el sitio se ve, pero **no puede cobrar**: las claves de pago sólo pueden estar en el servidor.

## 💰 Cobrar dinero real: qué necesitas
El sistema ya está listo. Sólo falta poner en el archivo `.env` las credenciales **de la cuenta de la empresa** (las crea el dueño de la cuenta, nadie más puede obtenerlas):

**Opción rápida: Mercado Pago (se activa el mismo día)**
1. Entra a mercadopago.cl/developers con la cuenta de Mercado Pago de la empresa → *Tus integraciones* → *Crear aplicación* (tipo "Pagos online", producto "Checkout Pro").
2. En *Credenciales de producción* copia el **Access Token** (empieza con `APP_USR-`).
3. Pégalo en `.env`: `MP_ACCESS_TOKEN=APP_USR-...` y vuelve a abrir INICIAR-SITIO.bat.

**Webpay Plus (Transbank)**
1. Contrata Webpay Plus en publico.transbank.cl. Transbank entrega el **código de comercio**.
2. Transbank valida la integración y entrega la **API Key secreta** (este proceso toma algunos días).
3. En `.env`: `WEBPAY_ENV=production`, `WEBPAY_COMMERCE_CODE=...`, `WEBPAY_API_KEY=...`.

Cuando hay un cobro real activo, el panel muestra **"Cobrando dinero real"** y el modo de pruebas de Webpay se apaga solo (para que nadie pueda confirmar una hora con tarjetas de prueba).

**Para que tus clientas paguen desde sus celulares**, el sitio debe estar publicado en internet con https (ver "Publicarlo en internet"); `localhost` sólo funciona en tu computador.

## Dos formas de usarlo

| | Cómo se abre | Para qué sirve |
|---|---|---|
| **Vista previa** | Doble clic en `index.html` | Ver el diseño. Los datos quedan solo en ese computador y **no se puede pagar**. |
| **Sitio real** | `node server.js` | Una sola agenda para todas las clientas, cobro real con Webpay y/o Mercado Pago y correos automáticos. |

## Poner en marcha el servidor
1. Instala **Node.js 18 o superior** (nodejs.org).
2. En esta carpeta ejecuta una vez `npm install` (instala el SDK oficial de Transbank, `transbank-sdk`). INICIAR-SITIO.bat lo hace solo.
3. Copia `.env.example` con el nombre `.env` y completa los valores.
4. Ejecuta: `node server.js`
5. Abre `http://localhost:3000`. El panel está en `http://localhost:3000/admin.html`.

No existe pago simulado: sin `.env`, Webpay funciona en el **ambiente de integración (pruebas) de Transbank**, con el formulario real de Webpay y tarjetas de prueba.

## Pasarela de pago Webpay Plus (Transbank)
Integración con el **SDK oficial `transbank-sdk`** (sólo en el servidor, `server.js`):

| Paso | Endpoint | Qué hace |
|---|---|---|
| 1 | `POST /api/pay/:reserva/webpay` | `Transaction.create(buy_order, session_id, amount, return_url)` → devuelve `url` + `token` |
| 2 | (navegador) | Envía un formulario POST con `token_ws` a la `url` de Webpay |
| 3 | `GET/POST /api/webpay/return` | `return_url`: recibe `token_ws` y hace `Transaction.commit`; `TBK_TOKEN` = anulado |
| 4 | `/?bk=...&estado=...` | Página de resultado: aprobado o rechazado, con orden de compra y monto |

La API key nunca llega al navegador: está sólo en `.env` (o en las credenciales de prueba del SDK).

Al pagar el abono, la clienta elige **Webpay** o **Mercado Pago**. Webpay permite pagar con débito (Redcompra), crédito y prepago.

1. La clienta elige su hora y Webpay. El horario queda bloqueado mientras paga.
2. Se abre el formulario seguro de Transbank y paga ahí. El sitio nunca ve los datos de la tarjeta.
3. Al volver, el servidor hace `Transaction.commit(token_ws)` y **sólo** da el pago por aprobado si `status == "AUTHORIZED"` y `response_code == 0`. La reserva se confirma sola y se muestra la orden de compra y el monto.
   Si Transbank devuelve `TBK_TOKEN`, el pago fue anulado por la clienta.
4. Si la clienta anula o la tarjeta es rechazada, el horario sigue reservado unos minutos para que intente de nuevo o elija otro medio. Si se acaba el tiempo, se libera.
5. Si pagó pero cerró la ventana antes de volver, el servidor revisa la transacción al vencer el bloqueo y la confirma igual.

### Probar ahora (ambiente de pruebas de Transbank)
Viene activado con las credenciales públicas de prueba de Transbank: **no se cobra dinero real**. Datos de prueba:
- Tarjeta de crédito VISA `4051 8856 0044 6623`, CVV `123`, cualquier fecha futura.
- Tarjeta de débito (Redcompra) `4051 8842 3993 7763`.
- Cuando pida RUT y clave: RUT `11.111.111-1`, clave `123`.

(Transbank publica y actualiza estos datos en transbankdevelopers.cl.)

### Cobrar de verdad
1. La empresa se afilia a Webpay Plus en Transbank (publico.transbank.cl). Transbank entrega el **código de comercio**.
2. Transbank pide un proceso de validación de la integración antes de entregar la **llave secreta (API Key)** de producción.
3. En `.env` completa `WEBPAY_COMMERCE_CODE`, `WEBPAY_API_KEY` y pon `WEBPAY_ENV=production`. Reinicia el servidor.
4. El dinero se abona a la cuenta bancaria registrada de la empresa según los plazos de Transbank.

Si quieres desactivar Webpay, pon `WEBPAY_ENABLED=false`.

## Pasarela de pago (Mercado Pago Checkout Pro), opcional
**Cómo funciona para la clienta:**
1. Elige servicio, profesional, día y hora, y escribe sus datos.
2. El servidor **bloquea esa hora** (15 minutos, se puede cambiar en Configuración) y crea el cobro del abono de $5.000.
3. La clienta paga en Mercado Pago con tarjeta de crédito, débito o saldo. El dinero **llega directo a la cuenta de la empresa**, la del Access Token.
4. Cuando Mercado Pago aprueba el pago, la reserva se **confirma sola** y se envía el correo de confirmación. El recordatorio se envía un día antes.
5. Si no paga a tiempo, **la hora se libera automáticamente**.

**Para que ningún pago se pierda, el servidor verifica de tres formas:**
- **Aviso de Mercado Pago (webhook):** Mercado Pago avisa al servidor cada vez que hay un pago.
- **Al volver al sitio:** cuando la clienta vuelve desde Mercado Pago, el servidor consulta el pago con su número.
- **Antes de liberar una hora:** revisa si de verdad no hubo un pago aprobado.

**Si la clienta paga después de que se liberó la hora:** si el horario sigue libre, se confirma igual. Si ya lo tomó otra persona, la reserva queda como **"Pagada · sin horario"**. Aparece como aviso en el Resumen del panel para que la reagendes o devuelvas el abono.

**En el panel** (Reservas y pagos) ves el abono pagado y el saldo pendiente de cada clienta. También puedes registrar pagos en efectivo o por transferencia.

### Obtener las credenciales
1. Entra a **mercadopago.cl/developers** con la cuenta de la empresa y crea una aplicación de tipo **Checkout Pro**.
2. **Para probar:** usa las *credenciales de prueba* y los *usuarios de prueba* que entrega Mercado Pago. Con ellos puedes pagar con tarjetas ficticias sin mover dinero real.
3. **Para cobrar de verdad:** activa las *credenciales de producción* y copia el **Access Token** en `MP_ACCESS_TOKEN` dentro de `.env`.
4. **Webhooks** (recomendado): en tu aplicación ve a *Webhooks* y configura:
   - **URL:** `https://TU-DOMINIO/api/mp/webhook`
   - **Evento:** *Pagos*
   - Copia la clave secreta en `MP_WEBHOOK_SECRET`.

> Los avisos de Mercado Pago necesitan que el sitio esté publicado con **https**. En tu computador (localhost) el pago se confirma cuando la clienta vuelve al sitio.

## Publicarlo en internet
- Necesitas un servicio que ejecute Node.js y tenga **disco permanente**, porque la agenda se guarda en `data/db.json`. Sirven Railway, Render (con "Persistent Disk"), DigitalOcean o un VPS.
- Configura las variables del `.env` en el panel del servicio de hosting y apunta tu dominio con https.
- **Respalda** `data/db.json` con frecuencia. También puedes descargar un respaldo desde el panel, en Configuración.

## Avisos por WhatsApp a las profesionales
Cada vez que entra una reserva confirmada (pagada en la web o creada en el panel), la profesional que la atiende recibe un WhatsApp con la clienta, su teléfono, el servicio, el día, la hora y la sucursal. Cada reserva se avisa una sola vez y el resultado queda en su historial.

1. En el panel, entra a **Profesionales → Editar** y escribe su **WhatsApp** (ej. `+56 9 1234 5678`).
2. Elige cómo se envían los mensajes en `.env`:

**Opción real: WhatsApp Business de Meta (`WA_PROVIDER=meta`)**
1. Crea una app en developers.facebook.com con el producto **WhatsApp** y registra el número de la empresa.
2. En el Administrador de WhatsApp crea una plantilla de categoría **Utilidad**, llamada `nueva_reserva`, idioma **Español (es)**, con este texto:
   `Nueva reserva en SkinBody Spa. Clienta: {{1}} ({{2}}). Servicio: {{3}}. Día: {{4}} a las {{5}} hrs. Sucursal: {{6}}.`
3. Cuando Meta la apruebe, completa `WA_TOKEN` (token permanente) y `WA_PHONE_ID` en `.env`.
4. Meta cobra cada mensaje según su tarifa vigente para Chile.

**Opción gratis: GREEN-API (`WA_PROVIDER=greenapi`)**
1. Crea una cuenta en console.green-api.com y una instancia del plan **Developer** (gratis, hasta 3 números distintos al mes).
2. Escanea el código QR con el WhatsApp del spa (WhatsApp → Dispositivos vinculados).
3. Copia `apiUrl`, `idInstance` y `apiTokenInstance` en `WA_GREEN_URL`, `WA_GREEN_ID` y `WA_GREEN_TOKEN` del `.env`.
4. No es un servicio oficial de WhatsApp: úsalo sólo para avisos al equipo, nunca para mensajes masivos.

**Opción para probar gratis: CallMeBot (`WA_PROVIDER=callmebot`)**
1. Cada profesional sigue las instrucciones de callmebot.com para obtener su clave (se envía un mensaje desde su WhatsApp).
2. Pega esa clave en **Profesionales → Editar → Clave CallMeBot**.

Sin `WA_PROVIDER`, los avisos son **simulados**: aparecen en la ventana negra y en el historial de la reserva.
Con `WA_COPY_TO` puedes enviar una copia de cada aviso a otro número, por ejemplo el de la directora.

## Respaldos automáticos de la base de datos
Todas las reservas, clientas y pagos están en `data/db.json`. El servidor hace solo una copia por día en `data/respaldos/` (por ejemplo `db-2026-12-10.json`) y guarda las de los últimos 30 días (se cambia con `BACKUP_DAYS` en `.env`). Además guarda **una copia por mes en `data/respaldos/mensuales/` que no se borra nunca**.

- **Si `db.json` se daña**, el servidor lo guarda aparte como `db-danado-....json` y arranca con el respaldo más reciente. Lo avisa en la ventana negra.
- **Para volver a un día anterior**: detén el servidor, copia el respaldo de ese día sobre `data/db.json` y vuelve a iniciarlo.
- Los respaldos quedan en el mismo disco que la base. Descarga además un respaldo desde el panel (Ajustes → Configuración) una vez por semana y guárdalo en otro lugar, por si falla el disco o el hosting.

## Correos automáticos
Crea una cuenta gratuita en **resend.com**, verifica tu dominio y completa `RESEND_API_KEY` y `MAIL_FROM`. Sin esto, los correos quedan registrados como "simulado" en la sección **Correos** del panel.

## Acceso al panel
PIN iniciales: directora **1234**, profesionales **2222** y **3333**. **Cámbialos** en Profesionales antes de publicar.
- La administradora ve y gestiona todo.
- Cada profesional ve solo su agenda y puede marcar sus citas como realizadas.

## Seguridad
- Las claves de Webpay y Mercado Pago están solo en el servidor (`.env`), nunca dentro de la página.
- El servidor no muestra la base de datos, el `.env` ni sus propios archivos.
- El sitio público no recibe datos de clientas ni los PIN.
- Toda reserva se valida en el servidor (box, profesional y sucursal), aunque dos personas reserven al mismo tiempo.

## Archivos
| Archivo | Para qué sirve |
|---|---|
| `server.js` | Servidor, base de datos, Webpay, Mercado Pago y avisos por WhatsApp |
| `.env.example` | Plantilla de configuración (copiar como `.env`) |
| `index.html` / `admin.html` | Sitio público y panel |
| `css/styles.css` / `css/admin.css` | Diseño del sitio y del panel |
| `js/data.js` | Datos iniciales |
| `js/store.js` | Reglas de la agenda (las usan el sitio, el panel y el servidor) |
| `js/app.js` / `js/admin.js` | Lógica del sitio y del panel |
| `img/` | Fotografías (ver `img/LEEME-IMAGENES.txt`) |

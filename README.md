# FarmaciaDobleA — Domicilios con cola, pila y Dijkstra

Proyecto de **Programación Avanzada**. Sistema de domicilios de una farmacia en Medellín:

- Los pedidos entran a una **cola** (FIFO) y se atienden en orden de llegada.
- Al atender un pedido se calcula con **Dijkstra** la ruta más corta desde la sede hasta la comuna del cliente, se estima la **gasolina** de la moto (ida y vuelta) y se acumulan los kilómetros.
- Cada acción se guarda en una **pila** (LIFO) para poder **deshacer** la más reciente.
- Incluye un módulo de **análisis de complejidad** (búsqueda lineal/binaria, total iterativo y recursivo, conteo de operaciones y Big O), **progresión aritmética** (fidelización) y **regresión lineal** (predicción de pedidos).
- Un módulo de **detección de fraude** revisa cada pago con una firma **HMAC-SHA256**, una **ventana deslizante** por usuario y límites por franja horaria (ver [más abajo](#módulo-de-transacciones-y-detección-de-fraude)).

Todas las estructuras y algoritmos están hechos **a mano**, sin librerías. La explicación detallada para la sustentación está en [`docs/SUSTENTACION.md`](docs/SUSTENTACION.md).

## Actividades académicas

El proyecto cubre tres actividades del curso. En el frontend, cada página lleva un chip **Act 1 / Act 2 / Act 3** en el menú y un banner con los requisitos que cumple; la página de **Inicio** es el mapa del proyecto.

| Actividad | Tema | Páginas | Archivos principales |
|---|---|---|---|
| **1** | Complejidad computacional: búsqueda lineal y binaria, total iterativo y recursivo, conteo de operaciones, Big O, progresión aritmética y regresión lineal | Análisis, Fidelización, Predicción (y la comparación de búsquedas en Pedidos) | `backend/src/algoritmos/` (`busqueda.js`, `totales.js`, `recursivo.js`, `generador.js`, `benchmark.js`), `backend/src/analisis/` (`progresion.js`, `regresion.js`), `frontend/src/pages/Analisis.jsx`, `Fidelizacion.jsx`, `Prediccion.jsx` |
| **2** | Estructuras de datos: cola, pila, grafo y Dijkstra; distancias y gasolina de cada entrega | Despacho, Mapa, Pedidos | `backend/src/estructuras/` (`Cola.js`, `Pila.js`, `Grafo.js`, `dijkstra.js`), `backend/src/servicios/despacho.js`, `combustible.js`, `backend/src/seed/fijos.js`, `frontend/src/pages/Despacho.jsx`, `Mapa.jsx`, `Pedidos.jsx`, `frontend/src/components/GrafoSVG.jsx` |
| **3** | Técnicas de resolución: ventana deslizante, firma HMAC-SHA256 y detección de fraude | Transacciones, Seguridad | `backend/src/estructuras/VentanaDeslizante.js`, `backend/src/utils/hashTransaccion.js`, `backend/src/servicios/transacciones.js`, `backend/src/models/Transaccion.js`, `Anomalia.js`, `backend/src/seed/seedTransacciones.js`, `frontend/src/pages/Transacciones.jsx`, `Seguridad.jsx` |

Las pruebas de cada actividad están en `backend/test/` (ver [Pruebas](#pruebas)). La guía para la sustentación está en [`docs/SUSTENTACION.md`](docs/SUSTENTACION.md).

## Tecnologías

| Parte | Tecnología |
|---|---|
| Backend | Node.js 20+, Express 5, Mongoose 9, ES Modules |
| Frontend | React 19 + Vite, react-router-dom, axios, recharts |
| Base de datos | MongoDB (local, Docker o Atlas) |
| Pruebas | Runner nativo de Node (`node --test`) |

## Estructura

```
FarmaciaDobleA/
├── backend/
│   ├── src/
│   │   ├── config/        db.js (conexión), parametros.js (variables y valores por defecto)
│   │   ├── models/        Producto, Cliente, Pedido, Entrega, Nodo, Arista, Config, Transaccion, Anomalia
│   │   ├── seed/          fijos.js, seed.js (farmacia) y seedTransacciones.js (pagos)
│   │   ├── estructuras/   Cola, Pila, Grafo, dijkstra, VentanaDeslizante
│   │   ├── algoritmos/    busqueda, totales, recursivo, generador, benchmark
│   │   ├── analisis/      progresion, regresion
│   │   ├── servicios/     combustible, despacho (cola + pila + Dijkstra), transacciones (fraude)
│   │   ├── routes/        rutas de la API
│   │   ├── utils/         errorHttp, fechas, hashTransaccion (HMAC-SHA256)
│   │   ├── app.js         Express: middlewares, rutas y manejo de errores
│   │   └── server.js      punto de entrada
│   └── test/              pruebas unitarias (*.test.js)
├── frontend/
│   └── src/
│       ├── api/cliente.js axios apuntando a http://localhost:3000/api
│       ├── components/    Layout (sidebar), Tarjeta, GrafoSVG, BannerActividad
│       ├── pages/         Inicio, Despacho, Pedidos, Mapa, Analisis, Fidelizacion, Prediccion,
│       │                  Transacciones, Seguridad
│       └── utils/         formato, graficas (colores de recharts), fraude (textos), actividades
└── docs/SUSTENTACION.md
```

## Requisitos

- [Node.js](https://nodejs.org/) **20 o superior** (incluye npm).
- **MongoDB**, con cualquiera de estas opciones:
  - **Local:** instalar [MongoDB Community Server](https://www.mongodb.com/try/download/community) como servicio de Windows.
  - **Docker:** con Docker Desktop abierto, ejecutar una sola vez:
    ```
    docker run -d --name mongo-farmacia -p 27017:27017 mongo:7
    ```
    Las siguientes veces basta con `docker start mongo-farmacia`.
  - **Atlas:** crear un clúster gratuito y copiar su cadena de conexión en `MONGO_URI` (ver paso 2).

## Instalación

Los comandos son para PowerShell. Se parte de la carpeta raíz del proyecto (`FarmaciaDobleA`).

1. Instalar las dependencias del backend:
   ```
   cd backend
   npm install
   ```
2. Crear el archivo de variables de entorno a partir del ejemplo:
   ```
   copy .env.example .env
   ```
   Por defecto apunta a MongoDB local (`mongodb://127.0.0.1:27017/farmaciadoblea`) y al puerto 3000. Si usas Atlas, cambia `MONGO_URI` en `backend/.env`.
3. Instalar las dependencias del frontend:
   ```
   cd ..\frontend
   npm install
   ```

## Cargar los datos de prueba (seed)

Con MongoDB corriendo, desde `backend/`:

```
npm run seed:todo
```

Carga los datos de **las tres actividades** en un solo paso: ejecuta `seed.js` (farmacia) y, si termina bien, `seedTransacciones.js` (pagos). Cada uno **borra primero sus colecciones**, así que también elimina las transacciones y anomalías creadas a mano en pruebas anteriores. Crea:

| Datos | Cantidad |
|---|---|
| Comunas (nodos del grafo) | 16, sede en La Candelaria |
| Vías (aristas, km) | 25 |
| Productos | 20 |
| Clientes (con faker) | 200, ninguno en la sede |
| Pedidos entregados | ~1.400, de los últimos 30 días, con tendencia creciente (≈ 30 + 1,2·día) |
| Pedidos pendientes de hoy | 15 (llenan la cola) |
| Transacciones (Actividad 3) | 500 de los últimos 7 días, 25 usuarios, 30 sospechosas en 10 ráfagas |
| Anomalías | Las que detectan las reglas al procesar esas transacciones (≈ 10 `POSIBLE_FRAUDE` + algunos `LIMITE_HORARIO`) |

Los códigos de pedido son secuenciales desde 1001 en orden de fecha, por eso la lista ordenada por código sirve para la búsqueda binaria. Al terminar, cada parte imprime un resumen.

Si solo quieres recargar una parte: `npm run seed` (farmacia: borra productos, clientes, pedidos, entregas, comunas, vías y configuración) o `npm run seed:txn` (solo transacciones y anomalías). Ninguno de los dos borra los datos del otro.

> Para repetir la demo desde cero: detén el backend, ejecuta `npm run seed:todo` y vuelve a levantarlo. La cola y la pila viven en la memoria del servidor, así que el backend debe reiniciarse para leer los pedidos nuevos.

## Ejecución

Se necesitan **dos terminales**.

**Terminal 1: backend** (en `backend/`):
```
npm run dev
```
Debe mostrar:
```
✅ MongoDB conectado: farmaciadoblea
🛵 Despacho listo: 16 comunas, 25 vías, 15 pedidos en cola, 0 km acumulados
🚀 Servidor escuchando en http://localhost:3000/api
```

**Terminal 2: frontend** (en `frontend/`):
```
npm run dev
```
Abrir **http://localhost:5173**. La página principal de la demo es **Despacho**.

Para comprobar solo la API: http://localhost:3000/api/salud

## Pruebas

Desde `backend/`:
```
npm test
```

Ejecuta 72 pruebas con el runner nativo de Node. Solo 6 (la integración de `transacciones.test.js`) usan MongoDB; si no está disponible, esas se omiten y el resto corre igual:

| Archivo | Qué verifica |
|---|---|
| `Cola.test.js` | Orden FIFO, `devolverAlFrente` (también con la cola vacía), 10.000 elementos |
| `Pila.test.js` | Orden LIFO, `peek`, orden de `toArray` |
| `Grafo.test.js` | Aristas no dirigidas, nodos sin duplicar, validaciones |
| `dijkstra.test.js` | Rutas desde candelaria a popular (7,2 km), sanjavier (7,5 km) y poblado (4,5 km): camino válido y distancia mínima comparada con Bellman-Ford |
| `combustible.test.js` | Litros y costo, validaciones |
| `busqueda.test.js` | Lineal y binaria, peor caso, conteo de comparaciones |
| `totales.test.js` | Total iterativo y recursivo (2n − 1 llamadas, sin desbordar la pila con 200.000), benchmark contra valores teóricos |
| `progresion.test.js` | Semanas 21, 36 y 60; fórmulas cerradas contra recorrido semana a semana |
| `regresion.test.js` | Recta perfecta, ejemplo calculado a mano, validaciones |
| `VentanaDeslizante.test.js` | agregar → limpiar → contar, deslizamiento, una ventana por usuario, inserción en orden |
| `hashTransaccion.test.js` | JSON canónico, HMAC-SHA256, hash correcto contra datos alterados |
| `transacciones.test.js` | Las tres reglas de fraude, franjas horarias e integración con MongoDB (ver [Pruebas del módulo](#pruebas-del-módulo)) |

Otros comandos:

| Dónde | Comando | Qué hace |
|---|---|---|
| backend | `npm start` | Servidor sin recarga automática |
| backend | `npm run seed:todo` | Datos de las tres actividades (farmacia + transacciones) |
| backend | `npm run seed` / `npm run seed:txn` | Solo la farmacia / solo las transacciones |
| frontend | `npm run build` | Versión de producción en `frontend/dist` |
| frontend | `npm run preview` | Sirve el build de producción |
| frontend | `npm run lint` | Revisa el código con oxlint |

## API (prefijo `/api`)

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/salud` | Estado del servidor y de la base de datos |
| GET | `/pedidos?estado=&limite=` | Pedidos más recientes (filtro opcional por estado) |
| GET | `/pedidos/buscar/:codigo?metodo=lineal\|binaria` | Busca un pedido y devuelve las comparaciones realizadas |
| POST | `/pedidos` | Crea un pedido `{ clienteCodigo, items: [{ productoCodigo, cantidad }] }` y lo encola |
| GET | `/despacho/estado` | Cola, pila y acumulados (km, litros, costo, entregas) |
| POST | `/despacho/atender` | Atiende el frente de la cola (Dijkstra + gasolina) |
| POST | `/despacho/cancelar` | Cancela el frente de la cola |
| POST | `/despacho/deshacer` | Revierte la última acción (tope de la pila) |
| GET | `/grafo` | Nodos, aristas y sede |
| GET | `/grafo/ruta/:destino` | Camino más corto desde la sede, todas las distancias y operaciones |
| GET | `/analisis/benchmark?n=10,100,1000,10000` | Operaciones de cada algoritmo para cada n (máx. 200.000) |
| GET | `/analisis/progresion?a1=2&d=2&limites=42,72,120` | Semanas en que se alcanza cada límite |
| GET | `/analisis/regresion?dias=2,5,7` | Recta de regresión y predicciones |
| GET / PUT | `/config` | Rendimiento de la moto (km/L), precio del litro y sede |
| GET | `/clientes`, `/productos` | Catálogos para el formulario de pedidos |

Los errores responden con su código HTTP y un mensaje en español, por ejemplo `400 { "error": "La cola está vacía" }`.

## Módulo de Transacciones y Detección de Fraude

### Qué hace
Recibe pagos (`POST /api/transacciones`), los revisa con **tres reglas** y guarda la transacción con las anomalías que haya generado:

| Regla | Condición | Anomalía | Nivel |
|---|---|---|---|
| Integridad | El hash HMAC-SHA256 no coincide con los datos (fueron alterados o no traen firma) | `HASH_INVALIDO` | crítico |
| Ráfaga | 3 o más transacciones del **mismo usuario** en 3 segundos (ventana deslizante) | `POSIBLE_FRAUDE` | alto |
| Límite horario | El usuario supera el máximo de su franja: mañana (05:00:01–12:00:00) 10 · tarde (12:00:01–20:00:00) 6 · noche (20:00:01–05:00:00) 3 transacciones, según la hora del campo `date` | `LIMITE_HORARIO` | medio |

La transacción queda **procesada** (sin anomalías), **sospechosa** (ráfaga o límite horario) o **rechazada** (hash inválido). Cada anomalía nace **abierta** y se puede marcar como **revisada** o **descartada**. La noche cruza la medianoche: las 02:00 del martes cuentan con la noche que empezó el lunes a las 20:00:01.

En el frontend, **Transacciones** permite enviar pagos, simular una ráfaga o alterar el valor después de firmar, y muestra el veredicto. **Seguridad** es el tablero de anomalías (hoy, 7 días o 30 días) con gráficas por hora, por día y por método de pago.

### Cómo funciona la ventana deslizante
`backend/src/estructuras/VentanaDeslizante.js`, hecha a mano: un `Map` donde la llave es el email y el valor es la lista **ordenada** de timestamps de ese usuario.

```
ventanas: Map { "ana@correo.com" → [t1, t2, t3],  "luis@correo.com" → [t7] }

        ventana de 3 s (termina en la transacción más reciente)
     |◄─────────────────►|
  t1   t2      t3   t4   t5          → t1 quedó fuera y se elimina
  ──────────────────────────► tiempo
```

Por cada transacción, `aplicarReglas` (`servicios/transacciones.js`) hace:
1. `agregar(user, date)`: inserta el timestamp en orden (normalmente al final, O(1)).
2. `limpiarFueraDeVentana(user)`: borra del inicio los que están a más de 3 s del más reciente (O(k), con k = transacciones dentro de la ventana).
3. `contarEnVentana(user)`: tamaño de la lista (O(1)). Si es 3 o más → `POSIBLE_FRAUDE`.

Cada usuario tiene su propia lista, así que 3 pagos de usuarios **distintos** en el mismo segundo no generan nada. Se usa la **fecha de la transacción**, no la hora de llegada, para que el resultado no dependa de la red; la fecha va dentro de la firma, así que no se puede cambiar sin invalidar el hash. La ventana vive en memoria: si el servidor se reinicia empieza vacía, pero solo guardaba unos segundos de historia. El límite horario se cuenta en MongoDB y no se ve afectado.

### Firma de las transacciones
`utils/hashTransaccion.js` firma igual que el generador del docente en Python (`json.dumps(txn, sort_keys=True, separators=(",", ":"))` y `hmac.new(llave, datos.encode("utf-8"), hashlib.sha256).hexdigest()`). Se firman **todos** los campos recibidos menos `hash` (también `ip` si viene), con las llaves en orden alfabético, sin espacios, la fecha como el texto exacto que llegó y los caracteres no ASCII como `\uXXXX` (`é` → `é`):
```
{"date":"2026-09-23T10:30:01.120","idTxn":10001,"paymentMethod":"Débito","user":"aa@aa.com","value":50000}
```
Campos obligatorios: `idTxn, user, date, value, paymentMethod, hash`. `ip` es opcional.
La verificación compara en tiempo constante (`crypto.timingSafeEqual`).

### Configuración (opcional, en `backend/.env`)
| Variable | Por defecto | Uso |
|---|---|---|
| `HASH_SECRET` | `mi_llave_privada_123` | Llave del HMAC (la del docente) |
| `VENTANA_SEGUNDOS` | `3` | Duración de la ventana deslizante |
| `LIMITE_VENTANA` | `3` | Transacciones dentro de la ventana que disparan `POSIBLE_FRAUDE` |
| `LIMITE_MANANA` / `LIMITE_TARDE` / `LIMITE_NOCHE` | `10` / `6` / `3` | Máximo de transacciones por usuario en cada franja |

### Endpoints
| Método | Ruta | Descripción |
|---|---|---|
| POST | `/transacciones` | Procesa `{ idTxn, user, date, value, ip, paymentMethod, hash }` y devuelve `{ transaccion, anomalia, anomalias, estado }` (409 si el `idTxn` ya existe) |
| POST | `/transacciones/firmar` | **Simula el terminal de pago**: recibe `{ user, value, paymentMethod }` y devuelve la transacción con `idTxn`, `date`, `ip` y `hash`. Lo usa el frontend para no exponer la llave; en un sistema real no existiría |
| GET | `/transacciones?user=&estado=&desde=&hasta=&limite=` | Lista con filtros (`desde` y `hasta` en `AAAA-MM-DD`, día completo) |
| GET | `/transacciones/estadisticas?desde=&hasta=` | Totales, anomalías por tipo, nivel y estado, porcentaje, usuarios afectados, valor sospechoso, distribución por franja, hora y día, usuarios activos y métodos de pago |
| GET | `/anomalias?tipo=&nivel=&user=&estado=&desde=&hasta=&limite=` | Anomalías con los datos básicos de su transacción |
| PATCH | `/anomalias/:id` | Cambia el estado: `{ "estado": "abierta" }`, `"revisada"` o `"descartada"` |

### Seed de transacciones
`npm run seed:todo` ya lo incluye. Para recargar solo esta parte, desde `backend/` y con MongoDB corriendo:
```
npm run seed:txn
```
Borra **solo** las transacciones y las anomalías (no toca los pedidos) y genera 500 pagos de los últimos 7 días: 25 usuarios, montos de $5.000 a $200.000 y métodos Tarjeta, Efectivo, Nequi y Daviplata. De ellos, 30 son sospechosos: 10 ráfagas de 3 pagos del mismo usuario separados 1–2 s. Todos llevan su hash correcto y se procesan con las **mismas reglas de la API**, así que las anomalías no se inventan: salen 10 `POSIBLE_FRAUDE` (la tercera de cada ráfaga) más algunos `LIMITE_HORARIO` que aparecen solos con los datos aleatorios. A su vez, `npm run seed` no borra las transacciones.

### Día de la entrega: URL pública con ngrok
El docente envía sus transacciones por POST a una URL pública, así que el backend se expone con un túnel. Se usa [ngrok](https://ngrok.com/download): crear una cuenta gratis y, una sola vez, ejecutar `ngrok config add-authtoken <TU_TOKEN>` (el token está en el panel de ngrok).

1. **Vaciar las transacciones** (desde `backend/`, con MongoDB corriendo):
   ```
   npm run txn:vaciar
   ```
   Borra solo las transacciones y las anomalías, sin insertar nada. Así los `idTxn` del docente no chocan con los del seed (1 a 500), que la API rechazaría con **409**.
2. **Levantar (o reiniciar) el backend**: `npm run dev`. Hay que reiniciarlo después de vaciar, porque la ventana deslizante vive en memoria.
3. **Abrir el túnel** en otra terminal:
   ```
   ngrok http 3000
   ```
   ngrok muestra una línea `Forwarding https://xxxx.ngrok-free.app -> http://localhost:3000`.
4. **Probar desde otro equipo o el celular**: abrir `https://xxxx.ngrok-free.app/api/salud`. Debe responder `"ok": true` y `"baseDatos": "conectada"`. En el navegador, ngrok puede mostrar antes un aviso: se pulsa *Visit Site*. A los scripts no se les muestra.
5. **Entregar al docente** la URL del endpoint: `https://xxxx.ngrok-free.app/api/transacciones`.
6. Al terminar la generación, el resultado se ve en las páginas **Transacciones** y **Seguridad** del frontend local (http://localhost:5173).

No hay que cerrar ni la terminal de ngrok ni la del backend durante la generación. Si ngrok se reinicia, la URL cambia (en el plan gratis) y hay que darle la nueva al docente.

### Pruebas del módulo
Desde `backend/`:
```
npm test
node --test test/VentanaDeslizante.test.js test/hashTransaccion.test.js test/transacciones.test.js
```
El primer comando corre todo el proyecto; el segundo, solo las pruebas de este módulo.
- **Sin base de datos:** la ventana (agregar, limpiar y contar), el hash y `aplicarReglas`: hash válido e inválido, 3 pagos del mismo usuario en 3 s → `POSIBLE_FRAUDE`, 3 de usuarios distintos → ninguna anomalía, límites 10/6/3 y la franja de noche que cruza la medianoche.
- **Con MongoDB:** `procesarTransaccion` completo sobre una base aparte, **`farmaciadoblea_test`**, que se borra al terminar y nunca toca `farmaciadoblea`. Si Mongo no responde, estas 6 pruebas aparecen como *skipped*.

## Problemas comunes

| Síntoma | Solución |
|---|---|
| `No se pudo conectar a MongoDB: connect ECONNREFUSED 127.0.0.1:27017` | MongoDB no está corriendo: `docker start mongo-farmacia` o inicia el servicio de MongoDB |
| El backend dice `El grafo está vacío` | Falta ejecutar `npm run seed:todo` |
| El frontend muestra "No se pudo conectar con el servidor" | El backend no está levantado en el puerto 3000 |
| `EADDRINUSE` al levantar el backend | Ya hay otro proceso usando el puerto 3000; ciérralo o cambia `PORT` en `.env` |
| Transacciones y Seguridad aparecen vacías | Falta cargar las transacciones: `npm run seed:todo` (o `npm run seed:txn`) |
| El docente recibe **409** "Ya existe una transacción con idTxn…" | Quedaron las transacciones del seed: `npm run txn:vaciar` y reiniciar el backend |
| Todas las transacciones del docente salen `HASH_INVALIDO` | La forma de firmar no coincide con la del docente; revisar `backend/src/utils/hashTransaccion.js` contra las diapositivas |
| La URL de ngrok responde `ERR_NGROK_8012` | ngrok está abierto pero el backend no corre en el puerto 3000 |
| Después de reiniciar el servidor, "Deshacer" está deshabilitado | Es lo esperado: la pila vive en memoria y se reinicia (la cola y los km sí se recuperan desde MongoDB) |

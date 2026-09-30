# FarmaciaDobleA — Domicilios con cola, pila y Dijkstra

Proyecto de **Programación Avanzada**. Sistema de domicilios de una farmacia en Medellín:

- Los pedidos entran a una **cola** (FIFO) y se atienden en orden de llegada.
- Al atender un pedido se calcula con **Dijkstra** la ruta más corta desde la sede hasta la comuna del cliente, se estima la **gasolina** de la moto (ida y vuelta) y se acumulan los kilómetros.
- Cada acción se guarda en una **pila** (LIFO) para poder **deshacer** la más reciente.
- Incluye un módulo de **análisis de complejidad** (búsqueda lineal/binaria, total iterativo y recursivo, conteo de operaciones y Big O), **progresión aritmética** (fidelización) y **regresión lineal** (predicción de pedidos).

Todas las estructuras y algoritmos están hechos **a mano**, sin librerías. La explicación detallada para la sustentación está en [`docs/SUSTENTACION.md`](docs/SUSTENTACION.md).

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
│   │   ├── models/        Producto, Cliente, Pedido, Entrega, Nodo, Arista, Config
│   │   ├── seed/          fijos.js (comunas, vías, productos) y seed.js (datos de prueba)
│   │   ├── estructuras/   Cola, Pila, Grafo, dijkstra
│   │   ├── algoritmos/    busqueda, totales, recursivo, generador, benchmark
│   │   ├── analisis/      progresion, regresion
│   │   ├── servicios/     combustible, despacho (integración cola + pila + Dijkstra)
│   │   ├── routes/        rutas de la API
│   │   ├── utils/         errorHttp, fechas
│   │   ├── app.js         Express: middlewares, rutas y manejo de errores
│   │   └── server.js      punto de entrada
│   └── test/              pruebas unitarias (*.test.js)
├── frontend/
│   └── src/
│       ├── api/cliente.js axios apuntando a http://localhost:3000/api
│       ├── components/    Layout (sidebar), Tarjeta, GrafoSVG
│       ├── pages/         Inicio, Despacho, Pedidos, Mapa, Analisis, Fidelizacion, Prediccion
│       └── utils/         formato (números y fechas), graficas (colores de recharts)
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
npm run seed
```

El seed **borra todas las colecciones** y crea:

| Datos | Cantidad |
|---|---|
| Comunas (nodos del grafo) | 16, sede en La Candelaria |
| Vías (aristas, km) | 25 |
| Productos | 20 |
| Clientes (con faker) | 200, ninguno en la sede |
| Pedidos entregados | ~1.400, de los últimos 30 días, con tendencia creciente (≈ 30 + 1,2·día) |
| Pedidos pendientes de hoy | 15 (llenan la cola) |

Los códigos de pedido son secuenciales desde 1001 en orden de fecha, por eso la lista ordenada por código sirve para la búsqueda binaria. Al terminar, el seed imprime un resumen.

> Para repetir la demo desde cero: detén el backend, ejecuta `npm run seed` y vuelve a levantarlo. La cola y la pila viven en la memoria del servidor.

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

Ejecuta 44 pruebas con el runner nativo de Node (no necesitan MongoDB):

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

Otros comandos:

| Dónde | Comando | Qué hace |
|---|---|---|
| backend | `npm start` | Servidor sin recarga automática |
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

## Problemas comunes

| Síntoma | Solución |
|---|---|
| `No se pudo conectar a MongoDB: connect ECONNREFUSED 127.0.0.1:27017` | MongoDB no está corriendo: `docker start mongo-farmacia` o inicia el servicio de MongoDB |
| El backend dice `El grafo está vacío` | Falta ejecutar `npm run seed` |
| El frontend muestra "No se pudo conectar con el servidor" | El backend no está levantado en el puerto 3000 |
| `EADDRINUSE` al levantar el backend | Ya hay otro proceso usando el puerto 3000; ciérralo o cambia `PORT` en `.env` |
| Después de reiniciar el servidor, "Deshacer" está deshabilitado | Es lo esperado: la pila vive en memoria y se reinicia (la cola y los km sí se recuperan desde MongoDB) |

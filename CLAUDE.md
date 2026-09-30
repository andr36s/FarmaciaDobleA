# FarmaciaDobleA — Especificación del proyecto

## Contexto
Proyecto universitario de Programación Avanzada (2 estudiantes, 2 semanas). Sistema de domicilios de una farmacia en Medellín. Los pedidos entran a una COLA; al atender uno, se calcula con DIJKSTRA la ruta más corta desde la sede hasta la comuna del cliente, se estima la GASOLINA de la moto y se acumula la distancia total. Una PILA permite deshacer. Además hay un módulo de análisis de complejidad (búsqueda lineal/binaria, total, recursión, conteo de operaciones, Big O), progresión aritmética (fidelización) y regresión lineal (predicción de pedidos).

REGLA DE ORO: Cola, Pila, Grafo, Dijkstra, búsquedas, recursión, progresión y regresión se implementan A MANO, sin librerías. El código debe ser claro, comentado en español y fácil de explicar en una sustentación. Priorizar simplicidad sobre abstracciones.

## Stack
- Monorepo: FarmaciaDobleA/backend y FarmaciaDobleA/frontend
- Backend: Node 20+, Express, Mongoose, ES Modules ("type": "module"), dotenv, cors, nodemon, @faker-js/faker (usar fakerES)
- Frontend: React + Vite, react-router-dom, axios, recharts. CSS propio simple (sin librerías de UI)
- Base de datos: MongoDB (local o Atlas) vía MONGO_URI en .env
- Pruebas: runner nativo de Node (node --test), sin dependencias extra

## Estructura
backend/src/
  config/db.js, config/parametros.js
  models/ Producto.js, Cliente.js, Pedido.js, Entrega.js, Nodo.js, Arista.js, Config.js
  seed/ fijos.js (productos, nodos, aristas), seed.js (genera datos con faker)
  estructuras/ Cola.js, Pila.js, Grafo.js, dijkstra.js
  algoritmos/ busqueda.js, totales.js, recursivo.js, generador.js, benchmark.js
  analisis/ progresion.js, regresion.js
  servicios/ combustible.js, despacho.js
  routes/ pedidos.routes.js, despacho.routes.js, grafo.routes.js, analisis.routes.js, config.routes.js
  app.js, server.js
backend/test/ (un archivo .test.js por módulo de estructuras, algoritmos y analisis)
frontend/src/
  api/cliente.js (axios con baseURL http://localhost:3000/api)
  components/ Layout.jsx (sidebar), Tarjeta.jsx, GrafoSVG.jsx
  pages/ Inicio.jsx, Pedidos.jsx, Despacho.jsx, Mapa.jsx, Analisis.jsx, Fidelizacion.jsx, Prediccion.jsx

## Modelos (Mongoose)
- Producto: codigo (Number, único), nombre, categoria, precio (COP)
- Cliente: codigo (Number, único), nombre, telefono, comuna (id de Nodo)
- Pedido: codigo (Number, único, secuencial desde 1001, índice), clienteCodigo, comunaDestino (id de Nodo), items [{ productoCodigo, nombre, cantidad, precioUnitario }], total (COP), estado ('pendiente' | 'entregado' | 'cancelado'), fechaCreacion (Date)
- Entrega: pedidoCodigo, ruta [ids de Nodo], distanciaIdaKm, distanciaTotalKm (ida y vuelta = 2 × ida), litros, costoCombustible, fecha
- Nodo: id (string corto, ej "candelaria"), nombre, x, y (coordenadas para dibujar en SVG, lienzo 800x600, norte arriba, respetando aproximadamente la geografía de Medellín)
- Arista: origen, destino, km (no dirigida)
- Config (documento único): rendimientoKmL (default 35), precioLitroCOP (default 4300, valor de ejemplo ajustable), sede (default "candelaria")

## Datos fijos (seed/fijos.js)
Nodos (16 comunas): popular, santacruz, manrique, aranjuez, castilla, doce (Doce de Octubre), robledo, villahermosa, buenosaires, candelaria (SEDE), laureles, america, sanjavier, poblado, guayabal, belen.
Aristas (km aproximados, no dirigidas):
popular-santacruz 2.0; popular-manrique 2.5; santacruz-aranjuez 2.2; manrique-aranjuez 2.0; aranjuez-castilla 3.0; castilla-doce 2.5; castilla-robledo 3.5; doce-robledo 3.0; aranjuez-candelaria 3.0; manrique-villahermosa 3.0; villahermosa-candelaria 2.5; villahermosa-buenosaires 2.0; buenosaires-candelaria 2.0; buenosaires-poblado 4.0; candelaria-laureles 3.0; candelaria-poblado 4.5; castilla-laureles 4.0; robledo-laureles 3.5; robledo-sanjavier 4.0; laureles-america 2.0; america-sanjavier 2.5; laureles-belen 3.0; america-belen 3.0; belen-guayabal 2.5; guayabal-poblado 3.5
Productos: ~20 productos genéricos de farmacia (acetaminofén 500 mg, ibuprofeno 400 mg, loratadina, omeprazol, suero oral, vitamina C, alcohol antiséptico, gasas, tapabocas, curitas, crema antipañalitis, etc.) con precios realistas en COP.

## Seed (npm run seed)
- Borra todas las colecciones e inserta los datos fijos y la Config por defecto.
- 200 clientes con fakerES, cada uno en una comuna aleatoria (excepto la sede).
- Pedidos de los últimos 30 días con TENDENCIA creciente para la regresión: pedidos del día i ≈ 30 + 1.2·i + ruido aleatorio(-5..5). Cada pedido tiene 1 a 5 ítems con cantidades de 1 a 4. Todos 'entregado' (históricos, sin documento Entrega).
- Además 15 pedidos 'pendiente' con fecha de hoy (llenan la cola).
- Los códigos se asignan secuencialmente (1001, 1002, ...) en orden de fechaCreacion, de modo que la lista ordenada por código sirva para la búsqueda binaria.
- Imprimir un resumen al terminar.

## Estructuras (estructuras/)
- Cola: implementada con objeto + índices cabeza/cola (encolar y desencolar O(1), SIN usar Array.shift). Métodos: encolar, desencolar, frente, estaVacia, tamano, toArray, devolverAlFrente (usada solo por deshacer; documentar que es una excepción controlada al FIFO).
- Pila: push, pop, peek, estaVacia, tamano, toArray.
- Grafo: lista de adyacencia con Map. agregarNodo, agregarArista (no dirigida), vecinos, nodos.
- dijkstra(grafo, origen): versión O(V²) con arreglo de visitados (explicar complejidad en comentarios). Devuelve { distancias, previos, operaciones }. Función aparte reconstruirCamino(previos, destino).

## Algoritmos con conteo de operaciones (algoritmos/)
Toda función devuelve { resultado, operaciones }.
- busquedaLineal(lista, codigo): cuenta comparaciones.
- busquedaBinaria(listaOrdenada, codigo): cuenta comparaciones.
- totalProductos(pedidos): suma de cantidades de todos los ítems, cuenta sumas.
- totalProductosRecursivo(pedidos, inicio, fin): DIVIDE Y VENCERÁS (partir a la mitad) para que la profundidad sea O(log n) y no desborde la pila con n grande. Cuenta llamadas y sumas. Recurrencia T(n)=2T(n/2)+O(1) → O(n). Explicarlo en comentarios.
- generador.js: genera en memoria n pedidos falsos ordenados por código (rápido, sin BD).
- benchmark(tamanos): para cada n (por defecto 10, 100, 1000, 10000 + n personalizado) ejecuta las 4 funciones. Búsquedas en PEOR caso (código inexistente) y en caso aleatorio. Devuelve por fila: n, operaciones de cada algoritmo, valor teórico (n, ⌊log2 n⌋+1, n, ~2n) y razones (ops/n, ops/log2 n) para evidenciar el patrón, más la etiqueta Big O. Incluir texto explicativo de las sumatorias: caso promedio lineal = (Σ i de 1 a n)/n = (n+1)/2.

## Análisis (analisis/)
- progresion(a1, d, limites): progresión aritmética aₙ = a₁ + (n−1)d. Para cada límite: semana en que el TÉRMINO lo alcanza (n = ⌈(L−a₁)/d⌉+1) y semana en que el ACUMULADO Sₙ = n(a₁+aₙ)/2 lo alcanza. Beneficios: 42 → 5 %, 72 → 10 %, 120 → 15 % de descuento. Devolver también la tabla de semanas hasta el último límite. Con a1=2, d=2: semanas 21, 36 y 60 por término.
- regresion(puntos, diasFuturos): mínimos cuadrados y = mx + b, x = índice de día (0 = hace 29 días, 29 = hoy). Devolver m, b, R², puntos y predicciones para hoy+2, hoy+5 y hoy+7 con su fecha.

## Combustible (servicios/combustible.js)
litros = km / rendimientoKmL; costo = litros × precioLitroCOP. Redondear a 2 decimales y a pesos.

## Integración (servicios/despacho.js) — núcleo del proyecto
Estado en memoria: cola, pila, grafo, kmAcumulados.
- inicializar(): carga el grafo desde Mongo, encola los pedidos 'pendiente' ordenados por fechaCreacion y calcula kmAcumulados como la suma de distanciaTotalKm de las Entregas.
- crearPedido(datos): asigna el siguiente código, guarda y encola.
- atender(): desencola → dijkstra(sede) → camino y distanciaIda → distanciaTotal = 2 × ida → combustible → guarda Entrega → estado 'entregado' → kmAcumulados += total → pila.push({ tipo:'ATENDER', pedidoCodigo, entregaId, km }). Devuelve un resumen completo.
- cancelar(): desencola el frente, estado 'cancelado', pila.push({ tipo:'CANCELAR', pedidoCodigo }).
- deshacer(): pop. ATENDER → borra la Entrega, estado 'pendiente', resta km, devolverAlFrente. CANCELAR → estado 'pendiente', devolverAlFrente.
- estado(): cola, pila (últimas acciones), kmAcumulados, litros y costo totales.
Nota: la pila vive en memoria; si el servidor se reinicia, el historial de deshacer se pierde (aceptable, documentarlo).

## API (prefijo /api)
GET /pedidos?estado=&limite= ; GET /pedidos/buscar/:codigo?metodo=lineal|binaria (devuelve pedido + operaciones) ; POST /pedidos
GET /despacho/estado ; POST /despacho/atender ; POST /despacho/cancelar ; POST /despacho/deshacer
GET /grafo (nodos, aristas, sede) ; GET /grafo/ruta/:destino (camino, distancia, todas las distancias, operaciones)
GET /analisis/benchmark?n=10,100,1000,10000 ; GET /analisis/progresion?a1=2&d=2&limites=42,72,120 ; GET /analisis/regresion?dias=2,5,7
GET /config ; PUT /config
Errores con status y mensaje en español (ej. 400 "La cola está vacía").

## Frontend
Layout con sidebar. Páginas:
- Inicio: tarjetas (pendientes en cola, entregas, km acumulados, litros y costo de gasolina).
- Pedidos: buscar por código comparando lineal vs binaria (mostrar operaciones de cada una), formulario para crear pedido, lista.
- Despacho: cola visual (el frente resaltado), botones Atender / Cancelar / Deshacer, pila de acciones visible, resumen del último despacho (ruta, km, litros, costo) y mini mapa con la ruta.
- Mapa: GrafoSVG con nodos, aristas con km, sede destacada; al elegir un destino se resalta el camino de Dijkstra y se muestra la tabla de distancias.
- Análisis: input de tamaños, tabla de resultados, gráfica (recharts) de operaciones vs n por algoritmo, explicación de Big O y sumatorias.
- Fidelización: formulario (a1, d, límites), tabla de semanas, gráfica, resultados de beneficios.
- Predicción: gráfica de puntos históricos + recta de regresión + puntos predichos, ecuación, R² y tabla de predicciones.
Diseño limpio, colores verde farmacia, responsive básico. Todos los textos en español.

## Scripts
backend: dev (nodemon), start, seed, test. frontend: dev, build.
README con pasos de instalación y ejecución.

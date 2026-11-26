# FarmaciaDobleA — Especificación del proyecto

## Contexto

Proyecto universitario de Programación Avanzada. Sistema de domicilios de una farmacia en Medellín. Los pedidos entran a una COLA; al atender uno, se calcula con DIJKSTRA la ruta más corta desde la sede hasta la comuna del cliente, se estima la GASOLINA de la moto y se acumula la distancia total. Una PILA permite deshacer. Además hay un módulo de análisis de complejidad (búsqueda lineal/binaria, total, recursión, conteo de operaciones, Big O), progresión aritmética (fidelización) y regresión lineal (predicción de pedidos), y un módulo de DETECCIÓN DE FRAUDE en transacciones (VENTANA DESLIZANTE por usuario, firma HMAC-SHA256 y límites por franja horaria).

El proyecto cubre 3 actividades académicas (colores y textos en frontend/src/utils/actividades.js):

- Actividad 1 — Complejidad Computacional (azul #3B82F6): Análisis, Fidelización, Predicción.
- Actividad 2 — Estructuras de Datos (verde #10B981): Despacho, Mapa, Pedidos.
- Actividad 3 — Técnicas de Resolución (naranja #F59E0B): Transacciones, Seguridad.

REGLA DE ORO: Cola, Pila, Grafo, Dijkstra, búsquedas, recursión, progresión, regresión y VentanaDeslizante se implementan A MANO, sin librerías (el HMAC usa node:crypto, que es nativo). El código debe ser claro, comentado en español y fácil de explicar en una sustentación. Priorizar simplicidad sobre abstracciones.

## Stack

- Monorepo: FarmaciaDobleA/backend y FarmaciaDobleA/frontend
- Backend: Node 20+, Express, Mongoose, ES Modules ("type": "module"), dotenv, cors, nodemon, @faker-js/faker (usar fakerES)
- Frontend: React + Vite, react-router-dom, axios, recharts. CSS propio simple (sin librerías de UI)
- Base de datos: MongoDB (local o Atlas) vía MONGO_URI en .env
- Pruebas: runner nativo de Node (node --test), sin dependencias extra

## Estructura

backend/src/
  config/db.js, config/parametros.js
  models/ Producto.js, Cliente.js, Pedido.js, Entrega.js, Nodo.js, Arista.js, Config.js, Transaccion.js, Anomalia.js
  seed/ fijos.js (productos, nodos, aristas), seed.js (genera datos con faker), seedTransacciones.js (pagos, Actividad 3)
  estructuras/ Cola.js, Pila.js, Grafo.js, dijkstra.js, VentanaDeslizante.js
  algoritmos/ busqueda.js, totales.js, recursivo.js, generador.js, benchmark.js
  analisis/ progresion.js, regresion.js
  servicios/ combustible.js, despacho.js, transacciones.js
  routes/ pedidos.routes.js, despacho.routes.js, grafo.routes.js, analisis.routes.js, config.routes.js, catalogo.routes.js, transacciones.routes.js
  utils/ errorHttp.js, fechas.js, hashTransaccion.js
  app.js, server.js
backend/test/ (un archivo .test.js por módulo de estructuras, algoritmos y analisis, más hashTransaccion.test.js y transacciones.test.js)
frontend/src/
  api/cliente.js (axios con baseURL <http://localhost:3000/api>)
  components/ Layout.jsx (sidebar por áreas), ComoFunciona.jsx, Tarjeta.jsx, GrafoSVG.jsx
  pages/ Inicio.jsx, Pedidos.jsx, Despacho.jsx, Mapa.jsx, Analisis.jsx, Fidelizacion.jsx, Prediccion.jsx, Transacciones.jsx, Seguridad.jsx
  utils/ formato.js, graficas.js (paleta de recharts), fraude.js (textos del módulo de fraude), actividades.js (las 3 actividades)

## Modelos (Mongoose)

- Producto: codigo (Number, único), nombre, categoria, precio (COP)
- Cliente: codigo (Number, único), nombre, telefono, comuna (id de Nodo)
- Pedido: codigo (Number, único, secuencial desde 1001, índice), clienteCodigo, comunaDestino (id de Nodo), items [{ productoCodigo, nombre, cantidad, precioUnitario }], total (COP), estado ('pendiente' | 'entregado' | 'cancelado'), fechaCreacion (Date)
- Entrega: pedidoCodigo, ruta [ids de Nodo], distanciaIdaKm, distanciaTotalKm (ida y vuelta = 2 × ida), litros, costoCombustible, fecha
- Nodo: id (string corto, ej "candelaria"), nombre, x, y (coordenadas para dibujar en SVG, lienzo 800x600, norte arriba, respetando aproximadamente la geografía de Medellín)
- Arista: origen, destino, km (no dirigida)
- Config (documento único): rendimientoKmL (default 35), precioLitroCOP (default 4300, valor de ejemplo ajustable), sede (default "candelaria")
- Transaccion: idTxn (Number, único), user (email), date, value (COP), ip, paymentMethod, estado ('procesada' | 'sospechosa' | 'rechazada', default 'procesada'), hash; timestamps automáticos
- Anomalia: transaccion_id (ref Transaccion), tipo ('POSIBLE_FRAUDE' | 'HASH_INVALIDO' | 'LIMITE_HORARIO'), nivel ('bajo' | 'medio' | 'alto' | 'critico'), cantidad_transacciones, ventana_segundos, usuario, estado ('abierta' | 'revisada' | 'descartada', default 'abierta'), fecha_creacion

## Datos fijos (seed/fijos.js)

Nodos (16 comunas): popular, santacruz, manrique, aranjuez, castilla, doce (Doce de Octubre), robledo, villahermosa, buenosaires, candelaria (SEDE), laureles, america, sanjavier, poblado, guayabal, belen.
Aristas (km aproximados, no dirigidas):
popular-santacruz 2.0; popular-manrique 2.5; santacruz-aranjuez 2.2; manrique-aranjuez 2.0; aranjuez-castilla 3.0; castilla-doce 2.5; castilla-robledo 3.5; doce-robledo 3.0; aranjuez-candelaria 3.0; manrique-villahermosa 3.0; villahermosa-candelaria 2.5; villahermosa-buenosaires 2.0; buenosaires-candelaria 2.0; buenosaires-poblado 4.0; candelaria-laureles 3.0; candelaria-poblado 4.5; castilla-laureles 4.0; robledo-laureles 3.5; robledo-sanjavier 4.0; laureles-america 2.0; america-sanjavier 2.5; laureles-belen 3.0; america-belen 3.0; belen-guayabal 2.5; guayabal-poblado 3.5
Productos: ~20 productos genéricos de farmacia (acetaminofén 500 mg, ibuprofeno 400 mg, loratadina, omeprazol, suero oral, vitamina C, alcohol antiséptico, gasas, tapabocas, curitas, crema antipañalitis, etc.) con precios realistas en COP.

## Seed

`npm run seed:todo` corre seed.js y luego seedTransacciones.js (datos de las 3 actividades). Cada uno borra primero SOLO sus propias colecciones; ninguno borra las del otro.

### seed.js (npm run seed) — farmacia

- Borra productos, clientes, pedidos, entregas, nodos, aristas y config, e inserta los datos fijos y la Config por defecto.
- 200 clientes con fakerES, cada uno en una comuna aleatoria (excepto la sede).
- Pedidos de los últimos 30 días con TENDENCIA creciente para la regresión: pedidos del día i ≈ 30 + 1.2·i + ruido aleatorio(-5..5). Cada pedido tiene 1 a 5 ítems con cantidades de 1 a 4. Todos 'entregado' (históricos, sin documento Entrega).
- Además 15 pedidos 'pendiente' con fecha de hoy (llenan la cola).
- Los códigos se asignan secuencialmente (1001, 1002, ...) en orden de fechaCreacion, de modo que la lista ordenada por código sirva para la búsqueda binaria.
- Imprimir un resumen al terminar.

### seedTransacciones.js (npm run seed:txn) — Actividad 3

- Borra transacciones y anomalías (incluidas las creadas a mano en pruebas).
- 500 transacciones de los últimos 7 días, 25 usuarios, montos 5.000–200.000 COP, métodos Tarjeta, Efectivo, Nequi, Daviplata. 30 sospechosas: 10 ráfagas de 3 del mismo usuario separadas 1–2 s (cada ráfaga cabe en la ventana de 3 s).
- idTxn secuencial en orden de fecha y hash HMAC correcto en todas.
- Se procesan con procesarTransaccion (las mismas reglas de la API), así las anomalías salen de las reglas reales.

## Estructuras (estructuras/)

- Cola: implementada con objeto + índices cabeza/cola (encolar y desencolar O(1), SIN usar Array.shift). Métodos: encolar, desencolar, frente, estaVacia, tamano, toArray, devolverAlFrente (usada solo por deshacer; documentar que es una excepción controlada al FIFO).
- Pila: push, pop, peek, estaVacia, tamano, toArray.
- Grafo: lista de adyacencia con Map. agregarNodo, agregarArista (no dirigida), vecinos, nodos.
- dijkstra(grafo, origen): versión O(V²) con arreglo de visitados (explicar complejidad en comentarios). Devuelve { distancias, previos, operaciones }. Función aparte reconstruirCamino(previos, destino).
- VentanaDeslizante(ventanaSegundos = 3): Map de email → arreglo ORDENADO de timestamps (ms). Métodos: agregar(user, timestamp) (inserción en orden, O(1) si llega en orden), limpiarFueraDeVentana(user, ventanaMs) (borra los que están a más de ventanaMs del más reciente; límite inclusivo), contarEnVentana(user) O(1), obtenerTransacciones(user) (copia), vaciar().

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

## Detección de fraude (Actividad 3)

- utils/hashTransaccion.js: generarHash / verificarHash. HMAC-SHA256 con HASH_SECRET sobre el mismo JSON que Python json.dumps(sort_keys=True, separators=(",",":")): TODOS los campos recibidos excepto hash (ip incluida si viene), llaves en orden alfabético (recursivo), sin espacios, date como el texto exacto recibido, no ASCII escapado como \uXXXX en minúsculas. Comparación con crypto.timingSafeEqual. Probado con los vectores del docente.
- servicios/transacciones.js:
  - aplicarReglas(txn, ventana, enFranja): función pura (sin Mongo), probada en test/transacciones.test.js.
    1. Hash no coincide → HASH_INVALIDO, nivel 'critico'.
    2. Ventana deslizante: agregar → limpiar → contar; 3+ (LIMITE_VENTANA) del mismo usuario en VENTANA_SEGUNDOS → POSIBLE_FRAUDE, nivel 'alto'.
    3. franjaHoraria: según la hora escrita en el campo date; mañana 05:00:01–12:00:00 máx 10, tarde 12:00:01–20:00:00 máx 6, noche 20:00:01–05:00:00 máx 3 (bordes inclusivos al segundo, la noche cruza la medianoche; 10/6/3 son número de transacciones); superar → LIMITE_HORARIO, nivel 'medio'. Se cuenta por usuario en la franja de ese día, en Mongo.
    Estado: 'rechazada' si hay HASH_INVALIDO, 'sospechosa' si hay otra anomalía, si no 'procesada'.
  - procesarTransaccion(datos): valida (400), idTxn repetido (409), cuenta la franja en Mongo, aplica reglas y guarda transacción + anomalías. Se ejecuta en serie (enSerie). Devuelve { transaccion, anomalia (la más grave), anomalias, estado }.
  - La ventana usa el campo date de la transacción (no la hora de llegada) y vive en memoria.
  - firmarTransaccion: SIMULA el terminal de pago para el frontend (no expone la llave al navegador).
  - estadisticas({ desde, hasta }): totales, anomalías por tipo/nivel/estado, porcentaje, usuarios afectados, valor sospechoso, por franja/hora/día, usuarios activos, métodos de pago.
- parametros.js: HASH_SECRET (default "mi_llave_privada_123", la del docente), VENTANA_SEGUNDOS (3), LIMITE_VENTANA (3), LIMITES_HORARIO (LIMITE_MANANA 10, LIMITE_TARDE 6, LIMITE_NOCHE 3).
- validarEntrada exige idTxn, user, date, value, paymentMethod y hash (400); ip es opcional. date se acepta como "AAAA-MM-DDTHH:MM:SS(.mmm)" y se toma la hora tal como está escrita (hora local; si trae zona al final, se ignora).

## API (prefijo /api)

GET /pedidos?estado=&limite= ; GET /pedidos/buscar/:codigo?metodo=lineal|binaria (devuelve pedido + operaciones) ; POST /pedidos
GET /despacho/estado ; POST /despacho/atender ; POST /despacho/cancelar ; POST /despacho/deshacer
GET /grafo (nodos, aristas, sede) ; GET /grafo/ruta/:destino (camino, distancia, todas las distancias, operaciones)
GET /analisis/benchmark?n=10,100,1000,10000 ; GET /analisis/progresion?a1=2&d=2&limites=42,72,120 ; GET /analisis/regresion?dias=2,5,7
GET /config ; PUT /config
GET /clientes ; GET /productos (catálogos para el formulario de pedidos)
POST /transacciones ; POST /transacciones/firmar ; GET /transacciones?user=&estado=&desde=&hasta=&limite= ; GET /transacciones/estadisticas?desde=&hasta=
GET /anomalias?tipo=&nivel=&user=&estado=&desde=&hasta=&limite= ; PATCH /anomalias/:id { estado }
Errores con status y mensaje en español (ej. 400 "La cola está vacía").

## Frontend

Layout con sidebar agrupado por áreas de la farmacia (sin chips ni franjas de actividad: la app debe verse como un producto). Las actividades y los requisitos solo aparecen en la Guía de presentación. Páginas:

- Inicio: mapa del proyecto con una tarjeta por actividad (enlaces a sus páginas), chips de tecnologías y nota de que las estructuras están hechas a mano. (Los indicadores de cola, km y gasolina están en Despacho.)
- Pedidos: buscar por código comparando lineal vs binaria (mostrar operaciones de cada una), formulario para crear pedido, lista.
- Despacho: cola visual (el frente resaltado), botones Atender / Cancelar / Deshacer, pila de acciones visible, resumen del último despacho (ruta, km, litros, costo) y mini mapa con la ruta.
- Mapa: GrafoSVG con nodos, aristas con km, sede destacada; al elegir un destino se resalta el camino de Dijkstra y se muestra la tabla de distancias.
- Análisis: input de tamaños, tabla de resultados, gráfica (recharts) de operaciones vs n por algoritmo, explicación de Big O y sumatorias.
- Fidelización: formulario (a1, d, límites), tabla de semanas, gráfica, resultados de beneficios.
- Predicción: gráfica de puntos históricos + recta de regresión + puntos predichos, ecuación, R² y tabla de predicciones.
- Transacciones: tarjetas por estado, formulario (user, value, paymentMethod; idTxn/date/ip/hash vía /transacciones/firmar), botones para simular ráfaga ×3 y alterar el valor tras firmar, veredicto visual, lista con filtro por usuario y estado.
- Seguridad: periodo Hoy / 7 días / 30 días, 5 tarjetas, barras de anomalías por hora, línea de evolución, torta por método de pago, tabla de anomalías con botones Revisada / Descartar / Reabrir (PATCH).
Diseño limpio, colores verde farmacia, responsive básico. Todos los textos en español.

## Scripts

backend: dev (nodemon), start, seed, seed:txn, seed:todo, txn:vaciar (borra solo transacciones y anomalías, para la generación del docente), test. frontend: dev, build, lint.
Pruebas: las de transacciones.test.js que usan Mongo trabajan sobre la base aparte "farmaciadoblea_test" (se borra al terminar) y se omiten si Mongo no responde.
README con pasos de instalación y ejecución.

## Proyecto final

Contratos, dueños de archivos y matriz de permisos en docs/CONTRATOS.md (fuente de verdad). Resumen:

- Gómez: middlewares/ (autenticar JWT, autorizar por rol), operacion/ (tokens, usuarios, catalogo, inventario, facturas, pagos), integridad/cadena.js (hash encadenado HMAC de facturas y pagos), páginas Login, operacion/*, Integridad.
- Solorzano: algoritmos/ordenamientos.js, tiempos.js, ranking.js; analisis/perfilUsuario.js (Simple Statistics); calidad/ (reglas y limpieza); ia/ (caracteristicas y clienteML); ml/ (Python: Keras + FastAPI en 127.0.0.1:8000); páginas Benchmark, Perfiles, Calidad, ModeloIA, Panel.
- frontend/src/rutas.js es la única fuente de rutas, menú y roles. Cada módulo pone sus llamadas en api/operacion.js o api/inteligencia.js.
- Pruebas nuevas: test/operacion.test.js, test/inteligencia.test.js, test/demanda.test.js y test/datosSistema.test.js (sin Mongo ni servicio de IA).
- Algoritmos sobre los datos del sistema (algoritmos/datosSistema.js, página Algoritmos): búsqueda lineal por ID de pedido/factura/transacción, suma de ventas, conteo por cliente O(n²) vs O(n) (optimización documentada, objetivo 6) y orden por fecha con merge sort por llave. Análisis experimental en docs/BENCHMARK.md.
- Demanda con Simple Statistics (analisis/demanda.js) comparada con regresion.js; aumento de datos en ml/entrenar.py (sobremuestreo + GaussianNoise, solo entrenamiento).
- Integridad: tres cadenas HMAC encadenadas (pedidos, facturas, pagos) en integridad/cadena.js; huella SHA-256 del archivo del comprobante en integridad/comprobantes.js (alterado, faltante, reutilizado). Cambiar los campos firmados obliga a volver a correr npm run seed.
- Calidad incluye el módulo categorias (normaliza, fusiona duplicadas con sus productos, revisión manual si no hay nombre) y la coherencia producto.categoria ↔ Categoria. El seed siembra 4 categorías sucias con Categoria.collection (sin trim).
- Canales: tienda (presencial), web, app, telefono, domicilio (parametros.js CANALES). El cliente compra por web o app. El modelo de IA tiene 24 características (one-hot de canal con app); si cambian, regenerar datos y reentrenar en ml/.
- Navegación: menú agrupado por áreas de la farmacia (SECCIONES en rutas.js: ventas, domicilios, analisis, seguridad, administracion; sin porcentajes ni chips de actividad, para que se vea como un producto). Lo académico (criterios, requisitos del docente, actividades) vive solo en la Guía de presentación. Layout pone arriba de cada página la barra ComoFunciona (solo personal) con los textos de utils/explicaciones.js (una entrada por ruta: criterio, resumen, pasos, complejidad, codigo, pregunta). Inicio = portada con accesos rápidos y tarjetas por área; /guia = GuiaDemo. Al agregar una página: línea en rutas.js + entrada en explicaciones.js.
- Apariencia: frontend/src/tema.css se carga después de index.css (main.jsx) y define el aspecto (Inter, degradado verde→turquesa, sombras, menú oscuro con brillo, portada de Inicio con cifras en vivo de /api/panel/resumen, login con presentación del producto). Ajustes visuales van ahí, no en index.css. Sin emojis en la interfaz: íconos de línea SVG de components/Icono.jsx (rutas.js guarda el NOMBRE del ícono); las tarjetas de indicadores no llevan ícono. Única excepción: la moto del mapa (GrafoSVG).
- Indicaciones del docente: C:\Users\Andrés\Desktop\Indicaciones_docente_proyecto_final.txt (fuera del repo).


# Guía de sustentación — FarmaciaDobleA

Este documento explica **cómo funciona el proyecto por dentro**, en lenguaje sencillo y señalando el archivo donde está cada cosa. Al final hay un guion corto para la demo, 10 preguntas probables del profesor con su respuesta y una sección sobre el módulo de detección de fraude con 5 preguntas sobre la ventana deslizante.

> Regla del proyecto: la cola, la pila, el grafo, Dijkstra, las búsquedas, la recursión, la progresión y la regresión están **programados a mano**, sin librerías.

---

## 1. La idea en una frase

Los pedidos esperan en una **cola**; al atender uno, **Dijkstra** calcula la ruta más corta desde la farmacia hasta el cliente, se calcula la **gasolina** del viaje y la acción se guarda en una **pila** para poder deshacerla.

```
 POST /pedidos ──► COLA (FIFO) ──► atender ──► Dijkstra desde la sede ──► ruta y km
                                      │                                      │
                                      │                              gasolina (litros, $)
                                      ▼                                      │
                            PILA de acciones ◄───────── se apila la acción ◄─┘
                                      │
                               deshacer (tope)
```

| Qué | Dónde |
|---|---|
| Estructuras | `backend/src/estructuras/` (`Cola.js`, `Pila.js`, `Grafo.js`, `dijkstra.js`) |
| Integración (el corazón) | `backend/src/servicios/despacho.js` |
| Gasolina | `backend/src/servicios/combustible.js` |
| Algoritmos con conteo de operaciones | `backend/src/algoritmos/` |
| Progresión y regresión | `backend/src/analisis/` |
| Datos del mapa (comunas y vías) | `backend/src/seed/fijos.js` |
| Pantalla principal de la demo | `frontend/src/pages/Despacho.jsx` |

---

## 2. Estructuras de datos

### 2.1 Cola (FIFO) — `backend/src/estructuras/Cola.js`

**Para qué:** guardar los pedidos pendientes. El primero que llega es el primero que se atiende (*First In, First Out*), como la fila de un banco.

**Cómo está hecha:** con un **objeto** y dos índices, no con un arreglo y `shift()`.

```
elementos = { 5: pedido1001, 6: pedido1002, 7: pedido1003 }
cabeza = 5  (el frente)        cola = 8  (la siguiente posición libre)
tamaño = cola − cabeza = 3
```

| Método | Qué hace | Costo |
|---|---|---|
| `encolar(x)` | guarda en `elementos[cola]` y hace `cola++` | O(1) |
| `desencolar()` | toma `elementos[cabeza]`, lo borra y hace `cabeza++` | O(1) |
| `frente()`, `tamano()`, `estaVacia()` | solo leen los índices | O(1) |
| `toArray()` | copia del frente al final (para mostrarla) | O(n) |
| `devolverAlFrente(x)` | hace `cabeza--` y guarda ahí | O(1) |

**¿Por qué no `Array.shift()`?** Porque `shift()` saca el primer elemento y **corre todos los demás una posición**: con n pedidos cuesta O(n). Con los índices solo se mueve un número.

**`devolverAlFrente` es una excepción controlada al FIFO.** Una cola normal no deja meter elementos por delante. Solo la usa `despacho.js`, en dos casos: en "deshacer", para que un pedido atendido o cancelado por error recupere el primer lugar que tenía y no se vaya al final; y cuando atender o cancelar fallan al guardar en MongoDB, para que el pedido que ya se había sacado vuelva a su lugar. Los índices pueden quedar negativos (`cabeza = -1`), pero como `elementos` es un objeto no hay problema.

### 2.2 Pila (LIFO) — `backend/src/estructuras/Pila.js`

**Para qué:** el historial de acciones del despacho. "Deshacer" siempre revierte la **última** acción (*Last In, First Out*), como una pila de platos.

Está hecha igual: un objeto y un contador `tope`.

| Método | Costo |
|---|---|
| `push(x)`: guarda en `elementos[tope]` y hace `tope++` | O(1) |
| `pop()`: hace `tope--`, devuelve y borra ese elemento | O(1) |
| `peek()`, `tamano()`, `estaVacia()` | O(1) |
| `toArray()`: devuelve del tope a la base, lo más reciente primero | O(n) |

Cada acción que se apila tiene esta forma:

```js
{ tipo: "ATENDER", pedidoCodigo: 2400, entregaId, km: 6, litros: 0.17, costo: 737, pedido, fecha }
{ tipo: "CANCELAR", pedidoCodigo: 2401, pedido, fecha }
```

Se guarda una copia del `pedido` para poder devolverlo a la cola al deshacer.

### 2.3 Grafo — `backend/src/estructuras/Grafo.js`

**Para qué:** representar el mapa. Cada **comuna** es un nodo (16 en total) y cada **vía** entre dos comunas es una arista con peso en **km** (25 en total, definidas en `backend/src/seed/fijos.js`).

- **No dirigido:** si hay vía de A a B, también la hay de B a A. `agregarArista` la registra en ambos sentidos.
- **Ponderado:** cada arista tiene su distancia en km.
- **Lista de adyacencia con `Map`:** a cada comuna le corresponde la lista de sus vecinas.

```
"candelaria" → [ {aranjuez, 3}, {villahermosa, 2.5}, {buenosaires, 2}, {laureles, 3}, {poblado, 4.5} ]
```

**¿Por qué lista y no matriz de adyacencia?** Una matriz 16×16 tendría 256 casillas, casi todas vacías, porque cada comuna solo conecta con 2 a 5 vecinas. La lista ocupa O(V + E) y la matriz O(V²).

---

## 3. Dijkstra paso a paso — `backend/src/estructuras/dijkstra.js`

**Objetivo:** la distancia más corta desde la sede (**La Candelaria**) hasta **todas** las comunas.

**Idea:** se mantiene la mejor distancia conocida a cada comuna. En cada paso:

1. **Elegir** la comuna **no visitada** con menor distancia y marcarla como visitada. Su distancia ya es definitiva: como no hay distancias negativas, ningún otro camino puede mejorarla.
2. **Relajar** sus vecinas: si llegar a una vecina pasando por la comuna actual es más corto que lo que se tenía, se actualiza su distancia y se guarda de dónde se vino (`previos`).

Al inicio, todas las distancias son ∞, salvo la de la sede, que es 0.

### Traza real sobre nuestro grafo (salida del programa)

| Paso | Se fija | Distancia | Distancias que mejoran |
|---|---|---|---|
| 1 | candelaria | 0 | aranjuez ∞→3; villahermosa ∞→2,5; buenosaires ∞→2; laureles ∞→3; poblado ∞→4,5 |
| 2 | buenosaires | 2 | — (villahermosa por aquí sería 4 > 2,5; poblado sería 6 > 4,5) |
| 3 | villahermosa | 2,5 | manrique ∞→5,5 |
| 4 | aranjuez | 3 | santacruz ∞→5,2; **manrique 5,5→5**; castilla ∞→6 |
| 5 | laureles | 3 | robledo ∞→6,5; america ∞→5; belen ∞→6 |
| 6 | poblado | 4,5 | guayabal ∞→8 |
| 7 | manrique | 5 | popular ∞→7,5 |
| 8 | america | 5 | sanjavier ∞→7,5 |
| 9 | santacruz | 5,2 | **popular 7,5→7,2** |
| 10 | castilla | 6 | doce ∞→8,5 |
| 11 | belen | 6 | — |
| 12 | robledo | 6,5 | — |
| 13 | popular | 7,2 | — |
| 14 | sanjavier | 7,5 | — |
| 15 | guayabal | 8 | — |
| 16 | doce | 8,5 | — |

Los pasos 4 y 9 muestran lo esencial de Dijkstra: **una distancia provisional puede mejorar**. Popular primero valía 7,5 (por Manrique) y luego bajó a 7,2 (por Santa Cruz). En el paso 2, Aranjuez y Laureles también estaban a 3 km, pero Buenos Aires (2 km) salió primero porque era la menor. Cuando hay empate se elige la comuna que aparece primero en la lista de nodos.

### Reconstruir el camino — `reconstruirCamino(previos, destino)`

Se sigue `previos` hacia atrás desde el destino hasta la sede y luego se invierte la lista:

```
popular → santacruz → aranjuez → candelaria (su previo es null)
invertido: candelaria → aranjuez → santacruz → popular = 3 + 2,2 + 2 = 7,2 km
```

### Complejidad

- El ciclo principal se repite V veces, y en cada vuelta busca el mínimo recorriendo los V nodos: **V² = 16² = 256** comparaciones.
- La relajación revisa cada arista en ambos sentidos: **2E = 50**.
- **Total: 256 + 50 = 306 operaciones.** Es exactamente el número que muestra la app. Por eso es **O(V²)**.
- Con un montículo (heap) bajaría a O((V + E) log V), pero con 16 comunas el arreglo es más simple y suficiente.

**Detalle:** las distancias se redondean a 2 decimales en cada suma, porque en JavaScript `3 + 2.2 = 5.200000000000001`.

**Cómo sabemos que está bien:** `backend/test/dijkstra.test.js` compara las 16 distancias con **Bellman-Ford**, otro algoritmo que no comparte código, y verifica que cada tramo del camino sea una vía real y que los tramos sumen la distancia.

---

## 4. Conteo de operaciones y Big O — `backend/src/algoritmos/`

Cada función devuelve `{ resultado, operaciones }`. El benchmark (`benchmark.js`) genera n pedidos **en memoria** (`generador.js`), ejecuta las 4 funciones y compara las operaciones con el valor teórico. En la app está en la página **Análisis**.

**Números reales de una ejecución:**

| n | Lineal (peor) | Binaria (peor) | Total iterativo | Recursivo (llamadas) | Profundidad |
|---|---|---|---|---|---|
| 10 | 10 | 4 | 10 | 19 | 5 |
| 100 | 100 | 7 | 100 | 199 | 8 |
| 1.000 | 1.000 | 10 | 1.000 | 1.999 | 11 |
| 10.000 | 10.000 | 14 | 10.000 | 19.999 | 15 |

### 4.1 Búsqueda lineal — `busqueda.js`, `busquedaLineal` → **O(n)**

Revisa los pedidos uno por uno; cada revisión es **una comparación**.

- **Peor caso** (el código no existe): n comparaciones. Si n se multiplica por 10, las comparaciones también: crecen **en proporción a n**.
- **Caso promedio:** si el pedido puede estar en cualquier posición i con la misma probabilidad, encontrarlo cuesta i comparaciones. El promedio es

```
(1 + 2 + 3 + … + n) / n  =  (Σ i, de i=1 a n) / n  =  [n(n+1)/2] / n  =  (n + 1) / 2
```

Con n = 10.000 son 5.000,5 comparaciones en promedio. Como (n+1)/2 = ½n + ½ y en Big O se ignoran las constantes, **sigue siendo O(n)**.

### 4.2 Búsqueda binaria — `busqueda.js`, `busquedaBinaria` → **O(log n)**

**Requiere la lista ordenada** por código. Mira el elemento del medio: si es el buscado, termina; si no, descarta la mitad donde no puede estar.

```
n → n/2 → n/4 → … → 1      después de k pasos quedan n/2ᵏ;  n/2ᵏ = 1  ⟹  k = log₂ n
```

Hace como máximo **⌊log₂ n⌋ + 1** comparaciones: 4, 7, 10 y 14 en la tabla. Multiplicar n por 10 solo suma unas 3,3 comparaciones (log₂ 10 ≈ 3,32). Con 10.000 pedidos hace 14 comparaciones contra 10.000 de la lineal: **714 veces menos**.

Por eso el seed numera los pedidos 1001, 1002, … **en orden de llegada**: así la lista ordenada por código está lista para la búsqueda binaria.

### 4.3 Total de productos iterativo — `totales.js` → **O(n)**

Suma las cantidades de los ítems de cada pedido. Se cuenta **una operación por pedido**, porque cada pedido tiene como máximo 5 ítems, que es una constante. Total: Σ 1 (de 1 a n) = **n**.

### 4.4 Total de productos recursivo — `recursivo.js` → **O(n)**

**Divide y vencerás:** se parte la lista a la mitad, se suma cada mitad de forma recursiva y se combinan los dos resultados.

- **Caso base:** un solo pedido devuelve sus unidades.
- **Recurrencia:** T(n) = 2·T(n/2) + O(1).
- El árbol de llamadas tiene n hojas y n − 1 nodos internos: 1 + 2 + 4 + … + n ≈ **2n − 1 llamadas**. Por ejemplo, con 10.000 pedidos son 19.999. Es O(n), porque el 2 es una constante.
- **La profundidad es ⌈log₂ n⌉ + 1** (15 con n = 10.000).

**¿Por qué no recursión de uno en uno** (`f(i) = pedido[i] + f(i+1)`)? Porque haría n llamadas **anidadas**, y con 10.000 JavaScript lanza `Maximum call stack size exceeded`. Dividiendo a la mitad, la pila solo crece log₂ n. La prueba `totales.test.js` lo comprueba con 200.000 pedidos.

---

## 5. Progresión aritmética (fidelización) — `backend/src/analisis/progresion.js`

**Enunciado:** un cliente pide 2 productos la primera semana, 4 la segunda, 6 la tercera… ¿Cuándo llega a pedir 42, 72 y 120 productos para darle un descuento?

Es una progresión aritmética con a₁ = 2 y d = 2:

```
Término n:   aₙ = a₁ + (n − 1)·d
Despeje:     aₙ ≥ L  ⟹  n = ⌈(L − a₁) / d⌉ + 1
Acumulado:   Sₙ = n·(a₁ + aₙ) / 2
```

| Límite | Cálculo | Semana | ≈ Meses | Descuento |
|---|---|---|---|---|
| 42 | (42 − 2)/2 + 1 | **21** | 4,8 | 5 % |
| 72 | (72 − 2)/2 + 1 | **36** | 8,3 | 10 % |
| 120 | (120 − 2)/2 + 1 | **60** | 13,8 | 15 % |

- **Redondeo hacia arriba (⌈ ⌉):** si el límite no cae exacto en un término (por ejemplo 43), se toma la primera semana que lo **supera**.
- **Complejidad O(1):** la fórmula da la semana directamente, sin recorrer las anteriores.
- **Si se midiera por acumulado** (`semanaPorAcumulado`, que resuelve la ecuación cuadrática Sₙ ≥ L), los límites se alcanzarían en las semanas **6, 8 y 11**. Eso regalaría descuentos casi de inmediato. Por eso la conclusión de la app recomienda medir por pedido semanal.

---

## 6. Regresión lineal (predicción) — `backend/src/analisis/regresion.js`

**Enunciado:** predecir cuántos pedidos habrá dentro de 2, 5 y 7 días.

**Datos:** la ruta `GET /analisis/regresion` (`backend/src/routes/analisis.routes.js`) cuenta los pedidos creados cada día de los últimos 30 días. Día x = 0 es hace 29 días y x = 29 es hoy.

**Mínimos cuadrados:** se busca la recta y = m·x + b que hace más pequeña la suma de los errores al cuadrado Σ(yᵢ − ŷᵢ)².

```
m = (n·Σxy − Σx·Σy) / (n·Σx² − (Σx)²)
b = (Σy − m·Σx) / n
R² = 1 − SSres / SStot
```

**Ejemplo de una ejecución:** y = 1,11x + 31,42, con R² = 0,915.
- **m = 1,11:** cada día llegan en promedio 1,11 pedidos más que el día anterior. El seed genera cerca de 30 + 1,2·día con ruido aleatorio, así que el resultado es coherente.
- **b = 31,42:** los pedidos estimados para el primer día (x = 0).
- **R² = 91,5 %:** esa parte de la variación la explica la tendencia; el resto es ruido.
- **Predicción a 7 días:** x = 29 + 7 = 36, así que y = 1,11·36 + 31,42 ≈ **71 pedidos**.

Complejidad: **O(n)**, porque se recorren los puntos dos veces (una para las sumatorias y otra para R²).

**Limitación:** supone que la tendencia se mantiene. Es más confiable a pocos días que a muchos.

---

## 7. Integración: atender, cancelar y deshacer — `backend/src/servicios/despacho.js`

El servicio mantiene **en memoria**: `cola`, `pila`, `grafo` y los acumulados (km, litros, costo, entregas).

### 7.1 Al arrancar el servidor: `inicializar()`

1. Construye el **grafo** leyendo los nodos y aristas de MongoDB.
2. **Encola** los pedidos con estado `pendiente`, del más antiguo al más reciente.
3. Recalcula los **acumulados** sumando las `Entrega` guardadas.

### 7.2 `atender()`

```
1. cola vacía → error 400 "La cola está vacía"
2. pedido = cola.desencolar()                       ← FIFO, O(1)
3. dijkstra(grafo, sede) → distancias y previos    ← O(V²)
4. ruta = reconstruirCamino(previos, comunaDestino)
5. distanciaTotal = 2 × distanciaIda               ← ida y vuelta
6. { litros, costo } = calcularCombustible(...)    ← combustible.js
7. guardar Entrega en MongoDB; pedido → 'entregado'
8. kmAcumulados += distanciaTotal (también litros y costo)
9. pila.push({ tipo: 'ATENDER', pedidoCodigo, entregaId, km, ... })
```

**Ejemplo real:** pedido #2400 hacia Laureles-Estadio.
- Ruta: La Candelaria → Laureles-Estadio = 3 km de ida.
- Ida y vuelta: **6 km**.
- Gasolina: 6 ÷ 35 km/L = **0,17 L**.
- Costo: 0,1714… L × $4.300 = **$737**.

Si algo falla a mitad de camino (por ejemplo, la base de datos), el pedido **vuelve al frente** con `devolverAlFrente` y no se pierde.

### 7.3 `cancelar()`

Desencola el frente, marca el pedido como `cancelado` y apila `{ tipo: 'CANCELAR' }`. **No suma kilómetros.**

### 7.4 `deshacer()`

Saca el **tope** de la pila (LIFO) y lo revierte:

| Acción deshecha | Qué se revierte |
|---|---|
| `ATENDER` | Se borra la `Entrega`, el pedido vuelve a `pendiente`, se **restan** los km, litros y costo, y el pedido vuelve al **frente** de la cola |
| `CANCELAR` | El pedido vuelve a `pendiente` y al **frente** de la cola |

**Flujo probado con requests reales:**

| Paso | Cola (frente) | Pila (tope primero) | Km |
|---|---|---|---|
| estado | 2400, 2401, … (15) | vacía | 0 |
| atender | 2401, 2402, … (14) | ATENDER 2400 | 6 |
| atender | 2402, … (13) | ATENDER 2401, ATENDER 2400 | 16 |
| deshacer | **2401**, 2402, … (14) | ATENDER 2400 | 6 |
| cancelar | 2402, … (13) | CANCELAR 2401, ATENDER 2400 | 6 |
| deshacer | **2401**, 2402, … (14) | ATENDER 2400 | 6 |

### 7.5 Detalles de diseño

- **Ejecución en serie (`enSerie`):** atender, cancelar, deshacer y crear esperan a MongoDB. Si llegaran dos clics a la vez podrían mezclarse, así que las operaciones se encadenan en una promesa para que cada una empiece cuando termina la anterior.
- **La pila vive en memoria:** si el servidor se reinicia, la cola y los km se reconstruyen desde MongoDB, pero el historial de "deshacer" se pierde. Es una limitación aceptada y documentada.
- **En el frontend** (`frontend/src/pages/Despacho.jsx`), el pedido sale animado de la cola, la ruta se dibuja en el mapa (`GrafoSVG.jsx`) con una moto que la recorre, y la pila crece o se reduce en vivo.

---

## 8. Guion sugerido para la demo (5 minutos)

1. **Inicio:** explicar los 4 pasos (cola → Dijkstra → gasolina → pila).
2. **Despacho:** pulsar *Atender* 2 o 3 veces y mostrar el pedido saliendo por el frente, la ruta en el mapa, los km, litros y costo, y la pila creciendo.
3. *Deshacer:* el pedido vuelve **al frente** y los km bajan. Luego *Cancelar* y *Deshacer*.
4. **Mapa:** elegir Popular y mostrar que la ruta es Candelaria → Aranjuez → Santa Cruz → Popular (7,2 km) y que Dijkstra hizo 306 operaciones.
5. **Pedidos:** buscar el código 2000 y comparar lineal (1.000 comparaciones) contra binaria (unas 10).
6. **Análisis:** ejecutar el benchmark, cambiar a escala logarítmica y leer la explicación con la sumatoria.
7. **Fidelización y Predicción:** semanas 21, 36 y 60; recta de regresión y predicción a 7 días.
8. **Seguridad (fraude):** en *Transacciones* pulsar *Simular ráfaga ×3* (la tercera sale como POSIBLE_FRAUDE) y enviar una con *Simular alteración* (HASH_INVALIDO); luego ver el tablero de *Seguridad*.
9. Terminal: `npm test` → 143 pruebas pasan.

---

## 9. Preguntas probables del profesor

**1. ¿Por qué la cola no usa `Array.shift()`?**
Porque `shift()` corre todos los elementos una posición y cuesta O(n). Nuestra cola usa un objeto con dos índices (`cabeza` y `cola`): desencolar es solo `cabeza++`, O(1). Está en `Cola.js`.

**2. `devolverAlFrente` rompe el FIFO, ¿no?**
Sí, a propósito y de forma controlada. Solo la llama `despacho.js`, en dos casos: en "deshacer", porque un pedido atendido o cancelado por error debe recuperar el primer lugar que ya tenía y no ponerse al final; y cuando atender o cancelar fallan al guardar en la base de datos, para que el pedido no pierda su turno. Está documentado en `Cola.js`.

**3. ¿Por qué Dijkstra es correcto? ¿Qué pasaría con distancias negativas?**
Cuando se fija la comuna no visitada más cercana, su distancia ya no puede mejorar: cualquier otro camino pasaría por comunas que están igual o más lejos, y como las distancias son positivas, solo sumarían. Con pesos negativos esa garantía se rompe y habría que usar Bellman-Ford. Las distancias en km nunca son negativas. En las pruebas comparamos Dijkstra contra Bellman-Ford y dan lo mismo.

**4. ¿Cuál es la complejidad de Dijkstra y por qué no usaron un heap?**
O(V²): V vueltas y en cada una se busca el mínimo entre V nodos, más 2E relajaciones. Con V = 16 y E = 25 son exactamente 256 + 50 = 306 operaciones, lo que muestra la app. Con un heap sería O((V + E) log V), que solo vale la pena con mapas grandes. Aquí el arreglo es más simple de explicar y más que suficiente.

**5. ¿Por qué la búsqueda binaria es O(log n) y qué necesita?**
Cada comparación descarta la mitad: n, n/2, n/4… hasta 1, es decir, log₂ n pasos (máximo ⌊log₂ n⌋ + 1). Necesita la lista **ordenada** por código. Por eso los códigos se asignan en orden de llegada (1001, 1002, …) y la API trae los pedidos con `sort({ codigo: 1 })`.

**6. Si la búsqueda lineal en promedio hace (n+1)/2, ¿por qué no es O(n/2)?**
Porque Big O describe **cómo crece** el costo, no el número exacto. (n+1)/2 = ½n + ½: si n se duplica, el costo se duplica. Las constantes (½ y +½) se descartan, así que es O(n), igual que el peor caso.

**7. ¿Por qué la recursión divide a la mitad y no avanza de uno en uno?**
Una recursión de uno en uno hace n llamadas anidadas y con n = 10.000 desborda la pila de JavaScript ("Maximum call stack size exceeded"). Dividiendo a la mitad, la profundidad es solo ⌈log₂ n⌉ + 1 (15 para 10.000). El total de llamadas sigue siendo 2n − 1, o sea O(n), según la recurrencia T(n) = 2T(n/2) + O(1).

**8. ¿Qué representa el R² y qué tan confiable es la predicción?**
R² mide qué parte de la variación de los pedidos explica la recta: con 0,915, el 91,5 % se debe a la tendencia y el resto a la variación diaria. La predicción supone que la tendencia sigue igual, así que es más confiable a 2 días que a 7, y no sirve para eventos especiales como una epidemia o un festivo.

**9. ¿Qué pasa si el servidor se reinicia a mitad de la demo?**
La cola se reconstruye con los pedidos `pendiente` de MongoDB y los km se recalculan sumando las `Entrega` guardadas (`inicializar()` en `despacho.js`). Lo único que se pierde es la pila de "deshacer", que vive en memoria. Es una limitación aceptada: para conservarla habría que guardar cada acción en MongoDB.

**10. ¿Por qué la gasolina se calcula con ida y vuelta, y de dónde salen los valores?**
Porque la moto sale de la sede y debe regresar: distancia total = 2 × distancia de ida. Litros = km ÷ rendimiento (35 km/L por defecto, un valor típico de moto de reparto) y costo = litros × precio del litro ($4.300 de ejemplo). Ambos valores están en el documento `Config` y se cambian con `PUT /api/config` sin tocar el código (`combustible.js`, `config.routes.js`).

---

## 10. Módulo de detección de fraude: la ventana deslizante

Cada pago que llega a `POST /api/transacciones` pasa por `aplicarReglas` (`backend/src/servicios/transacciones.js`): primero se verifica la firma HMAC (`utils/hashTransaccion.js`), luego la **ventana deslizante** del usuario y por último el límite de su franja horaria.

La ventana (`backend/src/estructuras/VentanaDeslizante.js`) es un `Map` de email → lista ordenada de timestamps. Con cada pago se hacen tres pasos:

| Paso | Método | Qué hace | Costo |
|---|---|---|---|
| 1 | `agregar(user, t)` | Mete el timestamp en su lugar (casi siempre al final) | O(1) normalmente |
| 2 | `limpiarFueraDeVentana(user)` | Borra del inicio los que están a más de 3 s del más reciente | O(k) |
| 3 | `contarEnVentana(user)` | Tamaño de la lista; si es ≥ 3 → `POSIBLE_FRAUDE` | O(1) |

Ejemplo con los pagos de Ana a los 0, 1, 2, 5 y 6 segundos (prueba "flujo agregar → limpiar → contar"):

| Pago | Lista después de limpiar | Cuenta | Resultado |
|---|---|---|---|
| 0 s | [0] | 1 | normal |
| 1 s | [0, 1] | 2 | normal |
| 2 s | [0, 1, 2] | 3 | **POSIBLE_FRAUDE** |
| 5 s | [2, 5] | 2 | normal (salieron 0 y 1) |
| 6 s | [5, 6] | 2 | normal (salió 2) |

### Preguntas probables sobre la ventana deslizante

**1. ¿Por qué una ventana deslizante y no contar por bloques fijos de 3 segundos?**
Con bloques fijos (0–3 s, 3–6 s, …) una ráfaga que cae en el borde se parte en dos y no se detecta: pagos a los 2, 3 y 4 s quedan 1 en el primer bloque y 2 en el segundo, aunque los tres ocurrieron en solo 2 segundos. La ventana deslizante siempre mira **los 3 segundos anteriores al pago actual**, sin importar dónde caigan los bordes del reloj, así que esa ráfaga sí se marca.

**2. ¿Cuál es la complejidad y por qué es eficiente?**
Buscar al usuario en el `Map` es O(1) en promedio. Agregar es O(1) cuando los pagos llegan en orden (el nuevo va al final) y limpiar es O(k), donde k es la cantidad de pagos del usuario **dentro de la ventana**: como la ventana dura 3 segundos, k es muy pequeño y en la práctica cada pago cuesta tiempo constante. La memoria es O(U + k) por usuario activo, porque lo viejo se borra. La alternativa, consultar en MongoDB los pagos de los últimos 3 segundos, necesitaría un viaje a la base de datos por cada pago.

**3. ¿Por qué un `Map` con una lista por usuario? ¿No sirve un solo arreglo?**
Con un solo arreglo habría que recorrer los pagos de todos los usuarios para contar los de uno, lo que cuesta O(n). Con el `Map`, cada usuario tiene su propia lista y solo se mira la suya. Por eso 3 pagos de usuarios **distintos** en el mismo segundo no generan anomalía, y hay una prueba que lo verifica. Cada lista se usa como una **cola**: los pagos nuevos entran por el final y los viejos salen por el inicio, en orden FIFO. Se usa un arreglo ordenado en vez de nuestra `Cola.js` porque, si llega un pago atrasado, hay que insertarlo en medio para mantener el orden.

**4. ¿Qué pasa si el servidor se reinicia o si hubiera varios servidores?**
La ventana vive en memoria, como la pila del despacho: al reiniciar empieza vacía. El impacto es mínimo, porque solo guarda los últimos 3 segundos; en el peor caso se escapa una ráfaga que estaba justo en curso. El límite horario no se ve afectado porque se cuenta en MongoDB. Con varios servidores, cada uno tendría su propia ventana y una ráfaga repartida entre ellos no se vería. La solución sería un almacén compartido (por ejemplo Redis) o enviar siempre al mismo usuario al mismo servidor. Dentro de un servidor, las transacciones se procesan en serie (`enSerie`) para que dos pagos simultáneos no cuenten la ventana al mismo tiempo.

**5. ¿Qué hora se usa para la ventana y por qué la tercera transacción es la marcada?**
Se usa la **fecha de la transacción** (`date`), no la hora a la que llega a la API. Así el resultado no depende de la latencia de la red y el seed puede reprocesar pagos pasados con el mismo resultado. La fecha va dentro de la firma HMAC: si alguien la cambia para esquivar la ventana, el hash deja de coincidir y la transacción se rechaza como `HASH_INVALIDO`. La regla dice "3 o más en la ventana", así que el primer y el segundo pago todavía son legítimos y la anomalía nace con el **tercero**, el que completa la ráfaga. Un cuarto pago dentro de la ventana también se marca, con `cantidad_transacciones = 4`. El límite es inclusivo: un pago que está exactamente a 3 s (3000 ms) del más reciente todavía cuenta.

---

## 11. Proyecto final

Antes de la demo: tres terminales (backend, frontend y `python servicio.py` en `ml/`) o `iniciar.bat`, `npm run seed:todo` y entrar como `admin@farmaciadoblea.co`.

**En la app:** la página **Guía de presentación** (en Administración) tiene este recorrido, la tabla de requisitos del docente paso a paso (qué hacer y qué decir) y en cada página la barra **«¿Cómo funciona?»** resume el proceso, la complejidad, el archivo del código y la pregunta probable. Si se deja abierta, sigue abierta al cambiar de página.

### 11.1 Gómez — operación, integridad y base de datos

| Tema | Dónde | Qué explicar |
|---|---|---|
| Login JWT | `operacion/tokens.js`, `middlewares/autenticar.js` | El token es `cabecera.payload.firma`; la firma es HMAC-SHA256 con `JWT_SECRET` (la misma idea que la firma de las transacciones). Si alguien cambia `rol: "admin"` en el payload, la firma no cuadra → 401. Se fija `algorithms: ["HS256"]` para rechazar `alg: none`. En cada petición se vuelve a leer el usuario: desactivarlo corta su acceso aunque el token no haya vencido. |
| Contraseñas | `operacion/usuarios.js` | bcrypt con costo 10 (2¹⁰ rondas): lento a propósito. Si el correo no existe se compara igual contra un hash señuelo, para que el tiempo de respuesta no revele qué correos existen. |
| Permisos | `middlewares/autorizar.js`, `app.js` | `autorizar("admin","empleado")` responde 403. El backend manda: ocultar el menú es solo comodidad. |
| Inventario | `operacion/inventario.js` | `updateOne({ codigo, stock: { $gte: cantidad } }, { $inc: { stock: -cantidad } })`: MongoDB revisa y resta en una operación atómica, así dos pedidos simultáneos no dejan stock negativo. Si un ítem no alcanza, se devuelven los ya descontados (todo o nada). |
| Consecutivos | `models/Contador.js` | `findOneAndUpdate` + `$inc` es atómico: dos facturas a la vez nunca reciben el mismo número. |
| Hash encadenado | `integridad/cadena.js` | Cada factura firma sus datos **y** el hash de la anterior. Alterar un total rompe su hash; borrar una factura rompe el `hashAnterior` de la siguiente. Verificar es un recorrido O(n). Anular no rompe la cadena porque los campos de anulación no se firman. Son **tres cadenas**: pedidos, facturas y pagos. Del pedido se firman los ítems, el canal, el cliente y la fecha; **no** el estado (cambia en el despacho) ni el total y la comuna (Calidad los corrige; el total igual queda protegido porque sale de los ítems firmados). |
| Comprobantes | `integridad/comprobantes.js` | Al pagar se guarda el **SHA-256 del archivo** (huella: cambia por completo con un byte) y se firma en la cadena de pagos. Verificar detecta el archivo **alterado** después del pago, el **faltante** y el **reutilizado** (misma huella en dos pagos = posible comprobante falso). Un `Map` huella → pagos lo hace en O(n). |

**Demo (3 min):** entrar como cliente1 → hacer un pedido web → como empleado1 facturarlo y registrar el pago con un comprobante → la transacción aparece en *Transacciones*. Como admin, *Integridad* → "Verificar todo" (válida); alterar una factura o un pedido en `mongosh` (por ejemplo `db.pedidos.updateOne({ codigo: 1500 }, { $inc: { "items.0.cantidad": 10 } })`) y verificar otra vez (muestra el número roto). Reemplazar el archivo de un comprobante en `backend/uploads/comprobantes/` lo marca como alterado.

### 11.2 Solorzano — algoritmos, IA y limpieza

| Tema | Dónde | Qué explicar |
|---|---|---|
| Ordenamientos | `algoritmos/ordenamientos.js` | Burbuja e inserción O(n²): doblar n cuadruplica el trabajo (lo prueba `inteligencia.test.js`). Merge sort O(n log n) de abajo hacia arriba (sin recursión). Quick sort con mediana de tres y pila explícita: no cae en O(n²) con listas ordenadas. Conteo O(n + k): no compara. |
| Tiempos | `algoritmos/tiempos.js` | Mediana de 5 corridas sobre la **misma** lista; los O(n²) se omiten para n > 10.000 (con 20.000 burbuja tarda ~8 s y bloquea el servidor). Gráfica **log-log**: si T(n) = c·nᵏ, la pendiente es k (≈ 2 para O(n²), ≈ 1,1 para O(n log n)). Tablas y pendientes medidas en `docs/BENCHMARK.md`. |
| Datos del sistema | `algoritmos/datosSistema.js` (página *Algoritmos*) | Sobre los documentos reales: búsqueda **lineal por ID** de pedido, factura o transacción O(n); **suma de ventas** O(n) (solo facturas vigentes); **conteo por cliente**; **orden por fecha** con merge sort por llave (estable, O(n log n); hace menos comparaciones que n·log₂ n porque los pedidos vienen casi ordenados). |
| Optimización (objetivo 6) | `conteoPorClienteCuadratico` → `conteoPorClienteLineal` | Antes: para cada pedido se recorre toda la lista → n² comparaciones. Después: un `Map` cliente → cantidad, O(1) por consulta → n operaciones. Con n = 10.000: ~701 ms y 10⁸ operaciones contra ~0,6 ms y 10⁴ (más de 1.000×), con el mismo resultado. |
| Ranking | `algoritmos/ranking.js` | Conteo en un `Map` O(m) y top-k con un montículo de mínimos O(p log k): la raíz es el peor del top; un producto nuevo solo entra si le gana. |
| Perfiles | `analisis/perfilUsuario.js` | Simple Statistics: media, desviación muestral, cuartiles. IQR = Q3 − Q1; atípico si sale de [Q1 − 1,5·IQR, Q3 + 1,5·IQR] **de ese usuario**. Score 0–100 con cuatro señales saturadas. |
| Calidad | `calidad/reglas.js`, `calidad/limpieza.js` | Cinco tipos de problema. Corregible (espacios, mayúsculas, "debito" → "Débito", teléfono con guiones) vs. rechazado (teléfono de 5 dígitos, comuna inexistente, monto 0): lo segundo necesita a una persona. Un duplicado solo se borra si nadie lo referencia. **Categorías:** el nombre se normaliza ("  vitaminas y   SUPLEMENTOS " → "Vitaminas y suplementos"); una duplicada escrita distinto ("ANTIALERGICOS") se **fusiona** con la original (sus productos pasan a ella) y se borra; y se revisa que el texto de categoría de cada producto sea el de su categoría. |
| Modelo de IA | `ml/`, `ia/clienteML.js`, `ia/caracteristicas.js` | Las características se calculan con el historial **anterior** del usuario (búsqueda binaria sobre sus fechas). La red: Normalization → GaussianNoise → 32 → 16 → 1 (sigmoide = probabilidad). **Aumento de datos** solo en entrenamiento: cada fraude se repite 3 veces y la capa GaussianNoise (σ = 0,1, activa solo al entrenar) las vuelve distintas en cada época; `class_weight` equilibra el resto (solo ~8 % son fraude). El umbral se elige maximizando F1 en validación y las métricas se reportan en prueba (datos nunca vistos). |

**Demo (3 min):** *Benchmark* → medir 1.000, 5.000, 10.000 y 100.000 en escala log-log. *Algoritmos* → buscar la factura 700 (700 comparaciones) y una inexistente (peor caso), y "Medir" la optimización (antes vs. después). *Perfiles* → alerta de empleado2 (anula ~10 %) y un monto atípico con su diagrama de caja. *Calidad* → limpiar y ver cómo bajan los corregibles. *Modelo IA* → matriz de confusión, "Clasificar pendientes" y clasificar la transacción 510 (valor 250 millones).

**Experimento del aumento de datos** (misma semilla, mismos 3.000 ejemplos de prueba; `ml/entrenar.py`):

| Configuración | Precisión | Recall | F1 | Falsas alarmas (FP) | Fraudes no detectados (FN) |
|---|---|---|---|---|---|
| Sin aumento | 0,929 | 0,835 | 0,880 | 15 | 39 |
| Solo ruido gaussiano (σ = 0,1) | 0,910 | 0,852 | 0,880 | 20 | 35 |
| **Sobremuestreo ×3 + ruido (el modelo final)** | 0,878 | **0,911** | **0,894** | 30 | **21** |

(24 características de entrada, con el canal `app`; accuracy del modelo final 0,983, umbral 0,86.)

Lectura: el aumento sube el F1 de 0,880 a 0,894 y, sobre todo, el **recall de 0,835 a 0,911**: se escapan **18 fraudes menos** (39 → 21) a cambio de 15 falsas alarmas más. En fraude eso conviene, porque un fraude no detectado cuesta más que una alarma que un empleado revisa y descarta. Ojo: el efecto depende de los datos. Con un conjunto generado antes (sin el canal `app`) el F1 quedó igual y el aumento movió el equilibrio al revés (menos falsas alarmas, más fraudes sin detectar), así que la conclusión honesta es que el aumento ayuda a la clase minoritaria pero hay que medirlo siempre. El sobremuestreo se aplica **solo al entrenamiento** (si se hiciera antes de dividir, copias de un mismo fraude caerían en prueba y las métricas saldrían infladas: fuga de datos). La capa `Normalization` se ajusta con el entrenamiento **original**, antes de sobremuestrear, para que la media y la varianza sean las de los datos reales.

**Demanda con Simple Statistics** (`backend/src/analisis/demanda.js`): `linearRegression` + `rSquared` sobre los pedidos por día; la página *Predicción* la muestra al lado de `regresion.js` (hecha a mano) y marca si coinciden m, b y R². Pruebas: `test/demanda.test.js`.

### 11.3 Preguntas probables

**¿Por qué no basta con ocultar el menú?** Porque cualquiera puede llamar a la API con `curl`. El backend valida el token y el rol en cada petición.

**¿Qué pasa si el servicio de IA se cae?** `clienteML.js` espera máximo 2 s; la transacción queda con `clasificacionIA: null` y las tres reglas siguen funcionando. Se clasifica después con "Clasificar pendientes".

**¿Por qué recall y no solo accuracy?** Con 8 % de fraude, decir siempre "normal" da 92 % de accuracy y no detecta nada. Recall mide cuántos fraudes se detectan; precision, cuántas alarmas eran ciertas. F1 equilibra ambas.

**¿De dónde salen los datos de entrenamiento?** De un generador sintético con los patrones conocidos (ráfagas, montos atípicos, cuenta tomada, firma inválida) más casos difíciles. Al reentrenar se suman las transacciones reales etiquetadas por las reglas.

**¿El hash encadenado no es lo mismo que la firma de las transacciones?** Usa la misma función HMAC, pero agrega `hashAnterior`: no solo detecta que un documento cambió, también que falta uno o que se reordenaron.


# Benchmark y optimización — FarmaciaDobleA

Documento del **análisis experimental** (criterio "Algoritmos y análisis experimental", 30 %).
Cubre los objetivos 1 (comparar O(n), O(n²) y O(n log n) sobre datos del sistema) y 6 (optimizar un algoritmo crítico y documentar la mejora).

- **Equipo:** Intel Core i7-1255U · Node v24.18.1 · Windows 11.
- **Fecha de la medición:** 25 de noviembre de 2026, con la base recién cargada (`npm run seed:todo`): 1.423 pedidos, 1.408 facturas, 517 transacciones.
- **Cómo repetirlo:** en la app, páginas **Benchmark** (ordenamientos) y **Algoritmos** (datos del sistema y optimización). También por API: `GET /api/analisis/tiempos?n=…` y `GET /api/analisis/optimizacion?n=…`.
- **Método:** cada algoritmo se ejecuta varias veces sobre la MISMA entrada y se reporta la **mediana** (5 corridas en ordenamientos, 3 en la optimización), que no se deja afectar por una corrida lenta del recolector de basura. Las operaciones se cuentan dentro de cada algoritmo (comparaciones y escrituras).

> Los milisegundos cambian de un equipo a otro y entre corridas; lo que se mantiene es la **forma del crecimiento**. Por eso, además de los tiempos, se calcula la **pendiente en escala log-log**: si T(n) = c·nᵏ, entonces log T = log c + k·log n, así que la pendiente entre dos mediciones es k = log(T₂/T₁) / log(n₂/n₁). Se espera k ≈ 2 para O(n²), k ≈ 1 para O(n) y k un poco mayor que 1 para O(n log n).

---

## 1. Ordenamientos hechos a mano (`backend/src/algoritmos/ordenamientos.js`)

Listas de enteros aleatorios de 0 a 999 (como montos en miles de pesos). Todos los algoritmos ordenan la misma lista.

| n | Burbuja O(n²) | Inserción O(n²) | Merge sort O(n log n) | Quick sort O(n log n) | Conteo O(n + k) | `Array.sort` (referencia) |
|---:|---:|---:|---:|---:|---:|---:|
| 1.000 | 17,4 ms | 1,79 ms | 0,36 ms | 0,36 ms | 0,04 ms | 0,57 ms |
| 5.000 | 464 ms | 40,5 ms | 2,21 ms | 2,72 ms | 0,07 ms | 3,11 ms |
| 20.000 | 8.078 ms | 671 ms | 10,2 ms | 15,1 ms | 0,66 ms | 14,2 ms |
| 100.000 | omitido | omitido | 61,4 ms | 106 ms | 3,06 ms | 77,7 ms |

**Operaciones contadas** (comparaciones + escrituras):

| n | Burbuja | Inserción | Merge sort | Quick sort | Conteo |
|---:|---:|---:|---:|---:|---:|
| 1.000 | 1.010.782 | 513.551 | 18.700 | 20.068 | 3.999 |
| 5.000 | 25.052.306 | 12.565.099 | 121.783 | 133.316 | 16.000 |
| 20.000 | 402.041.125 | 202.127.705 | 567.386 | 734.160 | 61.000 |
| 100.000 | — | — | 3.266.079 | 7.705.409 | 301.000 |

**Pendientes log-log medidas (exponente k):**

| Algoritmo | 1.000 → 5.000 | 5.000 → 20.000 | 20.000 → 100.000 | Esperado |
|---|---:|---:|---:|---|
| Burbuja | 2,04 | 2,06 | — | 2 (O(n²)) |
| Inserción | 1,94 | 2,03 | — | 2 (O(n²)) |
| Merge sort | 1,13 | 1,10 | 1,11 | ≈ 1,1 (O(n log n)) |
| Quick sort | 1,26 | 1,24 | 1,21 | ≈ 1,1 (O(n log n), promedio) |
| Conteo | — (ruido) | — (ruido) | 0,95 | 1 (O(n + k), k = 1.000 fijo) |

**Lectura:**
- Burbuja e inserción dan **k ≈ 2**: duplicar n cuadruplica el tiempo. Con n = 20.000 burbuja ya tarda 8 s (y mientras mide el servidor no atiende), por eso la app omite los O(n²) por encima de 10.000. Las filas de 20.000 de este documento se midieron antes de bajar ese límite.
- Inserción es unas 10 veces más rápida que burbuja con el mismo O(n²): hace la mitad de operaciones (desplaza en vez de intercambiar) y para en cuanto encuentra el lugar. **Misma complejidad no significa mismo tiempo:** la constante también importa.
- Merge sort da **k ≈ 1,1**: O(n log n) crece apenas más rápido que lineal (log n cambia poco). Con n = 100.000 ordena en 61 ms, contra los segundos que tardarían los O(n²).
- Conteo no compara: con valores en un rango pequeño (k = 1.000) es O(n + k) y es el más rápido de todos. Solo sirve cuando el rango de valores es acotado.
- Los tiempos de menos de 0,1 ms tienen mucho ruido relativo; por eso las pendientes se leen con n grandes.

---

## 2. Algoritmos sobre los datos del sistema (`backend/src/algoritmos/datosSistema.js`)

Aplicados a los documentos reales de MongoDB (página **Algoritmos**):

| Algoritmo | Complejidad | Datos | Operaciones medidas |
|---|---|---|---|
| Búsqueda lineal de pedido, factura o transacción por ID | O(n) | factura 700 de 1.408 | 700 comparaciones (posición 700); si no existe, 1.408 (peor caso) |
| Suma de ventas (facturas vigentes) | O(n) | 1.408 facturas | 1.408 operaciones → $ 98.531.000 (67 anuladas excluidas) |
| Conteo de pedidos por cliente | O(n) | 1.423 pedidos | 1.423 operaciones → 199 clientes |
| Ordenamiento por fecha (merge sort con llave) | O(n log n) | 1.423 pedidos | 7.177 comparaciones (máximo teórico n·log₂ n ≈ 14.906) |
| Ranking de productos más vendidos (conteo + montículo) | O(m + p log k) | pedidos de 30 días | página **Benchmark** |

El orden por fecha hace la mitad de comparaciones que el máximo porque los pedidos ya vienen casi ordenados: en merge sort, cuando una mitad se agota, el resto se copia sin comparar.

---

## 3. Optimización documentada: conteo de pedidos por cliente (objetivo 6)

**Problema:** "¿cuántos pedidos tiene cada cliente?" sobre miles de pedidos.

**Antes — versión ingenua, O(n²)** (`conteoPorClienteCuadratico`): para cada pedido se recorre toda la lista contando los pedidos de su cliente, aunque ese cliente ya se haya contado.
Operaciones: n·n (conteo) + n·k (revisar si ya está en el resultado) → **O(n²)**.

**Después — versión optimizada, O(n)** (`conteoPorClienteLineal`): un solo recorrido con un `Map` (tabla hash) cliente → cantidad. Consultar y actualizar el `Map` cuesta O(1) en promedio → **n operaciones**.

Medido con los pedidos reales (para n mayor que 1.423 se repiten en ciclo; los clientes siguen siendo 199):

| n | Antes (ms) | Antes (operaciones) | Después (ms) | Después (operaciones) | Aceleración | ¿Mismo resultado? |
|---:|---:|---:|---:|---:|---:|:---:|
| 1.000 | 7,14 | 1.087.351 | 0,12 | 1.000 | 58× | ✔ |
| 2.000 | 28,4 | 4.176.269 | 0,18 | 2.000 | 161× | ✔ |
| 5.000 | 170 | 25.450.390 | 0,35 | 5.000 | 481× | ✔ |
| 10.000 | 701 | 100.909.469 | 0,62 | 10.000 | **1.139×** | ✔ |
| 100.000 | omitido | — | 5,68 | 100.000 | — | — |

**Pendientes log-log:** antes **1,99 · 1,96 · 2,04** (O(n²)); después **0,96** entre 10.000 y 100.000 (O(n)).

**Conclusión:** las dos versiones devuelven exactamente el mismo conteo, pero la optimizada pasa de ~10⁸ operaciones a 10⁴ con n = 10.000 y es más de **1.000 veces más rápida**. La ganancia crece con n: cada vez que n se duplica, la ingenua tarda ~4 veces más y la optimizada ~2 veces más. La clave es cambiar "volver a recorrer la lista" (O(n) por pedido) por "consultar una tabla hash" (O(1) por pedido).

Otras optimizaciones del proyecto, ya documentadas en `docs/SUSTENTACION.md`: búsqueda binaria O(log n) frente a lineal en Pedidos; total recursivo partido a la mitad (profundidad O(log n), no desborda la pila); top-k con montículo en vez de ordenar todo; merge sort iterativo (sin recursión).

---

## 4. Pruebas

`backend/test/datosSistema.test.js` comprueba que las dos versiones del conteo dan lo mismo, que la ingenua hace al menos n² operaciones y la optimizada exactamente n, que el orden por fecha es correcto y estable y no pasa de n·log₂ n comparaciones, y la búsqueda en el peor caso. Los ordenamientos se prueban en `test/inteligencia.test.js`.

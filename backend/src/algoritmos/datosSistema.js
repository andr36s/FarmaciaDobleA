// ── Algoritmos sobre los DATOS DEL SISTEMA (proyecto final) ──────
// Cubren la lista del docente "Algoritmos de complejidad":
//   - Búsqueda lineal de un pedido, factura o transacción por ID   O(n)
//   - Suma de ventas                                              O(n)
//   - Conteo de pedidos por cliente: versión ingenua O(n²) y
//     versión optimizada O(n) → objetivo 6 "optimizar y documentar"
//   - Ordenamiento por fecha (merge sort con llave)               O(n log n)
// Todas las funciones devuelven { resultado, operaciones } (como el resto
// de algoritmos/), así las operaciones contadas se comparan con la teoría.

/**
 * Búsqueda LINEAL por un campo cualquiera (codigo, numero, idTxn…).
 * Sirve para pedidos, facturas y transacciones: revisa uno por uno.
 *   Mejor caso O(1) · peor caso O(n) (no está) · promedio (n + 1) / 2.
 */
export function busquedaLinealPorCampo(lista, campo, valor) {
  let operaciones = 0;
  for (let i = 0; i < lista.length; i++) {
    operaciones++; // una comparación por elemento
    if (lista[i][campo] === valor) return { resultado: lista[i], posicion: i, operaciones };
  }
  return { resultado: null, posicion: -1, operaciones };
}

/**
 * SUMA DE VENTAS a partir de las facturas: Σ total de las facturas vigentes
 * (las anuladas no son venta). Un recorrido: n sumas/comparaciones → O(n).
 * También acumula por canal para el análisis de patrones.
 */
export function sumaVentas(facturas) {
  let operaciones = 0;
  let total = 0;
  let vigentes = 0;
  let anuladas = 0;
  for (const f of facturas) {
    operaciones++;
    if (f.anulada) {
      anuladas++;
      continue;
    }
    total += f.total;
    vigentes++;
  }
  return {
    resultado: { total, vigentes, anuladas, promedio: vigentes ? Math.round(total / vigentes) : 0 },
    operaciones,
  };
}

/**
 * CONTEO DE PEDIDOS POR CLIENTE — versión INGENUA, O(n²).
 * Para CADA pedido i se recorre TODA la lista contando cuántos pedidos
 * tiene su cliente (aunque ese cliente ya se haya contado antes), y luego
 * se agrega al resultado si todavía no estaba.
 *   Conteo:      n pedidos × n comparaciones = n²
 *   ¿Ya estaba?: hasta k comparaciones por pedido (k = clientes distintos)
 *   Total: n² + n·k  →  O(n²)  (k ≤ n)
 * Es la forma "obvia" de escribirlo, y la que se optimiza abajo.
 */
export function conteoPorClienteCuadratico(pedidos) {
  const n = pedidos.length;
  const resultado = [];
  let operaciones = 0;
  for (let i = 0; i < n; i++) {
    const cliente = pedidos[i].clienteCodigo;

    // 1) Contar sus pedidos recorriendo toda la lista: n comparaciones.
    let cuenta = 0;
    for (let j = 0; j < n; j++) {
      operaciones++;
      if (pedidos[j].clienteCodigo === cliente) cuenta++;
    }

    // 2) Agregarlo solo si no está ya en el resultado.
    let yaEsta = false;
    for (const r of resultado) {
      operaciones++;
      if (r.clienteCodigo === cliente) {
        yaEsta = true;
        break;
      }
    }
    if (!yaEsta) resultado.push({ clienteCodigo: cliente, pedidos: cuenta });
  }
  return { resultado, operaciones };
}

/**
 * CONTEO DE PEDIDOS POR CLIENTE — versión OPTIMIZADA, O(n).
 * Un solo recorrido con un Map (tabla hash): cliente → cantidad.
 * Buscar y actualizar en el Map cuesta O(1) en promedio, así que el total
 * es n operaciones → O(n). Mismo resultado, en el mismo orden de primera
 * aparición (el Map conserva el orden de inserción).
 */
export function conteoPorClienteLineal(pedidos) {
  const conteo = new Map();
  let operaciones = 0;
  for (const pedido of pedidos) {
    operaciones++;
    conteo.set(pedido.clienteCodigo, (conteo.get(pedido.clienteCodigo) ?? 0) + 1);
  }
  const resultado = [...conteo].map(([clienteCodigo, cantidad]) => ({ clienteCodigo, pedidos: cantidad }));
  return { resultado, operaciones };
}

/**
 * ORDENAMIENTO POR FECHA con merge sort (hecho a mano, sin Array.sort).
 * Igual que mergeSort de ordenamientos.js pero compara por una LLAVE
 * (la fecha del documento). De abajo hacia arriba: bloques de 1, 2, 4…
 * log₂ n niveles × n elementos por nivel → O(n log n). Es ESTABLE: dos
 * pedidos con la misma fecha conservan su orden original.
 * @param {"asc"|"desc"} sentido "desc" = los más recientes primero
 */
export function ordenarPorFecha(lista, campo = "fechaCreacion", sentido = "desc") {
  const fecha = (doc) => new Date(doc[campo]).getTime();
  // va antes: en "desc" el más reciente; con <= / >= se mantiene la estabilidad.
  const vaAntes = sentido === "desc" ? (a, b) => fecha(a) >= fecha(b) : (a, b) => fecha(a) <= fecha(b);

  let origen = [...lista];
  let destino = new Array(origen.length);
  let operaciones = 0;
  const n = origen.length;

  for (let ancho = 1; ancho < n; ancho *= 2) {
    for (let inicio = 0; inicio < n; inicio += 2 * ancho) {
      const medio = Math.min(inicio + ancho, n);
      const fin = Math.min(inicio + 2 * ancho, n);
      let i = inicio;
      let j = medio;
      let k = inicio;
      while (i < medio && j < fin) {
        operaciones++; // comparación de fechas
        destino[k++] = vaAntes(origen[i], origen[j]) ? origen[i++] : origen[j++];
      }
      while (i < medio) destino[k++] = origen[i++];
      while (j < fin) destino[k++] = origen[j++];
    }
    [origen, destino] = [destino, origen];
  }
  return { resultado: origen, operaciones };
}

// ── Benchmark de la optimización (objetivo 6) ────────────────────

export const TAMANOS_OPTIMIZACION = [1000, 2000, 5000, 10000];
export const N_MAXIMO_OPTIMIZACION = 100000;
// Con n = 10.000 la ingenua ya hace ~10⁸ comparaciones; más arriba bloquearía
// el servidor varios segundos, así que solo se mide la optimizada.
export const LIMITE_CUADRATICO_CONTEO = 10000;
const CORRIDAS = 3;

function mediana(valores) {
  const orden = [...valores].sort((a, b) => a - b);
  const medio = orden.length >> 1;
  return orden.length % 2 ? orden[medio] : (orden[medio - 1] + orden[medio]) / 2;
}

/** Tiempo (mediana de CORRIDAS) y resultado de una función. */
function medir(fn, lista) {
  const tiempos = [];
  let salida;
  for (let c = 0; c < CORRIDAS; c++) {
    const inicio = performance.now();
    salida = fn(lista);
    tiempos.push(performance.now() - inicio);
  }
  return { ms: Math.round(mediana(tiempos) * 1000) / 1000, ...salida };
}

/** Lista de tamaño n tomada de los pedidos REALES (si n es mayor, se repiten en ciclo). */
export function muestraDePedidos(pedidos, n) {
  const muestra = new Array(n);
  for (let i = 0; i < n; i++) muestra[i] = pedidos[i % pedidos.length];
  return muestra;
}

/** Mismo conteo (como conjunto) en las dos versiones. */
function mismoConteo(a, b) {
  if (a.length !== b.length) return false;
  const mapa = new Map(a.map((x) => [x.clienteCodigo, x.pedidos]));
  return b.every((x) => mapa.get(x.clienteCodigo) === x.pedidos);
}

/**
 * Antes (O(n²)) vs. después (O(n)) del conteo por cliente, con datos reales.
 * Para cada n: milisegundos, operaciones, aceleración y si dan lo mismo.
 */
export function benchmarkOptimizacion(pedidos, tamanos = TAMANOS_OPTIMIZACION) {
  if (!pedidos.length) return { filas: [], pedidosReales: 0 };
  const filas = tamanos.map((n) => {
    const lista = muestraDePedidos(pedidos, n);
    const despues = medir(conteoPorClienteLineal, lista);
    if (n > LIMITE_CUADRATICO_CONTEO) {
      return { n, antes: null, despues: { ms: despues.ms, operaciones: despues.operaciones }, aceleracion: null, iguales: null };
    }
    const antes = medir(conteoPorClienteCuadratico, lista);
    return {
      n,
      clientes: despues.resultado.length,
      antes: { ms: antes.ms, operaciones: antes.operaciones },
      despues: { ms: despues.ms, operaciones: despues.operaciones },
      aceleracion: despues.ms > 0 ? Math.round(antes.ms / despues.ms) : null,
      iguales: mismoConteo(antes.resultado, despues.resultado),
    };
  });
  return { filas, pedidosReales: pedidos.length, corridas: CORRIDAS, limiteCuadratico: LIMITE_CUADRATICO_CONTEO };
}

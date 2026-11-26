// ── Ranking de productos más vendidos ────────────────────────────
// Dueño: Solorzano.
//
// 1. CONTEO: se recorren todos los ítems de los pedidos una vez y se suman
//    las unidades por producto en un Map → O(m), m = ítems.
// 2. TOP-K con un MONTÍCULO DE MÍNIMOS de tamaño k, hecho a mano: se recorre
//    cada producto; si es mejor que el peor del top (la raíz), lo reemplaza.
//    Cada inserción cuesta O(log k) → O(p log k), p = productos distintos.
//    Ordenar todo costaría O(p log p); con k pequeño el montículo gana.

/** Montículo binario de mínimos en un arreglo: hijo izquierdo 2i+1, derecho 2i+2. */
export class MonticuloMin {
  constructor(comparar = (a, b) => a - b) {
    this.datos = [];
    this.comparar = comparar;
    this.operaciones = 0;
  }

  tamano() {
    return this.datos.length;
  }

  minimo() {
    return this.datos[0];
  }

  /** Agrega al final y lo sube mientras sea menor que su padre. O(log n). */
  insertar(valor) {
    const d = this.datos;
    d.push(valor);
    let i = d.length - 1;
    while (i > 0) {
      const padre = (i - 1) >> 1;
      this.operaciones++;
      if (this.comparar(d[i], d[padre]) >= 0) break;
      [d[i], d[padre]] = [d[padre], d[i]];
      i = padre;
    }
  }

  /** Cambia la raíz (el mínimo) por un valor nuevo y lo baja a su lugar. O(log n). */
  reemplazarMinimo(valor) {
    const d = this.datos;
    d[0] = valor;
    let i = 0;
    for (;;) {
      const izq = 2 * i + 1;
      const der = izq + 1;
      let menor = i;
      if (izq < d.length) {
        this.operaciones++;
        if (this.comparar(d[izq], d[menor]) < 0) menor = izq;
      }
      if (der < d.length) {
        this.operaciones++;
        if (this.comparar(d[der], d[menor]) < 0) menor = der;
      }
      if (menor === i) break;
      [d[i], d[menor]] = [d[menor], d[i]];
      i = menor;
    }
  }
}

/** Unidades y valor vendidos por producto. O(m). */
export function contarVentas(pedidos) {
  const ventas = new Map(); // productoCodigo → { productoCodigo, nombre, unidades, valor }
  let operaciones = 0;
  for (const pedido of pedidos) {
    for (const item of pedido.items) {
      operaciones++;
      const actual = ventas.get(item.productoCodigo) ?? {
        productoCodigo: item.productoCodigo,
        nombre: item.nombre,
        unidades: 0,
        valor: 0,
      };
      actual.unidades += item.cantidad;
      actual.valor += item.cantidad * (item.precioUnitario ?? 0);
      ventas.set(item.productoCodigo, actual);
    }
  }
  return { resultado: [...ventas.values()], operaciones };
}

// Orden del ranking: más unidades primero; si empatan, menor código primero.
const peorQue = (a, b) => a.unidades - b.unidades || b.productoCodigo - a.productoCodigo;

/** Los k productos con más unidades vendidas, del primero al k-ésimo. */
export function topK(productos, k) {
  const monticulo = new MonticuloMin(peorQue); // la raíz es el PEOR del top actual
  for (const p of productos) {
    if (monticulo.tamano() < k) monticulo.insertar(p);
    else {
      monticulo.operaciones++;
      if (peorQue(p, monticulo.minimo()) > 0) monticulo.reemplazarMinimo(p);
    }
  }
  // Solo quedan k elementos: ordenarlos al final cuesta O(k log k).
  const resultado = [...monticulo.datos].sort((a, b) => peorQue(b, a));
  return { resultado, operaciones: monticulo.operaciones };
}

/** Conteo + top-k, con las operaciones de cada fase. */
export function rankingProductos(pedidos, k = 10) {
  const ventas = contarVentas(pedidos);
  const top = topK(ventas.resultado, k);
  return {
    ranking: top.resultado.map((p, i) => ({ posicion: i + 1, ...p })),
    productosDistintos: ventas.resultado.length,
    operaciones: { conteo: ventas.operaciones, topK: top.operaciones },
  };
}

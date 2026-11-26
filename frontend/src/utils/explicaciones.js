// ── Explicación de cada página (barra "¿Cómo funciona?") ─────────
// Una entrada por ruta. Campos:
//   criterio     id de utils/criterios.js (a qué criterio del docente responde)
//   resumen      qué hace la página, en una frase
//   pasos        el proceso, en pocos pasos
//   complejidad  (opcional) Big O y por qué
//   codigo       dónde está: [archivo, qué hay ahí] (rutas desde backend/src o la raíz)
//   pregunta     pregunta probable del profesor y respuesta corta

export const EXPLICACIONES = {
  "/panel": {
    criterio: "operativos",
    resumen: "Resumen de todo el sistema en una pantalla: ventas, alertas, despacho, calidad, benchmark y modelo de IA (RF9).",
    pasos: [
      "El backend junta en una sola respuesta los datos de cada módulo.",
      "Las ventas se agrupan por día y por canal recorriendo los pedidos una vez.",
      "Las alertas salen de las anomalías abiertas y de los perfiles estadísticos.",
    ],
    codigo: [["routes/panel.routes.js", "GET /resumen: ventas(), alertas(), calidad, benchmark y modelo"]],
    pregunta: {
      p: "¿Por qué el empleado ve menos que el admin?",
      r: "Por la matriz de permisos: el panel del empleado es operativo (ventas, alertas, despacho). El backend decide qué datos manda según el rol del token.",
    },
  },

  "/pedidos": {
    criterio: "operativos",
    resumen: "Crear pedidos con varios productos y canal (tienda, web, app, teléfono, domicilio), y buscarlos por código comparando búsqueda lineal y binaria.",
    pasos: [
      "Al crear: se valida cliente y productos, y se toma el precio del catálogo (no del navegador).",
      "Se descuenta el stock de forma atómica: si un producto no alcanza, no se descuenta nada (409).",
      "El pedido recibe el siguiente código y se encadena con el hash del anterior.",
      "Si tiene envío entra al final de la cola del despacho; si es de tienda queda entregado.",
    ],
    complejidad: "Búsqueda lineal O(n): revisa uno por uno. Binaria O(log n): parte la lista ordenada a la mitad en cada paso.",
    codigo: [
      ["servicios/despacho.js", "crearPedido()"],
      ["operacion/inventario.js", "descontarStock(): $inc condicionado (stock ≥ cantidad)"],
      ["algoritmos/busqueda.js", "busquedaLineal() y busquedaBinaria()"],
    ],
    pregunta: {
      p: "¿Qué pasa si dos clientes compran el último producto al mismo tiempo?",
      r: "MongoDB revisa y resta en una sola operación ({ stock: { $gte: cantidad } } + $inc). Solo uno lo consigue; el otro recibe 409 y no se descuenta nada.",
    },
  },

  "/catalogo": {
    criterio: "operativos",
    resumen: "CRUD de categorías y productos con su inventario (stock y stock mínimo).",
    pasos: [
      "El nombre de la categoría se normaliza (espacios, mayúsculas) y no se permiten repetidas.",
      "Cada producto pertenece a una categoría y guarda su stock.",
      "El empleado puede ajustar el stock; solo el admin crea, edita o borra.",
    ],
    codigo: [["operacion/catalogo.js", "crearCategoria(), crearProducto(), ajustarStock()"]],
    pregunta: {
      p: "¿Cómo evitan categorías duplicadas como «Analgésicos» y «ANALGÉSICOS»?",
      r: "normalizarNombre() las deja igual antes de guardar y se busca sin importar mayúsculas. Las que ya existen escritas distinto las fusiona el módulo de Calidad.",
    },
  },

  "/facturas": {
    criterio: "operativos",
    resumen: "Factura de un pedido con IVA, descuento y número consecutivo; se puede anular con motivo (RF3).",
    pasos: [
      "subtotal = total del pedido; IVA = 19 % de (subtotal − descuento); total = subtotal − descuento + IVA.",
      "El número sale de un contador atómico: nunca se repite.",
      "La factura se encadena con el hash de la anterior (integridad).",
      "Anular no borra ni cambia el hash: se registran el motivo y quién la anuló.",
    ],
    codigo: [
      ["operacion/facturas.js", "calcularTotales(), crearFactura(), anularFactura()"],
      ["models/Contador.js", "consecutivo con findOneAndUpdate + $inc"],
    ],
    pregunta: {
      p: "¿Cómo garantizan el consecutivo con peticiones simultáneas?",
      r: "findOneAndUpdate con $inc es atómico en MongoDB: dos facturas a la vez reciben números distintos. Además las facturas se emiten en serie para no bifurcar la cadena de hashes.",
    },
  },

  "/pagos": {
    criterio: "operativos",
    resumen: "Pagar una factura con distintos métodos y adjuntar el comprobante (RF4).",
    pasos: [
      "Se valida la factura y que el valor no supere el saldo.",
      "Cada pago crea una transacción firmada que pasa por la detección de fraude y por la IA.",
      "Se guarda la huella SHA-256 del archivo del comprobante.",
      "El pago se encadena con el hash del anterior.",
    ],
    codigo: [
      ["operacion/pagos.js", "registrarPago()"],
      ["integridad/comprobantes.js", "sha256Archivo()"],
    ],
    pregunta: {
      p: "¿Cómo saben que un comprobante no es falso o reutilizado?",
      r: "Se guarda su SHA-256: si cambian el archivo, la huella no coincide; si el mismo archivo aparece en dos pagos, la página Integridad lo marca como reutilizado.",
    },
  },

  "/usuarios": {
    criterio: "operativos",
    resumen: "CRUD de usuarios con tres roles: admin, empleado y cliente (RF1).",
    pasos: [
      "La contraseña se guarda solo como hash bcrypt (nunca en texto).",
      "Al iniciar sesión se entrega un JWT firmado con el id y el rol.",
      "Cada ruta del backend revisa el token (autenticar) y el rol (autorizar).",
      "Eliminar es desactivar: el usuario pierde el acceso pero su historial queda.",
    ],
    codigo: [
      ["operacion/usuarios.js", "iniciarSesion(), crearUsuario()"],
      ["middlewares/autenticar.js y autorizar.js", "401 sin sesión · 403 sin permiso"],
    ],
    pregunta: {
      p: "¿Por qué no basta con ocultar opciones del menú?",
      r: "Porque cualquiera puede llamar a la API directamente. El backend valida el token y el rol en cada petición; el menú es solo comodidad.",
    },
  },

  "/despacho": {
    criterio: "operativos",
    resumen: "Atender los pedidos en orden de llegada con una COLA, calcular la ruta con DIJKSTRA y deshacer con una PILA (Actividad 2).",
    pasos: [
      "Atender saca el pedido del frente de la cola (FIFO).",
      "Dijkstra calcula la ruta más corta desde la sede hasta la comuna del cliente.",
      "Se estima la gasolina: litros = km ÷ rendimiento; costo = litros × precio.",
      "La acción se apila; Deshacer saca la última y devuelve el pedido al frente.",
    ],
    complejidad: "Cola y pila O(1) por operación. Dijkstra O(V²) con V = 16 comunas.",
    codigo: [
      ["servicios/despacho.js", "atender(), cancelar(), deshacer()"],
      ["estructuras/Cola.js, Pila.js, dijkstra.js", "hechas a mano"],
    ],
    pregunta: {
      p: "¿Por qué la cola no usa Array.shift()?",
      r: "shift() mueve todos los elementos (O(n)). La cola usa un objeto con índices cabeza y cola: sacar el frente es solo avanzar un índice, O(1).",
    },
  },

  "/mapa": {
    criterio: "operativos",
    resumen: "Las 16 comunas de Medellín como grafo; al elegir un destino se resalta el camino más corto de Dijkstra.",
    pasos: [
      "Cada comuna es un nodo y cada vía una arista con su distancia en km.",
      "Dijkstra toma siempre la comuna no visitada más cercana y mejora las distancias de sus vecinas.",
      "Se reconstruye el camino siguiendo los «previos» desde el destino hasta la sede.",
    ],
    complejidad: "O(V²): V veces se busca el mínimo entre V nodos.",
    codigo: [["estructuras/dijkstra.js", "dijkstra() y reconstruirCamino()"]],
    pregunta: {
      p: "¿Por qué Dijkstra no sirve con pesos negativos?",
      r: "Porque asume que una distancia ya fijada no puede mejorar. Con pesos negativos podría mejorar después; habría que usar Bellman-Ford. Las distancias en km nunca son negativas.",
    },
  },

  "/algoritmos": {
    criterio: "algoritmos",
    resumen: "Algoritmos sobre los datos reales: búsqueda por ID, suma de ventas, conteo por cliente, orden por fecha y la optimización medida (objetivos 1 y 6).",
    pasos: [
      "Búsqueda lineal de pedido, factura o transacción: cuenta las comparaciones.",
      "Suma de ventas y conteo por cliente en un solo recorrido.",
      "Orden por fecha con merge sort hecho a mano.",
      "Optimización: el conteo O(n²) se cambia por un Map O(n) y se mide el antes y el después.",
    ],
    complejidad: "Búsqueda y suma O(n) · conteo ingenuo O(n²) → con Map O(n) · merge sort O(n log n).",
    codigo: [
      ["algoritmos/datosSistema.js", "conteoPorClienteCuadratico() vs conteoPorClienteLineal()"],
      ["docs/BENCHMARK.md", "tablas y pendientes medidas"],
    ],
    pregunta: {
      p: "¿Por qué el Map hace el conteo O(n)?",
      r: "Porque consultar y actualizar una tabla hash cuesta O(1) en promedio: un recorrido de n pedidos son n operaciones. La versión ingenua vuelve a recorrer toda la lista por cada pedido: n·n.",
    },
  },

  "/benchmark": {
    criterio: "algoritmos",
    resumen: "Cinco ordenamientos hechos a mano medidos en milisegundos, con gráfica log-log, y el ranking de productos más vendidos (objetivo 1).",
    pasos: [
      "Para cada n se genera una lista y todos los algoritmos ordenan la misma.",
      "Cada uno corre 5 veces y se toma la mediana (no le afecta una corrida lenta).",
      "En escala log-log la pendiente de la línea es el exponente: ≈ 2 para O(n²).",
      "El ranking cuenta ventas con un Map y saca el top con un montículo.",
    ],
    complejidad: "Burbuja e inserción O(n²) · merge y quick sort O(n log n) · conteo O(n + k).",
    codigo: [
      ["algoritmos/ordenamientos.js", "burbuja(), insercion(), mergeSort(), quickSort(), conteo()"],
      ["algoritmos/tiempos.js", "benchmarkTiempos(): mediana de 5 corridas"],
    ],
    pregunta: {
      p: "¿Por qué inserción es más rápida que burbuja si las dos son O(n²)?",
      r: "Big O dice cómo crece, no la constante. Inserción hace la mitad de operaciones y se detiene en cuanto encuentra el lugar; burbuja intercambia de a dos.",
    },
  },

  "/analisis": {
    criterio: "algoritmos",
    resumen: "Big O midiendo operaciones reales: búsqueda lineal y binaria, total iterativo y recursivo (Actividad 1).",
    pasos: [
      "Para cada n se generan n pedidos y se ejecutan las 4 funciones.",
      "Cada función cuenta sus operaciones (comparaciones, sumas o llamadas).",
      "Se comparan con el valor teórico: n, ⌊log₂ n⌋ + 1, n y ~2n.",
    ],
    complejidad: "Lineal O(n) · binaria O(log n) · total O(n) · recursivo O(n) con profundidad O(log n).",
    codigo: [["algoritmos/benchmark.js", "benchmark()"], ["algoritmos/recursivo.js", "totalProductosRecursivo()"]],
    pregunta: {
      p: "¿Por qué el recursivo parte la lista a la mitad?",
      r: "Para que la profundidad sea log₂ n y no desborde la pila. T(n) = 2T(n/2) + O(1) sigue siendo O(n) en total.",
    },
  },

  "/fidelizacion": {
    criterio: "algoritmos",
    resumen: "Progresión aritmética: en qué semana un cliente alcanza 42, 72 y 120 productos para ganar descuento.",
    pasos: [
      "Término: aₙ = a₁ + (n − 1)·d.",
      "Semana en que se alcanza un límite L: n = ⌈(L − a₁) / d⌉ + 1.",
      "Acumulado: Sₙ = n(a₁ + aₙ) / 2.",
    ],
    complejidad: "O(1) con la fórmula cerrada, en vez de recorrer semana a semana.",
    codigo: [["analisis/progresion.js", "progresion()"]],
    pregunta: { p: "Con a₁ = 2 y d = 2, ¿cuándo llega a 42?", r: "n = (42 − 2)/2 + 1 = 21: en la semana 21." },
  },

  "/prediccion": {
    criterio: "ia",
    resumen: "Predicción de la demanda de pedidos con regresión lineal: hecha a mano y con Simple Statistics, que deben coincidir.",
    pasos: [
      "Se cuentan los pedidos de cada uno de los últimos 30 días.",
      "Mínimos cuadrados: la recta y = m·x + b que hace mínimo el error al cuadrado.",
      "Simple Statistics calcula la misma recta con linearRegression y rSquared.",
      "La recta se prolonga para predecir los próximos días.",
    ],
    complejidad: "O(n): dos recorridos de los puntos.",
    codigo: [["analisis/regresion.js", "regresion() a mano"], ["analisis/demanda.js", "demandaSimpleStatistics()"]],
    pregunta: {
      p: "¿Qué significa R²?",
      r: "Qué parte de la variación de los pedidos explica la recta: con 0,90, el 90 % es tendencia y el resto variación diaria.",
    },
  },

  "/perfiles": {
    criterio: "ia",
    resumen: "Perfil estadístico de cada usuario con Simple Statistics: cuartiles, montos atípicos, anulaciones y un score de riesgo (RF7).",
    pasos: [
      "Con los montos de cada usuario: media, desviación y cuartiles Q1, Q2, Q3.",
      "Un monto es atípico si sale de [Q1 − 1,5·IQR, Q3 + 1,5·IQR] de ESE usuario.",
      "En sus facturas se mide la tasa de anulaciones y de descuentos.",
      "Todo se combina en un score de 0 a 100.",
    ],
    codigo: [["analisis/perfilUsuario.js", "construirPerfil(), calcularScore(), alertas()"]],
    pregunta: {
      p: "¿Por qué IQR y no solo el z-score?",
      r: "Los cuartiles no se dejan arrastrar por los valores extremos; la media y la desviación sí. Con pocos datos o montos sesgados, Tukey es más confiable.",
    },
  },

  "/modelo-ia": {
    criterio: "ia",
    resumen: "Red neuronal Keras que estima la probabilidad de fraude de cada transacción (RF8).",
    pasos: [
      "Cada transacción se convierte en 24 números: monto, hora, método, canal, frecuencia, firma, IP…",
      "Capa Normalization: media 0 y varianza 1 con los datos de entrenamiento.",
      "Aumento de datos: los fraudes se repiten y GaussianNoise les suma ruido al entrenar.",
      "El umbral se elige maximizando F1 en validación; las métricas se miden en prueba.",
    ],
    codigo: [
      ["ml/entrenar.py", "construir_modelo(), aumentar_fraudes(), entrenar()"],
      ["ia/clienteML.js", "el backend lo llama; si cae, siguen las reglas"],
    ],
    pregunta: {
      p: "¿Por qué importan más el recall y la precisión que el accuracy?",
      r: "Solo ~8 % son fraude: decir siempre «normal» daría 92 % de accuracy sin detectar nada. El recall dice cuántos fraudes se detectan; la precisión, cuántas alarmas eran ciertas.",
    },
  },

  "/calidad": {
    criterio: "limpieza",
    resumen: "Revisa los datos de cada módulo, corrige lo que se puede y deja el resto para revisión manual (RF5).",
    pasos: [
      "Cada registro pasa por reglas: vacío, formato, duplicado, fuera de rango o sin normalizar.",
      "Corregible: espacios, mayúsculas, «debito» → «Débito», teléfono con guiones.",
      "Categorías duplicadas escritas distinto se fusionan con la original.",
      "Rechazado (teléfono de 5 dígitos, monto 0): lo revisa una persona.",
    ],
    complejidad: "O(n) por módulo: los duplicados se detectan con un Set en un recorrido.",
    codigo: [["calidad/reglas.js", "una función por regla"], ["calidad/limpieza.js", "diagnosticar() y limpiar()"]],
    pregunta: {
      p: "¿Por qué no borran todos los duplicados?",
      r: "Un duplicado solo se borra si nada lo referencia (pedidos, usuarios). Si lo usan, borrarlo rompería datos: se fusiona o queda para revisión.",
    },
  },

  "/integridad": {
    criterio: "integridad",
    resumen: "Verifica que pedidos, facturas y pagos no hayan sido alterados, con cadenas de hashes, y que cada comprobante sea el original (Obj. 4, RF6).",
    pasos: [
      "Cada documento guarda hash = HMAC-SHA256(llave, sus datos + hash del anterior).",
      "Verificar recorre la cadena recalculando cada hash.",
      "Si alguien cambia un dato, su hash ya no coincide; si borra uno, el siguiente queda mal enlazado.",
      "Los comprobantes se comparan con su huella SHA-256 guardada.",
    ],
    complejidad: "O(n): un recorrido por cadena.",
    codigo: [["integridad/cadena.js", "encadenar(), verificarCadena()"], ["integridad/comprobantes.js", "verificarComprobantes()"]],
    pregunta: {
      p: "¿Qué pasa si alguien recalcula toda la cadena?",
      r: "No puede sin la llave secreta: es HMAC, no un hash simple. Sin la llave no genera hashes válidos.",
    },
  },

  "/transacciones": {
    criterio: "integridad",
    resumen: "Cada pago entra firmado y pasa por tres reglas de fraude y por la IA (Actividad 3).",
    pasos: [
      "Firma HMAC-SHA256: si no coincide, los datos fueron alterados → rechazada.",
      "Ventana deslizante: 3 o más pagos del mismo usuario en 3 s → posible fraude.",
      "Límite por franja horaria (mañana 10, tarde 6, noche 3) → sospechosa.",
    ],
    complejidad: "Ventana: agregar O(1) si llega en orden; contar O(1).",
    codigo: [
      ["servicios/transacciones.js", "aplicarReglas(), procesarTransaccion()"],
      ["estructuras/VentanaDeslizante.js", "agregar → limpiar → contar"],
    ],
    pregunta: {
      p: "¿Por qué la ventana usa la fecha de la transacción y no la hora de llegada?",
      r: "Para que el resultado no dependa de la red: dos pagos hechos con 1 s de diferencia siguen juntos aunque lleguen con retraso.",
    },
  },

  "/seguridad": {
    criterio: "integridad",
    resumen: "Tablero de anomalías: por hora, evolución, método de pago, y revisión de cada alerta (Obj. 5).",
    pasos: [
      "Se recorren las transacciones del periodo una sola vez agrupando por hora, día y método.",
      "Cada anomalía se puede marcar como revisada, descartada o reabrir.",
    ],
    complejidad: "O(T + A): un recorrido de transacciones y uno de anomalías.",
    codigo: [["servicios/transacciones.js", "estadisticas()"]],
    pregunta: {
      p: "¿Qué patrones permite ver?",
      r: "A qué horas y días se concentran las anomalías, qué métodos de pago son más riesgosos y qué usuarios tienen más alertas.",
    },
  },
};

/** Explicación de una ruta, o null si no tiene (Inicio, Guía, Login). */
export const explicacionDe = (ruta) => EXPLICACIONES[ruta] ?? null;

# Contratos del proyecto final — FarmaciaDobleA

Acuerdos entre **Gómez (Persona A)** y **Solorzano (Persona B)** para trabajar en paralelo sin pisarse.
Si un contrato tiene que cambiar, **se avisa al otro antes del commit** y se actualiza este archivo en el mismo commit.

> **Estado (25 nov 2026):** las dos partes están implementadas según este contrato; las páginas provisionales y los routers 501 ya no existen.
> Rutas que se agregaron por encima del contrato (no cambian ninguna existente):
> `PATCH /api/auth/yo` `{ nombre }` · `PATCH /api/pedidos/:codigo/cancelar` · `PATCH /api/productos/:codigo/stock` `{ ajuste }` ·
> `GET /api/pagos/:numero/comprobante` · `GET /api/analisis/ranking` · `GET /api/perfiles/usuarios` · `GET /api/calidad/ultima` ·
> `GET /api/ia/clasificadas` · `POST /api/ia/clasificar-pendientes`. El microservicio de IA expone además `POST /reentrenar`.
> `GET /api/analisis/regresion` devuelve además `simpleStatistics: { m, b, r2, ecuacion, predicciones, comparacion: { coinciden, diferencias } }`
> (demanda con `linearRegression` y `rSquared`, comparada con la versión a mano). `ml/metricas.json` incluye `aumento` (sobremuestreo y ruido).
> Algoritmos sobre los datos del sistema (`algoritmos/datosSistema.js`, página `/algoritmos`, admin y empleado):
> `GET /api/analisis/buscar?tipo=pedido|factura|transaccion&id=` → `{ tipo, campo, id, n, encontrado, posicion, operaciones, ms, documento }` ·
> `GET /api/analisis/datos` → `{ sumaVentas, conteoPorCliente, ordenPorFecha }` ·
> `GET /api/analisis/optimizacion?n=` → `{ filas: [{ n, antes: { ms, operaciones } | null, despues, aceleracion, iguales }], pedidosReales }`.
> Decisiones tomadas al implementar: un pedido de canal **tienda** queda entregado y no entra a la cola; cancelar devuelve el stock;
> las alertas de perfiles se calculan al consultar (no se guardan como Anomalia, porque ANULACIONES_EXCESIVAS no tiene transacción).

| | Gómez (A) | Solorzano (B) |
|---|---|---|
| Criterios | Operativos 15 · Integridad 10 · BD 5 | Algoritmos 30 · IA 30 · Limpieza 10 |
| Rama base | `a/…` | `b/…` |

---

## 1. Dueños de archivos

Regla: **cada quien edita solo sus archivos**. Los compartidos se dejaron listos en la hora 0; si hay que tocarlos, se avisa.

### Gómez (A)
| Backend (`backend/src/`) | Frontend (`frontend/src/`) |
|---|---|
| `models/Usuario.js`, `Categoria.js`, `Factura.js`, `Pago.js`, `Contador.js` | `auth/AuthContext.jsx` |
| `middlewares/autenticar.js`, `middlewares/autorizar.js` | `components/RutaProtegida.jsx` |
| `routes/auth.routes.js`, `usuarios.routes.js`, `categorias.routes.js` | `pages/Login.jsx` |
| `routes/facturas.routes.js`, `pagos.routes.js`, `integridad.routes.js` | `pages/operacion/*` (Usuarios, Catalogo, Facturas, Pagos) |
| `routes/catalogo.routes.js` (agrega el CRUD de productos) | `pages/Integridad.jsx` |
| `routes/pedidos.routes.js`, `despacho.routes.js`, `config.routes.js`, `transacciones.routes.js` (solo para poner `autorizar`) | `api/operacion.js` |
| `servicios/despacho.js` (`crearPedido`: canal e inventario) | |
| `operacion/`, `integridad/` (servicios nuevos) | |
| `seed/seed.js` (a partir de la hora 0) | |

### Solorzano (B)
| Backend (`backend/src/`) | Frontend (`frontend/src/`) | Python |
|---|---|---|
| `algoritmos/*` (ordenamientos, conteo, ranking, benchmark de tiempos) | `pages/Benchmark.jsx` | `ml/` completo |
| `analisis/perfilUsuario.js` (Simple Statistics) | `pages/Perfiles.jsx` | |
| `routes/analisis.routes.js`, `calidad.routes.js`, `ia.routes.js`, `perfiles.routes.js`, `panel.routes.js` | `pages/Calidad.jsx`, `ModeloIA.jsx`, `Panel.jsx` | |
| `calidad/` (limpieza y reporte), `ia/clienteML.js` | `api/inteligencia.js` | |
| `seed/seedTransacciones.js` | | |

### Compartidos (cerrados en la hora 0)
`app.js` · `config/parametros.js` · `models/Producto.js`, `Pedido.js`, `Transaccion.js`, `Anomalia.js` (campos nuevos ya agregados) · `package.json` de backend y frontend · `.env.example` · `frontend/src/main.jsx`, `App.jsx`, `rutas.js`, `components/Layout.jsx`, `api/cliente.js` · este archivo.

`api/cliente.js` exporta la instancia `api` de axios: **cada quien agrega sus funciones en su propio archivo** (`api/operacion.js` o `api/inteligencia.js`), no en `cliente.js`.

---

## 2. Usuario y autenticación

### Modelo `Usuario` (colección `usuarios`) — `backend/src/models/Usuario.js`
```js
{
  _id,
  email:         String, único, minúsculas, trim      // mismo valor que Transaccion.user
  nombre:        String
  passwordHash:  String   // bcryptjs, costo 10; select:false → NUNCA se devuelve
  rol:           "admin" | "empleado" | "cliente"
  clienteCodigo: Number | null   // solo rol cliente → Cliente.codigo (comuna para Dijkstra)
  activo:        Boolean (default true)   // "eliminar" = activo:false
  ultimoAcceso:  Date | null
  createdAt, updatedAt
}
```

### JWT
| | |
|---|---|
| Algoritmo | HS256 (`jsonwebtoken`) |
| Secreto | `JWT_SECRET` en `backend/.env` (`config/parametros.js` → `JWT_SECRET`) |
| Expira | `JWT_EXPIRA`, por defecto `"8h"` |
| Payload | `{ sub: usuario._id, email, rol }` |
| Header | `Authorization: Bearer <token>` |
| Contraseñas | `bcryptjs`, costo `BCRYPT_COSTO = 10`; mínimo 8 caracteres |

### Endpoints
| Método | Ruta | Quién | Cuerpo → respuesta |
|---|---|---|---|
| POST | `/api/auth/login` | público | `{ email, password }` → `200 { token, usuario: { id, email, nombre, rol, clienteCodigo } }` · `401 { error: "Correo o contraseña incorrectos" }` (mismo mensaje si el correo no existe o la clave falla; también si `activo:false`) |
| GET | `/api/auth/yo` | autenticado | → usuario actual sin hash |
| PATCH | `/api/auth/yo/password` | autenticado | `{ actual, nueva }` → `204` |
| GET | `/api/usuarios?rol=` | admin; empleado solo `rol=cliente` | → `{ total, usuarios }` |
| POST | `/api/usuarios` | admin; empleado solo puede crear `rol:"cliente"` | `{ email, nombre, password, rol, clienteCodigo? }` → `201` usuario |
| PATCH | `/api/usuarios/:id` | admin | campos parciales (si trae `password`, se re-hashea) |
| DELETE | `/api/usuarios/:id` | admin | → `activo:false` |

### Middlewares — `backend/src/middlewares/`
```js
autenticar(req, res, next)   // valida el token → req.usuario = { id, email, rol, clienteCodigo }
autorizar(...roles)          // 403 si req.usuario.rol no está en roles
```
| Caso | Respuesta |
|---|---|
| Sin token | `401 { error: "Debes iniciar sesión" }` |
| Token vencido, alterado o usuario inactivo | `401 { error: "La sesión expiró o no es válida" }` |
| Rol sin permiso | `403 { error: "No tienes permiso para esta acción" }` |

> **Hora 0:** ambos middlewares son *pass-through* (llaman a `next()` sin verificar) para que la app siga funcionando mientras Gómez los implementa. `app.js` ya los aplica en cada montaje según la matriz de la sección 3.

### Frontend
| Pieza | Contrato |
|---|---|
| Token | `localStorage`, clave `"fda_token"` (constante `CLAVE_TOKEN` en `api/cliente.js`) |
| Interceptor | `api/cliente.js` ya agrega `Authorization` si hay token. Ante un `401` emite el evento `window` `"fda:sesion-expirada"`; `AuthContext` lo escucha, cierra sesión y lleva a `/login`. |
| `useAuth()` | `{ usuario, token, autenticado, cargando, iniciarSesion(email, password), cerrarSesion(), tieneRol(...roles) }` |
| `<RutaProtegida roles={[...]}>` | sin sesión → `/login`; sin rol → mensaje "No tienes permiso"; si no, muestra la página |
| Menú | `Layout.jsx` muestra solo las rutas de `rutas.js` cuyo `roles` incluye el rol del usuario (`tieneRol`) |

### Usuarios de demo (los crea `npm run seed`)
| Email | Contraseña | Rol |
|---|---|---|
| `admin@farmaciadoblea.co` | `Admin123*` | admin |
| `empleado1@farmaciadoblea.co` | `Empleado123*` | empleado |
| `empleado2@farmaciadoblea.co` | `Empleado123*` | empleado |
| `cliente1@farmaciadoblea.co` … `cliente3@…` | `Cliente123*` | cliente (`clienteCodigo` 1, 2, 3) |

Solo para la demo. No reutilizar estas claves en ningún otro lado.

---

## 3. Matriz de permisos

El **backend** hace cumplir los permisos; ocultar opciones en el menú es solo comodidad.

| Módulo | Admin | Empleado | Cliente |
|---|---|---|---|
| Login, `/auth/yo`, cambiar su contraseña | Sí | Sí | Sí |
| Usuarios | CRUD; asignar rol; desactivar | Ver y crear clientes | Ver/editar su perfil (nombre, clave), nunca el rol |
| Categorías e ítems | CRUD | Ver; ajustar stock | Ver catálogo |
| Pedidos | Ver y gestionar todos | Crear para cualquier cliente (canal tienda/teléfono/domicilio/app); ver todos; cambiar estado | Crear los suyos (canal web o app); ver los suyos; cancelar si sigue pendiente |
| Despacho y mapa (Dijkstra) | Sí | Sí | No |
| Facturas | Ver todas; anular cualquiera | Generar; ver; anular las propias con motivo | Ver las suyas |
| Pagos y comprobantes | Ver todos | Registrar pagos en tienda y adjuntar comprobante | Pagar sus facturas, adjuntar comprobante, ver los suyos |
| `POST /api/transacciones` | Pública sin JWT (la protege la firma HMAC: es la entrada máquina a máquina del generador del docente) | | |
| Listar transacciones, estadísticas y simulador de firma | Sí | Sí | No |
| Anomalías y alertas | Ver; revisada o descartada | Ver; marcar revisada | No |
| Integridad (verificar cadena) | Sí | No | No |
| Calidad de datos | Ver reporte; ejecutar limpieza | Ver reporte | No |
| Análisis, benchmark, fidelización, predicción | Sí | Sí | No |
| Perfiles de usuario (Simple Statistics) | Sí | Sí | No |
| Modelo de IA | Ver métricas; reentrenar | Ver métricas | No |
| Panel | Completo | Vista operativa | No (ve "Pedidos") |
| Configuración (moto, gasolina, sede) | Ver y cambiar | Ver | No |
| `/api/salud` | Pública | | |

### Cómo está montado en `app.js`
| Prefijo | Montaje | Permisos finos (dentro del router) |
|---|---|---|
| `/api/salud` | público | — |
| `/api/auth` | público | `/yo` y `/yo/password` usan `autenticar` (Gómez) |
| `/api/usuarios`, `/api/categorias`, `/api/pedidos`, `/api/facturas`, `/api/pagos` | `autenticar` | por ruta, según la matriz (Gómez) |
| `/api/despacho`, `/api/grafo`, `/api/analisis`, `/api/calidad`, `/api/ia`, `/api/perfiles`, `/api/panel` | `autenticar, autorizar("admin","empleado")` | `POST /api/calidad/limpiar` y `POST /api/ia/reentrenar`: solo admin (Solorzano) |
| `/api/config` | `autenticar, autorizar("admin","empleado")` | `PUT`: solo admin (Gómez) |
| `/api/integridad` | `autenticar, autorizar("admin")` | — |
| `/api` → `catalogo.routes.js`, `transacciones.routes.js` | sin middleware en el montaje (si se pusiera, afectaría a todo `/api`) | `autenticar`/`autorizar` **por ruta**; `POST /transacciones` queda pública (Gómez) |

---

## 4. Operación (Gómez)

```js
Categoria { nombre: String único (normalizado), descripcion, activa: Boolean }

Producto  + { categoriaId: ObjectId → Categoria | null, stock: Number ≥ 0 (default 0), stockMinimo: Number (default 5) }
          // "categoria" (texto) se conserva por compatibilidad con las Actividades 1–3

Pedido    + { hash, hashAnterior,   // cadena de pedidos
              canal: "tienda" | "web" | "app" | "telefono" | "domicilio" (default "domicilio"),
              // tienda = presencial (entregado en el mostrador); los demás entran a la cola
              empleadoId: ObjectId → Usuario | null,
              creadoPor:  ObjectId → Usuario | null }
          // crear pedido descuenta stock con $inc condicionado (stock ≥ cantidad); si no alcanza → 409

Contador  { _id: "factura" | "pago", valor: Number }   // consecutivos atómicos (findOneAndUpdate + $inc)

Factura {
  numero: Number único (consecutivo desde 1),
  pedidoCodigo: Number, usuarioEmail: String, empleadoId: ObjectId | null,
  subtotal, descuento (COP), iva (19 % de subtotal − descuento), total,
  anulada: Boolean, motivoAnulacion: String, anuladaPor: ObjectId | null,
  fecha: Date,
  hash, hashAnterior
}

Pago {
  numero: Number único (consecutivo), facturaNumero: Number,
  metodo: "Efectivo" | "Tarjeta" | "Débito" | "Nequi" | "Daviplata" | "Transferencia",
  valor: Number, comprobante: String (nombre de archivo o URL), comprobanteSha256: String, fecha: Date,
  idTxn: Number   // cada pago crea una Transaccion firmada → entra al flujo de fraude existente
  hash, hashAnterior
}
```

Endpoints: `GET/POST /api/categorias`, `PATCH/DELETE /api/categorias/:id`; `POST/PATCH/DELETE /api/productos(/:codigo)`;
`GET/POST /api/facturas`, `GET /api/facturas/:numero`, `PATCH /api/facturas/:numero/anular` `{ motivo }`;
`GET/POST /api/pagos` (multipart con `comprobante`), `GET /api/pagos/:numero`.

### Hash encadenado (pedidos, facturas y pagos, cadenas separadas)
```
hash = HMAC-SHA256(HASH_SECRET, JSON canónico de los campos sin "hash", incluido hashAnterior)
       // se reutiliza serializarTransaccion/generarHash de utils/hashTransaccion.js
primer eslabón: hashAnterior = "0" × 64
anular una factura NO reescribe su hash: la anulación se registra en campos que no se firman
(anulada, motivoAnulacion, anuladaPor) — lo firmado es la factura emitida.

pedidos: se firman codigo, clienteCodigo, items, canal, fechaCreacion, empleadoId, creadoPor;
         NO estado (despacho), total ni comunaDestino (los corrige Calidad; total = Σ ítems firmados).
pagos:   se firma además comprobanteSha256 = SHA-256 del archivo del comprobante.

GET /api/integridad/verificar?coleccion=pedidos|facturas|pagos
  → { coleccion, total, valida: Boolean, primerRoto: { numero, motivo, esperado, guardado } | null }
  (en pedidos, "numero" es el código del pedido)
GET /api/integridad/comprobantes
  → { pagos, conComprobante, validos, alterados: [{ numero, guardado, actual }], faltantes, sinHuella,
      reutilizados: [{ sha256, pagos }], valido }
```

---

## 5. Calidad, algoritmos, IA y panel (Solorzano)

### Calidad de datos
```
GET  /api/calidad          → [{ modulo, total, validos, corregidos, rechazados,
                               problemas: [{ campo, tipo, cantidad }] }]
POST /api/calidad/limpiar  (admin) → mismo formato, después de aplicar la limpieza
```
`tipo` ∈ `"vacio" | "formato" | "duplicado" | "fuera_de_rango" | "no_normalizado"`.

### Algoritmos (`/api/analisis`, ya montado)
Rutas nuevas bajo el mismo prefijo; formato de tiempos:
```
GET /api/analisis/tiempos?n=1000,5000,20000
  → { filas: [{ n, algoritmo, complejidad, ms: Number (mediana de 5 corridas), ops }], entorno: { node, cpu } }
```

### Perfiles de usuario (Simple Statistics)
```
GET /api/perfiles/usuarios/:email → { email, n, media, desviacion, q1, q2, q3, iqr,
                                      limiteInferior, limiteSuperior, tasaAnulaciones, tasaDescuentos, score }
GET /api/perfiles/alertas         → [{ email, tipo: "ATIPICO_MONTO" | "ANULACIONES_EXCESIVAS", valor, umbral }]
```
Tipos nuevos de `Anomalia` (ya agregados al enum): `ATIPICO_MONTO`, `ANULACIONES_EXCESIVAS`, `IA_FRAUDE`.

### Microservicio ML (Python, `ml/`)
Escucha solo en `127.0.0.1:8000` (`ML_URL`); lo llama el backend, nunca el navegador. Timeout `ML_TIMEOUT_MS = 2000`.
```
POST /predecir
  { items: [{ idTxn, valor, hora, diaSemana, metodo, canal, firmaValida,
              txn3s, txn1h, txn24h, zMontoUsuario, ipNueva }] }
  → { resultados: [{ idTxn, probabilidad: 0..1, clase: "normal" | "fraudulenta" }] }

GET /metricas
  → { accuracy, precision, recall, f1, matriz: [[tn, fp], [fn, tp]], umbral, n, entrenadoEn }

GET /salud → { ok: true, modeloCargado: Boolean }
```
Backend: `Transaccion.clasificacionIA = { probabilidad, clase, version } | null` (ya agregado). Si el servicio
no responde, queda `null` y las tres reglas siguen funcionando.

Rutas del backend: `GET /api/ia/metricas`, `POST /api/ia/clasificar/:idTxn`, `POST /api/ia/reentrenar` (admin).

### Panel
```
GET /api/panel/resumen → { ventas: { hoy, semana, porCanal }, alertas: { abiertas, porTipo },
                           calidad: [...], benchmark: { ultimo }, modelo: { accuracy, recall, f1 } }
```

---

## 6. Variables de entorno nuevas (`backend/.env`)
| Variable | Default | Uso |
|---|---|---|
| `JWT_SECRET` | `cambia_esta_llave_jwt` (solo desarrollo) | Firma de los tokens |
| `JWT_EXPIRA` | `8h` | Vigencia del token |
| `ML_URL` | `http://127.0.0.1:8000` | Microservicio de IA |
| `ML_TIMEOUT_MS` | `2000` | Tiempo máximo de espera al microservicio |
| `IVA` | `0.19` | Impuesto de las facturas |

## 7. Flujo de Git
- `main` siempre funciona: `npm test` en verde y el frontend compila.
- Ramas cortas por bloque: `a/auth`, `a/crud`, `a/facturas-pagos`, `a/integridad` · `b/benchmark`, `b/keras`, `b/estadistica`, `b/calidad`, `b/panel`.
- Al cerrar cada bloque: `git pull origin main` en la rama, resolver, probar y abrir el PR (o hacer merge) a `main`.
- Commits pequeños, en español, que digan qué cambió.

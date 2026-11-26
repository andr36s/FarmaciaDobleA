// ── Guía de presentación (sustentación) ──────────────────────────
// La única página pensada para la sustentación: el recorrido sugerido (qué
// abrir, qué hacer y qué decir), los requisitos del docente con la página
// donde se ve cada uno, las actividades anteriores y las tecnologías.
// Para la explicación técnica, en cada página está «¿Cómo funciona?».

import { Link } from "react-router-dom";
import { CRITERIOS, criterio, REQUISITOS_DOCENTE } from "../utils/criterios.js";
import { ACTIVIDADES } from "../utils/actividades.js";
import { RUTAS } from "../rutas.js";
import { useAuth } from "../auth/AuthContext.jsx";
import Icono from "../components/Icono.jsx";

const TECNOLOGIAS = [
  "JavaScript", "Node.js", "Express", "MongoDB", "React", "Vite", "Recharts",
  "JWT", "bcrypt", "Simple Statistics", "Python", "Keras", "FastAPI",
];

const PASOS = [
  {
    ruta: "/", criterio: "bd", minutos: 1, titulo: "Presentar el proyecto",
    hacer: ["Mostrar Inicio: las áreas de la farmacia y sus páginas.", "Si lo pide, la tabla de requisitos al final de esta guía."],
    decir: "Es una plataforma que opera la farmacia y además valida, protege y analiza cada operación. Todo está en MongoDB con validaciones e índices.",
  },
  {
    ruta: "/pedidos", criterio: "operativos", minutos: 1, titulo: "Operación: un pedido completo",
    hacer: ["Crear un pedido por domicilio con dos productos.", "Ver que el stock bajó en Catálogo."],
    decir: "El stock se descuenta en una operación atómica: si un producto no alcanza, no se descuenta nada.",
  },
  {
    ruta: "/facturas", criterio: "operativos", minutos: 1, titulo: "Factura y pago",
    hacer: ["Facturar ese pedido (IVA 19 % y consecutivo).", "En Pagos, pagarla adjuntando un comprobante."],
    decir: "El pago crea una transacción firmada que pasa por la detección de fraude y por el modelo de IA.",
  },
  {
    ruta: "/despacho", criterio: "operativos", minutos: 1, titulo: "Despacho: cola, pila y Dijkstra",
    hacer: ["Atender el frente de la cola y mostrar la ruta.", "Deshacer y ver que el pedido vuelve al frente."],
    decir: "La cola es FIFO en O(1); Dijkstra da la ruta más corta y la pila permite deshacer.",
  },
  {
    ruta: "/benchmark", criterio: "algoritmos", minutos: 1, titulo: "Comparar complejidades",
    hacer: ["Medir con 1.000, 5.000, 10.000 y 100.000 (por encima de 10.000 los O(n²) se omiten: tardarían segundos)."],
    decir: "En escala log-log la pendiente es el exponente: burbuja ≈ 2, merge sort ≈ 1,1.",
  },
  {
    ruta: "/algoritmos", criterio: "algoritmos", minutos: 1, titulo: "Optimización documentada",
    hacer: ["Buscar una factura por ID.", "Medir la optimización del conteo por cliente."],
    decir: "Cambiar el doble recorrido O(n²) por un Map O(n) da el mismo resultado más de 1.000 veces más rápido.",
  },
  {
    ruta: "/modelo-ia", criterio: "ia", minutos: 1.5, titulo: "Clasificador de fraude (Keras)",
    hacer: ["Mostrar métricas y matriz de confusión.", "Clasificar pendientes y la transacción 510."],
    decir: "Importa el recall: cuántos fraudes detecta. El aumento de datos solo se aplica al entrenamiento.",
  },
  {
    ruta: "/perfiles", criterio: "ia", minutos: 1, titulo: "Anomalías por usuario (Simple Statistics)",
    hacer: ["Mostrar la alerta de empleado2 y un monto atípico."],
    decir: "Atípico respecto a ESE usuario: fuera de [Q1 − 1,5·IQR, Q3 + 1,5·IQR].",
  },
  {
    ruta: "/calidad", criterio: "limpieza", minutos: 1, titulo: "Limpieza de datos",
    hacer: ["Ver los problemas por módulo.", "Ejecutar la limpieza y ver qué se corrigió y qué queda manual."],
    decir: "Se corrige lo seguro (espacios, mayúsculas, duplicados sin uso); lo demás lo revisa una persona.",
  },
  {
    ruta: "/integridad", criterio: "integridad", minutos: 1, titulo: "Integridad",
    hacer: ["Verificar todo (cadenas válidas).", "Alterar un pedido en mongosh y verificar otra vez."],
    decir: "Cada documento firma sus datos y el hash del anterior: cualquier cambio rompe la cadena en ese punto.",
  },
  {
    ruta: "/transacciones", criterio: "integridad", minutos: 0.5, titulo: "Detección de fraude en vivo",
    hacer: ["Simular una ráfaga ×3 y alterar el valor después de firmar."],
    decir: "Ventana deslizante de 3 s y firma HMAC: la ráfaga sale sospechosa y la alterada, rechazada.",
  },
];

export default function GuiaDemo() {
  const { tieneRol } = useAuth();
  const total = PASOS.reduce((s, p) => s + p.minutos, 0);
  const enlace = (ruta) => {
    const p = RUTAS.find((r) => r.path === ruta && tieneRol(...r.roles));
    return p ? (
      <Link key={ruta} to={ruta} className="chip-pagina">
        <Icono nombre={p.icono} tamano={15} /> {p.etiqueta}
      </Link>
    ) : null;
  };

  return (
    <section>
      <header className="encabezado">
        <div>
          <h1>Guía de presentación</h1>
          <p className="texto-suave">
            Recorrido sugerido de unos {Math.round(total)} minutos. En cada página, «¿Cómo funciona?» tiene la explicación
            técnica y la pregunta probable del profesor.
          </p>
        </div>
      </header>

      <div className="panel">
        <h2>Antes de empezar</h2>
        <ul>
          <li>Tres terminales: backend (<code>npm run dev</code>), frontend (<code>npm run dev</code>) y IA (<code>python servicio.py</code> en <code>ml/</code>), o <code>iniciar.bat</code>.</li>
          <li>Datos limpios para la demo: <code>npm run seed:todo</code> en <code>backend/</code>.</li>
          <li>Entrar como admin (usuarios de demo en <code>docs/CONTRATOS.md</code>).</li>
        </ul>
      </div>

      <div className="panel">
        <h2>Criterios de evaluación del docente</h2>
        <p className="texto-suave">
          Suman 100 %. Cada tarjeta dice qué se hizo para ese criterio y en qué páginas se muestra.
        </p>
        <div className="mapa-proyecto">
          {CRITERIOS.map((c) => (
            <article key={c.id} className={`actividad-tarjeta crit-${c.id}`}>
              <div className="actividad-cabecera">
                <span className="actividad-icono"><Icono nombre={c.icono} tamano={22} /></span>
                <div>
                  <span className="actividad-numero">{c.peso} % de la nota</span>
                  <h2>{c.nombre}</h2>
                </div>
              </div>
              <div className="criterio-peso" aria-hidden="true">
                <span style={{ width: `${(c.peso / 30) * 100}%` }} />
              </div>
              <p>{c.resumen}</p>
              {c.paginas.length > 0 && (
                <nav className="actividad-paginas" aria-label={`Páginas de ${c.nombre}`}>
                  {c.paginas.map(enlace)}
                </nav>
              )}
            </article>
          ))}
        </div>
      </div>

      <h2 className="titulo-seccion-guia">Recorrido de la demo</h2>

      <ol className="guia-pasos">
        {PASOS.map((p, i) => {
          const c = criterio(p.criterio);
          const puedeAbrir = p.ruta !== "/integridad" || tieneRol("admin");
          return (
            <li key={p.ruta + p.titulo} className={`panel guia-paso crit-${c.id}`}>
              <span className="guia-numero">{i + 1}</span>
              <div>
                <h3>{p.titulo}</h3>
                <p>
                  <Icono nombre={c.icono} tamano={14} /> {c.nombre} · {c.peso} % · ~{p.minutos} min
                </p>
                <ul>
                  {p.hacer.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
                <p>
                  <strong>Qué decir:</strong> {p.decir}
                </p>
              </div>
              {puedeAbrir && (
                <Link to={p.ruta} className="chip-pagina">
                  Ir →
                </Link>
              )}
            </li>
          );
        })}
      </ol>

      <div className="panel">
        <h2>Requisitos del docente y dónde se ven</h2>
        <div className="tabla-contenedor">
          <table className="tabla">
            <thead>
              <tr>
                <th>Requisito</th>
                <th>Qué pide · criterio · dónde se muestra</th>
              </tr>
            </thead>
            <tbody>
              {REQUISITOS_DOCENTE.map((r) => (
                <tr key={r.codigo}>
                  <td className="requisito-codigo">{r.codigo}</td>
                  <td className="requisito-detalle">
                    <p className="requisito-texto">{r.texto}</p>
                    <div className="enlaces-requisito">
                      {r.criterio === "transversal" ? (
                        <span className="chip-criterio">Todos los criterios (resumen)</span>
                      ) : (
                        <span className={`chip-criterio crit-${r.criterio}`}>
                          {criterio(r.criterio).nombre} · {criterio(r.criterio).peso} %
                        </span>
                      )}
                      {r.paginas.map(enlace)}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="panel">
        <h2>Actividades anteriores</h2>
        <p className="texto-suave">
          El proyecto final se construyó sobre las tres actividades del semestre. Debajo de cada página, los requisitos de
          la actividad que cumple.
        </p>
        <div className="mapa-proyecto">
          {Object.values(ACTIVIDADES).map((a) => (
            <article key={a.numero} className={`actividad-tarjeta act-${a.numero}`}>
              <div className="actividad-cabecera">
                <span className="actividad-icono"><Icono nombre={a.icono} tamano={22} /></span>
                <div>
                  <span className="actividad-numero">Actividad {a.numero}</span>
                  <h2>{a.nombre}</h2>
                </div>
              </div>
              <p>{a.descripcion}</p>
              {a.paginas.map((p) => (
                <div key={p.ruta} className="actividad-pagina-requisitos">
                  {enlace(p.ruta)}
                  <ul>
                    {p.requisitos.map((req) => (
                      <li key={req}>
                        <Icono nombre="check" tamano={14} className="icono-ok" /> {req}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <h2>Tecnologías</h2>
        <ul className="chips-tecnologia">
          {TECNOLOGIAS.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <p className="nota-proyecto texto-suave">
          Las estructuras de datos (cola, pila, grafo, Dijkstra, ventana deslizante) y los algoritmos están hechos a
          mano, sin librerías.
        </p>
      </div>
    </section>
  );
}

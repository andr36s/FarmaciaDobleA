// ── Inicio: mapa del proyecto final ──────────────────────────────
// Personal: una tarjeta por criterio de evaluación del docente (con su peso y
// sus páginas), la tabla "requisito → dónde se ve" y las actividades
// anteriores. Cliente: accesos a sus pedidos, catálogo, facturas y pagos.

import { Link } from "react-router-dom";
import { ACTIVIDADES } from "../utils/actividades.js";
import { CRITERIOS, REQUISITOS_DOCENTE } from "../utils/criterios.js";
import { RUTAS } from "../rutas.js";
import { useAuth } from "../auth/AuthContext.jsx";

// Lo que puede hacer un cliente (no ve las páginas de las actividades).
const ACCESOS_CLIENTE = [
  { ruta: "/pedidos", icono: "📋", titulo: "Mis pedidos", texto: "Pide a domicilio y revisa el estado de tus pedidos." },
  { ruta: "/catalogo", icono: "💊", titulo: "Catálogo", texto: "Productos disponibles y sus precios." },
  { ruta: "/facturas", icono: "🧾", titulo: "Mis facturas", texto: "Facturas con IVA y lo que falta por pagar." },
  { ruta: "/pagos", icono: "💵", titulo: "Pagos", texto: "Paga tus facturas y adjunta el comprobante." },
];

const TECNOLOGIAS = [
  "JavaScript", "Node.js", "Express", "MongoDB", "React", "Vite", "Recharts",
  "JWT", "bcrypt", "Simple Statistics", "Python", "Keras", "FastAPI",
];

export default function Inicio() {
  const { usuario, tieneRol } = useAuth();
  if (!tieneRol("admin", "empleado")) {
    return (
      <section>
        <header className="encabezado">
          <div>
            <h1>Hola, {usuario?.nombre ?? "cliente"}</h1>
            <p className="texto-suave">Bienvenido a FarmaciaDobleA. ¿Qué necesitas hoy?</p>
          </div>
        </header>
        <div className="mapa-proyecto">
          {ACCESOS_CLIENTE.map((a) => (
            <article key={a.ruta} className="actividad-tarjeta act-2">
              <div className="actividad-cabecera">
                <span className="actividad-icono" aria-hidden="true">{a.icono}</span>
                <h2>{a.titulo}</h2>
              </div>
              <p>{a.texto}</p>
              <nav className="actividad-paginas">
                <Link to={a.ruta} className="chip-pagina">Abrir →</Link>
              </nav>
            </article>
          ))}
        </div>
      </section>
    );
  }

  // Nombre e icono de cada ruta que este usuario puede abrir.
  const pagina = (ruta) => RUTAS.find((r) => r.path === ruta && tieneRol(...r.roles));
  const enlace = (ruta) => {
    const p = pagina(ruta);
    return p ? (
      <Link key={ruta} to={ruta} className="chip-pagina">
        {p.icono} {p.etiqueta}
      </Link>
    ) : null;
  };

  return (
    <section>
      <header className="encabezado">
        <div>
          <h1>FarmaciaDobleA — Mapa del proyecto final</h1>
          <p className="texto-suave">
            Plataforma que recibe, valida, analiza, clasifica y predice las operaciones de una farmacia: pedidos, facturas,
            pagos y transacciones.
          </p>
        </div>
        <Link to="/guia" className="boton boton-primario">🎤 Guía de la demo</Link>
      </header>

      <p className="texto-suave">
        El menú está ordenado por los <strong>criterios de evaluación</strong> del docente. En cada página, la barra de
        arriba dice a qué criterio pertenece y el botón <strong>«¿Cómo funciona?»</strong> explica el proceso, la
        complejidad y dónde está el código.
      </p>

      <div className="mapa-proyecto">
        {CRITERIOS.map((c) => (
          <article key={c.id} className={`actividad-tarjeta crit-${c.id}`}>
            <div className="actividad-cabecera">
              <span className="actividad-icono" aria-hidden="true">{c.icono}</span>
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

      <div className="panel">
        <h2>Requisitos del docente y dónde se ven</h2>
        <div className="tabla-contenedor">
          <table className="tabla">
            <thead>
              <tr>
                <th>Requisito</th>
                <th>Qué pide</th>
                <th>Dónde se muestra</th>
              </tr>
            </thead>
            <tbody>
              {REQUISITOS_DOCENTE.map((r) => (
                <tr key={r.codigo}>
                  <td className="requisito-codigo">{r.codigo}</td>
                  <td>{r.texto}</td>
                  <td>
                    <div className="enlaces-requisito">{r.paginas.map(enlace)}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="panel">
        <h2>Actividades anteriores</h2>
        <p className="texto-suave">El proyecto final se construyó sobre las tres actividades del semestre; sus páginas llevan el chip «Act n».</p>
        <div className="mapa-proyecto">
          {Object.values(ACTIVIDADES).map((a) => (
            <article key={a.numero} className={`actividad-tarjeta act-${a.numero}`}>
              <div className="actividad-cabecera">
                <span className="actividad-icono" aria-hidden="true">{a.icono}</span>
                <div>
                  <span className="actividad-numero">Actividad {a.numero}</span>
                  <h2>{a.nombre}</h2>
                </div>
              </div>
              <p>{a.descripcion}</p>
              <nav className="actividad-paginas" aria-label={`Páginas de la actividad ${a.numero}`}>
                {a.paginas.map((p) => enlace(p.ruta))}
              </nav>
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
          Todas las estructuras de datos (cola, pila, grafo, Dijkstra, ventana deslizante) están implementadas a mano,
          sin librerías externas.
        </p>
      </div>
    </section>
  );
}

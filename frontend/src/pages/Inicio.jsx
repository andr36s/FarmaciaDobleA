// ── Inicio: mapa del proyecto por actividad académica ────────────

import { Link } from "react-router-dom";
import { ACTIVIDADES } from "../utils/actividades.js";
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

  return (
    <section>
      <header className="encabezado">
        <div>
          <h1>FarmaciaDobleA — Mapa del Proyecto</h1>
          <p className="texto-suave">Programación Avanzada · Institución Universitaria Pascual Bravo</p>
        </div>
      </header>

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
              {a.paginas.map((p) => (
                <Link key={p.ruta} to={p.ruta} className="chip-pagina">
                  {p.texto} →
                </Link>
              ))}
            </nav>
          </article>
        ))}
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

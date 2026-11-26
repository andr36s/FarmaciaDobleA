// ── Inicio: portada de la aplicación ─────────────────────────────
// Personal: saludo, accesos rápidos a lo que más se usa y una tarjeta por
// área de la farmacia (rutas.js → SECCIONES) con sus páginas.
// Cliente: accesos a sus pedidos, catálogo, facturas y pagos.

import { Link } from "react-router-dom";
import { RUTAS, SECCIONES } from "../rutas.js";
import { useAuth } from "../auth/AuthContext.jsx";

// Lo que puede hacer un cliente.
const ACCESOS_CLIENTE = [
  { ruta: "/pedidos", icono: "📋", titulo: "Mis pedidos", texto: "Pide a domicilio y revisa el estado de tus pedidos." },
  { ruta: "/catalogo", icono: "💊", titulo: "Catálogo", texto: "Productos disponibles y sus precios." },
  { ruta: "/facturas", icono: "🧾", titulo: "Mis facturas", texto: "Facturas con IVA y lo que falta por pagar." },
  { ruta: "/pagos", icono: "💵", titulo: "Pagos", texto: "Paga tus facturas y adjunta el comprobante." },
];

// Lo que el personal hace a diario, a un clic.
const ATAJOS = [
  { ruta: "/pedidos", icono: "📋", texto: "Nuevo pedido" },
  { ruta: "/despacho", icono: "🛵", texto: "Atender domicilios" },
  { ruta: "/facturas", icono: "🧾", texto: "Facturar" },
  { ruta: "/seguridad", icono: "🚨", texto: "Revisar alertas" },
];

/** Saludo según la hora del día. */
function saludo() {
  const hora = new Date().getHours();
  return hora < 12 ? "Buenos días" : hora < 19 ? "Buenas tardes" : "Buenas noches";
}

export default function Inicio() {
  const { usuario, tieneRol } = useAuth();
  const nombre = usuario?.nombre?.split(" ")[0] ?? "";

  if (!tieneRol("admin", "empleado")) {
    return (
      <section>
        <header className="encabezado">
          <div>
            <h1>{saludo()}, {nombre || "cliente"}</h1>
            <p className="texto-suave">Bienvenido a FarmaciaDobleA. ¿Qué necesitas hoy?</p>
          </div>
        </header>
        <div className="mapa-proyecto">
          {ACCESOS_CLIENTE.map((a) => (
            <article key={a.ruta} className="actividad-tarjeta area-ventas">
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

  // Páginas de un área que este usuario puede abrir.
  const paginasDe = (area) => RUTAS.filter((r) => r.seccion === area && tieneRol(...r.roles));
  const puedeAbrir = (ruta) => RUTAS.some((r) => r.path === ruta && tieneRol(...r.roles));

  return (
    <section>
      <header className="encabezado">
        <div>
          <h1>{saludo()}, {nombre}</h1>
          <p className="texto-suave">
            FarmaciaDobleA · ventas, domicilios y seguridad de los pagos de la farmacia en un solo lugar.
          </p>
        </div>
      </header>

      <nav className="atajos" aria-label="Accesos rápidos">
        {ATAJOS.filter((a) => puedeAbrir(a.ruta)).map((a) => (
          <Link key={a.ruta} to={a.ruta} className="atajo">
            <span aria-hidden="true">{a.icono}</span> {a.texto}
          </Link>
        ))}
      </nav>

      <div className="mapa-proyecto">
        {SECCIONES.filter((s) => s.id !== "general").map((s) => {
          const paginas = paginasDe(s.id);
          if (paginas.length === 0) return null;
          return (
            <article key={s.id} className={`actividad-tarjeta area-${s.id}`}>
              <div className="actividad-cabecera">
                <span className="actividad-icono" aria-hidden="true">{s.icono}</span>
                <h2>{s.titulo}</h2>
              </div>
              <p>{s.descripcion}</p>
              <nav className="actividad-paginas" aria-label={`Páginas de ${s.titulo}`}>
                {paginas.map((p) => (
                  <Link key={p.path} to={p.path} className="chip-pagina">
                    {p.icono} {p.etiqueta}
                  </Link>
                ))}
              </nav>
            </article>
          );
        })}
      </div>

      <p className="texto-suave nota-proyecto">
        ¿Cómo funciona algo? Arriba de cada página está el botón <strong>«¿Cómo funciona?»</strong> con el proceso paso a
        paso.
      </p>
    </section>
  );
}

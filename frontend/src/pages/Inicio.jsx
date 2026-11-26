// ── Inicio: portada de la aplicación ─────────────────────────────
// Personal: saludo, accesos rápidos a lo que más se usa y una tarjeta por
// área de la farmacia (rutas.js → SECCIONES) con sus páginas.
// Cliente: accesos a sus pedidos, catálogo, facturas y pagos.

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { RUTAS, SECCIONES } from "../rutas.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { obtenerResumenPanel } from "../api/inteligencia.js";
import { pesos, entero } from "../utils/formato.js";
import Icono from "../components/Icono.jsx";

/** Mini gráfica de línea (SVG, sin librerías) con la tendencia de los últimos días. */
function MiniGrafica({ valores }) {
  if (valores.length < 2) return null;
  const max = Math.max(...valores);
  const min = Math.min(...valores);
  const puntos = valores
    .map((v, i) => `${(i / (valores.length - 1)) * 100},${28 - ((v - min) / (max - min || 1)) * 24 - 2}`)
    .join(" ");
  return (
    <svg viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={puntos} fill="none" stroke="#6ee7b7" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

// Lo que puede hacer un cliente.
const ACCESOS_CLIENTE = [
  { ruta: "/pedidos", icono: "pedidos", titulo: "Mis pedidos", texto: "Pide a domicilio y revisa el estado de tus pedidos." },
  { ruta: "/catalogo", icono: "catalogo", titulo: "Catálogo", texto: "Productos disponibles y sus precios." },
  { ruta: "/facturas", icono: "facturas", titulo: "Mis facturas", texto: "Facturas con IVA y lo que falta por pagar." },
  { ruta: "/pagos", icono: "pagos", titulo: "Pagos", texto: "Paga tus facturas y adjunta el comprobante." },
];

// Lo que el personal hace a diario, a un clic.
const ATAJOS = [
  { ruta: "/pedidos", icono: "pedidos", texto: "Nuevo pedido" },
  { ruta: "/despacho", icono: "despacho", texto: "Atender domicilios" },
  { ruta: "/facturas", icono: "facturas", texto: "Facturar" },
  { ruta: "/seguridad", icono: "alertas", texto: "Revisar alertas" },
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
                <span className="actividad-icono"><Icono nombre={a.icono} tamano={22} /></span>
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

  return <InicioPersonal nombre={nombre} tieneRol={tieneRol} />;
}

/** Inicio del personal: portada con cifras en vivo, accesos rápidos y áreas. */
function InicioPersonal({ nombre, tieneRol }) {
  const [resumen, setResumen] = useState(null);
  useEffect(() => {
    obtenerResumenPanel().then(setResumen).catch(() => setResumen(null)); // sin cifras si la API no responde
  }, []);

  // Páginas de un área que este usuario puede abrir.
  const paginasDe = (area) => RUTAS.filter((r) => r.seccion === area && tieneRol(...r.roles));
  const puedeAbrir = (ruta) => RUTAS.some((r) => r.path === ruta && tieneRol(...r.roles));
  // La fecha se calcula una vez al abrir la página (no en cada render).
  const [hoy] = useState(() => {
    const texto = new Date().toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long" });
    return texto.charAt(0).toUpperCase() + texto.slice(1); // "Jueves, 26 de noviembre"
  });

  return (
    <section>
      <header className="portada">
        <h1>{saludo()}, {nombre}</h1>
        <p className="portada-fecha">{hoy} · así va la farmacia</p>
        <div className="portada-cifras">
          <Link to="/panel" className="cifra">
            <small>Ventas de hoy</small>
            <strong>{resumen ? pesos(resumen.ventas.hoy.valor) : "—"}</strong>
            <span>{resumen ? `${entero(resumen.ventas.hoy.pedidos)} pedidos` : "cargando…"}</span>
          </Link>
          <Link to="/panel" className="cifra">
            <small>Últimos 7 días</small>
            <strong>{resumen ? pesos(resumen.ventas.semana.valor) : "—"}</strong>
            {resumen && <MiniGrafica valores={resumen.ventas.porDia.map((d) => d.valor)} />}
          </Link>
          <Link to="/despacho" className="cifra">
            <small>Domicilios en cola</small>
            <strong>{resumen ? entero(resumen.despacho.enCola) : "—"}</strong>
            <span>{resumen ? `${entero(resumen.despacho.entregas)} entregados` : "cargando…"}</span>
          </Link>
          <Link to="/seguridad" className="cifra">
            <small>Alertas abiertas</small>
            <strong>{resumen ? entero(resumen.alertas.abiertas) : "—"}</strong>
            <span>{resumen ? "por revisar" : "cargando…"}</span>
          </Link>
        </div>
      </header>

      <nav className="atajos" aria-label="Accesos rápidos">
        {ATAJOS.filter((a) => puedeAbrir(a.ruta)).map((a) => (
          <Link key={a.ruta} to={a.ruta} className="atajo">
            <span><Icono nombre={a.icono} /></span> {a.texto}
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
                <span className="actividad-icono"><Icono nombre={s.icono} tamano={22} /></span>
                <h2>{s.titulo}</h2>
              </div>
              <p>{s.descripcion}</p>
              <nav className="actividad-paginas" aria-label={`Páginas de ${s.titulo}`}>
                {paginas.map((p) => (
                  <Link key={p.path} to={p.path} className="chip-pagina">
                    <Icono nombre={p.icono} tamano={15} /> {p.etiqueta}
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

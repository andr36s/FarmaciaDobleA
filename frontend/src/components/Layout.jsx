import { useEffect, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { obtenerSalud } from "../api/cliente.js";
import { actividadDeRuta } from "../utils/actividades.js";

const ENLACES = [
  { ruta: "/", texto: "Inicio", icono: "🏠" },
  { ruta: "/despacho", texto: "Despacho", icono: "🛵", destacado: true },
  { ruta: "/pedidos", texto: "Pedidos", icono: "📋" },
  { ruta: "/mapa", texto: "Mapa", icono: "🗺️" },
  { ruta: "/analisis", texto: "Análisis", icono: "📊" },
  { ruta: "/fidelizacion", texto: "Fidelización", icono: "🎁" },
  { ruta: "/prediccion", texto: "Predicción", icono: "📈" },
  { ruta: "/transacciones", texto: "Transacciones", icono: "💳" },
  { ruta: "/seguridad", texto: "Seguridad", icono: "🛡️" },
];

const INTERVALO_SALUD_MS = 15000;

/** Estructura general: barra lateral con navegación + contenido de la página. */
export default function Layout() {
  const [conectado, setConectado] = useState(null); // null = comprobando

  // Consulta /api/salud periódicamente para mostrar si el backend responde.
  useEffect(() => {
    let activo = true;
    const comprobar = () =>
      obtenerSalud()
        .then((r) => activo && setConectado(r.baseDatos === "conectada"))
        .catch(() => activo && setConectado(false));
    comprobar();
    const id = setInterval(comprobar, INTERVALO_SALUD_MS);
    return () => {
      activo = false;
      clearInterval(id);
    };
  }, []);

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="marca">
          <span className="marca-logo" aria-hidden="true">+</span>
          <div>
            <strong>FarmaciaDobleA</strong>
            <small>Domicilios · Medellín</small>
          </div>
        </div>

        <nav className="menu">
          {ENLACES.map((e) => {
            const actividad = actividadDeRuta(e.ruta); // null en Inicio: no lleva chip
            return (
            <NavLink
              key={e.ruta}
              to={e.ruta}
              end={e.ruta === "/"}
              className={({ isActive }) =>
                `menu-enlace${isActive ? " activo" : ""}${e.destacado ? " destacado" : ""}`
              }
            >
              <span className="menu-icono" aria-hidden="true">{e.icono}</span>
              {e.texto}
              {actividad && <span className={`chip-act act-${actividad}`}>Act {actividad}</span>}
            </NavLink>
            );
          })}
        </nav>

        <div className={`estado-api ${conectado === null ? "" : conectado ? "ok" : "error"}`}>
          <span className="punto" />
          {conectado === null ? "Comprobando API…" : conectado ? "API conectada" : "API sin conexión"}
        </div>
      </aside>

      <main className="contenido">
        <Outlet />
      </main>
    </div>
  );
}

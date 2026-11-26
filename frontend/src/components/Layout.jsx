// ── Estructura de la app: menú lateral + página actual ───────────
// El menú sale de rutas.js y solo muestra lo que el rol del usuario puede ver.
// También indica si la API está conectada.

import { useEffect, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { obtenerSalud } from "../api/cliente.js";
import { actividadDeRuta } from "../utils/actividades.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { RUTAS, SECCIONES } from "../rutas.js";
import ComoFunciona from "./ComoFunciona.jsx";

const INTERVALO_SALUD_MS = 15000;

/** Estructura general: barra lateral con navegación + contenido de la página. */
export default function Layout() {
  const [conectado, setConectado] = useState(null); // null = comprobando
  const { usuario, tieneRol, cerrarSesion } = useAuth();
  const personal = tieneRol("admin", "empleado");

  // Menú: solo las páginas que el rol del usuario puede ver, agrupadas por sección.
  const visibles = RUTAS.filter((r) => tieneRol(...r.roles));
  const secciones = SECCIONES.map((s) => ({ ...s, rutas: visibles.filter((r) => r.seccion === s.id) })).filter(
    (s) => s.rutas.length > 0
  );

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
          {secciones.map((s) => (
            <div key={s.id} className="menu-seccion">
              {/* El cliente no necesita el peso de cada criterio: solo el nombre. */}
              <span className="menu-seccion-titulo">{personal ? s.titulo : s.titulo.split(" · ")[0]}</span>
              {s.rutas.map((e) => {
                const actividad = actividadDeRuta(e.path); // null si no es de las Actividades 1–3
                return (
                  <NavLink
                    key={e.path}
                    to={e.path}
                    end={e.path === "/"}
                    className={({ isActive }) =>
                      `menu-enlace${isActive ? " activo" : ""}${e.destacado ? " destacado" : ""}`
                    }
                  >
                    <span className="menu-icono" aria-hidden="true">{e.icono}</span>
                    {e.etiqueta}
                    {actividad && <span className={`chip-act act-${actividad}`}>Act {actividad}</span>}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        {usuario && (
          <div className="sesion">
            <span>
              <strong>{usuario.nombre}</strong>
              <small>{usuario.rol}</small>
            </span>
            <button type="button" className="sesion-salir" onClick={cerrarSesion}>
              Salir
            </button>
          </div>
        )}

        <div className={`estado-api ${conectado === null ? "" : conectado ? "ok" : "error"}`}>
          <span className="punto" />
          {conectado === null ? "Comprobando API…" : conectado ? "API conectada" : "API sin conexión"}
        </div>
      </aside>

      <main className="contenido">
        {/* Dónde estás y cómo funciona la página (solo personal: es para explicar el sistema). */}
        {personal && <ComoFunciona />}
        <Outlet />
      </main>
    </div>
  );
}

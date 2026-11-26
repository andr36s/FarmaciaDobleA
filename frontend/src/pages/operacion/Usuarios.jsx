// ── Usuarios: lista, creación, rol y desactivación ───────────────
// Dueño: Gómez. Admin: todo. Empleado: ver y crear clientes (el backend lo exige).

import { useCallback, useEffect, useState } from "react";
import { obtenerUsuarios, crearUsuario, actualizarUsuario, desactivarUsuario } from "../../api/operacion.js";
import { obtenerClientes } from "../../api/cliente.js";
import { useAuth } from "../../auth/AuthContext.jsx";
import { fechaCorta } from "../../utils/formato.js";

const ROLES = ["admin", "empleado", "cliente"];
const VACIO = { email: "", nombre: "", password: "", rol: "cliente", clienteCodigo: "" };

export default function Usuarios() {
  const { usuario: yo, tieneRol } = useAuth();
  const esAdmin = tieneRol("admin");
  const [rol, setRol] = useState("");
  const [datos, setDatos] = useState(null);
  const [clientes, setClientes] = useState([]);
  const [aviso, setAviso] = useState(null);

  const cargar = useCallback(() => {
    obtenerUsuarios(rol)
      .then(setDatos)
      .catch((e) => setAviso({ tipo: "error", texto: e.message }));
  }, [rol]);
  useEffect(cargar, [cargar]);
  useEffect(() => {
    obtenerClientes().then(setClientes).catch(() => setClientes([]));
  }, []);

  async function ejecutar(accion, exito) {
    setAviso(null);
    try {
      await accion();
      setAviso({ tipo: "exito", texto: exito });
      cargar();
    } catch (e) {
      setAviso({ tipo: "error", texto: e.message });
    }
  }

  return (
    <section>
      <header className="encabezado">
        <div>
          <h1>Usuarios</h1>
          <p className="texto-suave">
            {esAdmin ? "Crear usuarios, asignar roles y desactivar cuentas." : "Como empleado puedes ver y crear clientes."}
          </p>
        </div>
      </header>

      {aviso && <div className={`aviso aviso-${aviso.tipo}`}>{aviso.texto}</div>}

      <div className="pedidos-grid">
        <FormularioUsuario
          esAdmin={esAdmin}
          clientes={clientes}
          alCrear={(datosNuevos) => ejecutar(() => crearUsuario(datosNuevos), `Usuario ${datosNuevos.email} creado`)}
        />

        <div className="panel">
          <div className="panel-cabecera">
            <h2>Usuarios registrados</h2>
            {esAdmin && (
              <select className="campo campo-pequeno" value={rol} onChange={(e) => setRol(e.target.value)} aria-label="Filtrar por rol">
                <option value="">Todos los roles</option>
                {ROLES.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            )}
          </div>
          {!datos && <p className="cargando">Cargando…</p>}
          {datos && (
            <div className="tabla-contenedor">
              <table className="tabla">
                <thead>
                  <tr>
                    <th>Usuario</th>
                    <th>Rol</th>
                    <th>Cliente</th>
                    <th>Último acceso</th>
                    <th>Estado</th>
                    {esAdmin && <th>Acciones</th>}
                  </tr>
                </thead>
                <tbody>
                  {datos.usuarios.map((u) => (
                    <tr key={u.id} className={u.activo ? "" : "fila-atenuada"}>
                      <td>
                        <strong>{u.nombre}</strong>
                        <div className="texto-suave">{u.email}</div>
                      </td>
                      <td>
                        {esAdmin && u.id !== yo?.id ? (
                          <select
                            className="campo campo-pequeno"
                            value={u.rol}
                            aria-label={`Rol de ${u.email}`}
                            onChange={(e) => {
                              const nuevo = e.target.value;
                              // Un cliente necesita su ficha de cliente: se pide aparte.
                              const extra = nuevo === "cliente" ? { clienteCodigo: Number(prompt("Código del cliente") ?? "") } : {};
                              ejecutar(() => actualizarUsuario(u.id, { rol: nuevo, ...extra }), `Rol de ${u.email}: ${nuevo}`);
                            }}
                          >
                            {ROLES.map((r) => (
                              <option key={r} value={r}>{r}</option>
                            ))}
                          </select>
                        ) : (
                          <span className="etiqueta">{u.rol}</span>
                        )}
                      </td>
                      <td>{u.clienteCodigo ?? "—"}</td>
                      <td className="texto-suave">{u.ultimoAcceso ? fechaCorta(u.ultimoAcceso) : "nunca"}</td>
                      <td>
                        <span className={`insignia ${u.activo ? "insignia-entregado" : "insignia-cancelado"}`}>
                          {u.activo ? "activo" : "inactivo"}
                        </span>
                      </td>
                      {esAdmin && (
                        <td>
                          {u.id !== yo?.id &&
                            (u.activo ? (
                              <button
                                type="button"
                                className="boton boton-pequeno boton-peligro"
                                onClick={() => ejecutar(() => desactivarUsuario(u.id), `${u.email} desactivado`)}
                              >
                                Desactivar
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="boton boton-pequeno boton-secundario"
                                onClick={() => ejecutar(() => actualizarUsuario(u.id, { activo: true }), `${u.email} reactivado`)}
                              >
                                Reactivar
                              </button>
                            ))}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function FormularioUsuario({ esAdmin, clientes, alCrear }) {
  const [form, setForm] = useState(VACIO);
  const cambiar = (campo) => (e) => setForm((f) => ({ ...f, [campo]: e.target.value }));
  const rol = esAdmin ? form.rol : "cliente";

  function enviar(evento) {
    evento.preventDefault();
    alCrear({
      email: form.email,
      nombre: form.nombre,
      password: form.password,
      rol,
      clienteCodigo: rol === "cliente" ? Number(form.clienteCodigo) : undefined,
    });
    setForm(VACIO);
  }

  return (
    <form className="panel formulario" onSubmit={enviar}>
      <div className="panel-cabecera">
        <h2>Nuevo usuario</h2>
      </div>
      <label className="etiqueta-campo">
        Nombre
        <input className="campo" value={form.nombre} onChange={cambiar("nombre")} required minLength={2} />
      </label>
      <label className="etiqueta-campo">
        Correo
        <input className="campo" type="email" value={form.email} onChange={cambiar("email")} required />
      </label>
      <label className="etiqueta-campo">
        Contraseña (mínimo 8 caracteres)
        <input className="campo" type="password" value={form.password} onChange={cambiar("password")} required minLength={8} autoComplete="new-password" />
      </label>
      {esAdmin && (
        <label className="etiqueta-campo">
          Rol
          <select className="campo" value={form.rol} onChange={cambiar("rol")}>
            {ROLES.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        </label>
      )}
      {rol === "cliente" && (
        <label className="etiqueta-campo">
          Ficha de cliente (comuna de entrega)
          <select className="campo" value={form.clienteCodigo} onChange={cambiar("clienteCodigo")} required>
            <option value="">Selecciona…</option>
            {clientes.map((c) => (
              <option key={c.codigo} value={c.codigo}>
                {c.codigo} · {c.nombre}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="formulario-pie">
        <span className="texto-suave">La contraseña se guarda cifrada (bcrypt)</span>
        <button className="boton boton-primario">Crear</button>
      </div>
    </form>
  );
}

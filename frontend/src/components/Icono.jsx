// ── Íconos de línea (SVG, sin librerías) ─────────────────────────
// Un solo estilo para toda la app: trazo de 1,8 px, esquinas redondeadas y
// el color del texto (currentColor). Reemplazan a los emojis: se ven igual
// en cualquier computador y combinan con la tipografía.
//   <Icono nombre="pedidos" />        tamaño 18 px
//   <Icono nombre="alerta" tamano={22} />

const TRAZOS = {
  inicio: ["M3 10.5 12 3l9 7.5", "M5 9.5V21h14V9.5", "M10 21v-6h4v6"],
  panel: ["M3 3h8v8H3z", "M13 3h8v5h-8z", "M13 10h8v11h-8z", "M3 13h8v8H3z"],
  pedidos: ["M9 4h6v3H9z", "M9 5.5H6a1 1 0 0 0-1 1V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6.5a1 1 0 0 0-1-1h-3", "M9 12h6", "M9 16h4"],
  catalogo: ["m10.5 20.5-7-7a4.95 4.95 0 0 1 7-7l7 7a4.95 4.95 0 0 1-7 7Z", "m7 10 7 7"],
  facturas: ["M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z", "M9 8h6", "M9 12h6", "M9 16h3"],
  pagos: ["M3 6h18v12H3z", "M3 10h18", "M7 15h3"],
  despacho: ["M5 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0", "M15 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0", "M9 17h6", "M3 17V7h11v10", "M14 10h4l3 3v4h-2"],
  mapa: ["M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z", "M9 4v14", "M15 6v14"],
  demanda: ["M3 17 9 11l4 4 8-8", "M15 7h6v6"],
  perfiles: ["M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", "M2 21a7 7 0 0 1 14 0", "M16 3.5a4 4 0 0 1 0 7", "M22 21a7 7 0 0 0-4-6.3"],
  consultas: ["M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z", "m21 21-5-5"],
  rendimiento: ["M12 14 16 9", "M3.5 18a9 9 0 1 1 17 0", "M12 14h.01"],
  complejidad: ["M4 20V10", "M10 20V4", "M16 20v-7", "M22 20H2"],
  fidelizacion: ["M3 8h18v4H3z", "M5 12v9h14v-9", "M12 8v13", "M12 8S10 3 7.5 4 9 8 12 8z", "M12 8s2-5 4.5-4S15 8 12 8z"],
  transacciones: ["M7 7h13", "m16 3 4 4-4 4", "M17 17H4", "m8 13-4 4 4 4"],
  fraude: ["M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z", "M12 8v5", "M12 16h.01"],
  alertas: ["M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8", "M10.3 20a2 2 0 0 0 3.4 0"],
  integridad: ["M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7", "M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"],
  usuarios: ["M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", "M4 21a8 8 0 0 1 16 0"],
  calidad: ["M12 3v4", "M12 17v4", "M3 12h4", "M17 12h4", "m6 6 2 2", "m16 16 2 2", "m6 18 2-2", "m16 8 2-2"],
  guia: ["M3 4h18v12H3z", "M12 16v4", "M8 20h8", "m10 8 4 2-4 2z"],
  ventas: ["M3 4h2l2.4 11h11l2-8H6.2", "M9 20h.01", "M18 20h.01"],
  domicilios: ["M5 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0", "M15 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0", "M9 17h6", "M3 17V7h11v10", "M14 10h4l3 3v4h-2"],
  analisis: ["M3 3v18h18", "m7 15 4-4 3 3 6-6"],
  seguridad: ["M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z", "m9 12 2 2 4-4"],
  administracion: ["M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", "M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"],
  basedatos: ["M12 8c4.4 0 8-1.3 8-3s-3.6-3-8-3-8 1.3-8 3 3.6 3 8 3z", "M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5", "M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"],
  ia: ["M9 3v2", "M15 3v2", "M9 19v2", "M15 19v2", "M3 9h2", "M3 15h2", "M19 9h2", "M19 15h2", "M6 6h12v12H6z", "M10 10h4v4h-4z"],
  check: ["m5 12 5 5L20 7"],
  checkCirculo: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "m8 12 3 3 5-6"],
  xCirculo: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "m15 9-6 6", "m9 9 6 6"],
  alerta: ["M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z", "M12 9v4", "M12 17h.01"],
  rayo: ["M13 2 3 14h9l-1 8 10-12h-9z"],
};

/** Ícono de línea por nombre. Si el nombre no existe no dibuja nada. */
export default function Icono({ nombre, tamano = 18, className = "", titulo }) {
  const trazos = TRAZOS[nombre];
  if (!trazos) return null;
  return (
    <svg
      className={`icono ${className}`}
      viewBox="0 0 24 24"
      width={tamano}
      height={tamano}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      role={titulo ? "img" : undefined}
      aria-label={titulo}
      aria-hidden={titulo ? undefined : true}
    >
      {trazos.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

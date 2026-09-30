// Colores y estilos compartidos por las gráficas (recharts).
// Paleta categórica validada (orden fijo): ámbar, verde, azul, magenta.
// Ámbar y verde quedan en la franja mínima para protanopía, por eso en las
// gráficas donde aparecen juntos se diferencian también por el trazo
// (continuo / discontinuo) y llevan etiqueta directa.

export const SERIES = {
  lineal: "#c98100",
  binaria: "#13925e",
  total: "#2d6db3",
  recursivo: "#c2417f",
};

export const TINTA = "#15231d";
export const TEXTO_SUAVE = "#5d6e66";
export const REJILLA = "#e5ece8";

export const ejeProps = {
  stroke: REJILLA,
  tick: { fill: TEXTO_SUAVE, fontSize: 12 },
  tickLine: false,
};

export const tooltipProps = {
  contentStyle: {
    borderRadius: 10,
    border: "1px solid #dde7e2",
    boxShadow: "0 4px 16px rgb(16 40 30 / 10%)",
    fontSize: 13,
  },
  labelStyle: { color: TINTA, fontWeight: 700, marginBottom: 4 },
};

export const leyendaProps = {
  iconType: "plainline",
  wrapperStyle: { fontSize: 13, color: TEXTO_SUAVE, paddingTop: 8 },
};

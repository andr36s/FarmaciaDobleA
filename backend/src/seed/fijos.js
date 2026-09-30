// ── Datos fijos: comunas (nodos), vías (aristas) y catálogo ──────

// 16 comunas de Medellín. Coordenadas para un lienzo SVG de 800x600,
// con el norte arriba y el río Medellín pasando aproximadamente por el centro
// (x ≈ 400): nororiente a la derecha arriba, occidente a la izquierda,
// El Poblado y Guayabal al sur.
export const NODOS = [
  { id: "popular", nombre: "Popular", x: 560, y: 60 },
  { id: "santacruz", nombre: "Santa Cruz", x: 450, y: 80 },
  { id: "manrique", nombre: "Manrique", x: 600, y: 170 },
  { id: "aranjuez", nombre: "Aranjuez", x: 470, y: 190 },
  { id: "castilla", nombre: "Castilla", x: 340, y: 150 },
  { id: "doce", nombre: "Doce de Octubre", x: 230, y: 70 },
  { id: "robledo", nombre: "Robledo", x: 170, y: 200 },
  { id: "villahermosa", nombre: "Villa Hermosa", x: 610, y: 290 },
  { id: "buenosaires", nombre: "Buenos Aires", x: 590, y: 390 },
  { id: "candelaria", nombre: "La Candelaria", x: 460, y: 320 },
  { id: "laureles", nombre: "Laureles-Estadio", x: 310, y: 300 },
  { id: "america", nombre: "La América", x: 200, y: 320 },
  { id: "sanjavier", nombre: "San Javier", x: 90, y: 300 },
  { id: "poblado", nombre: "El Poblado", x: 560, y: 520 },
  { id: "guayabal", nombre: "Guayabal", x: 380, y: 520 },
  { id: "belen", nombre: "Belén", x: 260, y: 430 },
];

// Vías entre comunas con distancias aproximadas en km (grafo NO dirigido:
// cada arista se guarda una sola vez y el Grafo la agrega en ambos sentidos).
export const ARISTAS = [
  { origen: "popular", destino: "santacruz", km: 2.0 },
  { origen: "popular", destino: "manrique", km: 2.5 },
  { origen: "santacruz", destino: "aranjuez", km: 2.2 },
  { origen: "manrique", destino: "aranjuez", km: 2.0 },
  { origen: "aranjuez", destino: "castilla", km: 3.0 },
  { origen: "castilla", destino: "doce", km: 2.5 },
  { origen: "castilla", destino: "robledo", km: 3.5 },
  { origen: "doce", destino: "robledo", km: 3.0 },
  { origen: "aranjuez", destino: "candelaria", km: 3.0 },
  { origen: "manrique", destino: "villahermosa", km: 3.0 },
  { origen: "villahermosa", destino: "candelaria", km: 2.5 },
  { origen: "villahermosa", destino: "buenosaires", km: 2.0 },
  { origen: "buenosaires", destino: "candelaria", km: 2.0 },
  { origen: "buenosaires", destino: "poblado", km: 4.0 },
  { origen: "candelaria", destino: "laureles", km: 3.0 },
  { origen: "candelaria", destino: "poblado", km: 4.5 },
  { origen: "castilla", destino: "laureles", km: 4.0 },
  { origen: "robledo", destino: "laureles", km: 3.5 },
  { origen: "robledo", destino: "sanjavier", km: 4.0 },
  { origen: "laureles", destino: "america", km: 2.0 },
  { origen: "america", destino: "sanjavier", km: 2.5 },
  { origen: "laureles", destino: "belen", km: 3.0 },
  { origen: "america", destino: "belen", km: 3.0 },
  { origen: "belen", destino: "guayabal", km: 2.5 },
  { origen: "guayabal", destino: "poblado", km: 3.5 },
];

// Catálogo de productos genéricos de farmacia (precios de referencia en COP).
export const PRODUCTOS = [
  { codigo: 1, nombre: "Acetaminofén 500 mg x 10 tabletas", categoria: "Analgésicos", precio: 3500 },
  { codigo: 2, nombre: "Ibuprofeno 400 mg x 10 tabletas", categoria: "Analgésicos", precio: 6800 },
  { codigo: 3, nombre: "Naproxeno 250 mg x 10 tabletas", categoria: "Analgésicos", precio: 7500 },
  { codigo: 4, nombre: "Loratadina 10 mg x 10 tabletas", categoria: "Antialérgicos", precio: 5200 },
  { codigo: 5, nombre: "Cetirizina 10 mg x 10 tabletas", categoria: "Antialérgicos", precio: 6000 },
  { codigo: 6, nombre: "Omeprazol 20 mg x 14 cápsulas", categoria: "Gastrointestinal", precio: 8900 },
  { codigo: 7, nombre: "Loperamida 2 mg x 6 tabletas", categoria: "Gastrointestinal", precio: 4200 },
  { codigo: 8, nombre: "Suero oral 500 ml", categoria: "Hidratación", precio: 4800 },
  { codigo: 9, nombre: "Sales de rehidratación oral (sobre)", categoria: "Hidratación", precio: 2500 },
  { codigo: 10, nombre: "Vitamina C 500 mg x 30 tabletas", categoria: "Vitaminas", precio: 12500 },
  { codigo: 11, nombre: "Complejo B x 30 tabletas", categoria: "Vitaminas", precio: 15900 },
  { codigo: 12, nombre: "Alcohol antiséptico 350 ml", categoria: "Primeros auxilios", precio: 7200 },
  { codigo: 13, nombre: "Gasas estériles x 10", categoria: "Primeros auxilios", precio: 4500 },
  { codigo: 14, nombre: "Curitas x 20", categoria: "Primeros auxilios", precio: 5500 },
  { codigo: 15, nombre: "Esparadrapo 1 pulgada", categoria: "Primeros auxilios", precio: 3900 },
  { codigo: 16, nombre: "Tapabocas x 10", categoria: "Protección", precio: 6500 },
  { codigo: 17, nombre: "Gel antibacterial 250 ml", categoria: "Protección", precio: 9800 },
  { codigo: 18, nombre: "Crema antipañalitis 60 g", categoria: "Cuidado del bebé", precio: 14500 },
  { codigo: 19, nombre: "Jarabe para la tos 120 ml", categoria: "Respiratorio", precio: 16800 },
  { codigo: 20, nombre: "Termómetro digital", categoria: "Dispositivos", precio: 18900 },
];

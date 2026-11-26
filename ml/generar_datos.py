"""Genera un dataset SINTÉTICO de transacciones etiquetadas (normal / fraude).

Uso (dentro de ml/, con el venv activado):
    python generar_datos.py            # 20.000 filas en datos/generados/transacciones.csv

¿Por qué sintético? Las transacciones reales del proyecto no traen una
etiqueta "esto fue fraude" confirmada. Se simulan los patrones que la
farmacia conoce, con ruido para que el problema no sea trivial:

  1. Ráfaga: muchas compras del mismo usuario en segundos (txn3s, txn1h altos).
  2. Monto atípico: muy por encima de lo que el usuario suele pagar (z alto).
  3. Cuenta tomada: IP nueva + madrugada + monto alto + método digital.
  4. Firma inválida: el hash no coincide (datos alterados).

Y casos "difíciles": clientes normales que hacen una compra grande o desde
una IP nueva (no son fraude), y fraudes discretos que se parecen a lo normal.
Semilla fija: el mismo comando produce siempre el mismo archivo.
"""

import argparse
import csv
import os

import numpy as np

from caracteristicas import CANALES

CARPETA = os.path.join(os.path.dirname(__file__), "datos", "generados")
ARCHIVO = os.path.join(CARPETA, "transacciones.csv")
COLUMNAS = ["valor", "hora", "diaSemana", "metodo", "canal", "firmaValida",
            "txn3s", "txn1h", "txn24h", "zMontoUsuario", "ipNueva", "etiqueta"]

METODOS_NORMAL = (["Efectivo", "Tarjeta", "Nequi", "Daviplata", "Débito", "Transferencia"],
                  [0.30, 0.25, 0.18, 0.10, 0.10, 0.07])
METODOS_FRAUDE = (["Tarjeta", "Nequi", "Daviplata", "Transferencia", "Débito", "Efectivo"],
                  [0.40, 0.20, 0.15, 0.15, 0.08, 0.02])


def normal(rng):
    """Compra típica de la farmacia: horario diurno, montos moderados."""
    valor = float(np.clip(rng.lognormal(mean=10.4, sigma=0.7), 3_000, 400_000))
    hora = int(np.clip(rng.normal(14, 3.5), 6, 22))
    fila = {
        "valor": round(valor, -2),
        "hora": hora,
        "diaSemana": int(rng.integers(0, 7)),
        "metodo": rng.choice(METODOS_NORMAL[0], p=METODOS_NORMAL[1]),
        "canal": rng.choice(CANALES, p=[0.27, 0.17, 0.12, 0.08, 0.23, 0.13]),
        "firmaValida": bool(rng.random() > 0.003),
        "txn3s": int(rng.random() < 0.03),
        "txn1h": int(rng.poisson(0.4)),
        "txn24h": int(rng.poisson(1.5)),
        "zMontoUsuario": float(rng.normal(0, 1)),
        "ipNueva": bool(rng.random() < 0.08),
        "etiqueta": 0,
    }
    # Casos difíciles: compra grande legítima o celular nuevo.
    if rng.random() < 0.04:
        fila["valor"] = round(float(rng.uniform(400_000, 1_500_000)), -2)
        fila["zMontoUsuario"] = float(rng.uniform(2, 5))
    if rng.random() < 0.03:
        fila["ipNueva"] = True
        fila["hora"] = int(rng.integers(0, 6))
    return fila


def fraude(rng):
    """Un fraude con uno o varios patrones; a veces discreto."""
    fila = normal(rng)
    fila["etiqueta"] = 1
    fila["metodo"] = rng.choice(METODOS_FRAUDE[0], p=METODOS_FRAUDE[1])
    patron = rng.choice(["rafaga", "atipico", "cuenta", "firma", "discreto"], p=[0.30, 0.25, 0.25, 0.10, 0.10])
    if patron == "rafaga":
        fila.update(txn3s=int(rng.integers(2, 6)), txn1h=int(rng.integers(4, 12)), txn24h=int(rng.integers(6, 20)))
    elif patron == "atipico":
        fila.update(valor=round(float(rng.uniform(500_000, 3_000_000)), -2), zMontoUsuario=float(rng.uniform(3, 9)))
    elif patron == "cuenta":
        fila.update(ipNueva=True, hora=int(rng.choice([0, 1, 2, 3, 4, 23])),
                    valor=round(float(rng.uniform(200_000, 1_500_000)), -2),
                    zMontoUsuario=float(rng.uniform(1.5, 6)), canal="web")
    elif patron == "firma":
        fila["firmaValida"] = False
    else:  # discreto: se parece a lo normal, solo algo raro
        fila.update(txn1h=int(rng.integers(2, 5)), zMontoUsuario=float(rng.uniform(1, 3)))
    return fila


def generar(n=20_000, proporcion_fraude=0.08, semilla=42):
    rng = np.random.default_rng(semilla)
    filas = [fraude(rng) if rng.random() < proporcion_fraude else normal(rng) for _ in range(n)]
    for f in filas:  # numpy.str_ → str para el CSV
        f["metodo"], f["canal"] = str(f["metodo"]), str(f["canal"])
    return filas


def guardar(filas, ruta=ARCHIVO):
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    with open(ruta, "w", newline="", encoding="utf-8") as archivo:
        escritor = csv.DictWriter(archivo, fieldnames=COLUMNAS)
        escritor.writeheader()
        escritor.writerows(filas)
    return ruta


def leer(ruta=ARCHIVO):
    with open(ruta, encoding="utf-8") as archivo:
        filas = list(csv.DictReader(archivo))
    for f in filas:
        for campo in ["valor", "zMontoUsuario"]:
            f[campo] = float(f[campo])
        for campo in ["hora", "diaSemana", "txn3s", "txn1h", "txn24h", "etiqueta"]:
            f[campo] = int(f[campo])
        for campo in ["firmaValida", "ipNueva"]:
            f[campo] = f[campo] == "True"
    return filas


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--n", type=int, default=20_000)
    parser.add_argument("--fraude", type=float, default=0.08)
    args = parser.parse_args()
    filas = generar(args.n, args.fraude)
    ruta = guardar(filas)
    fraudes = sum(f["etiqueta"] for f in filas)
    print(f"{len(filas)} transacciones ({fraudes} fraudes, {fraudes / len(filas):.1%}) → {ruta}")

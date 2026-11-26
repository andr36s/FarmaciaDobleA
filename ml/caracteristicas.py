"""Convierte una transacción (las 11 características del contrato) en el
vector numérico que entra a la red. Lo usan entrenar.py y servicio.py, así
el modelo siempre recibe los datos preparados de la misma forma.

Contrato (docs/CONTRATOS.md §5): valor, hora, diaSemana, metodo, canal,
firmaValida, txn3s, txn1h, txn24h, zMontoUsuario, ipNueva.

Transformaciones:
  - valor → log10(valor + 1): los montos van de miles a millones; en escala
    logarítmica la red ve la diferencia entre 20.000 y 2.000.000 sin que
    domine todo lo demás.
  - hora y diaSemana → seno y coseno: las 23:00 y las 00:00 quedan cerca
    (son un ciclo), cosa que un número de 0 a 23 no refleja.
  - metodo y canal → one-hot (una columna por categoría).
  - zMontoUsuario se recorta a [-10, 10] para que un valor extremo no
    desestabilice el entrenamiento.
La normalización (media 0, varianza 1) la hace la capa Normalization de
Keras dentro del modelo: se guarda junto con él en el archivo .keras.
"""

import math

import numpy as np

METODOS = ["Tarjeta", "Efectivo", "Nequi", "Daviplata", "Débito", "Transferencia", "otro"]
CANALES = ["tienda", "web", "app", "telefono", "domicilio", "externo"]

NOMBRES = (
    ["log_valor", "hora_sen", "hora_cos", "dia_sen", "dia_cos", "firma_valida",
     "txn3s", "txn1h", "txn24h", "z_monto", "ip_nueva"]
    + [f"metodo_{m}" for m in METODOS]
    + [f"canal_{c}" for c in CANALES]
)
DIMENSION = len(NOMBRES)


def _one_hot(valor, opciones, por_defecto):
    vector = [0.0] * len(opciones)
    indice = opciones.index(valor) if valor in opciones else opciones.index(por_defecto)
    vector[indice] = 1.0
    return vector


def vectorizar(item: dict) -> list:
    """Una transacción (dict con las 11 características) → lista de DIMENSION números."""
    hora = float(item.get("hora", 12)) % 24
    dia = float(item.get("diaSemana", 0)) % 7
    z = max(-10.0, min(10.0, float(item.get("zMontoUsuario", 0) or 0)))
    return [
        math.log10(max(0.0, float(item.get("valor", 0))) + 1),
        math.sin(2 * math.pi * hora / 24),
        math.cos(2 * math.pi * hora / 24),
        math.sin(2 * math.pi * dia / 7),
        math.cos(2 * math.pi * dia / 7),
        1.0 if item.get("firmaValida", True) else 0.0,
        float(item.get("txn3s", 0)),
        float(item.get("txn1h", 0)),
        float(item.get("txn24h", 0)),
        z,
        1.0 if item.get("ipNueva", False) else 0.0,
    ] + _one_hot(item.get("metodo"), METODOS, "otro") + _one_hot(item.get("canal"), CANALES, "externo")


def matriz(items) -> np.ndarray:
    """Lista de transacciones → matriz (n × DIMENSION) de float32."""
    return np.array([vectorizar(i) for i in items], dtype="float32").reshape(-1, DIMENSION)

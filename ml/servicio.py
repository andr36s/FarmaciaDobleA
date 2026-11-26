"""Microservicio de IA: sirve el clasificador de fraude con FastAPI.

Uso (dentro de ml/, con el venv activado):
    python servicio.py

Escucha SOLO en 127.0.0.1:8000: lo llama el backend de Node, nunca el
navegador (docs/CONTRATOS.md §5). Si no hay modelo entrenado, lo entrena
al arrancar (unos segundos).

  GET  /salud      → { ok, modeloCargado }
  GET  /metricas   → { accuracy, precision, recall, f1, matriz, umbral, n, entrenadoEn, … }
  POST /predecir   { items: [{ idTxn, valor, hora, diaSemana, metodo, canal, firmaValida,
                               txn3s, txn1h, txn24h, zMontoUsuario, ipNueva }] }
                   → { resultados: [{ idTxn, probabilidad, clase }] }
  POST /reentrenar { items: [... mismas características + "etiqueta": 0|1] } (opcional)
                   → métricas del modelo nuevo
"""

import json
import os
import threading

os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

import entrenar as entrenamiento
from caracteristicas import matriz

MAXIMO_POR_PETICION = 5000


class Transaccion(BaseModel):
    idTxn: int | None = None
    valor: float = Field(ge=0)
    hora: int = Field(ge=0, le=23)
    diaSemana: int = Field(ge=0, le=6)
    metodo: str = "otro"
    canal: str = "externo"
    firmaValida: bool = True
    txn3s: int = Field(default=0, ge=0)
    txn1h: int = Field(default=0, ge=0)
    txn24h: int = Field(default=0, ge=0)
    zMontoUsuario: float = 0.0
    ipNueva: bool = False


class Etiquetada(Transaccion):
    etiqueta: int = Field(ge=0, le=1)


class Lote(BaseModel):
    items: list[Transaccion] = Field(max_length=MAXIMO_POR_PETICION)


class LoteEtiquetado(BaseModel):
    items: list[Etiquetada] = Field(default_factory=list, max_length=20000)


app = FastAPI(title="FarmaciaDobleA · IA de fraude")
estado = {"modelo": None, "metricas": None}
candado = threading.Lock()  # un solo entrenamiento a la vez


def cargar():
    from tensorflow import keras

    if not os.path.exists(entrenamiento.RUTA_MODELO):
        print("No hay modelo guardado: entrenando por primera vez…")
        entrenamiento.entrenar(verbose=0)
    estado["modelo"] = keras.models.load_model(entrenamiento.RUTA_MODELO)
    with open(entrenamiento.RUTA_METRICAS, encoding="utf-8") as archivo:
        estado["metricas"] = json.load(archivo)
    m = estado["metricas"]
    print(f"Modelo cargado (versión {m['version']}): F1={m['f1']} recall={m['recall']} umbral={m['umbral']}")


@app.get("/salud")
def salud():
    return {"ok": True, "modeloCargado": estado["modelo"] is not None}


@app.get("/metricas")
def metricas():
    if not estado["metricas"]:
        raise HTTPException(503, "El modelo todavía no está cargado")
    return estado["metricas"]


@app.post("/predecir")
def predecir(lote: Lote):
    if estado["modelo"] is None:
        raise HTTPException(503, "El modelo todavía no está cargado")
    if not lote.items:
        return {"resultados": []}
    datos = [t.model_dump() for t in lote.items]
    probabilidades = estado["modelo"].predict(matriz(datos), verbose=0).ravel()
    umbral = estado["metricas"]["umbral"]
    return {
        "resultados": [
            {
                "idTxn": d["idTxn"],
                "probabilidad": round(float(p), 4),
                "clase": "fraudulenta" if p >= umbral else "normal",
            }
            for d, p in zip(datos, probabilidades)
        ],
        "version": estado["metricas"]["version"],
    }


@app.post("/reentrenar")
def reentrenar(lote: LoteEtiquetado):
    if not candado.acquire(blocking=False):
        raise HTTPException(409, "Ya hay un entrenamiento en curso")
    try:
        _, nuevas = entrenamiento.entrenar([t.model_dump() for t in lote.items], verbose=0)
        cargar()
        return nuevas
    finally:
        candado.release()


if __name__ == "__main__":
    import uvicorn

    cargar()
    uvicorn.run(app, host="127.0.0.1", port=8000)

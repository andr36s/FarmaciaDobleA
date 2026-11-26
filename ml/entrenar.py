"""Entrena el clasificador de fraude con Keras y guarda modelo y métricas.

Uso (dentro de ml/, con el venv activado):
    python entrenar.py

Pasos:
  1. Datos: el CSV sintético (lo genera generar_datos.py si no existe) más,
     opcionalmente, ejemplos reales etiquetados que envía el backend al
     reentrenar (transacciones con anomalías de las reglas = fraude).
  2. División estratificada: 70 % entrenamiento, 15 % validación, 15 % prueba
     (la misma proporción de fraudes en cada parte).
  3. Red neuronal: Normalization → Dense(32, relu) → Dropout(0.2)
     → Dense(16, relu) → Dense(1, sigmoid) = probabilidad de fraude.
     Los fraudes son pocos (~8 %): class_weight les da más peso en la pérdida
     para que la red no aprenda a decir siempre "normal".
  4. Umbral: no se asume 0,5. Se elige el que maximiza F1 en VALIDACIÓN.
  5. Métricas en PRUEBA (datos que la red nunca vio): accuracy, precision,
     recall, F1 y matriz de confusión [[TN, FP], [FN, TP]].
  6. Guarda modelos/fraude.keras y modelos/metricas.json.
"""

import json
import os
import time
from datetime import datetime, timezone

os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")

import numpy as np
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score, precision_score, recall_score
from sklearn.model_selection import train_test_split

import generar_datos
from caracteristicas import DIMENSION, NOMBRES, matriz

CARPETA_MODELOS = os.path.join(os.path.dirname(__file__), "modelos")
RUTA_MODELO = os.path.join(CARPETA_MODELOS, "fraude.keras")
RUTA_METRICAS = os.path.join(CARPETA_MODELOS, "metricas.json")
SEMILLA = 42


def construir_modelo(x_entrenamiento):
    from tensorflow import keras

    normalizacion = keras.layers.Normalization()
    normalizacion.adapt(x_entrenamiento)  # aprende media y varianza de cada columna
    modelo = keras.Sequential([
        keras.Input(shape=(DIMENSION,)),
        normalizacion,
        keras.layers.Dense(32, activation="relu"),
        keras.layers.Dropout(0.2),
        keras.layers.Dense(16, activation="relu"),
        keras.layers.Dense(1, activation="sigmoid"),
    ])
    modelo.compile(
        optimizer=keras.optimizers.Adam(learning_rate=0.001),
        loss="binary_crossentropy",
        metrics=[keras.metrics.Recall(name="recall"), keras.metrics.Precision(name="precision")],
    )
    return modelo


def mejor_umbral(y, probabilidades):
    """Umbral entre 0,05 y 0,95 que da el mayor F1."""
    candidatos = np.arange(0.05, 0.96, 0.01)
    f1s = [f1_score(y, probabilidades >= u, zero_division=0) for u in candidatos]
    return float(round(candidatos[int(np.argmax(f1s))], 2))


def entrenar(extra=None, epocas=30, verbose=1):
    """Entrena y guarda. `extra`: lista de dicts reales con "etiqueta" (0/1)."""
    import tensorflow as tf

    tf.keras.utils.set_random_seed(SEMILLA)
    inicio = time.perf_counter()

    if not os.path.exists(generar_datos.ARCHIVO):
        generar_datos.guardar(generar_datos.generar())
    filas = generar_datos.leer() + list(extra or [])

    x = matriz(filas)
    y = np.array([int(f["etiqueta"]) for f in filas], dtype="float32")

    x_ent, x_resto, y_ent, y_resto = train_test_split(x, y, test_size=0.30, stratify=y, random_state=SEMILLA)
    x_val, x_prueba, y_val, y_prueba = train_test_split(
        x_resto, y_resto, test_size=0.50, stratify=y_resto, random_state=SEMILLA
    )

    # Peso de cada clase inversamente proporcional a su frecuencia.
    positivos = float(y_ent.sum())
    pesos = {0: len(y_ent) / (2 * (len(y_ent) - positivos)), 1: len(y_ent) / (2 * positivos)}

    modelo = construir_modelo(x_ent)
    detener = tf.keras.callbacks.EarlyStopping(monitor="val_loss", patience=4, restore_best_weights=True)
    historia = modelo.fit(
        x_ent, y_ent, validation_data=(x_val, y_val), epochs=epocas, batch_size=128,
        class_weight=pesos, callbacks=[detener], verbose=verbose,
    )

    umbral = mejor_umbral(y_val, modelo.predict(x_val, verbose=0).ravel())
    prediccion = (modelo.predict(x_prueba, verbose=0).ravel() >= umbral).astype(int)
    tn, fp, fn, tp = confusion_matrix(y_prueba, prediccion, labels=[0, 1]).ravel()

    entrenado_en = datetime.now(timezone.utc).isoformat(timespec="seconds")
    metricas = {
        "accuracy": round(float(accuracy_score(y_prueba, prediccion)), 4),
        "precision": round(float(precision_score(y_prueba, prediccion, zero_division=0)), 4),
        "recall": round(float(recall_score(y_prueba, prediccion, zero_division=0)), 4),
        "f1": round(float(f1_score(y_prueba, prediccion, zero_division=0)), 4),
        "matriz": [[int(tn), int(fp)], [int(fn), int(tp)]],
        "umbral": umbral,
        "n": len(filas),
        "nPrueba": len(y_prueba),
        "ejemplosReales": len(extra or []),
        "epocas": len(historia.history["loss"]),
        "segundos": round(time.perf_counter() - inicio, 1),
        "caracteristicas": NOMBRES,
        "entrenadoEn": entrenado_en,
        "version": entrenado_en.replace(":", "").replace("-", "")[:15],
    }

    os.makedirs(CARPETA_MODELOS, exist_ok=True)
    modelo.save(RUTA_MODELO)
    with open(RUTA_METRICAS, "w", encoding="utf-8") as archivo:
        json.dump(metricas, archivo, ensure_ascii=False, indent=2)
    return modelo, metricas


if __name__ == "__main__":
    _, m = entrenar()
    print("\nMétricas en el conjunto de PRUEBA:")
    for clave in ["accuracy", "precision", "recall", "f1", "umbral", "n", "epocas", "segundos"]:
        print(f"  {clave:10} {m[clave]}")
    (tn, fp), (fn, tp) = m["matriz"]
    print(f"  matriz     TN={tn} FP={fp} / FN={fn} TP={tp}")
    print(f"Modelo guardado en {RUTA_MODELO}")

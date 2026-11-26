"""Prueba de la hora 0: ¿funciona Keras/TensorFlow en este computador?

Uso (dentro de ml/, con el venv activado):
    python verificar_entorno.py

Comprueba lo que el proyecto necesita: importar TensorFlow, la capa de
normalización, entrenar un modelo pequeño, guardarlo en .keras y volver a
cargarlo con las mismas predicciones. Termina con "RESULTADO: OK" o
"RESULTADO: FALLA". No usa internet ni toca la base de datos.
"""

import os
import sys
import tempfile
import time

os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")  # menos ruido en consola


def main() -> int:
    print(f"Python {sys.version.split()[0]} en {sys.platform}")
    try:
        inicio = time.perf_counter()
        import numpy as np
        import tensorflow as tf
        from tensorflow import keras
        print(f"TensorFlow {tf.__version__} · Keras {keras.__version__} "
              f"(importado en {time.perf_counter() - inicio:.1f} s)")

        # Datos de juguete: clase 1 si la columna 0 es alta Y la columna 1 es positiva.
        rng = np.random.default_rng(42)
        x = rng.normal(size=(2000, 4)).astype("float32")
        y = ((x[:, 0] > 1.0) & (x[:, 1] > 0.0)).astype("float32")

        normalizacion = keras.layers.Normalization()
        normalizacion.adapt(x)  # media y varianza de los datos
        modelo = keras.Sequential([
            keras.Input(shape=(4,)),
            normalizacion,
            keras.layers.Dense(16, activation="relu"),
            keras.layers.Dense(1, activation="sigmoid"),
        ])
        modelo.compile(optimizer="adam", loss="binary_crossentropy", metrics=["accuracy"])
        historia = modelo.fit(x, y, epochs=5, batch_size=64, verbose=0)
        print(f"Entrenamiento: accuracy final {historia.history['accuracy'][-1]:.3f}")

        ruta = os.path.join(tempfile.mkdtemp(), "prueba.keras")
        modelo.save(ruta)
        cargado = keras.models.load_model(ruta)
        iguales = np.allclose(modelo.predict(x[:5], verbose=0), cargado.predict(x[:5], verbose=0), atol=1e-6)
        print(f"Guardar y cargar .keras: {'mismas predicciones' if iguales else 'PREDICCIONES DISTINTAS'}")
        if not iguales:
            raise RuntimeError("el modelo cargado no reproduce las predicciones")

        import fastapi, sklearn  # noqa: F401,E401
        print("FastAPI y scikit-learn: importados")
    except Exception as error:  # se informa cualquier fallo como FALLA
        print(f"Error: {type(error).__name__}: {error}")
        print("RESULTADO: FALLA → plan B (TensorFlow.js)")
        return 1

    print("RESULTADO: OK → seguimos con Python + Keras")
    return 0


if __name__ == "__main__":
    sys.exit(main())

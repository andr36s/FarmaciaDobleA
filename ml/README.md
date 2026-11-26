# ml/ — Microservicio de IA (Solorzano)

Clasificador de fraude con Keras, servido con FastAPI en `127.0.0.1:8000`.
Contrato: [`docs/CONTRATOS.md` §5](../docs/CONTRATOS.md).

| Archivo | Qué hace |
|---|---|
| `verificar_entorno.py` | Prueba de la hora 0: TensorFlow, normalización, guardar y cargar `.keras` |
| `caracteristicas.py` | Convierte las 11 características del contrato en el vector de 24 números que recibe la red (log del monto, hora y día como seno/coseno, one-hot de método y de canal: tienda, web, app, teléfono, domicilio, externo) |
| `generar_datos.py` | Dataset sintético de 20.000 transacciones (~8 % fraude): ráfagas, montos atípicos, cuenta tomada, firma inválida y casos difíciles |
| `entrenar.py` | Red Keras (Normalization → GaussianNoise → 32 → 16 → 1). Aumento de datos solo en entrenamiento: sobremuestreo de fraudes (×3) + ruido gaussiano; `class_weight` por el desbalance restante, umbral que maximiza F1 en validación; métricas en prueba; guarda `modelos/fraude.keras` y `modelos/metricas.json` |
| `servicio.py` | FastAPI en 127.0.0.1:8000: `/salud`, `/metricas`, `/predecir`, `/reentrenar` |

`modelos/` y `venv/` no se suben a Git: el modelo se regenera con `python entrenar.py`.

## Preparar el entorno (Windows, PowerShell, desde `ml/`)
```
python -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python verificar_entorno.py
python generar_datos.py
python entrenar.py
python servicio.py
```

Resultado de referencia (20.000 sintéticas, 3.000 de prueba, con aumento de datos): accuracy 0,983 · precision 0,878 · recall 0,911 · F1 0,894. Si cambian las características (por ejemplo, un canal nuevo), hay que volver a correr `python generar_datos.py` y `python entrenar.py`.
Al reentrenar desde la página **Modelo IA** se suman las transacciones reales etiquetadas por las reglas.

# ml/ — Microservicio de IA (Solorzano)

Clasificador de fraude con Keras, servido con FastAPI en `127.0.0.1:8000`.
Contrato: [`docs/CONTRATOS.md` §5](../docs/CONTRATOS.md).

| Archivo | Qué hace |
|---|---|
| `verificar_entorno.py` | Prueba de la hora 0: TensorFlow, normalización, guardar y cargar `.keras` |
| `generar_datos.py` | (pendiente) Dataset sintético con patrones de fraude |
| `entrenar.py` | (pendiente) Entrena, imprime métricas y guarda `modelos/fraude.keras` |
| `servicio.py` | (pendiente) FastAPI: `/predecir`, `/metricas`, `/salud` |

`modelos/` y `venv/` no se suben a Git: el modelo se regenera con `python entrenar.py`.

## Preparar el entorno (Windows, PowerShell, desde `ml/`)
```
python -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python verificar_entorno.py
```

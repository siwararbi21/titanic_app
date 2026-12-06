"""Application Flask — Prédire la survie des passagers du Titanic."""
from flask import Flask, jsonify, render_template, request

from ml.pipeline import load_or_train, predict

app = Flask(__name__)
BUNDLE = load_or_train()          # entraîne au 1er lancement, puis lit le cache


def _clean(data: dict) -> dict:
    """Valide et convertit le formulaire. Lève ValueError si invalide."""
    try:
        pclass = int(data["pclass"])
        sibsp, parch = int(data["sibsp"]), int(data["parch"])
        fare = float(data["fare"])
    except (KeyError, TypeError, ValueError):
        raise ValueError("Champs numériques manquants ou invalides.")
    sex = data.get("sex")
    if pclass not in (1, 2, 3):
        raise ValueError("La classe doit valoir 1, 2 ou 3.")
    if sex not in ("male", "female"):
        raise ValueError("Sexe invalide.")
    if not (0 <= sibsp <= 8 and 0 <= parch <= 6):
        raise ValueError("Nombre de proches hors plage (sibsp 0-8, parch 0-6).")
    if not (0 <= fare <= 520):
        raise ValueError("Le tarif doit être compris entre 0 et 520.")
    age = data.get("age")
    if age in (None, "", "unknown"):
        age = None                 # manquant → imputation par la médiane
    else:
        try:
            age = float(age)
        except ValueError:
            raise ValueError("Âge invalide.")
        if not (0 <= age <= 100):
            raise ValueError("L'âge doit être compris entre 0 et 100.")
    embarked = data.get("embarked") or None
    if embarked not in (None, "S", "C", "Q"):
        raise ValueError("Port invalide.")
    return {"pclass": pclass, "sex": sex, "age": age, "sibsp": sibsp,
            "parch": parch, "fare": fare, "embarked": embarked}


@app.get("/")
def index():
    return render_template("index.html")


@app.get("/api/overview")
def api_overview():
    return jsonify(BUNDLE["overview"])


@app.get("/api/models")
def api_models():
    keys = ("cv", "test", "tuning", "confusion", "bootstrap", "best_name",
            "test_survivors", "test_size", "majority_accuracy")
    return jsonify({k: BUNDLE[k] for k in keys})


@app.post("/api/predict")
def api_predict():
    try:
        passenger = _clean(request.get_json(silent=True) or {})
    except ValueError as err:
        return jsonify({"error": str(err)}), 400
    probs = predict(BUNDLE, passenger)
    main = probs["Modèle retenu (arbre optimisé)"]
    ordered = [{"name": k, "p": v, "main": i == 0}
               for i, (k, v) in enumerate(probs.items())]
    return jsonify({"probabilities": ordered, "main": main,
                    "verdict": "Survie" if main >= 0.5 else "Décès",
                    "age_imputed": passenger["age"] is None,
                    "median_age": BUNDLE["overview"]["median_age"]})


if __name__ == "__main__":
    app.run(debug=False, port=5000)

"""Pipeline Machine Learning du projet Titanic (reproduit le notebook).

Protocole : séparation stratifiée par groupes de profils (graine 42), cinq plis
de développement (graine 43), trois modèles, deux traitements des manquants,
GridSearchCV sur le meilleur modèle, bootstrap apparié sur le test.
"""
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.base import clone
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (accuracy_score, average_precision_score,
                             confusion_matrix, f1_score, precision_score,
                             recall_score)
from sklearn.model_selection import (GridSearchCV, StratifiedGroupKFold,
                                     cross_validate)
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.tree import DecisionTreeClassifier

SEED = 42
ROOT = Path(__file__).resolve().parent.parent
CSV = ROOT / "data" / "titanic_brut.csv"
CACHE = ROOT / "data" / "model_cache.joblib"

NUMERIC = ["age", "sibsp", "parch", "fare"]
CATEGORICAL = ["pclass", "sex", "embarked"]
FEATURES = NUMERIC + CATEGORICAL


def preprocess(prepared: bool) -> ColumnTransformer:
    if prepared:
        num_imp = SimpleImputer(strategy="median")
        port_imp = SimpleImputer(strategy="most_frequent")
    else:
        num_imp = SimpleImputer(strategy="constant", fill_value=-1)
        port_imp = SimpleImputer(strategy="constant", fill_value="MANQUANT")
    numbers = Pipeline([("imputation", num_imp), ("echelle", StandardScaler())])
    port = Pipeline([("imputation", port_imp),
                     ("onehot", OneHotEncoder(handle_unknown="ignore"))])
    return ColumnTransformer([
        ("numeriques", numbers, NUMERIC),
        ("classes_sexe", OneHotEncoder(handle_unknown="ignore"), ["pclass", "sex"]),
        ("port", port, ["embarked"]),
    ])


def model_pipeline(estimator, prepared: bool) -> Pipeline:
    return Pipeline([("preparation", preprocess(prepared)),
                     ("modele", clone(estimator))])


def _hist(values, bins, rng=None):
    counts, edges = np.histogram(values, bins=bins, range=rng)
    labels = [f"{edges[i]:.0f}–{edges[i + 1]:.0f}" for i in range(len(counts))]
    return {"labels": labels, "values": counts.tolist()}


def _overview(raw, dev, y_dev, test_index, dev_index):
    rate = dev.groupby(["pclass", "sex"])["survived"].mean().unstack()
    miss = dev[["age", "embarked", "deck"]].isna().sum()
    return {
        "n_total": int(len(raw)), "n_cols": int(raw.shape[1]),
        "n_dev": int(len(dev_index)), "n_test": int(len(test_index)),
        "dev_survivors": int(y_dev.sum()),
        "dev_survival_rate": float(y_dev.mean()),
        "target": {"labels": ["Décès", "Survie"],
                   "values": y_dev.value_counts().sort_index().tolist()},
        "age_hist": _hist(dev["age"].dropna(), 8, (0, 80)),
        "fare_hist": _hist(dev["fare"], 10, (0, 100)),
        "survival_class_sex": {
            "labels": ["1ʳᵉ classe", "2ᵉ classe", "3ᵉ classe"],
            "femmes": (rate["female"] * 100).round(1).tolist(),
            "hommes": (rate["male"] * 100).round(1).tolist(),
        },
        "fare_median": dev.groupby("pclass")["fare"].median().round(2).tolist(),
        "missing": {k: {"n": int(v), "pct": round(100 * v / len(dev), 1)}
                    for k, v in miss.items()},
        "median_age": float(dev["age"].median()),
        "mode_port": str(dev["embarked"].mode().iloc[0]),
    }


def train() -> dict:
    raw = pd.read_csv(CSV)
    X = raw[FEATURES].copy()
    y = raw["survived"].astype(int)
    groups = pd.util.hash_pandas_object(X, index=False).to_numpy()

    outer = StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=SEED)
    dev_index, test_index = next(outer.split(X, y, groups))
    X_dev, y_dev, g_dev = X.iloc[dev_index], y.iloc[dev_index], groups[dev_index]
    X_test, y_test = X.iloc[test_index], y.iloc[test_index]
    inner = StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=SEED + 1)
    folds = list(inner.split(X_dev, y_dev, g_dev))

    models = {
        "Régression logistique": LogisticRegression(max_iter=2000, random_state=SEED),
        "Arbre de décision": DecisionTreeClassifier(max_depth=5, random_state=SEED),
        "Forêt aléatoire": RandomForestClassifier(
            n_estimators=100, min_samples_leaf=2, random_state=SEED, n_jobs=1),
    }
    scoring = {"F1": "f1", "Précision": "precision", "Rappel": "recall",
               "Accuracy": "accuracy", "AP": "average_precision"}
    conditions = {"Initial": False, "Préparé": True}

    # --- Validation croisée -------------------------------------------------
    cv = []
    for cond, prepared in conditions.items():
        for name, est in models.items():
            s = cross_validate(model_pipeline(est, prepared), X_dev, y_dev, cv=folds,
                               scoring=scoring, return_train_score=True)
            cv.append({"modele": name, "donnees": cond,
                       **{m: float(s[f"test_{m}"].mean()) for m in scoring},
                       "et_f1": float(s["test_F1"].std(ddof=1)),
                       "f1_train": float(s["train_F1"].mean())})
    cv_df = pd.DataFrame(cv)
    best = cv_df[cv_df.donnees == "Préparé"].sort_values(
        "F1", ascending=False, kind="stable").iloc[0]
    best_name = best["modele"]

    # --- Fine-tuning ------------------------------------------------------------
    grids = {
        "Régression logistique": {"modele__C": [0.03, 0.1, 0.3, 1.0, 3.0, 10.0],
                                  "modele__class_weight": [None, "balanced"]},
        "Arbre de décision": {"modele__max_depth": [3, 5, 8, None],
                              "modele__min_samples_leaf": [1, 2, 5, 10],
                              "modele__class_weight": [None, "balanced"]},
        "Forêt aléatoire": {"modele__max_depth": [4, 7, 11, None],
                            "modele__min_samples_leaf": [1, 2, 5, 10],
                            "modele__max_features": ["sqrt", 0.7]},
    }
    search = GridSearchCV(model_pipeline(models[best_name], True), grids[best_name],
                          cv=folds, scoring="f1", refit=True, n_jobs=1)
    search.fit(X_dev, y_dev)
    top = (pd.DataFrame(search.cv_results_)
           .sort_values("rank_test_score").head(7))

    # --- Test réservé -----------------------------------------------------------
    fitted = {(n, c): model_pipeline(e, p).fit(X_dev, y_dev)
              for n, e in models.items() for c, p in conditions.items()}
    fitted[(best_name, "Optimisé")] = search.best_estimator_

    test, preds = [], {}
    for (n, c), pipe in fitted.items():
        pred = pipe.predict(X_test)
        prob = pipe.predict_proba(X_test)[:, 1]
        preds[(n, c)] = pred
        test.append({"modele": n, "donnees": c,
                     "F1": float(f1_score(y_test, pred)),
                     "Précision": float(precision_score(y_test, pred)),
                     "Rappel": float(recall_score(y_test, pred)),
                     "Accuracy": float(accuracy_score(y_test, pred)),
                     "AP": float(average_precision_score(y_test, prob))})

    base_pred, tuned_pred = preds[(best_name, "Préparé")], preds[(best_name, "Optimisé")]
    actual = y_test.to_numpy()

    def conf(p):
        tn, fp, fn, tp = confusion_matrix(actual, p).ravel()
        return {"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)}

    # --- Bootstrap apparié par groupes -----------------------------------------
    tg = groups[test_index]
    _, gi = np.unique(tg, return_inverse=True)
    gc = gi.max() + 1

    def by_group(p):
        masks = ((actual == 1) & (p == 1), (actual == 0) & (p == 1),
                 (actual == 1) & (p == 0))
        return np.column_stack([np.bincount(gi, weights=m, minlength=gc) for m in masks])

    def f1c(c):
        tp, fp, fn = c.T
        d = 2 * tp + fp + fn
        return np.divide(2 * tp, d, out=np.zeros_like(tp), where=d > 0)

    draws = np.random.default_rng(SEED).multinomial(gc, np.full(gc, 1 / gc), size=4000)
    delta = f1c(draws @ by_group(tuned_pred)) - f1c(draws @ by_group(base_pred))
    lo, hi = np.quantile(delta, [0.025, 0.975])

    dev = raw.iloc[dev_index]
    return {
        "pipelines": {f"{n}|{c}": p for (n, c), p in fitted.items()},
        "best_name": best_name,
        "overview": _overview(raw, dev, y_dev, test_index, dev_index),
        "cv": cv,
        "test": test,
        "tuning": {
            "modele": best_name, "n_configs": int(len(search.cv_results_["params"])),
            "n_folds": len(folds),
            "best_params": {k.split("__")[1]: (None if v is None else v)
                            for k, v in search.best_params_.items()},
            "f1_before": float(best["F1"]), "f1_after": float(search.best_score_),
            "top": [{"params": {k.split("__")[1]: v for k, v in r["params"].items()},
                     "mean": float(r["mean_test_score"]),
                     "std": float(r["std_test_score"]),
                     "rank": int(r["rank_test_score"])} for _, r in top.iterrows()],
        },
        "confusion": {"base": conf(base_pred), "tuned": conf(tuned_pred)},
        "bootstrap": {"delta": float((f1_score(actual, tuned_pred)
                                      - f1_score(actual, base_pred)) * 100),
                      "low": float(lo * 100), "high": float(hi * 100),
                      "n_groups": int(gc), "n_draws": 4000},
        "test_survivors": int(actual.sum()), "test_size": int(len(actual)),
        "majority_accuracy": float((actual == 0).mean()),
    }


def load_or_train(force: bool = False) -> dict:
    if CACHE.exists() and not force and CACHE.stat().st_mtime > CSV.stat().st_mtime:
        try:
            return joblib.load(CACHE)
        except Exception:
            pass
    bundle = train()
    joblib.dump(bundle, CACHE)
    return bundle


def predict(bundle: dict, passenger: dict) -> dict:
    row = pd.DataFrame([{
        "age": passenger.get("age"), "sibsp": passenger["sibsp"],
        "parch": passenger["parch"], "fare": passenger["fare"],
        "pclass": passenger["pclass"], "sex": passenger["sex"],
        "embarked": passenger.get("embarked"),
    }])[FEATURES]
    best = bundle["best_name"]
    out = {}
    for label, key in [("Modèle retenu (arbre optimisé)", f"{best}|Optimisé"),
                       ("Régression logistique", "Régression logistique|Préparé"),
                       ("Arbre de décision", "Arbre de décision|Préparé"),
                       ("Forêt aléatoire", "Forêt aléatoire|Préparé")]:
        out[label] = float(bundle["pipelines"][key].predict_proba(row)[0, 1])
    return out

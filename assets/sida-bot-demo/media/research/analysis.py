"""Concrete compressive strength drivers — reproducible analysis.

Input:  UCI Concrete Compressive Strength dataset (Yeh; id 165), Concrete_Data.xls.
Output: work/results.json, work/figs/fig-a..fig-d as PDF (vector) + PNG.

Fixed random seed (42) everywhere; run with the pinned venv python.
"""
import json
import os
import numpy as np
import pandas as pd
import sklearn
from scipy import stats as sps
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.inspection import partial_dependence, permutation_importance
from sklearn.linear_model import LinearRegression
from sklearn.model_selection import KFold, train_test_split
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

SEED = 42
HERE = os.path.dirname(os.path.abspath(__file__))  # run beside Concrete_Data.xls
FIGS = HERE + "/figs"

# ------------------------------------------------------------------ load
COLS = {
    "Cement (component 1)(kg in a m^3 mixture)": "cement",
    "Blast Furnace Slag (component 2)(kg in a m^3 mixture)": "slag",
    "Fly Ash (component 3)(kg in a m^3 mixture)": "flyash",
    "Water  (component 4)(kg in a m^3 mixture)": "water",
    "Superplasticizer (component 5)(kg in a m^3 mixture)": "superplasticizer",
    "Coarse Aggregate  (component 6)(kg in a m^3 mixture)": "coarse",
    "Fine Aggregate (component 7)(kg in a m^3 mixture)": "fine",
    "Age (day)": "age",
    "Concrete compressive strength(MPa, megapascals) ": "strength",
}
df = pd.read_excel(HERE + "/Concrete_Data.xls").rename(columns=COLS)
df["binder"] = df.cement + df.slag + df.flyash
df["wc"] = df.water / df.cement
df["wb"] = df.water / df.binder

FEATS = ["cement", "slag", "flyash", "water", "superplasticizer", "coarse", "fine", "age"]
X, y = df[FEATS].astype(float), df.strength.values

desc = json.loads(df[[c for c in FEATS] + ["strength", "wc", "wb", "binder"]]
                  .describe().round(2).to_json())
corr = json.loads(df[FEATS + ["strength"]].corr().round(3).to_json())

# ----------------------------------------------------------- Abrams' law
d28 = df[df.age == 28]
x28, y28 = d28.wc.values, d28.strength.values
b1, b0 = np.polyfit(x28, np.log(y28), 1)           # log f = b0 + b1 * wc
A, B = float(np.exp(b0)), float(np.exp(-b1))
pred28 = A * B ** (-x28)
abrams_r2 = float(1 - np.sum((y28 - pred28) ** 2) / np.sum((y28 - y28.mean()) ** 2))
abrams_r2_log = float(r2_score(np.log(y28), b0 + b1 * x28))

# binder variant (w/b) for the discussion
b1w, b0w = np.polyfit(d28.wb.values, np.log(y28), 1)
Aw, Bw = float(np.exp(b0w)), float(np.exp(-b1w))
pred28w = Aw * Bw ** (-d28.wb.values)
abramswb_r2 = float(1 - np.sum((y28 - pred28w) ** 2) / np.sum((y28 - y28.mean()) ** 2))
# Spearman of wc vs strength at 28 days (monotonic agreement with Abrams)
rho_wc, p_wc = sps.spearmanr(d28.wc, d28.strength)

# ------------------------------------------------------------- modelling
def make_models():
    return {
        "Linear regression": LinearRegression(),
        "Random forest": RandomForestRegressor(
            n_estimators=400, min_samples_leaf=2, n_jobs=1, random_state=SEED),
        "Gradient boosting": GradientBoostingRegressor(
            n_estimators=500, learning_rate=0.05, max_depth=3,
            subsample=0.8, random_state=SEED),
    }

def scores(y_true, y_pred):
    return (float(np.sqrt(mean_squared_error(y_true, y_pred))),
            float(mean_absolute_error(y_true, y_pred)),
            float(r2_score(y_true, y_pred)))

kf = KFold(n_splits=10, shuffle=True, random_state=SEED)
cv = {}
for name, model in make_models().items():
    rmses, maes, r2s = [], [], []
    for tr, te in kf.split(X):
        m = make_models()[name]
        m.fit(X.iloc[tr], y[tr])
        rm, ma, r2 = scores(y[te], m.predict(X.iloc[te]))
        rmses.append(rm); maes.append(ma); r2s.append(r2)
    cv[name] = {
        "rmse_mean": float(np.mean(rmses)), "rmse_std": float(np.std(rmses)),
        "mae_mean": float(np.mean(maes)), "mae_std": float(np.std(maes)),
        "r2_mean": float(np.mean(r2s)), "r2_std": float(np.std(r2s)),
    }

X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.2, random_state=SEED)
test, fitted = {}, {}
for name, model in make_models().items():
    model.fit(X_tr, y_tr)
    fitted[name] = model
    test[name] = dict(zip(("rmse", "mae", "r2"), scores(y_te, model.predict(X_te))))

best = min(cv, key=lambda k: cv[k]["rmse_mean"])
best_model = fitted[best]

# --------------------------------------- permutation importance (test set)
pi = permutation_importance(best_model, X_te, y_te, n_repeats=20,
                            random_state=SEED, n_jobs=1)
importance = sorted(
    [{"feature": f, "importance": float(pi.importances_mean[i]),
      "std": float(pi.importances_std[i])}
     for i, f in enumerate(FEATS)], key=lambda d: -d["importance"])

# --------------------------------------------- partial dependence curves
pd_age = partial_dependence(best_model, X_te, ["age"], grid_resolution=40, method="brute")
age_grid = pd_age["grid_values"][0].astype(float)
age_mean = pd_age["average"][0]

# w/b PDP: move each mixture's water so its w/b follows a common grid,
# binder held fixed per mixture (age and all other components unchanged).
Xp = X_te.copy()
binder_te = (Xp.cement + Xp.slag + Xp.flyash).values
grid = np.linspace(np.quantile(df.wb, 0.02), np.quantile(df.wb, 0.98), 40)
wb_mean = [float(np.mean(best_model.predict(
    Xp.assign(water=g * binder_te).values))) for g in grid]

results = {
    "meta": {
        "seed": SEED, "n_rows": int(len(df)),
        "sklearn": sklearn.__version__, "pandas": pd.__version__,
        "numpy": np.__version__,
        "dataset": "UCI Machine Learning Repository, dataset id 165, "
                   "Concrete_Data.xls (sha256 710076c66b9ca3f8050e7942f3dcbdbe04013534daeb0077ffd3079a52d8e0c4)",
        "licence": "CC BY 4.0 (per dataset page)",
    },
    "describe": desc,
    "correlation_with_strength": {k: v["strength"] for k, v in corr.items() if k != "strength"},
    "correlation_matrix": corr,
    "age_counts": {str(int(a)): int(n) for a, n in df.age.value_counts().sort_index().items()},
    "abrams": {
        "n_28d": int(len(d28)), "A_MPa": A, "B": B, "r2_mpa": abrams_r2,
        "r2_log": abrams_r2_log, "wc_min": float(d28.wc.min()), "wc_max": float(d28.wc.max()),
        "A_wb_MPa": Aw, "B_wb": Bw, "r2_wb_mpa": abramswb_r2,
        "spearman_wc_strength_28d": float(rho_wc), "spearman_p": float(p_wc),
    },
    "cv": cv,
    "test": test,
    "best_model": best,
    "permutation_importance": importance,
    "pdp_age": {"grid": [round(float(g), 1) for g in age_grid],
                "mean": [round(float(v), 3) for v in age_mean]},
    "pdp_wb": {"grid": [round(float(g), 4) for g in grid],
               "mean": [round(float(v), 3) for v in wb_mean]},
    "splits": {"n_train": int(len(X_tr)), "n_test": int(len(X_te))},
}
with open(HERE + "/results.json", "w") as fh:
    json.dump(results, fh, indent=1)

# ================================================================ figures
INK, ACC, MUTE, GRID = "#1b2530", "#b3543f", "#5c6672", "#d9dee4"
plt.rcParams.update({
    "font.size": 8, "axes.titlesize": 8.5, "axes.labelsize": 8,
    "xtick.labelsize": 7.2, "ytick.labelsize": 7.2, "legend.fontsize": 7.2,
    "axes.edgecolor": INK, "axes.linewidth": 0.7,
    "xtick.color": INK, "ytick.color": INK, "text.color": INK,
    "axes.labelcolor": INK, "figure.dpi": 200, "savefig.bbox": "tight",
})
def finish(fig, name):
    for ext in ("pdf", "png"):
        fig.savefig(f"{FIGS}/{name}.{ext}", dpi=300)
    plt.close(fig)

# (a) strength vs w/c at 28 days + Abrams curve
fig, ax = plt.subplots(figsize=(3.35, 2.55))
ax.scatter(d28.wc, d28.strength, s=9, color=INK, alpha=0.38, linewidths=0,
           label="28-day mixes")
xs = np.linspace(x28.min(), x28.max(), 200)
ax.plot(xs, A * B ** (-xs), color=ACC, lw=1.6,
        label=r"Abrams fit: $f_c = A/B^{\,w/c}$")
ax.set_xlabel("Water-to-cement ratio, w/c")
ax.set_ylabel("Compressive strength (MPa)")
ax.set_title("28-day strength vs water-to-cement ratio")
ax.grid(True, color=GRID, lw=0.5)
ax.set_axisbelow(True)
ax.legend(frameon=False, loc="upper right")
finish(fig, "fig-a")

# (b) predicted vs measured for the best model (held-out test)
fig, ax = plt.subplots(figsize=(3.35, 2.55))
yp = best_model.predict(X_te)
lims = [y.min() - 2, y.max() + 2]
ax.plot(lims, lims, color=ACC, lw=1.2, label="1:1 line")
ax.scatter(y_te, yp, s=9, color=INK, alpha=0.38, linewidths=0,
           label=f"{best} (test)")
ax.set_xlim(lims); ax.set_ylim(lims)
ax.set_xlabel("Measured strength (MPa)")
ax.set_ylabel("Predicted strength (MPa)")
ax.set_title("Held-out test predictions")
ax.grid(True, color=GRID, lw=0.5)
ax.set_axisbelow(True)
ax.legend(frameon=False, loc="upper left")
finish(fig, "fig-b")

# (c) permutation importance
fig, ax = plt.subplots(figsize=(3.35, 2.55))
top = importance[::-1]
names = [d["feature"] for d in top]
vals = [d["importance"] for d in top]
errs = [d["std"] for d in top]
ax.barh(names, vals, xerr=errs, color=INK, alpha=0.85, height=0.62,
        error_kw=dict(ecolor=ACC, lw=0.8, capsize=2))
ax.set_xlabel("Permutation importance (decrease in R$^2$)")
ax.set_title(f"Permutation importance — {best}")
ax.grid(True, axis="x", color=GRID, lw=0.5)
ax.set_axisbelow(True)
finish(fig, "fig-c")

# (d) partial dependence: age and w/b
fig, axes = plt.subplots(2, 1, figsize=(3.35, 3.6))
axes[0].plot(age_grid, age_mean, color=INK, lw=1.4)
axes[0].set_xlabel("Age (days)")
axes[0].set_ylabel("Predicted strength (MPa)")
axes[0].set_title("Partial dependence — age")
axes[1].plot(grid, wb_mean, color=INK, lw=1.4)
axes[1].set_xlabel("Water-to-binder ratio, w/b")
axes[1].set_ylabel("Predicted strength (MPa)")
axes[1].set_title("Partial dependence — water-to-binder ratio")
for ax_ in axes:
    ax_.grid(True, color=GRID, lw=0.5)
    ax_.set_axisbelow(True)
fig.tight_layout(h_pad=1.4)
finish(fig, "fig-d")

print(json.dumps({
    "best": best, "cv": {k: {kk: round(vv, 3) for kk, vv in v.items()} for k, v in cv.items()},
    "test_best": {kk: round(vv, 3) for kk, vv in test[best].items()},
    "abrams": {"A": round(A, 2), "B": round(B, 3), "r2_mpa": round(abrams_r2, 3),
               "n": int(len(d28))},
    "top_importance": [(d["feature"], round(d["importance"], 3)) for d in importance[:4]],
}, indent=1))

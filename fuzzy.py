import re
import numpy as np

Z = np.linspace(0, 100, 501)
UNIV = {"X1": 20, "X2": 50, "X3": 10}
LV = ["Rendah", "Sedang", "Tinggi"]
RULES = [(a, b, c, "Ham" if 2 * i + 1.5 * j + k < 3 else "Mencurigakan" if 2 * i + 1.5 * j + k < 4 else "Spam")
         for i, a in enumerate(LV) for j, b in enumerate(LV) for k, c in enumerate(["Sedikit", "Banyak"])]


def mf(p, x):
    x = np.asarray(x, float)
    a, b, c, d = p
    e = 1e-9
    left = np.where(x >= b, 1.0, (x - a) / (b - a + e))
    right = np.where(x <= c, 1.0, (d - x) / (d - c + e))
    return np.clip(np.minimum(left, right), 0, 1)


def infer(F, model):
    M, u = model["mf"], model.get("univ", UNIV)
    F = np.clip(F, 0, [u["X1"], u["X2"], u["X3"]])
    mu = {v: {n: mf(p, F[:, i]) for n, (_, p) in M[v].items()} for i, v in enumerate(["X1", "X2", "X3"])}
    out = {n: mf(p, Z) for n, (_, p) in M["Skor"].items()}
    S = np.stack([np.minimum(np.minimum(mu["X1"][a], mu["X2"][b]), mu["X3"][c]) for a, b, c, _ in RULES], 1)
    agg = np.zeros((len(F), len(Z)))
    for r, (*_, o) in enumerate(RULES):
        agg = np.maximum(agg, np.minimum(S[:, r:r + 1], out[o][None, :]))
    area = agg.sum(1)
    return np.where(area > 0, (agg * Z).sum(1) / np.maximum(area, 1e-9), 0.0), S


def tokens(t):
    return re.findall(r"[a-zA-Z]{2,}", str(t).lower())


def feats(text, lex):
    toks, text = tokens(text), str(text)
    hits = [t for t in toks if t in lex]
    x1 = 100 * len(hits) / (len(toks) + 12)
    if len(hits) < 3:
        x1 *= 0.5
    caps = sum(len(w) for w in re.findall(r"\b[A-Z]{2,}\b", text))
    x2 = 100 * (caps + max(sum(c in "!$%*" for c in text) - 1, 0)) / max(len(text), 1)
    x3 = len(re.findall(r"(?:https?://|www\.)\S+", text, flags=re.I)) + len(re.findall(r"\d{5,}", text))
    return x1, x2, x3, hits


def featurize(texts, lex):
    features = []
    hits_by_message = []
    for text in texts:
        x1, x2, x3, hits = feats(text, lex)
        features.append((x1, x2, x3))
        hits_by_message.append(hits)
    return np.asarray(features, dtype=float), hits_by_message
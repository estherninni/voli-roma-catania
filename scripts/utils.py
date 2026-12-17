"""Funzioni condivise dagli script di aggiornamento."""
import json
from collections import defaultdict
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
PREFERITE = ("Ryanair", "Wizz Air")


def prezzo_minimo(offerte, filtro):
    """Prezzo minimo di un giorno secondo il filtro compagnia."""
    if filtro == "tutte":
        valori = list(offerte.values())
    elif filtro == "preferite":
        valori = [p for c, p in offerte.items() if c in PREFERITE]
    else:
        valori = [p for c, p in offerte.items() if c == filtro]
    return min(valori) if valori else None


def medie_mensili(giorni):
    """giorni: {'2027-01-05': {'Ryanair': 29, ...}}
    Restituisce {'2027-01': {'tutte': media, 'preferite': media, 'Ryanair': media, ...}}"""
    compagnie = sorted({c for o in giorni.values() for c in o})
    filtri = ["tutte", "preferite"] + compagnie
    acc = defaultdict(lambda: defaultdict(list))
    for data, offerte in giorni.items():
        mese = data[:7]
        for f in filtri:
            p = prezzo_minimo(offerte, f)
            if p is not None:
                acc[mese][f].append(p)
    return {
        mese: {f: round(sum(v) / len(v), 1) for f, v in per_filtro.items()}
        for mese, per_filtro in sorted(acc.items())
    }


def carica_json(nome, default):
    percorso = DATA_DIR / nome
    if percorso.exists():
        return json.loads(percorso.read_text(encoding="utf-8"))
    return default


def salva_json(nome, contenuto):
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    (DATA_DIR / nome).write_text(
        json.dumps(contenuto, ensure_ascii=False, indent=1), encoding="utf-8"
    )

"""Genera dati di ESEMPIO (data/prezzi.json e data/storico.json).

Servono solo per vedere il sito funzionare prima di collegare un'API reale.
I prezzi sono simulati: stagionalita', giorno della settimana e festivita'.
Uso:  python scripts/genera_dati_esempio.py
"""
import datetime as dt
import random

from utils import salva_json, medie_mensili  # noqa: F401

random.seed(2027)

OGGI = dt.date(2026, 12, 15)
GIORNI = 365

BASE_MESE = {1: 34, 2: 32, 3: 38, 4: 52, 5: 50, 6: 68,
             7: 105, 8: 125, 9: 72, 10: 52, 11: 38, 12: 62}

# moltiplicatore per giorno della settimana (0 = lunedi')
SETTIMANA = {
    "FCO-CTA": [1.0, 0.85, 0.85, 0.95, 1.25, 1.05, 1.30],
    "CTA-FCO": [1.05, 0.85, 0.85, 0.95, 1.20, 1.00, 1.40],
}

COMPAGNIE = {
    # nome: (fattore prezzo, probabilita' che voli quel giorno)
    "Ryanair": (0.92, 0.90),
    "Wizz Air": (0.96, 0.75),
    "ITA Airways": (1.35, 1.00),
}

# periodi di alta richiesta: (inizio, fine, moltiplicatore)
FESTIVITA = [
    (dt.date(2026, 12, 20), dt.date(2027, 1, 6), 1.55),
    (dt.date(2027, 3, 24), dt.date(2027, 4, 5), 1.45),
    (dt.date(2027, 4, 23), dt.date(2027, 4, 26), 1.25),
    (dt.date(2027, 4, 30), dt.date(2027, 5, 3), 1.25),
    (dt.date(2027, 6, 1), dt.date(2027, 6, 3), 1.25),
    (dt.date(2027, 8, 8), dt.date(2027, 8, 22), 1.25),
    (dt.date(2027, 11, 1), dt.date(2027, 11, 2), 1.15),
    (dt.date(2027, 12, 7), dt.date(2027, 12, 8), 1.20),
]


def moltiplicatore_festivo(giorno):
    for inizio, fine, m in FESTIVITA:
        if inizio <= giorno <= fine:
            return m
    return 1.0


def prezzi_giorno(rotta, giorno):
    base = BASE_MESE[giorno.month] * SETTIMANA[rotta][giorno.weekday()]
    base *= moltiplicatore_festivo(giorno)
    # le tariffe salgono quando la partenza e' vicina
    distanza = (giorno - OGGI).days
    if distanza < 14:
        base *= 1.25
    offerte = {}
    for nome, (fattore, presenza) in COMPAGNIE.items():
        if random.random() > presenza:
            continue
        prezzo = base * fattore * random.uniform(0.85, 1.20)
        offerte[nome] = max(19, round(prezzo))
    return offerte


def main():
    tratte = {}
    for rotta in ("FCO-CTA", "CTA-FCO"):
        giorni = {}
        for i in range(1, GIORNI + 1):
            g = OGGI + dt.timedelta(days=i)
            offerte = prezzi_giorno(rotta, g)
            if offerte:
                giorni[g.isoformat()] = offerte
        tratte[rotta] = {"giorni": giorni}

    salva_json("prezzi.json", {
        "aggiornato": dt.datetime.combine(OGGI, dt.time(6, 0)).isoformat(),
        "valuta": "EUR",
        "esempio": True,
        "fonte": "Dati di esempio generati automaticamente",
        "tratte": tratte,
    })

    # storico: 90 giorni di istantanee (media e minimo dei prezzi giornalieri)
    medie = {}
    for rotta, t in tratte.items():
        minimi = [min(o.values()) for o in t["giorni"].values()]
        medie[rotta] = (sum(minimi) / len(minimi), min(minimi))

    storico = []
    deriva = {r: 0.0 for r in tratte}
    for k in range(90, -1, -1):
        giorno = OGGI - dt.timedelta(days=k)
        voce = {"data": giorno.isoformat()}
        for rotta, (media, minimo) in medie.items():
            deriva[rotta] += random.uniform(-0.012, 0.012)
            fattore = 1 + deriva[rotta] + (k / 90) * random.uniform(-0.02, 0.06)
            voce[rotta] = {
                "media": round(media * fattore, 1),
                "min": round(minimo * (1 + deriva[rotta] * 0.5)),
            }
        storico.append(voce)
    salva_json("storico.json", storico)
    print("Dati di esempio creati in data/")


if __name__ == "__main__":
    main()

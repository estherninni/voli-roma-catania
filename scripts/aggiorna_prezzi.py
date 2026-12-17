"""Aggiorna data/prezzi.json e data/storico.json con prezzi reali.

COME COLLEGARLO:
1. Scegli un'API di voli e registra la tua chiave.
2. Salva la chiave come secret GitHub chiamato PRICE_API_KEY.
3. Implementa fetch_offerte() qui sotto (e' l'unico punto da scrivere).
4. Nel repository crea la variabile ABILITA_AGGIORNAMENTO = true
   (Settings > Secrets and variables > Actions > Variables).

fetch_offerte() deve restituire, per ogni giorno, il prezzo di ogni compagnia:
    {"2027-01-05": {"Ryanair": 29, "Wizz Air": 34}, ...}
"""
import datetime as dt
import os
import sys

from utils import carica_json, salva_json

TRATTE = {"FCO-CTA": ("FCO", "CTA"), "CTA-FCO": ("CTA", "FCO")}
GIORNI_AVANTI = 365
MAX_STORICO = 400


def fetch_offerte(origine, destinazione, data_inizio, data_fine):
    raise NotImplementedError(
        "Implementa fetch_offerte() con l'API di voli scelta "
        "(chiave in os.environ['PRICE_API_KEY'])."
    )


def main():
    if not os.environ.get("PRICE_API_KEY"):
        sys.exit("PRICE_API_KEY non impostata: aggiornamento saltato.")

    oggi = dt.date.today()
    inizio = oggi + dt.timedelta(days=1)
    fine = oggi + dt.timedelta(days=GIORNI_AVANTI)

    prezzi = carica_json("prezzi.json", {"tratte": {}})
    storico = carica_json("storico.json", [])
    istantanea = {"data": oggi.isoformat()}

    for rotta, (da, a) in TRATTE.items():
        nuovi = fetch_offerte(da, a, inizio, fine)
        giorni = prezzi.setdefault("tratte", {}).setdefault(rotta, {}).setdefault("giorni", {})
        # tieni solo i giorni futuri e sovrascrivi con i dati freschi
        giorni = {d: o for d, o in giorni.items() if d >= inizio.isoformat()}
        giorni.update(nuovi)
        prezzi["tratte"][rotta]["giorni"] = giorni

        minimi = [min(o.values()) for o in giorni.values() if o]
        if minimi:
            istantanea[rotta] = {
                "media": round(sum(minimi) / len(minimi), 1),
                "min": min(minimi),
            }

    prezzi.update({
        "aggiornato": dt.datetime.now().isoformat(timespec="seconds"),
        "valuta": "EUR",
        "esempio": False,
        "fonte": "API voli",
    })

    storico = [s for s in storico if s["data"] != istantanea["data"]]
    storico.append(istantanea)
    salva_json("prezzi.json", prezzi)
    salva_json("storico.json", storico[-MAX_STORICO:])
    print("Prezzi aggiornati.")


if __name__ == "__main__":
    main()

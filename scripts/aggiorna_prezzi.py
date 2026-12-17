"""Aggiorna data/prezzi.json e data/storico.json con prezzi reali.

Fonte: Aviasales Data API (Travelpayouts), prezzi in cache dalle ricerche degli utenti.
Alcuni giorni possono non avere prezzi: nel calendario restano vuoti.

COME ATTIVARLO:
1. Registrati su travelpayouts.com e copia il tuo "API token" dal profilo.
2. Su GitHub: Settings > Secrets and variables > Actions > Secrets,
   crea il secret PRICE_API_KEY con il token.
3. Nella scheda Variables crea ABILITA_AGGIORNAMENTO = true.
4. Actions > "Aggiorna prezzi voli" > Run workflow.
"""
import datetime as dt
import json
import os
import sys
import time
import urllib.parse
import urllib.request

from utils import carica_json, salva_json

API = "https://api.travelpayouts.com/aviasales/v3/prices_for_dates"
TRATTE = {"FCO-CTA": ("FCO", "CTA"), "CTA-FCO": ("CTA", "FCO")}
GIORNI_AVANTI = 365
MAX_STORICO = 400

# codici IATA delle compagnie piu' comuni sulla tratta; gli altri restano col codice
COMPAGNIE = {
    "FR": "Ryanair",
    "W6": "Wizz Air",
    "W4": "Wizz Air",
    "AZ": "ITA Airways",
    "U2": "easyJet",
    "VY": "Vueling",
}


def mesi_tra(inizio, fine):
    mesi, y, m = [], inizio.year, inizio.month
    while (y, m) <= (fine.year, fine.month):
        mesi.append(f"{y}-{m:02d}")
        y, m = (y + 1, 1) if m == 12 else (y, m + 1)
    return mesi


def richiedi(token, params):
    url = API + "?" + urllib.parse.urlencode(params)
    richiesta = urllib.request.Request(
        url, headers={"X-Access-Token": token, "Accept-Encoding": "identity"}
    )
    for tentativo in range(3):
        try:
            with urllib.request.urlopen(richiesta, timeout=30) as r:
                return json.load(r)
        except Exception as e:  # rete o limiti: riprova
            if tentativo == 2:
                raise
            print(f"  errore ({e}), riprovo...")
            time.sleep(3 * (tentativo + 1))


def fetch_offerte(origine, destinazione, data_inizio, data_fine):
    """Restituisce {'YYYY-MM-DD': {'Compagnia': prezzo_eur}} (prezzo minimo per compagnia)."""
    token = os.environ["PRICE_API_KEY"]
    primo, ultimo = data_inizio.isoformat(), data_fine.isoformat()
    giorni = {}
    for mese in mesi_tra(data_inizio, data_fine):
        risposta = richiedi(token, {
            "origin": origine,
            "destination": destinazione,
            "departure_at": mese,
            "one_way": "true",
            "direct": "true",
            "currency": "eur",
            "sorting": "price",
            "limit": 1000,
            "unique": "false",
        })
        voci = risposta.get("data") or []
        print(f"  {origine}-{destinazione} {mese}: {len(voci)} voli")
        for v in voci:
            try:
                giorno = v["departure_at"][:10]
                prezzo = round(float(v["price"]))
            except (KeyError, TypeError, ValueError):
                continue
            if not primo <= giorno <= ultimo:
                continue
            nome = COMPAGNIE.get(v.get("airline"), v.get("airline") or "Altra compagnia")
            offerte = giorni.setdefault(giorno, {})
            if nome not in offerte or prezzo < offerte[nome]:
                offerte[nome] = prezzo
        time.sleep(0.5)
    return giorni


def main():
    if not os.environ.get("PRICE_API_KEY"):
        sys.exit("PRICE_API_KEY non impostata: aggiornamento saltato.")

    oggi = dt.date.today()
    inizio = oggi + dt.timedelta(days=1)
    fine = oggi + dt.timedelta(days=GIORNI_AVANTI)

    prezzi = carica_json("prezzi.json", {"tratte": {}})
    storico = carica_json("storico.json", [])
    if prezzi.get("esempio"):
        # al primo aggiornamento reale butta via i dati simulati
        prezzi, storico = {"tratte": {}}, []

    istantanea = {"data": oggi.isoformat()}
    ricevuti = 0

    for rotta, (da, a) in TRATTE.items():
        print(f"Tratta {rotta}")
        nuovi = fetch_offerte(da, a, inizio, fine)
        ricevuti += len(nuovi)
        giorni = prezzi.setdefault("tratte", {}).setdefault(rotta, {}).setdefault("giorni", {})
        # tieni solo i giorni futuri; i giorni appena ricevuti sostituiscono i vecchi
        giorni = {d: o for d, o in giorni.items() if d >= inizio.isoformat()}
        giorni.update(nuovi)
        prezzi["tratte"][rotta]["giorni"] = giorni

        minimi = [min(o.values()) for o in giorni.values() if o]
        if minimi:
            istantanea[rotta] = {
                "media": round(sum(minimi) / len(minimi), 1),
                "min": min(minimi),
            }

    if ricevuti == 0:
        sys.exit("Nessun prezzo ricevuto dall'API: i file non sono stati modificati.")

    prezzi.update({
        "aggiornato": dt.datetime.now().isoformat(timespec="seconds"),
        "valuta": "EUR",
        "esempio": False,
        "fonte": "Aviasales Data API (prezzi in cache, indicativi)",
    })

    storico = [s for s in storico if s["data"] != istantanea["data"]]
    storico.append(istantanea)
    salva_json("prezzi.json", prezzi)
    salva_json("storico.json", storico[-MAX_STORICO:])
    print("Prezzi aggiornati.")


if __name__ == "__main__":
    main()

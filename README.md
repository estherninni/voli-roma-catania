# Voli Roma–Catania

Sito statico con i prezzi dei voli **Roma Fiumicino ⇄ Catania**: calendario colorato per fasce di prezzo, statistiche per mese e giorno della settimana, andamento nel tempo e B&B consigliati (Piazza Bologna a Roma, San Gregorio a Catania).

## Provarlo in locale

```bash
python -m http.server 8000
```

Poi apri http://localhost:8000. (Aprire `index.html` con doppio clic non basta: il browser blocca la lettura dei file JSON.)

## Struttura

```
index.html                  pagina
css/style.css               grafica
js/app.js                   logica: calendario, statistiche, B&B
data/prezzi.json            prezzi per giorno e compagnia
data/storico.json           istantanee giornaliere (per l'andamento)
data/bnb.json               B&B per zona
scripts/genera_dati_esempio.py   crea dati di prova
scripts/aggiorna_prezzi.py       aggiornamento con prezzi reali (da completare)
.github/workflows/aggiorna-prezzi.yml   aggiornamento automatico giornaliero
```

## Pubblicare su GitHub Pages

1. Crea un repository su GitHub e carica tutti i file.
2. Vai in **Settings → Pages**.
3. In *Build and deployment* scegli **Deploy from a branch**, branch `main`, cartella `/ (root)`, poi **Save**.
4. Dopo circa un minuto il sito è online su `https://TUO-UTENTE.github.io/NOME-REPO/`.

## Passare ai prezzi reali

Il sito parte con **dati di esempio** (`"esempio": true` in `data/prezzi.json`).

Lo script usa l'**Aviasales Data API di Travelpayouts**: prezzi in cache dalle ricerche degli utenti, quindi indicativi e con qualche giorno vuoto.

1. Registrati su [travelpayouts.com](https://www.travelpayouts.com) e copia l'**API token** dal profilo.
2. Su GitHub: **Settings → Secrets and variables → Actions → New repository secret**, nome `PRICE_API_KEY`, valore il token.
3. Nella stessa pagina, scheda **Variables**, crea `ABILITA_AGGIORNAMENTO` con valore `true`.
4. In **Actions → Aggiorna prezzi voli → Run workflow** fai una prova. Poi parte da solo ogni giorno.

Al primo aggiornamento reale i dati di esempio vengono sostituiti.

## Aggiungere B&B

Apri `data/bnb.json` e aggiungi una struttura nell'elenco `strutture` della zona:

```json
{
  "nome": "Nome del B&B",
  "voto": 9.1,
  "recensioni": 320,
  "prezzo_notte": 65,
  "note": "A 5 minuti dalla metro",
  "link": "https://...",
  "verificato": true
}
```

Voti e prezzi cambiano: controllali sempre sul sito di prenotazione.

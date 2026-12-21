# HMS Aetheris — Loop Autonomo Three.js per Bionic (Muse Glimmer 1.5 30B)

Questo progetto fa lavorare il tuo modello locale (**Muse Glimmer 1.5 30B UD** su **Bionic**) per quante ore vuoi per costruire, testare visivamente e migliorare un'**astronave Steampunk fantascientifica nello spazio** in Three.js puro.

## Come avviare il loop

### 1. Accendi il Server API locale in Bionic
1. Apri **Bionic** → **Impostazioni** → **Modelli locali** → **API dei modelli locali**.
2. Attiva **Server API locale**.
3. Controlla l'**URL di base** (già impostato di default su `http://localhost:1235/v1`).

### 2. Fai prima un test breve (1 iterazione / ~10 minuti)
Apri PowerShell in `E:\Bionic\ThreeJs` ed esegui:
```powershell
python loop.py --minutes 15 --max-iters 1
```
Se mai cambiassi porta in Bionic, puoi passarla con `--base-url http://localhost:PORTA/v1`.

### 3. Lascialo lavorare per tante ore!
Quando vedi che il primo giro funziona bene, lancia ad esempio 4 o 6 ore:
```powershell
python loop.py --hours 6
```
- Puoi fermarlo in qualsiasi momento con **`Ctrl+C`** (si ferma subito in ~0.3s anche durante una generazione, salvando tutti i giri già approvati).
- Il timeout di default è **15 minuti** (`--timeout 900`) per gestire senza problemi anche moduli complessi. Per giri ancora più rapidi puoi abbassare `Reasoning Budget` in Bionic da `8192` a `4096`.
- Ricordati di disattivare la sospensione automatica di Windows mentre gira.
- Quando vuoi aggiornare il sito pubblico su GitHub Pages dopo nuovi giri: `git push`.

## Come vedere il risultato
- **Nel browser dal vivo (interattivo):**
  ```powershell
  npm.cmd run dev
  ```
  Poi apri l'indirizzo `http://localhost:5173` nel browser.
- **Timelapse degli screenshot:** apri la cartella `shots\history\` per vedere `iter_000_baseline.png`, `iter_001.png`, `iter_002.png`...
- **Diario di lavoro:** leggi `PROGRESS.md` e la cronologia `git log --oneline`.

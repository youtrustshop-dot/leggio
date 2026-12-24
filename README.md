# Leggio

Un lettore di PDF che sembra un libro vero: scaffale, pagine che si voltano, luce e carta. Un solo file, funziona offline.

![Un libro aperto in Leggio](anteprima.png)

## Usarlo

Aprilo online: **https://youtrustshop-dot.github.io/leggio/**

Oppure scarica `Leggio.html` e aprilo in Chrome o Edge. Trascina un PDF nella finestra.

- **Evidenzia e sottolinea** seguendo le righe del testo, a parole intere. Sulle scansioni senza testo il tratto è a mano libera.
- **Caselle di testo** da scrivere sulla pagina, spostare, allargare e colorare, anche su foglietto giallo.
- **Segnalibri** a nastro, con un nome.
- **Note scritte e vocali** su ogni segno e segnalibro. `R` avvia e ferma la registrazione.
- **Vista libro o solo PDF:** pagine 3D, oppure pagine bianche in colonna. I segni sono gli stessi. `V` passa dall'una all'altra.
- **Luce, carta e stanza** a scelta, con l'ombra della finestra da accendere o spegnere.
- **Backup** di libri, segni, note e registrazioni in un solo file zip.
- **Ricerca, indice e ingrandimento.**

| Tasto | Azione |
| --- | --- |
| `←` `→` | volta pagina |
| `1`–`6` | stilografica, matita, giallo, rosa, sottolinea, gomma |
| `T` | casella di testo |
| `B` / `R` | segnalibro / nota vocale |
| `Z`, doppio clic | avvicina |
| `Ctrl+F` | cerca nel libro |

## Dove stanno i dati

PDF, segni e registrazioni restano nel browser (IndexedDB) e non vengono inviati a nessuno. Se cancelli i dati di navigazione li perdi, quindi fai ogni tanto un backup dallo scaffale.

Il backup è uno zip normale, con le cartelle `libri/` e `registrazioni/` e l'indice `leggio.json`. Ripristinandolo, i libri già presenti vengono uniti e non sostituiti. Limite: 4 GB.

## Compilare

```
npm install
npm run build
```

I sorgenti sono in `sorgente/`, le licenze dei componenti in `sorgente/LICENZE.txt`. L'idea viene da [Folio](https://proclus381.github.io/folio/); il codice di Leggio è scritto da zero. Il libro d'esempio (*Pinocchio*, capitoli I–XV) è di pubblico dominio.

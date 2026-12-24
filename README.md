# Leggio

Un lettore di PDF che sembra un libro vero: scaffale, pagine che si voltano, luce e carta. Un solo file, funziona offline.

![Un libro aperto in Leggio](anteprima.png)

## Usarlo

Aprilo online: **https://youtrustshop-dot.github.io/leggio/**

Oppure scarica `Leggio.html` e aprilo in Chrome o Edge. Trascina un PDF nella finestra.

- **Evidenzia e sottolinea** seguendo le righe del testo, a parole intere. Sulle scansioni senza testo il tratto è a mano libera.
- **Segnalibri** a nastro, con un nome.
- **Note scritte e vocali** su ogni segno e segnalibro. `R` avvia e ferma la registrazione.
- **Ricerca, indice, ingrandimento**, luce, carta e stanza a scelta.

| Tasto | Azione |
| --- | --- |
| `←` `→` | volta pagina |
| `1`–`6` | stilografica, matita, giallo, rosa, sottolinea, gomma |
| `B` / `R` | segnalibro / nota vocale |
| `Z`, doppio clic | avvicina |
| `Ctrl+F` | cerca nel libro |

## Dove stanno i dati

PDF, segni e registrazioni restano nel browser (IndexedDB) e non vengono inviati a nessuno. Se cancelli i dati di navigazione li perdi: conserva i PDF originali.

## Compilare

```
npm install
npm run build
```

I sorgenti sono in `sorgente/`, le licenze dei componenti in `sorgente/LICENZE.txt`. L'idea viene da [Folio](https://proclus381.github.io/folio/); il codice di Leggio è scritto da zero. Il libro d'esempio (*Pinocchio*, capitoli I–XV) è di pubblico dominio.

# GENOMEX Web MVP v0.2

This build uses the user's actual GENOMEX pipeline outputs for *Steinernema carpocapsae*.

## Included
- real genome summary and assembly statistics
- real 16-sequence assembly
- frontend adapter correcting presentation aliases without modifying scientific source files
- curated Deep History timeline
- real gene coordinates for 30,821 genes
- searchable Gene Explorer
- clickable per-sequence gene track
- explicit knowledge-gap handling

## Known data issue
`assembly_sequences.json` reports chromosome X as `sequence_type: unknown`, and scaffold display names as `Un`. The frontend derives the correct display labels from the authoritative sequence descriptions while leaving the source JSON untouched.

`genes_summary.json` reports no protein/CDS/function matches. Therefore Gene Bible v0.2 shows real structural coordinates only and does not invent function.

## Run
```bash
cd genomex-web-mvp-v0.2
python -m http.server 8080
```
Open http://localhost:8080

# BOM technical fields (owner 2026-12-17): shared contract

Required-list fields only. Every field is OPTIONAL to fill (saving is never blocked because one is empty).

## Data
- A BOM template carries `attrs`: an object holding only the filled keys. Every value is a string.
- Database: `estimator.bom_templates.attrs jsonb not null default '{}'` (object, small: checked).
- Client: `DB.boms[i].attrs` (may be missing or `{}`).

## Box kind, from the group name (case-insensitive)
- `ac`: /acdb|\bac\b|\blt\b|isolator|changeover/
- `dc`: not ac, and /dcdb|\bdc\b|smb|ajb|string|combiner/
- otherwise `other` (common fields only). "AC combiner" is `ac`.

## Fields (key, label, allowed values)
| key | kind | label | values |
|---|---|---|---|
| kw | all | Capacity (kW) | number as string, >0 and <=10000, at most 2 decimals |
| ip | all | IP rating | IP54, IP65, IP66, IP67 |
| mat | all | Enclosure material | ABS, Polycarbonate, Metal |
| in | dc | Inputs (strings) | integer 1..48 |
| out | dc | Outputs | integer 1..48 |
| vdc | dc | Max DC voltage | 600, 1000, 1100, 1500 |
| prot | dc | Protection type | Fuse, DC MCB, DC Isolator |
| amp | dc | DC MCB / Fuse rating (A) | 10,12,15,16,20,25,30,32,40,50,63,80,100,125,160,200,250 |
| dcspd | dc | DC SPD | Type 2, Type 1+2, None |
| ph | ac | Phase | 1, 3 (shown as 1 Phase, 3 Phase) |
| mcb | ac | AC MCB rating (A) | 16,20,25,32,40,50,63,80,100,125 |
| poles | ac | MCB poles | DP, TPN, 4P |
| rccb | ac | RCCB rating (A) | 25,40,63,80,100, None |
| rccbma | ac | RCCB sensitivity (mA) | 30, 100, 300 |
| acspd | ac | AC SPD | Type 2, Type 1+2, None |

## API
- `GET bom-templates` and `GET bom-templates/{id}`: each template has `attrs` (object) when the column exists; the key is ABSENT when the database update is not applied.
- `POST` / `PUT bom-templates`: optional `attrs`. Absent: unchanged on PUT, empty on POST. Present: replaces the whole object. Unknown key or value: 400. Column missing and non-empty `attrs`: 400 with a plain "not available yet" sentence; empty or absent `attrs`: the save works as before.
- The CURRENT live release must keep working after the migration (do not change the signature of `save_bom_template` in a way that breaks it).

## Behaviour
- Every place that creates or edits a BOM shows the same fields: New BOM, Edit BOM, Save BOM (from a quote, including "Create new BOM" and "From past quotes"). Clone copies them. "Modify current BOM" keeps them.
- The fields shown follow the chosen group and update when the group changes. Values of hidden fields are not saved.
- A BOM with no `attrs`: the popup prefills what can be read from name / specs / tags (nothing is stored until the person saves).
- Filters and search use `attrs` first and fall back to the text.
- UI: English, no helper text, no placeholder-only labels, dropdowns for fixed values, desktop.

# Masters data (DEV sample) - assumptions and rules

`js/dev-seed.js` is **DEV ONLY sample data**. It is loaded on `localhost` / `127.0.0.1` only, when the masters are empty, and is never deployed. It is **not** MY SOLAR's real data: every price, quantity, kW and voltage below is an assumption made to get a clean, consistent set for viewing and testing. The real brand list, product list (with unit and size), price list and BOM templates must come from the client (AUDIT.md section 11, item 7).

## Tools

| Command | What it does |
|---|---|
| `node tools/validate-masters.js` | Validates `DEV_SEED`. Exit 1 on errors. |
| `node tools/validate-masters.js file.json` | Validates a JSON file `{brands, products, boms, prices}` (the client's real data later). Also accepts a `.js` file that sets `window.DEV_SEED`. |
| `node tools/price-check.js [file]` | Cost of every BOM template with the app's `effRate` rule (`cr` override, else item `rate` > 0, else price table); fails if any line prices to 0. |
| `node tests/validate.test.js` | Unit tests for `js/validate.js` plus "cleaned DEV_SEED has 0 errors and 0 warnings". |
| `js/validate.js` | `validateMasters(data[, {units}])` -> `{errors:[{path,msg}], warnings:[{path,msg}]}`. UMD (`window.validateMasters` or `require`). Pure, no DOM. |

### Rules checked by `validateMasters`

Errors: duplicate ids (brands, products, BOMs); missing `id`/`n` (brand), `id`/`n`/`cat`/`unit` (product), `id`/`n`/`cat` (BOM); invalid unit; BOM with no items; unknown brand id or product id in a BOM item; `qty` <= 0 or NaN; negative or non-numeric `rate`; price not a positive number; price key that does not resolve to an existing `<brandId>_<productId>` (resolved by matching known brand ids as prefix, never by splitting on the first underscore; a key that resolves two ways is an error).

Warnings: BOM pair (brand+product) without a price; product with no price from any brand; product used in no BOM; item `rate` = 0 (the app falls back to the price table); item `rate` different from the price-table value; same product twice in one BOM with the same item name (name roles, e.g. I/P and O/P); inactive brand used in a BOM; `in`/`out` not a whole number >= 1.

Valid units (same as the dropdown in Masters > Products, plus `Pair`): `Nos, Mtr, Lot, Set, Pkg, Kg, Sqm, L, Pair`. A `units` array in the data (or `options.units`) overrides the list. Note: the "New product" dialog in `js/app.js` offers only `Nos, Mtr, Set, Lot, Kg`; add the rest there if the client needs them.

## Before / after

| | Before (prototype) | After (clean DEV_SEED) |
|---|---|---|
| Brands | 30 | 30 (same ids, unchanged) |
| Products | 30, no unit, no size | 35, all with `unit`, 25 with `size`, categories aligned to the app's product categories |
| BOM templates | 18 | 18 (same ids) |
| BOM items | 199 | 212 |
| Prices | 37 | 130 |
| Items with unknown brand id | 70 | 0 |
| Items whose brand+product has no price | 28 (98 of 199 priced to 0 in total) | 0 |
| Products with no price | 6 | 0 |
| Products in no BOM | 3 | 0 |
| Items whose `rate` differs from price table | 88 | 0 |
| Items with rate 0 | 5 | 0 |
| `in`/`out` | 1/1 on all | from the template name (10IN10OUT = 10/10; combiners 2/1, 3/1, 10/1) |
| Validator (old seed) | 100 errors, 130 warnings | 0 errors, 0 warnings |
| Customers | none | 6 fictional (`dev_c1`..`dev_c6`) |

New optional top-level keys: `customers` (fields exactly as saved by the customer editor in `openAddCustomer`), `units`, `devOnly: true`. `js/app.js` currently copies only `brands/products/boms/prices`; wiring `customers` is for whoever edits `_applyDevSeed`.

## Old brand id -> new brand id (BOM items)

| Old id in the BOM | Items | New id | Why |
|---|---|---|---|
| `branded` | 51 | by product: enclosure -> `electrocom`; cable gland, lugs, miscellaneous -> `thelex`; din rail -> `precision`; mounting plate -> `mysolar`; LED indicator -> `havells`; MC4 -> `ningbo` | "branded" was a placeholder, not a brand. Each product gets the brand that the other templates already use for it (or the only one with a price). |
| `my_solar` | 8 | `mysolar` | Typo of the real id. |
| `l_t` | 3 | `lt` | Typo of the real id. |
| `c_s` | 2 | `cs` | Typo of the real id. |
| `thelex_star`, `thelex_supreme` | 1 + 1 | `thelex` | Product lines of THELEX, not brands. |
| `kripson` | 1 | `connectwell` | Separator; every other template uses Connectwell. |
| `ningbo_jinguva` | 1 | `ningbo` | Real id of "Ningbo Jinguva". |
| `hindal_co` | 1 | `hindal` | Real id of "Hindal Co.". |
| `standard` | 1 | `thelex` | Cable gland. |
| `elmex` on `mc4_connector` (valid id, wrong product) | 1 | `ningbo` | Elmex is listed as terminal blocks and SPDs, not MC4; item rate 2.65 was implausible. |

Valid brand choices from the prototype (Thelex, Connectwell, Polycab, Waacab, Precision, Flux, Schutz, Havells, Multispan, Fibox, Electrocom, L&T, C&S, Selec) were kept.

## Structural changes

- **Enclosure Box split into 4 sizes** (`enclosure_box` Small, `enclosure_box_m`, `enclosure_box_l`, `enclosure_box_xl`). The prototype used one product with item rates from 96 to 15000, which cannot agree with a single price. Template assignment: Small = DCDB 1-2 IN, ACDB 1Ph/3Ph, DC combiner, AC isolator; Medium = DCDB 3-4 IN, NVR; Large = DCDB 5-12 IN, DC SMB; X-Large = ACDB combiner.
- **AC MCB split**: `ac_mcb` = 32A 4P (3Ph templates), new `ac_mcb_2p` = 32A 2P (ACDB 1Ph). A 4P costs about 2.5x a 2P.
- **AC SPD split**: `ac_spd` = 3Ph 4P, new `ac_spd_1ph` = 1Ph 2P (ACDB 1Ph).
- Product `size` added where the spec lists several sizes (it states the size the price is for). `spec` was kept; names fixed only for casing (`Voltage Monitoring Relay`) and the enclosure sizes.
- Product categories moved to the app's own list (`DEFAULT_PRODUCT_CATS`): Enclosure, DC Protection, AC Protection, AC Control (contactor, voltage relay), Wiring (terminal blocks, end plate/stopper, separator, earthing T.B., din rail, busbar, MC4), Cable, Glands & Lugs, Structural, Indicators, Others (miscellaneous, labour, CT, MFM). Old categories `Accessories`, `Cables`, `Connectors`, `Metering`, `Labour` were not in that list and showed as "Other".
- Units: `Mtr` for `cable` and `dc_cable` (quantities are metres), `Kg` for `busbar`, `Lot` for `miscellaneous` and `labour`, `Nos` for everything else. DIN rail is priced per 300 mm cut piece (`Nos`), not per metre, so quantities stay whole numbers (the BOM builder rounds quantities to whole numbers).
- **ACDB combiner rebuilt** (was about 99,174): the three `ac_mccb` lines (two at 12,922 and 5,469 plus one O/P at 38,285, none of them matching the price table) became `I/P AC MCCB` x3 (`ac_mccb`, L&T) and `O/P AC MCCB with Spreader` x1 (`ac_mccb_spreader`, L&T); CT x3 and MFM x1 added so that `ct`, `mfm` and `ac_mccb_spreader` appear in a template; busbar 15 pcs @ 420 became 4 Kg @ 340; mounting plate (was rate 0) and labour priced. Result about 45,972.
- **DC String Monitoring Combiner 10CH** had one item (the enclosure). It now has a 10-way fuse + SPD + terminal block combiner BOM (copied from the 10-way DCDB pattern with fuses). There is no string-monitoring module in the product master; the spec says so. The client must say what the monitoring module is.
- **Miscellaneous**: was a "lot" priced 20 to 2000 per template. Now `Lot` at one price (50) and the quantity scales with the template size (1 lot for a 1-way box up to 12 for the ACDB combiner).
- `Mounting Plate` was rate 0 in 4 DCDB templates and in the combiner; now priced (qty 1 kept in the templates that had it; also added to the DC SMB).
- **kW / voltage in `specs`**: DCDB kW = IN x 6.6 kW (the prototype's own 1IN = 6.6 kW); 10IN10OUT said 108 kW, now 66 kW; 12IN12OUT had none, now 79.2 kW. 3Ph voltage was "720Vac" / "719Vac", now 415Vac (23 kW = 32A x 415V x 1.732 matches). Isolator box gets 415Vac. The 600V templates keep a 1000V-rated SPD (one `dc_spd` product, size 1000Vdc).
- Misspellings fixed: `Miscellineous`, `Miscellenious`, `Mc4` / `MC4 PANEL` (now product names), `Indicator`, `Din rail`, `Cable gland`, `DC FUSE`, `O/P Terminal Block` (now `Terminal Block`).
- Quantities were kept from the prototype except `miscellaneous`, the combiner and the DC SMB. They are not engineering-checked.

## Price rationale (INR, one line each; all sample values)

Rule used everywhere: imports (Finder, Mersen, Schneider, ABB, Siemens, Phoenix) cost 1.5x to 3x the in-house / Indian brands; THELEX is the cheapest protection brand; DC protection costs more than the AC equivalent; the BOM item `rate` is always the price-table value of the item's default brand.

| Product (size) | Prices | Rationale |
|---|---|---|
| Enclosure Small (200x150x100) | Electrocom 280, Iclosure 340, MY SOLAR 480, Solbox 520, Fibox 650, Trinity 700 | Small IP65 plastic box. The prototype's 96 (and 220-260) was implausible. Electrocom is the cheapest enclosure maker. |
| Enclosure Medium (300x250x150) | 1000 to 1900 | Prototype used 900-1100 for 3-4 way DCDB. |
| Enclosure Large (400x300x200) | Electrocom 2150, Iclosure 2400, Fibox 2650, MY SOLAR 2950, Solbox 3200, Trinity 3900 | Prototype used 2100-2200 for 5-12 way DCDB and 2650 for the Fibox SMB. |
| Enclosure X-Large (600x400x250) | 13800 to 17500 | Prototype used 15000 for the combiner; the earlier 3600/4300/5800 prices were large boxes. |
| DC SPD 1000Vdc 40kA | THELEX 650, Flux 720, BeSwitch 780, Elmex 850, C&S 900, Havells 1300, Finder 1450, Mersen 1750, Schneider 2100 | Prototype had DC and AC swapped for THELEX/Finder (DC 850 > AC 460 for one, reverse for the other). Now DC > AC for every brand. |
| AC SPD 3Ph 4P | THELEX 480 ... Schneider 1500 | About 75% of the DC SPD for the same brand. |
| AC SPD 1Ph 2P | THELEX 240 ... Finder 600 | About half the 3Ph SPD. |
| DC Fuse 15A | THELEX 90, Schutz 120, Mersen 150 | Fuse link, prototype values. |
| Solar PV Fuse (fuse + holder) | THELEX 190, Schutz 230, Mersen 260 | Holder adds about 100 to the fuse link (prototype had it cheaper than the link). |
| DC MCB 32A 2P 1000Vdc | THELEX 520, Havells 640, L&T 780 | 1000Vdc MCBs are expensive; the prototype's Havells 310 was lower than THELEX. |
| AC MCB 32A 4P | THELEX 480, HPL 540, C&S 560, Havells 665, L&T 838, Siemens 1150, ABB 1180, Schneider 1250 | Prototype C&S 560, Havells 665, L&T 838 kept. |
| AC MCB 32A 2P | THELEX 200, HPL 230, C&S 240, Havells 290, L&T 330, ABB 520 | Prototype THELEX 200, Havells 290 kept (they were really 2P). |
| AC MCCB 160A 4P 25kA | HPL 4900, L&T 5200, Havells 5600, ABB 8200, Siemens 8800 | L&T 5200 kept from the prototype. |
| AC MCCB with Spreader | HPL 5800, L&T 6200, Havells 6600, ABB 9200 | L&T 6200 kept; about 1000 above the plain MCCB. |
| AC Isolator 40A 4P | THELEX 650, C&S 780, Havells 980, L&T 1040, ABB 1650 | Prototype Havells 250 was far too low for a 4P 40A isolator. |
| AC Contactor 32A 4P | C&S 1350, Havells 1500, L&T 1650, ABB 2400, Siemens 2600 | Prototype C&S 1100. |
| Voltage monitoring relay | Multispan 780, Selec 920, Finder 1450 | Prototype Selec 850, Multispan 420 (no price). |
| Terminal block 10 sq.mm | Connectwell 14, Elmex 16, Phoenix 42 | Prototype 11-15. |
| End plate / end stopper / separator | Connectwell 3 / 8 / 4 | A few rupees each; prototype 1.35-5. |
| Earthing T.B. 10 sq.mm | Connectwell 38, Phoenix 85 | Prototype had no price (rate 12). |
| Din rail 35 mm, 300 mm piece | Precision 35, Connectwell 40 | Prototype 4.5-40 for the same thing. |
| Busbar Alu 25x10 (Kg) | Hindal 340, MY SOLAR 380 | Aluminium bar about 340 per kg. |
| MC4 connector | Ningbo 24, Phoenix 140 | Per connector; prototype 19-22. |
| Cable 4 sq.mm FRLS (Mtr) | Waacab 36, Polycab 38 | Flat 30 for all sizes replaced by a 4 sq.mm per-metre price. |
| DC cable 4 sq.mm TUV (Mtr) | Waacab 44, Polycab 48 | Prototype 36. |
| Cable gland PG13.5 nylon | THELEX 8, Connectwell 9 | Prototype rates 2.35-40 for the same gland. |
| Lugs 6 sq.mm pin | THELEX 3, Connectwell 3.5 | Prototype 1-2 (implausible). |
| Mounting plate | MY SOLAR 380, Solbox 420 | Prototype 350-400, several 0. |
| LED indicator | Havells 70, Schneider 140 | Prototype 35-75. |
| Miscellaneous (Lot) | THELEX 50, MY SOLAR 60 | See above. |
| Labour (Lot) | MY SOLAR 2500 | Prototype 4000 for the combiner only. |
| CT 0.5 class | Selec 520, Havells 640 | Prototype Selec 500. |
| MFM RS485 | Selec 2450, Havells 3200, Schneider 4800 | Prototype Selec 2000. |

Only the brand `delta` has no price (13 brands had none before); the validator does not require a price for every brand.

## What the client must confirm

1. The brand list and which brand is the default for each product in each template (here chosen from the prototype).
2. Product list: units (cable per metre, busbar per kg, din rail per piece or per metre), sizes, and whether enclosures, MCBs and SPDs are split by size/phase as done here.
3. All prices, from price lists or supplier quotes, and the price date. None of the numbers here are real.
4. BOM templates: item quantities, the dimension of the enclosure per template, 600V templates using a 1000V SPD, the kW per string (6.6 kW) and the 415 Vac voltage.
5. ACDB combiner: MCCB ratings (160A assumed), whether CT + MFM belong in it, labour per template (only the combiner has labour here).
6. DC String Monitoring Combiner 10CH: the monitoring module is missing from the product master.
7. Whether labour, miscellaneous lots and mounting plates should be in every template.

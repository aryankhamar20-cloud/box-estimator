# BOM Specifications master: contract (owner request 2026-12-17)

The admin creates and manages the technical fields of a BOM (now fixed in js/bom-attrs.js). Only the relevant fields show.

## Field definition
{ key, label, type, unit, options[], applies[], section, when, important, filter, print, active }
- key: ^[a-z0-9_]{1,30}$, never changes once created (new ones: "f_" + slug). type: number | choice | multi | tick | text
- applies: tokens 'all', 'dc', 'ac' (kind from BomAttrs.kind(group)) or an exact BOM group name
- section: General | Input | Output | Protection | SPD | Enclosure | Other
- when: null or { key, in: [values] } (show only while that field has one of those values; a tick value is 'yes')
- order = array order. No delete: active:false hides the field; stored BOM values are kept.

## Values on a BOM (bom_templates.attrs)
Object of strings only. multi = "A, B". tick = "yes" or absent. Each value <= 80 chars, <= 60 keys, <= 4000 bytes.
Saving a BOM must keep stored values of fields that are hidden or inactive. A field hidden by `when` is not saved.

## Code interface (owner of js/bom-attrs.js = agent A)
BomAttrs.DEFAULTS (array below); BomAttrs.setDefs(list|null) (null or empty = DEFAULTS); BomAttrs.defs().
Agent B loads / saves the list and calls BomAttrs.setDefs after every load, company switch and save.
Local mode: DB.specFields (array or undefined). Server: GET/PUT api/spec-fields, one row per company
estimator.spec_config(company_id, fields jsonb, updated_at); read = signed-in company member, write = same right as
editing masters. Without the table the app uses DEFAULTS and the popup is read-only with a plain sentence.

## DEFAULTS (keys kw ip mat in out vdc prot amp dcspd ph mcb poles rccb rccbma acspd keep their current values/options)
General, all: kw "Capacity (kW)" number; ip "IP rating" choice IP54,IP65,IP66,IP67
Enclosure, all: mat "Enclosure material" choice ABS,Polycarbonate,Metal; encsize "Enclosure size (mm)" text
Input, dc: in "Inputs (strings)" choice 1..48 (important); incon "Input connection" choice MC4,Cable gland,Terminal; vdc "Max DC voltage" choice 600,1000,1100,1500 unit V (important); iin "Current per string" number unit A; incab "Input cable size" number unit sq mm
Output, dc: out "Outputs" choice 1..48 (important); outcon "Output connection" choice as incon; iout "Output current" number A; outcab "Output cable size" number sq mm
Protection, dc: prot "Protection type" choice Fuse,DC MCB,DC Isolator (important); amp "DC MCB / Fuse rating" choice (current list) unit A
  when prot=Fuse: fvolt "Fuse voltage" choice 600,1000,1500 V; fsize "Fuse size" choice 10x38,14x51; fpole "Fuse on" multi Positive,Negative
  when prot=DC MCB: dcpole "DC MCB poles" choice 2P,4P; dcka "DC breaking capacity" number kA
  when prot=DC Isolator: isopole "Isolator poles" choice 2P,4P
SPD, dc: dcspd "DC SPD" choice Type 2,Type 1+2,None; when dcspd in (Type 2, Type 1+2): dcspdv "DC SPD voltage" choice 600,1000,1500 V; dcspdka "DC SPD discharge current" number kA
Other, dc: mppt "MPPT count" number; bdiode "Blocking diode" tick; earth "Earthing terminal" tick
Input, ac: ph "Phase" choice 1,3 unit Phase (important); acv "AC voltage" choice 230,415 V; invkw "Inverter capacity" number kW
Output, ac: accab "Output cable size" number sq mm
Protection, ac: mcb "AC MCB rating" choice (current list) A; poles "MCB poles" choice DP,TPN,4P; curve "MCB curve" choice B,C,D; mccb "MCCB rating" number A;
  rccb "RCCB rating" choice 25,40,63,80,100,None; when rccb is a rating: rccbma "RCCB sensitivity" choice 30,100,300 mA; rccbtype "RCCB type" choice AC,A
SPD, ac: acspd "AC SPD" choice Type 2,Type 1+2,None; when acspd is a type: acspdka "AC SPD discharge current" number kA
Other, ac: meter "Energy meter" tick; lamp "Indicator lamp" tick; changeover "Changeover switch" tick
filter:true for kw, ip, in, out, vdc, prot, ph, mcb. print:true for every field.

## Screens
- BOM Manager title line: button "BOM Master" opens a popup (there is no Master Table tab). Box-type choice (All boxes, DC,
  AC, groups in use) with counts, fields grouped by section, Important / Filter / Print ticked in place, up/down inside the
  section, Edit, Hide/Show, search. Add / Edit inside the same popup. English labels, no helper text, no delete.
- Edit BOM: fields grouped by section; conditional fields appear at once; tick boxes for tick/multi.
- Details popup: filled fields only, grouped by section; an empty important field shows as a red "Not filled".
- BOM annexure print: filled print:true fields under the BOM name. Filters: filter:true fields.
- Old BOMs without values keep the prefill from name / specs / tags.

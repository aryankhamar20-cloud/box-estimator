# BOM Specifications master: contract (owner request 2026-12-17)

The admin creates and manages the technical fields of a BOM (now fixed in js/bom-attrs.js). Only the relevant fields show.

## Field definition
{ key, label, type, unit, options[], applies[], section, when, important, filter, print, active }
- key: ^[a-z0-9_]{1,30}$, never changes once created (new ones: "f_" + slug). type: number | choice | multi | tick | text
- applies: tokens 'all', 'dc', 'ac' (kind from BomAttrs.kind(group)) or an exact BOM group name
- section: General | Input | Input protection | Output | Output protection | Earthing and wiring | Metering and monitoring | Enclosure |
  Quality and compliance (the first list's Protection / SPD / Other are still read: BomAttrs.sectionOf)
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

## DEFAULTS
The field list, the two sides and the auto-fill rules: docs/SPEC_FIELDS_DESIGN.md (the code is js/bom-attrs.js DEFAULTS).

## Screens
- BOM Manager title line: button "BOM Master" opens a popup (there is no Master Table tab). Box-type choice (All boxes, DC,
  AC, groups in use) with counts, fields grouped by section, Important / Filter / Print ticked in place, up/down inside the
  section, Edit, Hide/Show, search. Add / Edit inside the same popup. English labels, no helper text, no delete.
- Edit BOM: fields grouped by section; conditional fields appear at once; tick boxes for tick/multi.
- Details popup: filled fields only, grouped by section; an empty important field shows as a red "Not filled".
- BOM annexure print: filled print:true fields under the BOM name. Filters: filter:true fields.
- Old BOMs without values keep the prefill from name / specs / tags.

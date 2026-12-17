# BOM technical fields: input side and output side

Code: `js/bom-attrs.js` (list), `js/spec-derive.js` (auto-fill). The owner can rename, hide or add fields in BOM Master.
(*) = important: shown as "Not filled" when empty. (F) = BOM filter. A field in [brackets] shows only when its condition holds.

## Both box types
| Section | Fields |
|---|---|
| General | Capacity kW (F), IP rating (F) |
| Earthing and wiring | Earthing terminal, Busbar (Copper / Aluminium) |
| Enclosure | Material, Size mm, Mounting (Wall / Pole / Floor) |
| Quality and compliance | Built to standard, Routine test report, Warranty years |

## DC boxes (DCDB, combiner, SMB)
| Section | Fields |
|---|---|
| Input | Inputs (strings) * F, Input connection, Max DC voltage * F, Input cable size |
| Input protection | Input device * F (Fuse / DC MCB / DC Isolator / None), Input rating *, [voltage rating], [Fuse: size, fuse on +/-], [MCB: poles, kA], [Isolator: poles], Input SPD, [SPD voltage, kA] |
| Output | Outputs * F, Output connection, Output cable size |
| Output protection | Output device (DC Isolator / DC MCB / Fuse / None), [rating, voltage, poles, kA for MCB], Output SPD, [SPD voltage, kA] |
| Also | Blocking diode, Indicator lamp, String monitoring |

## AC boxes (ACDB, AC combiner, isolator, changeover)
| Section | Fields |
|---|---|
| Input | Phase * F, AC voltage, Inverter inputs, Input cable size |
| Input protection | Input device (MCB / MCCB / Isolator), [MCB rating, curve], [MCCB rating], [isolator rating], [poles, kA], Input SPD, [Uc, kA] |
| Output | Output cable size, Changeover switch |
| Output protection | Output device * (MCB / MCCB / Isolator), [MCB rating F, curve], [MCCB rating], [isolator rating], Output poles, [kA], Output SPD, [Uc, kA], RCCB rating, [sensitivity, type], NVR / voltage relay |
| Also | Energy meter, [CT ratio], Indicator lamp |

Hidden (stored values are kept): Current per string, MPPT count, Output current, Inverter capacity (same as Capacity kW).

## Assumptions made for the owner
1. DC box: string fuses and per-string MCBs are input side; the DC isolator and an unmarked SPD are output side.
   An MCB behind fuses, or one MCB behind several strings, is output side.
2. AC box: input is the inverter side, output the grid side. A single main breaker, RCCB and SPD are recorded on the output side.
3. A component line that says I/P, input, incomer, O/P, output or outgoing is put on that side.
4. With two or more inverter inputs, an unmarked AC breaker is not placed. Two different ratings on a line: no rating.
5. Values filled from the lines are a proposal: they are printed only after the BOM is saved.
6. BOMs saved earlier keep their values. A stored "DC Isolator" input device stays on the input side until someone moves it.

## To be confirmed by the technician
- Is the DC SPD really after the fuses (output side) in every MY SOLAR DCDB?
- Is the single ACDB MCB to be quoted as the output (grid side) breaker?
- Offered ratings: fuse and isolator voltage (600 / 1000 / 1100 / 1500 V), AC SPD Uc (275 / 320 / 385 V), 1500 V fuse size 10x85.
- Breaking capacity (kA) and SPD kA must be taken from the actual part's datasheet.
- Which standard may be printed (IEC 61439 needs verification records for the assembly) and the warranty years.
- AC device voltage is taken from "AC voltage"; there is no separate voltage per AC breaker.

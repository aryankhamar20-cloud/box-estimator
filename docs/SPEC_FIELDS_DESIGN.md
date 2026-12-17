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

## Components missing from the demo product list
Compared with the demo products and BOM lines only; nothing was added to any data. No prices: the owner decides first.

| Component | Category | Key specification | Box | Side |
|---|---|---|---|---|
| DC isolator (switch-disconnector) | DC Protection | 1000 V, 32 A, 4P, IEC 60947-3 DC-PV2 | DCDB, SMB | Output |
| DC SPD Type 1+2 | DC Protection | Ucpv 1000 V, for sites with a lightning arrester | DCDB, SMB | Output |
| DC SPD 600 V | DC Protection | Type 2, Ucpv 600 V (the list has 1000 V) | 1-2 string DCDB | Output |
| 1500 V PV fuse and holder | DC Protection | gPV, 10x85, 15-32 A | SMB, large DCDB | Input |
| DC switch-disconnector, high current | DC Protection | 1000/1500 V, 160-250 A | SMB | Output |
| Blocking diode with heat sink | DC Protection | 1600 V, 25-55 A | Combiner, SMB | Input |
| String monitoring unit | Monitoring | String current and voltage, RS485 Modbus | SMB | Input |
| RCCB | AC Protection | 2P/4P, 25-63 A, 30/100/300 mA, Type A | ACDB | Output |
| AC SPD Type 1+2 | AC Protection | Uc 320 V, 1Ph and 3Ph | ACDB | Output |
| Changeover switch | AC Control | 4P, 40-125 A | ACDB | Output |
| Energy meter | Metering | kWh, 1Ph direct and 3Ph direct or CT | ACDB | Output |
| Copper busbar | Wiring | Tinned copper, 20x5 / 25x6 mm | Combiner, SMB | Both |
| Earth busbar | Wiring | Copper, with studs | All large boxes | Both |
| Vent / drain plug | Enclosure | IP65, M12 | Outdoor boxes | Enclosure |
| Rating plate and SLD sticker | Others | Maker, rating, standard, serial number | All | Enclosure |

# Missing components (not in the sample product list)

Compared with the sample data in `js/dev-seed.js` and `tools/seed_demo.sql` (not the real client master). Ratings are typical; size them to each design and the supplier datasheet.

| Name | Category | Key specification | Box types | Side | Need |
|---|---|---|---|---|---|
| DC switch-disconnector (isolator) | DC Protection | PV duty (DC-PV2), 600/1000 Vdc, load-break, lockable, 1.25 x total Isc or more | DCDB, DC Combiner, SMB | Output | Must-have (see check 1) |
| DC fuse holder | DC Protection | 10x38, 1000 Vdc, DIN, touch-safe; for lines using "DC Fuse" without a holder | DCDB, DC Combiner, SMB | Input | Must-have |
| Earth busbar | Earthing | Tinned copper, multi-way, on insulators | DCDB (multi-SPD), Combiners, SMB, ACDB | Common | Must-have |
| Door bonding strap | Earthing | Flexible copper braid or green-yellow lead, 6 mm2 or more | All metal boxes with hinged door | Common | Must-have |
| External earth stud | Earthing | M6/M8 brass or SS, two points on large boxes, earth mark | All metal boxes | Common | Must-have |
| RCD or earth-leakage relay with CBCT | AC Protection | 100/300 mA; Type A or B as the inverter maker states | ACDB, AC Combiner | Output | Must-have (see check 3) |
| SPD backup fuse or MCB | AC Protection | Rating and kA as the SPD maker states | ACDB, AC Combiner | Output | Must-have if the upstream breaker exceeds the SPD limit |
| Control-circuit fuse with holder | Metering | 2 to 4 A, high breaking capacity, per phase | AC Combiner, ACDB with NVR or lamps | Output | Must-have |
| CT shorting terminal block | Metering | Shorting links, test points | AC Combiner, any box with CT | Output | Must-have |
| Neutral busbar or link | Wiring | Copper, insulated, full phase rating | AC Combiner, 3Ph ACDB | Both | Must-have |
| Busbar insulator supports | Wiring | SMC/DMC, rated for system voltage and fault level | AC Combiner, SMB | Both | Must-have |
| Live-part shroud and phase barriers | Safety | FR polycarbonate sheet, IP2X with door open | AC Combiner, SMB, large DCDB | Both | Must-have |
| Wall or pole mounting brackets | Enclosure | External, SS or GI, keeps IP rating | All | Common | Must-have |
| String monitoring module | Monitoring | Channel-wise current, bus voltage, SPD/switch status, RS485 Modbus | SMB | Input | Must-have for monitored SMB |
| Monitoring power supply | Monitoring | DC-DC 24 V from the PV bus (up to 1000 Vdc) or auxiliary AC SMPS, fused | SMB | Output | Must-have for monitored SMB |
| Copper DC busbar | Wiring | Tinned copper, +ve and -ve (listed busbar is aluminium) | SMB, large DC Combiner | Output | Optional |
| Type 1+2 DC and AC SPD | Protection | For sites with external lightning protection too close to keep separation | All with SPD | DC: Input; AC: Output | Optional (site-dependent) |
| RS485 surge protector | Monitoring | Signal-line SPD, DIN | SMB, AC Combiner | Output | Optional |
| Solar generation energy meter | Metering | DIN, 1Ph or 3Ph kWh, class 1, RS485 | ACDB | Output | Optional |
| Extended rotary handle with door interlock | Safety | Padlockable, suits the MCCB or isolator | AC Combiner, AC Isolator | Output | Optional |
| Double-compression gland | Glands | Brass, weatherproof, for armoured cable | ACDB, AC Combiner, AC Isolator | Output | Optional (must with armoured cable) |
| Blanking plugs | Enclosure | IP65 or better, UV stable | All | Common | Optional |
| Breather vent | Enclosure | IP66 pressure-equalising | Outdoor DCDB, SMB, Combiners | Common | Optional |
| Sun and rain canopy | Enclosure | SS or powder-coated GI | Outdoor boxes | Common | Optional |

## Technician to confirm

1. Do the inverters have a built-in DC switch, and does the DISCOM or client accept it in place of a box-mounted DC isolator?
2. SPD count: several sample DCDBs (3, 5, 7, 8, 9, 10 and 12 in) have fewer SPDs than outputs. Is each separate MPPT output protected?
3. Is earth-leakage protection needed here (CEA safety regulations, connected load, inverter maker's RCD type), or is it already in the upstream panel?
4. Fusing: the sample quantities show one fuse per string. Do floating arrays with three or more parallel strings need both poles fused?
5. The sample ACDB, AC Isolator, DC Combiner and 1in/2in DCDB lines carry no earth terminal. Add the listed "Earthing T.B." to them, with green-yellow copper for SPD earth leads (6 mm2 or more)?

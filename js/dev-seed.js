/* ===================================================================
 * DEV ONLY - sample data, never deploy
 *
 * Original prototype masters (brands, products, BOM templates, prices),
 * copied unchanged from the baseline commit ac1e054 so the app can be
 * viewed locally. js/app.js copies this into DB only when:
 *   - the page is served from 127.0.0.1 or localhost, AND
 *   - the masters are empty, AND
 *   - localStorage key ms_dev_seed_off is not set.
 * Remove this file (and its <script> tag) from any deployed build.
 * ================================================================= */
window.DEV_SEED = {
  brands: [
    {id:"thelex",n:"THELEX",cat:"Primary",on:1,note:"In-house primary brand, solar protection equipment"},
    {id:"electrocom",n:"Electrocom",cat:"Primary",on:1,note:"Enclosure manufacturer"},
    {id:"connectwell",n:"Connectwell",cat:"Primary",on:1,note:"Terminal blocks & DIN accessories"},
    {id:"polycab",n:"Polycab",cat:"Primary",on:1,note:"Cables & wires - TUV & FRLS"},
    {id:"waacab",n:"Waacab",cat:"Primary",on:1,note:"DC TUV solar cables"},
    {id:"precision",n:"Precision",cat:"Primary",on:1,note:"Din rails 35mm"},
    {id:"havells",n:"Havells",cat:"Primary",on:1,note:"MCBs, MCCBs, SPDs, Isolators"},
    {id:"finder",n:"Finder",cat:"Import",on:1,note:"Italian SPDs & relays"},
    {id:"mersen",n:"Mersen",cat:"Import",on:1,note:"French fuses & SPDs (formerly Ferraz Shawmut)"},
    {id:"elmex",n:"Elmex",cat:"Import",on:1,note:"Terminal blocks & SPDs"},
    {id:"schneider",n:"Schneider",cat:"Import",on:1,note:"MCBs & SPDs"},
    {id:"abb",n:"ABB",cat:"Import",on:1,note:"MCBs, MCCBs, Contactors"},
    {id:"lt",n:"L&T",cat:"Primary",on:1,note:"MCBs, MCCBs, Contactors, Spreaders"},
    {id:"cs",n:"C&S",cat:"Primary",on:1,note:"MCBs & SPDs"},
    {id:"hpl",n:"HPL",cat:"Primary",on:1,note:"MCCBs & components"},
    {id:"flux",n:"Flux",cat:"Import",on:1,note:"SPDs"},
    {id:"beswitch",n:"BeSwitch",cat:"Import",on:1,note:"SPDs"},
    {id:"iclosure",n:"Iclosure",cat:"Primary",on:1,note:"Branded enclosure boxes"},
    {id:"solbox",n:"SOLBOX",cat:"Primary",on:1,note:"SOLBOX brand metal enclosures"},
    {id:"mysolar",n:"MY SOLAR",cat:"Primary",on:1,note:"MY SOLAR brand fabricated enclosures"},
    {id:"trinity",n:"Trinity",cat:"Import",on:1,note:"FRP IP67 enclosures"},
    {id:"fibox",n:"Fibox",cat:"Import",on:1,note:"Polycarbonate enclosures - Nordic"},
    {id:"schutz",n:"SCHUTZ",cat:"Import",on:1,note:"Fuse holders & links"},
    {id:"hindal",n:"Hindal Co.",cat:"Primary",on:1,note:"Aluminium busbars"},
    {id:"selec",n:"Selec",cat:"Primary",on:1,note:"Relays, meters, monitoring devices"},
    {id:"multispan",n:"MULTISPAN",cat:"Primary",on:1,note:"Voltage monitoring relays SVR"},
    {id:"ningbo",n:"Ningbo Jinguva",cat:"Import",on:1,note:"MC4 solar connectors"},
    {id:"phoenix",n:"Phoenix Contact",cat:"Import",on:1,note:"Terminal blocks & components"},
    {id:"siemens",n:"Siemens",cat:"Import",on:1,note:"MCBs & MCCBs"},
    {id:"delta",n:"Delta",cat:"Import",on:1,note:"Power supplies & electronics"}
  ],
  products: [
    {id:"enclosure_box",n:"Enclosure Box",cat:"Enclosure",spec:"Various sizes IP65/IP67 plastic & metal",on:1},
    {id:"dc_spd",n:"DC SPD",cat:"DC Protection",spec:"600Vdc/1000Vdc Type-2 40kA",on:1},
    {id:"ac_spd",n:"AC SPD",cat:"AC Protection",spec:"1Ph/3Ph Type-2 40kA 320Vac",on:1},
    {id:"dc_fuse",n:"DC Fuse",cat:"DC Protection",spec:"15A/20A/30A 1000Vdc 10x38mm",on:1},
    {id:"solar_pv_fuse",n:"Solar PV Fuse",cat:"DC Protection",spec:"15A/20A/30A 1000Vdc fuse+holder",on:1},
    {id:"dc_mcb",n:"DC MCB",cat:"DC Protection",spec:"16A/32A/50A 500-1000Vdc 2P/4P",on:1},
    {id:"ac_mcb",n:"AC MCB",cat:"AC Protection",spec:"16A/25A/32A/63A 2P/4P 230-415Vac",on:1},
    {id:"ac_mccb",n:"AC MCCB",cat:"AC Protection",spec:"100A-400A 4P 10-36kA",on:1},
    {id:"ac_isolator",n:"AC Isolator",cat:"AC Protection",spec:"32A/40A/63A 4P",on:1},
    {id:"ac_contactor",n:"AC Contactor",cat:"AC Protection",spec:"32A-200A 4P AC1",on:1},
    {id:"voltage_relay",n:"Voltage Monitoring relay",cat:"AC Protection",spec:"UV/OV SVR adjustable",on:1},
    {id:"terminal_block",n:"Terminal Block",cat:"Accessories",spec:"6/10/16/25 Sq.mm DIN mount",on:1},
    {id:"end_plate",n:"End Plate",cat:"Accessories",spec:"Standard Connectwell",on:1},
    {id:"end_stopper",n:"End Stopper",cat:"Accessories",spec:"PVC end clamp screw type",on:1},
    {id:"separator",n:"Separator",cat:"Accessories",spec:"DIN rail separator",on:1},
    {id:"earthing_tb",n:"Earthing T.B.",cat:"Accessories",spec:"6/10 Sq.mm earth terminal",on:1},
    {id:"din_rail",n:"Din Rail",cat:"Accessories",spec:"35mm DIN rail",on:1},
    {id:"cable",n:"Cable",cat:"Cables",spec:"2.5/4/6/10/16/25 Sq.mm TUV/FRLS",on:1},
    {id:"dc_cable",n:"DC Cable",cat:"Cables",spec:"4/6 Sq.mm TUV 1000V",on:1},
    {id:"cable_gland",n:"Cable Gland",cat:"Accessories",spec:"PG 7/13.5/21/25 brass/nylon",on:1},
    {id:"lugs",n:"Lugs",cat:"Accessories",spec:"4/6/10/16 Sq.mm pin/twin",on:1},
    {id:"busbar",n:"Busbar",cat:"Accessories",spec:"Alu. 25x10/30x10/40x10 mm",on:1},
    {id:"mounting_plate",n:"Mounting Plate",cat:"Accessories",spec:"MS/GI perforated mounting plate",on:1},
    {id:"mc4_connector",n:"MC4 Connector",cat:"Connectors",spec:"MC4 4-6 Sq.mm 30A 1000Vdc",on:1},
    {id:"led_indicator",n:"LED Indicator",cat:"Accessories",spec:"230V 22.5mm R/Y/B/G/W",on:1},
    {id:"miscellaneous",n:"Miscellaneous",cat:"Accessories",spec:"Sleeves, lugs, labels, tapes",on:1},
    {id:"labour",n:"Labour",cat:"Labour",spec:"Assembly & testing labour",on:1},
    {id:"ac_mccb_spreader",n:"AC MCCB with Spreader",cat:"AC Protection",spec:"MCCB with spreader terminal",on:1},
    {id:"ct",n:"CT",cat:"Metering",spec:"Current transformer 0.5 class",on:1},
    {id:"mfm",n:"MFM",cat:"Metering",spec:"Multifunction meter KWH RS485",on:1}
  ],
  boms: [
    {
        "id": "dcdb_11",
        "n": "DCDB 1IN1OUT FST 600V",
        "cat": "DCDB",
        "in": 1,
        "out": 1,
        "tags": [
            "dcdb",
            "1in1out",
            "fst",
            "600v",
            "solar"
        ],
        "specs": "1IN/1OUT, Fuse+SPD+TB, 600Vdc, up to 6.6kW",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "branded",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 96.0
            },
            {
                "pid": "solar_pv_fuse",
                "bid": "thelex",
                "n": "Solar PV Fuse",
                "qty": 1.0,
                "rate": 110.0
            },
            {
                "pid": "dc_spd",
                "bid": "thelex_star",
                "n": "DC SPD",
                "qty": 1.0,
                "rate": 200.0
            },
            {
                "pid": "terminal_block",
                "bid": "connectwell",
                "n": "Terminal Block",
                "qty": 3.0,
                "rate": 13.0
            },
            {
                "pid": "end_plate",
                "bid": "connectwell",
                "n": "End Plate",
                "qty": 1.0,
                "rate": 1.8
            },
            {
                "pid": "separator",
                "bid": "kripson",
                "n": "Separator",
                "qty": 2.0,
                "rate": 2.0
            },
            {
                "pid": "din_rail",
                "bid": "precision",
                "n": "Din Rail",
                "qty": 1.0,
                "rate": 6.0
            },
            {
                "pid": "cable",
                "bid": "waacab",
                "n": "Cable",
                "qty": 1.0,
                "rate": 30.0
            },
            {
                "pid": "cable_gland",
                "bid": "branded",
                "n": "Cable Gland",
                "qty": 2.0,
                "rate": 3.0
            },
            {
                "pid": "lugs",
                "bid": "branded",
                "n": "Lugs",
                "qty": 6.0,
                "rate": 1.0
            },
            {
                "pid": "miscellaneous",
                "bid": "branded",
                "n": "Miscellaneous",
                "qty": 1.0,
                "rate": 30.0
            }
        ]
    },
    {
        "id": "dcdb_22",
        "n": "DCDB 2IN2OUT 2F2ST 600V",
        "cat": "DCDB",
        "in": 1,
        "out": 1,
        "tags": [
            "dcdb",
            "2in2out",
            "fst",
            "600v",
            "solar"
        ],
        "specs": "2IN/2OUT, 2Fuse+2SPD+TB, 600Vdc, up to 13.2kW",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "electrocom",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 260.0
            },
            {
                "pid": "solar_pv_fuse",
                "bid": "thelex",
                "n": "Solar PV Fuse",
                "qty": 2.0,
                "rate": 110.0
            },
            {
                "pid": "dc_spd",
                "bid": "thelex",
                "n": "DC SPD",
                "qty": 2.0,
                "rate": 390.0
            },
            {
                "pid": "terminal_block",
                "bid": "connectwell",
                "n": "Terminal Block",
                "qty": 6.0,
                "rate": 12.64
            },
            {
                "pid": "end_plate",
                "bid": "connectwell",
                "n": "End Plate",
                "qty": 6.0,
                "rate": 1.5
            },
            {
                "pid": "separator",
                "bid": "connectwell",
                "n": "Separator",
                "qty": 4.0,
                "rate": 2.0
            },
            {
                "pid": "din_rail",
                "bid": "precision",
                "n": "Din Rail",
                "qty": 1.0,
                "rate": 6.0
            },
            {
                "pid": "cable",
                "bid": "waacab",
                "n": "Cable",
                "qty": 1.0,
                "rate": 30.0
            },
            {
                "pid": "cable_gland",
                "bid": "branded",
                "n": "Cable Gland",
                "qty": 5.0,
                "rate": 40.0
            },
            {
                "pid": "lugs",
                "bid": "branded",
                "n": "Lugs",
                "qty": 15.0,
                "rate": 1.0
            },
            {
                "pid": "miscellaneous",
                "bid": "branded",
                "n": "Miscellaneous",
                "qty": 1.0,
                "rate": 80.0
            }
        ]
    },
    {
        "id": "dcdb_33",
        "n": "DCDB 3IN3OUT 3F2ST 1000V",
        "cat": "DCDB",
        "in": 1,
        "out": 1,
        "tags": [
            "dcdb",
            "3in3out",
            "fst",
            "1000v",
            "solar"
        ],
        "specs": "3IN/3OUT, 3Fuse+2SPD+TB, 1000Vdc, up to 19.8kW",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "electrocom",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 900.0
            },
            {
                "pid": "solar_pv_fuse",
                "bid": "thelex",
                "n": "Solar PV Fuse",
                "qty": 3.0,
                "rate": 95.0
            },
            {
                "pid": "dc_spd",
                "bid": "thelex",
                "n": "DC SPD",
                "qty": 2.0,
                "rate": 570.0
            },
            {
                "pid": "terminal_block",
                "bid": "connectwell",
                "n": "Terminal Block",
                "qty": 9.0,
                "rate": 13.0
            },
            {
                "pid": "end_plate",
                "bid": "connectwell",
                "n": "End Plate",
                "qty": 6.0,
                "rate": 1.8
            },
            {
                "pid": "separator",
                "bid": "connectwell",
                "n": "Separator",
                "qty": 8.0,
                "rate": 2.0
            },
            {
                "pid": "din_rail",
                "bid": "precision",
                "n": "Din Rail",
                "qty": 1.0,
                "rate": 15.0
            },
            {
                "pid": "cable",
                "bid": "polycab",
                "n": "Cable",
                "qty": 3.0,
                "rate": 30.0
            },
            {
                "pid": "cable_gland",
                "bid": "branded",
                "n": "Cable Gland",
                "qty": 7.0,
                "rate": 4.0
            },
            {
                "pid": "lugs",
                "bid": "branded",
                "n": "Lugs",
                "qty": 18.0,
                "rate": 1.0
            },
            {
                "pid": "earthing_tb",
                "bid": "connectwell",
                "n": "Earthing T.B.",
                "qty": 1.0,
                "rate": 12.0
            },
            {
                "pid": "miscellaneous",
                "bid": "branded",
                "n": "Miscellaneous",
                "qty": 1.0,
                "rate": 110.0
            }
        ]
    },
    {
        "id": "dcdb_44",
        "n": "DCDB 4IN4OUT 4F4ST 1000V",
        "cat": "DCDB",
        "in": 1,
        "out": 1,
        "tags": [
            "dcdb",
            "4in4out",
            "fst",
            "1000v",
            "solar"
        ],
        "specs": "4IN/4OUT, 4Fuse+4SPD+TB, 1000Vdc, up to 26.4kW",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "electrocom",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 1100.0
            },
            {
                "pid": "dc_fuse",
                "bid": "thelex",
                "n": "DC Fuse",
                "qty": 4.0,
                "rate": 110.0
            },
            {
                "pid": "dc_spd",
                "bid": "thelex",
                "n": "DC SPD",
                "qty": 4.0,
                "rate": 700.0
            },
            {
                "pid": "terminal_block",
                "bid": "connectwell",
                "n": "Terminal Block",
                "qty": 12.0,
                "rate": 11.43
            },
            {
                "pid": "end_plate",
                "bid": "connectwell",
                "n": "End Plate",
                "qty": 8.0,
                "rate": 1.35
            },
            {
                "pid": "separator",
                "bid": "connectwell",
                "n": "Separator",
                "qty": 12.0,
                "rate": 1.65
            },
            {
                "pid": "din_rail",
                "bid": "precision",
                "n": "Din Rail",
                "qty": 2.0,
                "rate": 20.0
            },
            {
                "pid": "cable",
                "bid": "polycab",
                "n": "Cable",
                "qty": 4.0,
                "rate": 25.0
            },
            {
                "pid": "cable_gland",
                "bid": "branded",
                "n": "Cable Gland",
                "qty": 9.0,
                "rate": 2.8
            },
            {
                "pid": "lugs",
                "bid": "branded",
                "n": "Lugs",
                "qty": 24.0,
                "rate": 1.0
            },
            {
                "pid": "mounting_plate",
                "bid": "my_solar",
                "n": "Mounting Plate",
                "qty": 1.0,
                "rate": 350.0
            },
            {
                "pid": "earthing_tb",
                "bid": "connectwell",
                "n": "Earthing T.B.",
                "qty": 1.0,
                "rate": 12.0
            },
            {
                "pid": "miscellaneous",
                "bid": "branded",
                "n": "Miscellaneous",
                "qty": 1.0,
                "rate": 130.0
            }
        ]
    },
    {
        "id": "dcdb_55",
        "n": "DCDB 5IN5OUT 5F2ST 1000V",
        "cat": "DCDB",
        "in": 1,
        "out": 1,
        "tags": [
            "dcdb",
            "5in5out",
            "fst",
            "1000v",
            "solar"
        ],
        "specs": "5IN/5OUT, 5Fuse+2SPD+TB, 1000Vdc, up to 33kW",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "electrocom",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 2200.0
            },
            {
                "pid": "dc_fuse",
                "bid": "thelex",
                "n": "DC Fuse",
                "qty": 5.0,
                "rate": 110.0
            },
            {
                "pid": "dc_spd",
                "bid": "thelex",
                "n": "DC SPD",
                "qty": 2.0,
                "rate": 700.0
            },
            {
                "pid": "terminal_block",
                "bid": "connectwell",
                "n": "Terminal Block",
                "qty": 15.0,
                "rate": 11.43
            },
            {
                "pid": "end_plate",
                "bid": "connectwell",
                "n": "End Plate",
                "qty": 10.0,
                "rate": 1.35
            },
            {
                "pid": "separator",
                "bid": "connectwell",
                "n": "Separator",
                "qty": 19.0,
                "rate": 1.65
            },
            {
                "pid": "din_rail",
                "bid": "precision",
                "n": "Din Rail",
                "qty": 2.0,
                "rate": 20.0
            },
            {
                "pid": "cable",
                "bid": "polycab",
                "n": "Cable",
                "qty": 5.0,
                "rate": 20.0
            },
            {
                "pid": "cable_gland",
                "bid": "branded",
                "n": "Cable Gland",
                "qty": 11.0,
                "rate": 3.5
            },
            {
                "pid": "lugs",
                "bid": "branded",
                "n": "Lugs",
                "qty": 24.0,
                "rate": 1.0
            },
            {
                "pid": "earthing_tb",
                "bid": "connectwell",
                "n": "Earthing T.B.",
                "qty": 1.0,
                "rate": 12.0
            },
            {
                "pid": "miscellaneous",
                "bid": "branded",
                "n": "Miscellaneous",
                "qty": 1.0,
                "rate": 350.0
            }
        ]
    },
    {
        "id": "dcdb_66",
        "n": "DCDB 6IN6OUT 6F4ST 1000V",
        "cat": "DCDB",
        "in": 1,
        "out": 1,
        "tags": [
            "dcdb",
            "6in6out",
            "fst",
            "1000v",
            "solar"
        ],
        "specs": "6IN/6OUT, 6Fuse+4SPD+TB, 1000Vdc, up to 39.6kW",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "electrocom",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 2100.0
            },
            {
                "pid": "dc_fuse",
                "bid": "thelex",
                "n": "DC Fuse",
                "qty": 6.0,
                "rate": 110.0
            },
            {
                "pid": "dc_spd",
                "bid": "thelex",
                "n": "DC SPD",
                "qty": 6.0,
                "rate": 700.0
            },
            {
                "pid": "terminal_block",
                "bid": "connectwell",
                "n": "Terminal Block",
                "qty": 18.0,
                "rate": 13.0
            },
            {
                "pid": "end_plate",
                "bid": "connectwell",
                "n": "End Plate",
                "qty": 12.0,
                "rate": 1.8
            },
            {
                "pid": "separator",
                "bid": "connectwell",
                "n": "Separator",
                "qty": 22.0,
                "rate": 2.0
            },
            {
                "pid": "din_rail",
                "bid": "precision",
                "n": "Din Rail",
                "qty": 2.0,
                "rate": 20.0
            },
            {
                "pid": "cable",
                "bid": "polycab",
                "n": "Cable",
                "qty": 6.0,
                "rate": 20.0
            },
            {
                "pid": "mc4_connector",
                "bid": "branded",
                "n": "Mc4",
                "qty": 13.0,
                "rate": 19.0
            },
            {
                "pid": "lugs",
                "bid": "branded",
                "n": "Lugs",
                "qty": 36.0,
                "rate": 1.0
            },
            {
                "pid": "mounting_plate",
                "bid": "my_solar",
                "n": "Mounting Plate",
                "qty": 1.0,
                "rate": 0.0
            },
            {
                "pid": "earthing_tb",
                "bid": "connectwell",
                "n": "Earthing T.B.",
                "qty": 1.0,
                "rate": 12.0
            },
            {
                "pid": "miscellaneous",
                "bid": "branded",
                "n": "Miscellaneous",
                "qty": 1.0,
                "rate": 350.0
            }
        ]
    },
    {
        "id": "dcdb_77",
        "n": "DCDB 7IN7OUT 7F2ST 1000V",
        "cat": "DCDB",
        "in": 1,
        "out": 1,
        "tags": [
            "dcdb",
            "7in7out",
            "fst",
            "1000v",
            "solar"
        ],
        "specs": "7IN/7OUT, 7Fuse+2SPD+TB, 1000Vdc, up to 46.2kW",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "electrocom",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 2100.0
            },
            {
                "pid": "dc_fuse",
                "bid": "thelex",
                "n": "DC Fuse",
                "qty": 7.0,
                "rate": 115.0
            },
            {
                "pid": "dc_spd",
                "bid": "thelex",
                "n": "DC SPD",
                "qty": 2.0,
                "rate": 700.0
            },
            {
                "pid": "terminal_block",
                "bid": "connectwell",
                "n": "Terminal Block",
                "qty": 15.0,
                "rate": 11.43
            },
            {
                "pid": "end_plate",
                "bid": "connectwell",
                "n": "End Plate",
                "qty": 14.0,
                "rate": 1.35
            },
            {
                "pid": "separator",
                "bid": "connectwell",
                "n": "Separator",
                "qty": 25.0,
                "rate": 1.65
            },
            {
                "pid": "din_rail",
                "bid": "precision",
                "n": "Din Rail",
                "qty": 2.0,
                "rate": 20.0
            },
            {
                "pid": "cable",
                "bid": "polycab",
                "n": "Cable",
                "qty": 7.0,
                "rate": 20.0
            },
            {
                "pid": "cable_gland",
                "bid": "branded",
                "n": "Cable Gland",
                "qty": 15.0,
                "rate": 4.0
            },
            {
                "pid": "lugs",
                "bid": "branded",
                "n": "Lugs",
                "qty": 36.0,
                "rate": 1.0
            },
            {
                "pid": "mounting_plate",
                "bid": "my_solar",
                "n": "Mounting Plate",
                "qty": 1.0,
                "rate": 0.0
            },
            {
                "pid": "earthing_tb",
                "bid": "connectwell",
                "n": "Earthing T.B.",
                "qty": 1.0,
                "rate": 12.0
            },
            {
                "pid": "miscellaneous",
                "bid": "branded",
                "n": "Miscellaneous",
                "qty": 1.0,
                "rate": 350.0
            }
        ]
    },
    {
        "id": "dcdb_88",
        "n": "DCDB 8IN8OUT 8F2ST 1000V",
        "cat": "DCDB",
        "in": 1,
        "out": 1,
        "tags": [
            "dcdb",
            "8in8out",
            "fst",
            "1000v",
            "solar"
        ],
        "specs": "8IN/8OUT, 8Fuse+2SPD+TB, 1000Vdc, up to 52.8kW",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "electrocom",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 2200.0
            },
            {
                "pid": "dc_fuse",
                "bid": "thelex",
                "n": "DC Fuse",
                "qty": 8.0,
                "rate": 115.0
            },
            {
                "pid": "dc_spd",
                "bid": "thelex",
                "n": "DC SPD",
                "qty": 2.0,
                "rate": 700.0
            },
            {
                "pid": "terminal_block",
                "bid": "connectwell",
                "n": "Terminal Block",
                "qty": 24.0,
                "rate": 11.43
            },
            {
                "pid": "end_plate",
                "bid": "connectwell",
                "n": "End Plate",
                "qty": 16.0,
                "rate": 1.65
            },
            {
                "pid": "separator",
                "bid": "connectwell",
                "n": "Separator",
                "qty": 30.0,
                "rate": 1.65
            },
            {
                "pid": "din_rail",
                "bid": "precision",
                "n": "Din Rail",
                "qty": 2.0,
                "rate": 20.0
            },
            {
                "pid": "cable",
                "bid": "polycab",
                "n": "Cable",
                "qty": 8.0,
                "rate": 20.0
            },
            {
                "pid": "mc4_connector",
                "bid": "ningbo_jinguva",
                "n": "MC4 PANEL",
                "qty": 17.0,
                "rate": 22.0
            },
            {
                "pid": "lugs",
                "bid": "branded",
                "n": "Lugs",
                "qty": 51.0,
                "rate": 2.0
            },
            {
                "pid": "mounting_plate",
                "bid": "my_solar",
                "n": "Mounting Plate",
                "qty": 1.0,
                "rate": 0.0
            },
            {
                "pid": "earthing_tb",
                "bid": "connectwell",
                "n": "Earthing T.B.",
                "qty": 1.0,
                "rate": 12.0
            },
            {
                "pid": "miscellaneous",
                "bid": "branded",
                "n": "Miscellaneous",
                "qty": 1.0,
                "rate": 1000.0
            }
        ]
    },
    {
        "id": "dcdb_99",
        "n": "DCDB 9IN9OUT 9F9ST 1000V",
        "cat": "DCDB",
        "in": 1,
        "out": 1,
        "tags": [
            "dcdb",
            "9in9out",
            "fst",
            "1000v",
            "solar"
        ],
        "specs": "9IN/9OUT, 9Fuse+9SPD+TB, 1000Vdc, up to 59.4kW",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "electrocom",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 1800.0
            },
            {
                "pid": "dc_fuse",
                "bid": "schutz",
                "n": "DC Fuse",
                "qty": 9.0,
                "rate": 120.0
            },
            {
                "pid": "dc_spd",
                "bid": "thelex",
                "n": "DC SPD",
                "qty": 4.0,
                "rate": 750.0
            },
            {
                "pid": "terminal_block",
                "bid": "connectwell",
                "n": "Terminal Block",
                "qty": 27.0,
                "rate": 10.87
            },
            {
                "pid": "end_plate",
                "bid": "connectwell",
                "n": "End Plate",
                "qty": 18.0,
                "rate": 3.0
            },
            {
                "pid": "separator",
                "bid": "connectwell",
                "n": "Separator",
                "qty": 37.0,
                "rate": 3.0
            },
            {
                "pid": "din_rail",
                "bid": "precision",
                "n": "Din Rail",
                "qty": 2.0,
                "rate": 20.0
            },
            {
                "pid": "cable",
                "bid": "polycab",
                "n": "Cable",
                "qty": 9.0,
                "rate": 20.0
            },
            {
                "pid": "cable_gland",
                "bid": "branded",
                "n": "Cable Gland",
                "qty": 19.0,
                "rate": 4.0
            },
            {
                "pid": "lugs",
                "bid": "branded",
                "n": "Lugs",
                "qty": 54.0,
                "rate": 1.0
            },
            {
                "pid": "mounting_plate",
                "bid": "my_solar",
                "n": "Mounting Plate",
                "qty": 1.0,
                "rate": 0.0
            },
            {
                "pid": "earthing_tb",
                "bid": "connectwell",
                "n": "Earthing T.B.",
                "qty": 1.0,
                "rate": 14.5
            },
            {
                "pid": "miscellaneous",
                "bid": "branded",
                "n": "Miscellaneous",
                "qty": 1.0,
                "rate": 500.0
            }
        ]
    },
    {
        "id": "dcdb_1010",
        "n": "DCDB 10IN10OUT 10M4ST 1000V",
        "cat": "DCDB",
        "in": 1,
        "out": 1,
        "tags": [
            "dcdb",
            "10in10out",
            "mst",
            "1000v",
            "solar"
        ],
        "specs": "10IN/10OUT, 10MCB+4SPD+TB, 1000Vdc, up to 108kW",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "electrocom",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 2200.0
            },
            {
                "pid": "dc_mcb",
                "bid": "thelex",
                "n": "DC MCB",
                "qty": 10.0,
                "rate": 750.0
            },
            {
                "pid": "dc_spd",
                "bid": "thelex_supreme",
                "n": "DC SPD",
                "qty": 4.0,
                "rate": 700.0
            },
            {
                "pid": "terminal_block",
                "bid": "connectwell",
                "n": "Terminal Block",
                "qty": 30.0,
                "rate": 11.43
            },
            {
                "pid": "end_plate",
                "bid": "connectwell",
                "n": "End Plate",
                "qty": 20.0,
                "rate": 1.35
            },
            {
                "pid": "separator",
                "bid": "connectwell",
                "n": "Separator",
                "qty": 40.0,
                "rate": 1.65
            },
            {
                "pid": "din_rail",
                "bid": "precision",
                "n": "Din Rail",
                "qty": 2.0,
                "rate": 35.0
            },
            {
                "pid": "cable",
                "bid": "polycab",
                "n": "Cable",
                "qty": 10.0,
                "rate": 40.0
            },
            {
                "pid": "cable_gland",
                "bid": "branded",
                "n": "Cable Gland",
                "qty": 21.0,
                "rate": 2.65
            },
            {
                "pid": "lugs",
                "bid": "branded",
                "n": "Lugs",
                "qty": 66.0,
                "rate": 1.0
            },
            {
                "pid": "mounting_plate",
                "bid": "my_solar",
                "n": "Mounting Plate",
                "qty": 1.0,
                "rate": 400.0
            },
            {
                "pid": "earthing_tb",
                "bid": "connectwell",
                "n": "Earthing T.B.",
                "qty": 1.0,
                "rate": 14.5
            },
            {
                "pid": "miscellaneous",
                "bid": "branded",
                "n": "Miscellaneous",
                "qty": 1.0,
                "rate": 500.0
            }
        ]
    },
    {
        "id": "dcdb_1212",
        "n": "DCDB 12IN12OUT 12F4ST 1000V",
        "cat": "DCDB",
        "in": 1,
        "out": 1,
        "tags": [
            "dcdb",
            "12in12out",
            "fst",
            "1000v",
            "solar"
        ],
        "specs": "12IN/12OUT, 12Fuse+4SPD+TB, 1000Vdc",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "electrocom",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 2100.0
            },
            {
                "pid": "dc_fuse",
                "bid": "thelex",
                "n": "DC Fuse",
                "qty": 12.0,
                "rate": 90.0
            },
            {
                "pid": "dc_spd",
                "bid": "thelex",
                "n": "DC SPD",
                "qty": 4.0,
                "rate": 700.0
            },
            {
                "pid": "terminal_block",
                "bid": "connectwell",
                "n": "Terminal Block",
                "qty": 30.0,
                "rate": 11.5
            },
            {
                "pid": "end_plate",
                "bid": "connectwell",
                "n": "End Plate",
                "qty": 20.0,
                "rate": 1.35
            },
            {
                "pid": "separator",
                "bid": "connectwell",
                "n": "Separator",
                "qty": 36.0,
                "rate": 1.65
            },
            {
                "pid": "din_rail",
                "bid": "precision",
                "n": "Din Rail",
                "qty": 2.0,
                "rate": 35.0
            },
            {
                "pid": "cable",
                "bid": "polycab",
                "n": "Cable",
                "qty": 10.0,
                "rate": 40.0
            },
            {
                "pid": "mc4_connector",
                "bid": "elmex",
                "n": "MC4 PANEL",
                "qty": 25.0,
                "rate": 2.65
            },
            {
                "pid": "lugs",
                "bid": "branded",
                "n": "Lugs",
                "qty": 60.0,
                "rate": 2.0
            },
            {
                "pid": "mounting_plate",
                "bid": "my_solar",
                "n": "Mounting Plate",
                "qty": 1.0,
                "rate": 400.0
            },
            {
                "pid": "earthing_tb",
                "bid": "connectwell",
                "n": "Earthing T.B.",
                "qty": 1.0,
                "rate": 12.0
            },
            {
                "pid": "miscellaneous",
                "bid": "branded",
                "n": "Miscellaneous",
                "qty": 1.0,
                "rate": 700.0
            }
        ]
    },
    {
        "id": "acdb_1ph",
        "n": "ACDB 1Ph MST 25A/32A",
        "cat": "ACDB 1Ph",
        "in": 1,
        "out": 1,
        "tags": [
            "acdb",
            "1ph",
            "mst",
            "solar"
        ],
        "specs": "25A/32A, 1Ph MCB+SPD, 230Vac, up to 7.36kW",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "branded",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 96.0
            },
            {
                "pid": "ac_mcb",
                "bid": "thelex",
                "n": "AC MCB",
                "qty": 1.0,
                "rate": 200.0
            },
            {
                "pid": "ac_spd",
                "bid": "flux",
                "n": "AC SPD",
                "qty": 1.0,
                "rate": 110.0
            },
            {
                "pid": "terminal_block",
                "bid": "connectwell",
                "n": "Terminal Block",
                "qty": 2.0,
                "rate": 11.43
            },
            {
                "pid": "end_plate",
                "bid": "connectwell",
                "n": "End Plate",
                "qty": 1.0,
                "rate": 1.65
            },
            {
                "pid": "end_stopper",
                "bid": "connectwell",
                "n": "End Stopper",
                "qty": 2.0,
                "rate": 2.0
            },
            {
                "pid": "din_rail",
                "bid": "precision",
                "n": "Din Rail",
                "qty": 1.0,
                "rate": 4.5
            },
            {
                "pid": "cable",
                "bid": "polycab",
                "n": "Cable",
                "qty": 1.0,
                "rate": 30.0
            },
            {
                "pid": "cable_gland",
                "bid": "branded",
                "n": "Cable Gland",
                "qty": 2.0,
                "rate": 3.0
            },
            {
                "pid": "lugs",
                "bid": "branded",
                "n": "Lugs",
                "qty": 6.0,
                "rate": 1.0
            },
            {
                "pid": "miscellaneous",
                "bid": "branded",
                "n": "Miscellaneous",
                "qty": 1.0,
                "rate": 30.0
            }
        ]
    },
    {
        "id": "acdb_3ph",
        "n": "ACDB 3Ph MST 16A/32A",
        "cat": "ACDB 3Ph",
        "in": 1,
        "out": 1,
        "tags": [
            "acdb",
            "3ph",
            "mst",
            "solar"
        ],
        "specs": "16A/32A, 3Ph MCB+SPD, 720Vac, up to 23kW",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "electrocom",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 220.0
            },
            {
                "pid": "ac_mcb",
                "bid": "c_s",
                "n": "AC MCB",
                "qty": 1.0,
                "rate": 560.0
            },
            {
                "pid": "ac_spd",
                "bid": "thelex",
                "n": "AC SPD",
                "qty": 1.0,
                "rate": 549.02
            },
            {
                "pid": "terminal_block",
                "bid": "connectwell",
                "n": "Terminal Block",
                "qty": 4.0,
                "rate": 11.43
            },
            {
                "pid": "end_plate",
                "bid": "connectwell",
                "n": "End Plate",
                "qty": 1.0,
                "rate": 1.35
            },
            {
                "pid": "end_stopper",
                "bid": "connectwell",
                "n": "End Stopper",
                "qty": 2.0,
                "rate": 1.65
            },
            {
                "pid": "din_rail",
                "bid": "precision",
                "n": "Din Rail",
                "qty": 1.0,
                "rate": 15.0
            },
            {
                "pid": "cable",
                "bid": "polycab",
                "n": "Cable",
                "qty": 4.0,
                "rate": 40.0
            },
            {
                "pid": "cable_gland",
                "bid": "branded",
                "n": "Cable Gland",
                "qty": 3.0,
                "rate": 9.0
            },
            {
                "pid": "lugs",
                "bid": "branded",
                "n": "Lugs",
                "qty": 12.0,
                "rate": 1.0
            },
            {
                "pid": "miscellaneous",
                "bid": "branded",
                "n": "Miscellaneous",
                "qty": 1.0,
                "rate": 75.0
            }
        ]
    },
    {
        "id": "dc_combiner",
        "n": "DC Combiner Box 2In1Out FST",
        "cat": "Combiner",
        "in": 1,
        "out": 1,
        "tags": [
            "dcdb",
            "combiner",
            "2in1out",
            "solar"
        ],
        "specs": "2In/1Out DC Combiner, Fuse+SPD, 600Vdc",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "electrocom",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 250.0
            },
            {
                "pid": "dc_fuse",
                "bid": "thelex",
                "n": "DC FUSE",
                "qty": 2.0,
                "rate": 115.0
            },
            {
                "pid": "dc_spd",
                "bid": "flux",
                "n": "DC SPD",
                "qty": 1.0,
                "rate": 150.0
            },
            {
                "pid": "terminal_block",
                "bid": "connectwell",
                "n": "O/P Terminal Block",
                "qty": 2.0,
                "rate": 15.0
            },
            {
                "pid": "end_plate",
                "bid": "connectwell",
                "n": "End Plate",
                "qty": 4.0,
                "rate": 2.0
            },
            {
                "pid": "end_stopper",
                "bid": "connectwell",
                "n": "End Stopper",
                "qty": 5.0,
                "rate": 2.0
            },
            {
                "pid": "dc_cable",
                "bid": "polycab",
                "n": "DC Cable",
                "qty": 2.0,
                "rate": 36.0
            },
            {
                "pid": "din_rail",
                "bid": "branded",
                "n": "Din rail",
                "qty": 1.0,
                "rate": 20.0
            },
            {
                "pid": "cable_gland",
                "bid": "branded",
                "n": "Cable gland",
                "qty": 3.0,
                "rate": 3.0
            },
            {
                "pid": "lugs",
                "bid": "branded",
                "n": "Lugs",
                "qty": 8.0,
                "rate": 1.0
            },
            {
                "pid": "miscellaneous",
                "bid": "branded",
                "n": "Miscellaneous",
                "qty": 1.0,
                "rate": 85.0
            }
        ]
    },
    {
        "id": "ac_isolator",
        "n": "AC Isolator Box 3Ph 40A",
        "cat": "AC Isolator",
        "in": 1,
        "out": 1,
        "tags": [
            "acdb",
            "isolator",
            "3ph",
            "solar"
        ],
        "specs": "40A 3Ph AC Isolator, IP65 Box",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "electrocom",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 96.0
            },
            {
                "pid": "ac_isolator",
                "bid": "havells",
                "n": "AC Isolator",
                "qty": 1.0,
                "rate": 250.0
            },
            {
                "pid": "cable_gland",
                "bid": "branded",
                "n": "Cable Gland",
                "qty": 2.0,
                "rate": 2.35
            },
            {
                "pid": "miscellaneous",
                "bid": "branded",
                "n": "Miscellineous",
                "qty": 1.0,
                "rate": 20.0
            }
        ]
    },
    {
        "id": "acdb_nvr_3ph",
        "n": "ACDB 3Ph NVR 32A (With Contactor)",
        "cat": "ACDB+NVR",
        "in": 1,
        "out": 1,
        "tags": [
            "acdb",
            "nvr",
            "3ph",
            "contactor",
            "solar"
        ],
        "specs": "32A 3Ph MCB+SPD+NVR Contactor+Relay",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "electrocom",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 250.0
            },
            {
                "pid": "ac_mcb",
                "bid": "havells",
                "n": "AC MCB",
                "qty": 1.0,
                "rate": 665.0
            },
            {
                "pid": "ac_spd",
                "bid": "thelex",
                "n": "AC SPD",
                "qty": 1.0,
                "rate": 750.0
            },
            {
                "pid": "ac_contactor",
                "bid": "c_s",
                "n": "AC Contactor",
                "qty": 1.0,
                "rate": 1100.0
            },
            {
                "pid": "voltage_relay",
                "bid": "multispan",
                "n": "Voltage Monitoring relay",
                "qty": 1.0,
                "rate": 420.0
            },
            {
                "pid": "end_stopper",
                "bid": "connectwell",
                "n": "End Stopper",
                "qty": 4.0,
                "rate": 5.0
            },
            {
                "pid": "din_rail",
                "bid": "precision",
                "n": "Din Rail",
                "qty": 1.0,
                "rate": 15.0
            },
            {
                "pid": "cable",
                "bid": "polycab",
                "n": "Cable",
                "qty": 4.0,
                "rate": 36.0
            },
            {
                "pid": "cable_gland",
                "bid": "branded",
                "n": "Cable Gland",
                "qty": 3.0,
                "rate": 10.0
            },
            {
                "pid": "lugs",
                "bid": "branded",
                "n": "Lugs",
                "qty": 20.0,
                "rate": 1.0
            },
            {
                "pid": "miscellaneous",
                "bid": "thelex",
                "n": "Miscellaneous",
                "qty": 1.0,
                "rate": 200.0
            }
        ]
    },
    {
        "id": "acdb_combiner",
        "n": "ACDB Combiner Box 3In1Out MCCB",
        "cat": "AC Combiner",
        "in": 1,
        "out": 1,
        "tags": [
            "acdb",
            "combiner",
            "mccb",
            "3in1out",
            "solar"
        ],
        "specs": "3In/1Out, MCCB+SPD, 719Vac (Large Capacity)",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "mysolar",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 15000.0
            },
            {
                "pid": "ac_mccb",
                "bid": "l_t",
                "n": "I/P AC MCCB",
                "qty": 2.0,
                "rate": 12922.4
            },
            {
                "pid": "ac_mccb",
                "bid": "l_t",
                "n": "I/P AC MCCB",
                "qty": 1.0,
                "rate": 5469.4
            },
            {
                "pid": "ac_mccb",
                "bid": "l_t",
                "n": "O/P AC MCCB",
                "qty": 1.0,
                "rate": 38285.0
            },
            {
                "pid": "ac_spd",
                "bid": "thelex",
                "n": "AC SPD",
                "qty": 1.0,
                "rate": 700.0
            },
            {
                "pid": "busbar",
                "bid": "hindal_co",
                "n": "Busbar",
                "qty": 15.0,
                "rate": 420.0
            },
            {
                "pid": "din_rail",
                "bid": "precision",
                "n": "Din Rail",
                "qty": 1.0,
                "rate": 40.0
            },
            {
                "pid": "led_indicator",
                "bid": "branded",
                "n": "Indicator",
                "qty": 3.0,
                "rate": 35.0
            },
            {
                "pid": "cable_gland",
                "bid": "standard",
                "n": "Cable Gland",
                "qty": 4.0,
                "rate": 350.0
            },
            {
                "pid": "lugs",
                "bid": "branded",
                "n": "Lugs",
                "qty": 10.0,
                "rate": 3.0
            },
            {
                "pid": "mounting_plate",
                "bid": "branded",
                "n": "Mounting Plate",
                "qty": 1.0,
                "rate": 0.0
            },
            {
                "pid": "miscellaneous",
                "bid": "branded",
                "n": "Miscellenious",
                "qty": 1.0,
                "rate": 2000.0
            },
            {
                "pid": "labour",
                "bid": "my_solar",
                "n": "Labour",
                "qty": 1.0,
                "rate": 4000.0
            }
        ]
    },
    {
        "id": "dc_smb",
        "n": "DC String Monitoring Combiner 10CH",
        "cat": "SMB",
        "in": 1,
        "out": 1,
        "tags": [
            "dcdb",
            "smb",
            "monitoring",
            "combiner",
            "solar"
        ],
        "specs": "10 Channel String Monitor+Combiner, Fibox IP67",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "fibox",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 2650.0
            }
        ]
    }
],
  prices: {
    "finder_dc_spd": 460,
    "thelex_dc_spd": 850,
    "thelex_ac_spd": 460,
    "finder_ac_spd": 850,
    "elmex_ac_spd": 475,
    "thelex_dc_fuse": 90,
    "mersen_dc_fuse": 150,
    "thelex_solar_pv_fuse": 110,
    "mersen_solar_pv_fuse": 150,
    "thelex_dc_mcb": 500,
    "havells_dc_mcb": 310,
    "lt_dc_mcb": 750,
    "thelex_ac_mcb": 200,
    "havells_ac_mcb": 290,
    "cs_ac_mcb": 560,
    "lt_ac_mcb": 838,
    "lt_ac_mccb": 5200,
    "lt_ac_mccb_spreader": 6200,
    "electrocom_enclosure_box": 96,
    "solbox_enclosure_box": 3600,
    "mysolar_enclosure_box": 4300,
    "trinity_enclosure_box": 5800,
    "connectwell_terminal_block": 11,
    "connectwell_end_plate": 2,
    "connectwell_end_stopper": 2,
    "precision_din_rail": 6,
    "polycab_cable": 30,
    "polycab_dc_cable": 36,
    "thelex_cable_gland": 3,
    "thelex_lugs": 1,
    "hindal_busbar": 420,
    "thelex_miscellaneous": 50,
    "ningbo_mc4_connector": 22,
    "havells_led_indicator": 75,
    "selec_voltage_relay": 850,
    "selec_ct": 500,
    "selec_mfm": 2000
},
};

// Browser-native module version of the editable GLA campus map data.
export default {
  "_comment": "EDITABLE MAP DATA. Coordinates are pixel positions in 'gla-campus-close-up.png' (Google Maps close-up, 1441x732). All positions and sizes are ESTIMATES traced by eye. Verify against Google Maps / OpenStreetMap and correct here.",
  "frame": {
    "origin_px": [
      773,
      275
    ],
    "metres_per_px": 0.7,
    "north": "image up = north = world -z",
    "scale_source": "ESTIMATE: inferred from typical 7-9 m road width (~10-12 px). The scale bar in the screenshot is cut off and could not be read.",
    "world_x": "east (+x)",
    "world_z": "south (+z)"
  },
  "spawn": {
    "point_px": [
      120,
      520
    ],
    "note": "Placed on the highway at the assumed campus entrance, near the GLA University Main Gate. Location inferred from Google Maps screenshot 2 (gate pin is on the highway, south-west of campus). Not surveyed.",
    "road": "Highway (assumed)"
  },
  "roads": [
    {
      "name": "Highway (assumed)",
      "halfWidth": 7,
      "confidence": "low",
      "points": [
        [
          40,
          380
        ],
        [
          120,
          520
        ],
        [
          200,
          650
        ],
        [
          260,
          732
        ]
      ]
    },
    {
      "name": "Main Gate Link",
      "halfWidth": 4.5,
      "confidence": "low",
      "points": [
        [
          120,
          520
        ],
        [
          220,
          420
        ],
        [
          300,
          300
        ],
        [
          380,
          210
        ]
      ]
    },
    {
      "name": "GLA Road",
      "halfWidth": 4.5,
      "confidence": "medium",
      "points": [
        [
          150,
          70
        ],
        [
          250,
          150
        ],
        [
          380,
          210
        ],
        [
          470,
          260
        ],
        [
          545,
          320
        ],
        [
          600,
          400
        ],
        [
          640,
          470
        ],
        [
          700,
          560
        ]
      ]
    },
    {
      "name": "GLNA Road (north)",
      "halfWidth": 4,
      "confidence": "medium",
      "points": [
        [
          600,
          520
        ],
        [
          680,
          470
        ],
        [
          780,
          410
        ],
        [
          870,
          350
        ]
      ]
    },
    {
      "name": "GLNA Road (south)",
      "halfWidth": 4,
      "confidence": "medium",
      "points": [
        [
          430,
          610
        ],
        [
          520,
          555
        ],
        [
          600,
          520
        ]
      ]
    },
    {
      "name": "GLNA Road (east)",
      "halfWidth": 4,
      "confidence": "low",
      "points": [
        [
          690,
          600
        ],
        [
          760,
          560
        ],
        [
          850,
          470
        ],
        [
          870,
          420
        ]
      ]
    },
    {
      "name": "G Block Road",
      "halfWidth": 4,
      "confidence": "medium",
      "points": [
        [
          930,
          320
        ],
        [
          1050,
          330
        ],
        [
          1200,
          345
        ],
        [
          1441,
          360
        ]
      ]
    },
    {
      "name": "Wings Path",
      "halfWidth": 3,
      "confidence": "low",
      "points": [
        [
          1000,
          335
        ],
        [
          1060,
          420
        ],
        [
          1120,
          460
        ]
      ]
    },
    {
      "name": "Wings Path (east)",
      "halfWidth": 3,
      "confidence": "low",
      "points": [
        [
          1190,
          420
        ],
        [
          1230,
          350
        ]
      ]
    },
    {
      "name": "Campus Loop Road",
      "halfWidth": 3.5,
      "confidence": "low",
      "points": [
        [
          600,
          320
        ],
        [
          660,
          270
        ],
        [
          760,
          250
        ],
        [
          850,
          200
        ],
        [
          950,
          160
        ],
        [
          1050,
          100
        ],
        [
          1100,
          60
        ]
      ]
    },
    {
      "name": "Admin Access",
      "halfWidth": 3.5,
      "confidence": "low",
      "points": [
        [
          700,
          300
        ],
        [
          775,
          300
        ],
        [
          880,
          320
        ],
        [
          930,
          320
        ]
      ]
    }
  ],
  "buildings": [
    {
      "name": "GLA University - Academic / Admin",
      "center_px": [
        620,
        300
      ],
      "width_m": 60,
      "depth_m": 40,
      "height_m": 24,
      "floors": 6,
      "color": "#d9b58f",
      "confidence": "low"
    },
    {
      "name": "GLAIPS & IPR",
      "center_px": [
        530,
        180
      ],
      "width_m": 50,
      "depth_m": 32,
      "height_m": 18,
      "floors": 5,
      "color": "#e2c9a8",
      "confidence": "low"
    },
    {
      "name": "GLA ITM",
      "center_px": [
        430,
        100
      ],
      "width_m": 52,
      "depth_m": 32,
      "height_m": 14,
      "floors": 4,
      "color": "#cfa98a",
      "confidence": "low"
    },
    {
      "name": "D Block",
      "center_px": [
        662,
        195
      ],
      "width_m": 42,
      "depth_m": 28,
      "height_m": 16,
      "floors": 4,
      "color": "#e7d2b4",
      "confidence": "low"
    },
    {
      "name": "E Block",
      "center_px": [
        860,
        170
      ],
      "width_m": 49,
      "depth_m": 28,
      "height_m": 16,
      "floors": 4,
      "color": "#e7d2b4",
      "confidence": "low"
    },
    {
      "name": "C Block Mess",
      "center_px": [
        707,
        68
      ],
      "width_m": 38,
      "depth_m": 25,
      "height_m": 9,
      "floors": 3,
      "color": "#c9a27e",
      "confidence": "low"
    },
    {
      "name": "Mess E & F Block",
      "center_px": [
        935,
        80
      ],
      "width_m": 56,
      "depth_m": 32,
      "height_m": 10,
      "floors": 3,
      "color": "#d8b893",
      "confidence": "low"
    },
    {
      "name": "G Block",
      "center_px": [
        1100,
        300
      ],
      "width_m": 49,
      "depth_m": 25,
      "height_m": 18,
      "floors": 5,
      "color": "#e0c8a6",
      "confidence": "very low - position inferred from G Block Road label"
    },
    {
      "name": "GLA Staff Residence 1",
      "center_px": [
        850,
        425
      ],
      "width_m": 42,
      "depth_m": 20,
      "height_m": 14,
      "floors": 4,
      "color": "#dccbb0",
      "confidence": "low"
    },
    {
      "name": "GLA Staff Residence 2",
      "center_px": [
        905,
        365
      ],
      "width_m": 42,
      "depth_m": 20,
      "height_m": 14,
      "floors": 4,
      "color": "#dccbb0",
      "confidence": "low"
    },
    {
      "name": "Yamuna Hostel",
      "center_px": [
        40,
        28
      ],
      "width_m": 56,
      "depth_m": 28,
      "height_m": 20,
      "floors": 5,
      "color": "#e9dcc6",
      "confidence": "very low - outside screenshot frame"
    },
    {
      "name": "ITM Canteen",
      "center_px": [
        78,
        265
      ],
      "width_m": 14,
      "depth_m": 10,
      "height_m": 4,
      "floors": 1,
      "color": "#f2a65a",
      "confidence": "low"
    }
  ],
  "green_areas": [
    {
      "name": "Sports / open ground (GLNA Road)",
      "points": [
        [
          600,
          520
        ],
        [
          840,
          380
        ],
        [
          850,
          420
        ],
        [
          640,
          530
        ]
      ],
      "confidence": "low"
    }
  ]
};

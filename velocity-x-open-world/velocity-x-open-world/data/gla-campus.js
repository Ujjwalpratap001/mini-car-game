// Browser-native module version of the editable GLA campus map data.
// See gla-campus.json for sources, attribution and estimate notes.
export default {
  "_comment": "GLA University campus map data in LOCAL METRES. x = metres east of the Main Gate reference point, z = metres south of it (north = -z). Road/building geometry marked 'osm' is derived from OpenStreetMap (\u00a9 OpenStreetMap contributors, ODbL 1.0, https://www.openstreetmap.org/copyright). Landmarks marked 'reference-estimate' were placed from the user's labelled reference screenshots relative to OSM anchors; their exact positions/dimensions/heights are estimates, not surveyed values. No Google/Mappls tile imagery is used.",
  "frame": {
    "origin_px": [
      0,
      0
    ],
    "metres_per_px": 1,
    "origin_lat": 27.605135,
    "origin_lon": 77.592406,
    "origin_description": "GLA University Main Gate reference point (approx. 27.605135, 77.592406)",
    "north": "world -z",
    "world_x": "east (+x)",
    "world_z": "south (+z)",
    "scale_source": "1 unit = 1 metre; OSM lat/lon converted with equirectangular projection around the Main Gate"
  },
  "spawn": {
    "point_px": [
      0,
      0
    ],
    "note": "Main Gate. Game spawn is on Delhi Road west of the gate, facing east toward it.",
    "road": "Delhi Road"
  },
  "gate": {
    "point_px": [
      0,
      0
    ],
    "yaw": -1.5708
  },
  "roads": [
    {
      "name": "Agra-Delhi Road (NH-19)",
      "halfWidth": 9,
      "centerLine": true,
      "confidence": "osm",
      "source": "OpenStreetMap trunk geometry, clipped",
      "points": [
        [
          0,
          0
        ],
        [
          -19,
          50
        ],
        [
          -9,
          44
        ],
        [
          47,
          175
        ],
        [
          53,
          187
        ],
        [
          141,
          321
        ],
        [
          162,
          394
        ]
      ]
    },
    {
      "name": "Agra-Delhi Road (NH-19) North",
      "halfWidth": 9,
      "centerLine": true,
      "confidence": "osm",
      "source": "OpenStreetMap trunk geometry, clipped",
      "points": [
        [
          -19,
          50
        ],
        [
          -72,
          -69
        ],
        [
          -101,
          -123
        ],
        [
          -150,
          -260
        ],
        [
          -185,
          -400
        ]
      ]
    },
    {
      "name": "Main Gate Link",
      "halfWidth": 4.5,
      "centerLine": false,
      "confidence": "reference-estimate",
      "source": "Labelled reference screenshots, aligned to OSM anchors",
      "points": [
        [
          0,
          0
        ],
        [
          28,
          -18
        ],
        [
          43,
          -24
        ],
        [
          90,
          -45
        ],
        [
          150,
          -70
        ],
        [
          208,
          -112
        ]
      ]
    },
    {
      "name": "G Block Road",
      "halfWidth": 4.2,
      "centerLine": false,
      "confidence": "reference-estimate",
      "source": "Labelled reference screenshots, aligned to OSM anchors",
      "points": [
        [
          433,
          -54
        ],
        [
          535,
          -101
        ],
        [
          650,
          -80
        ],
        [
          760,
          -55
        ],
        [
          835,
          -35
        ],
        [
          885,
          -60
        ]
      ]
    },
    {
      "name": "Wings Path",
      "halfWidth": 3.2,
      "centerLine": false,
      "confidence": "reference-estimate",
      "source": "Labelled reference screenshots, aligned to OSM anchors",
      "points": [
        [
          560,
          60
        ],
        [
          620,
          95
        ],
        [
          675,
          140
        ],
        [
          720,
          105
        ],
        [
          760,
          45
        ],
        [
          800,
          10
        ]
      ]
    },
    {
      "name": "GLNA Road",
      "halfWidth": 4.2,
      "centerLine": false,
      "confidence": "reference-estimate",
      "source": "Labelled reference screenshots, aligned to OSM anchors",
      "points": [
        [
          174,
          326
        ],
        [
          249,
          278
        ],
        [
          320,
          240
        ],
        [
          395,
          233
        ],
        [
          475,
          180
        ],
        [
          545,
          140
        ]
      ]
    },
    {
      "name": "Cricket Ground Road",
      "halfWidth": 3.8,
      "centerLine": false,
      "confidence": "reference-estimate",
      "source": "Labelled reference screenshots, aligned to OSM anchors",
      "points": [
        [
          505,
          27
        ],
        [
          583,
          51
        ],
        [
          680,
          35
        ],
        [
          760,
          20
        ],
        [
          835,
          15
        ]
      ]
    },
    {
      "name": "GLA Road",
      "halfWidth": 4.5,
      "centerLine": true,
      "confidence": "osm",
      "source": "OpenStreetMap way 671554094 (tertiary)",
      "points": [
        [
          -19.4,
          50.4
        ],
        [
          -43.0,
          33.8
        ],
        [
          -85.0,
          -37.9
        ],
        [
          -161.7,
          -185.8
        ]
      ]
    },
    {
      "name": "GLA Road",
      "halfWidth": 4.5,
      "centerLine": true,
      "confidence": "osm",
      "source": "OpenStreetMap way 725245185 (tertiary)",
      "points": [
        [
          -159.4,
          -246.8
        ],
        [
          -43.3,
          -43.9
        ],
        [
          -29.8,
          -13.9
        ],
        [
          -22.6,
          19.6
        ]
      ]
    },
    {
      "name": "North Campus Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 725248885 (residential)",
      "points": [
        [
          33.7,
          -37.3
        ],
        [
          22.1,
          -53.1
        ],
        [
          22.5,
          -61.5
        ],
        [
          53.2,
          -87.6
        ],
        [
          198.3,
          -197.0
        ],
        [
          204.1,
          -197.7
        ],
        [
          215.1,
          -184.8
        ],
        [
          226.6,
          -192.5
        ]
      ]
    },
    {
      "name": "North Campus Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 725248886 (residential)",
      "points": [
        [
          150.5,
          -160.5
        ],
        [
          119.1,
          -200.0
        ]
      ]
    },
    {
      "name": "Campus Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 725248887 (residential)",
      "points": [
        [
          43.4,
          -24.2
        ],
        [
          58.7,
          -3.6
        ],
        [
          66.3,
          -4.1
        ],
        [
          159.1,
          -72.8
        ],
        [
          255.9,
          -151.7
        ]
      ]
    },
    {
      "name": "North Campus Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 725248888 (residential)",
      "points": [
        [
          255.9,
          -151.7
        ],
        [
          226.6,
          -192.5
        ]
      ]
    },
    {
      "name": "North Campus Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 725789940 (residential)",
      "points": [
        [
          125.8,
          -191.8
        ],
        [
          66.9,
          -148.6
        ],
        [
          68.8,
          -139.3
        ],
        [
          87.8,
          -113.0
        ]
      ]
    },
    {
      "name": "Campus Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 725789941 (residential)",
      "points": [
        [
          207.5,
          -111.9
        ],
        [
          258.3,
          -39.6
        ],
        [
          280.7,
          12.9
        ],
        [
          313.1,
          41.9
        ],
        [
          369.8,
          122.4
        ]
      ]
    },
    {
      "name": "GLNA Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 725789942 (residential)",
      "points": [
        [
          369.8,
          122.4
        ],
        [
          235.8,
          215.1
        ],
        [
          144.4,
          267.7
        ],
        [
          143.7,
          277.2
        ],
        [
          174.2,
          326.0
        ]
      ]
    },
    {
      "name": "Campus Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 725789943 (residential)",
      "points": [
        [
          343.8,
          84.9
        ],
        [
          390.7,
          52.2
        ],
        [
          393.1,
          45.8
        ],
        [
          349.5,
          -13.5
        ]
      ]
    },
    {
      "name": "Campus Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 725789944 (residential)",
      "points": [
        [
          255.9,
          -151.7
        ],
        [
          347.2,
          -32.3
        ],
        [
          353.8,
          -34.0
        ],
        [
          437.7,
          -103.8
        ]
      ]
    },
    {
      "name": "Campus Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 725789946 (residential)",
      "points": [
        [
          455.0,
          -29.5
        ],
        [
          532.0,
          -99.0
        ]
      ]
    },
    {
      "name": "Campus Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 725789947 (residential)",
      "points": [
        [
          433.1,
          -54.0
        ],
        [
          493.8,
          -108.8
        ]
      ]
    },
    {
      "name": "G Block Road",
      "halfWidth": 3.6,
      "centerLine": true,
      "confidence": "osm",
      "source": "OpenStreetMap way 725789948 (residential)",
      "points": [
        [
          369.8,
          122.4
        ],
        [
          505.0,
          27.1
        ]
      ]
    },
    {
      "name": "GLNA Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 725789949 (residential)",
      "points": [
        [
          174.2,
          326.0
        ],
        [
          249.1,
          278.4
        ]
      ]
    },
    {
      "name": "Campus Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 725789951 (residential)",
      "points": [
        [
          289.5,
          192.2
        ],
        [
          337.7,
          160.7
        ],
        [
          357.5,
          157.5
        ],
        [
          518.9,
          49.7
        ],
        [
          517.7,
          41.0
        ],
        [
          410.7,
          -79.1
        ]
      ]
    },
    {
      "name": "GLNA Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 725789952 (residential)",
      "points": [
        [
          289.5,
          192.2
        ],
        [
          238.1,
          233.2
        ],
        [
          234.7,
          242.2
        ],
        [
          235.7,
          257.7
        ],
        [
          249.1,
          278.4
        ]
      ]
    },
    {
      "name": "GLNA Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 725789953 (residential)",
      "points": [
        [
          343.3,
          157.9
        ],
        [
          395.0,
          232.7
        ]
      ]
    },
    {
      "name": "South Campus Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 725789954 (residential)",
      "points": [
        [
          388.5,
          223.3
        ],
        [
          515.1,
          137.8
        ]
      ]
    },
    {
      "name": "Campus Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 725789955 (residential)",
      "points": [
        [
          515.1,
          137.8
        ],
        [
          474.6,
          80.6
        ]
      ]
    },
    {
      "name": "GLNA Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 725789957 (residential)",
      "points": [
        [
          249.1,
          278.4
        ],
        [
          266.2,
          300.6
        ],
        [
          288.2,
          303.4
        ],
        [
          395.0,
          232.7
        ]
      ]
    },
    {
      "name": "G Block Road",
      "halfWidth": 3.6,
      "centerLine": true,
      "confidence": "osm",
      "source": "OpenStreetMap way 725789961 (residential)",
      "points": [
        [
          863.5,
          67.9
        ],
        [
          869.8,
          -49.1
        ]
      ]
    },
    {
      "name": "East Campus Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 725789962 (residential)",
      "points": [
        [
          869.8,
          -49.1
        ],
        [
          819.4,
          -52.3
        ]
      ]
    },
    {
      "name": "North Campus Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 725789964 (residential)",
      "points": [
        [
          303.5,
          -88.2
        ],
        [
          375.0,
          -142.0
        ]
      ]
    },
    {
      "name": "GLA Road",
      "halfWidth": 3.6,
      "centerLine": true,
      "confidence": "osm",
      "source": "OpenStreetMap way 725789965 (residential)",
      "points": [
        [
          -114.6,
          -169.5
        ],
        [
          -7.5,
          -251.0
        ]
      ]
    },
    {
      "name": "GLA Road",
      "halfWidth": 3.6,
      "centerLine": true,
      "confidence": "osm",
      "source": "OpenStreetMap way 725789966 (residential)",
      "points": [
        [
          -69.6,
          -204.4
        ],
        [
          -92.4,
          -237.2
        ]
      ]
    },
    {
      "name": "I&J block",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 930294555 (residential)",
      "points": [
        [
          799.7,
          63.4
        ],
        [
          793.3,
          179.5
        ]
      ]
    },
    {
      "name": "I&J MESS",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 930294556 (residential)",
      "points": [
        [
          758.2,
          178.0
        ],
        [
          826.3,
          181.4
        ]
      ]
    },
    {
      "name": "Wings Path",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 972725807 (residential)",
      "points": [
        [
          582.3,
          320.9
        ],
        [
          691.7,
          253.6
        ],
        [
          699.2,
          243.9
        ],
        [
          698.6,
          238.5
        ],
        [
          586.9,
          87.9
        ],
        [
          533.1,
          40.3
        ]
      ]
    },
    {
      "name": "GLA Road",
      "halfWidth": 3.6,
      "centerLine": true,
      "confidence": "osm",
      "source": "OpenStreetMap way 972725809 (residential)",
      "points": [
        [
          -11.3,
          6.8
        ],
        [
          18.0,
          -18.8
        ],
        [
          27.9,
          -22.5
        ]
      ]
    },
    {
      "name": "GLA Road",
      "halfWidth": 3.6,
      "centerLine": true,
      "confidence": "osm",
      "source": "OpenStreetMap way 972725810 (residential)",
      "points": [
        [
          27.9,
          -22.5
        ],
        [
          25.6,
          -14.1
        ],
        [
          -0.3,
          5.0
        ],
        [
          -11.3,
          6.8
        ]
      ]
    },
    {
      "name": "North Campus Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 972728673 (residential)",
      "points": [
        [
          162.5,
          -235.3
        ],
        [
          270.7,
          -207.9
        ],
        [
          616.0,
          -91.2
        ],
        [
          709.4,
          -93.4
        ],
        [
          752.1,
          -86.6
        ],
        [
          782.9,
          -86.3
        ],
        [
          837.6,
          -92.7
        ],
        [
          898.1,
          -82.2
        ]
      ]
    },
    {
      "name": "G Block Road",
      "halfWidth": 3.6,
      "centerLine": true,
      "confidence": "osm",
      "source": "OpenStreetMap way 972728674 (residential)",
      "points": [
        [
          583.5,
          50.8
        ],
        [
          890.6,
          68.2
        ]
      ]
    },
    {
      "name": "G Block Road",
      "halfWidth": 3.6,
      "centerLine": true,
      "confidence": "osm",
      "source": "OpenStreetMap way 972728675 (residential)",
      "points": [
        [
          583.5,
          50.8
        ],
        [
          572.6,
          51.6
        ],
        [
          546.0,
          41.0
        ]
      ]
    },
    {
      "name": "G Block Road",
      "halfWidth": 3.6,
      "centerLine": true,
      "confidence": "osm",
      "source": "OpenStreetMap way 972728677 (residential)",
      "points": [
        [
          550.1,
          28.3
        ],
        [
          583.5,
          50.8
        ]
      ]
    },
    {
      "name": "East Campus Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 972728679 (residential)",
      "points": [
        [
          545.7,
          25.5
        ],
        [
          638.0,
          -79.3
        ],
        [
          647.2,
          -84.5
        ],
        [
          720.6,
          -85.2
        ],
        [
          805.4,
          -78.3
        ],
        [
          809.7,
          -72.9
        ],
        [
          809.4,
          -55.6
        ],
        [
          819.4,
          -52.3
        ]
      ]
    },
    {
      "name": "North Campus Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 972729760 (residential)",
      "points": [
        [
          356.5,
          -180.1
        ],
        [
          376.3,
          -147.9
        ],
        [
          375.0,
          -142.0
        ]
      ]
    },
    {
      "name": "North Campus Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 972729761 (residential)",
      "points": [
        [
          283.3,
          -203.7
        ],
        [
          326.2,
          -270.0
        ]
      ]
    },
    {
      "name": "North Campus Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 972729762 (residential)",
      "points": [
        [
          309.1,
          -243.8
        ],
        [
          276.5,
          -263.8
        ]
      ]
    },
    {
      "name": "North Campus Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 972729769 (residential)",
      "points": [
        [
          298.0,
          -226.4
        ],
        [
          340.8,
          -196.8
        ]
      ]
    },
    {
      "name": "North Campus Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 972729770 (residential)",
      "points": [
        [
          326.2,
          -270.0
        ],
        [
          388.3,
          -226.0
        ]
      ]
    },
    {
      "name": "Campus Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 972729778 (residential)",
      "points": [
        [
          364.8,
          6.0
        ],
        [
          433.1,
          -54.0
        ]
      ]
    },
    {
      "name": "North Campus Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 972729779 (residential)",
      "points": [
        [
          437.7,
          -103.8
        ],
        [
          465.1,
          -128.1
        ],
        [
          472.2,
          -141.9
        ]
      ]
    },
    {
      "name": "East Campus Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 972729781 (residential)",
      "points": [
        [
          534.5,
          -101.3
        ],
        [
          595.9,
          -31.6
        ]
      ]
    },
    {
      "name": "Campus Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 972729782 (residential)",
      "points": [
        [
          469.4,
          -134.0
        ],
        [
          516.7,
          -85.1
        ]
      ]
    },
    {
      "name": "South Campus Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 972729783 (residential)",
      "points": [
        [
          582.3,
          320.9
        ],
        [
          698.6,
          457.2
        ]
      ]
    },
    {
      "name": "North Campus Road",
      "halfWidth": 3.0,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 972731039 (service)",
      "points": [
        [
          846.6,
          -91.7
        ],
        [
          865.8,
          -116.6
        ],
        [
          859.0,
          -131.2
        ]
      ]
    },
    {
      "name": "GLNA Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 972737044 (residential)",
      "points": [
        [
          -165.8,
          325.3
        ],
        [
          46.8,
          175.2
        ]
      ]
    },
    {
      "name": "GLNA Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 972755003 (residential)",
      "points": [
        [
          -118.7,
          429.5
        ],
        [
          -85.4,
          405.8
        ]
      ]
    },
    {
      "name": "GLNA Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 972755004 (residential)",
      "points": [
        [
          -168.7,
          363.9
        ],
        [
          -107.9,
          443.7
        ]
      ]
    },
    {
      "name": "GLNA Road",
      "halfWidth": 3.6,
      "centerLine": false,
      "confidence": "osm",
      "source": "OpenStreetMap way 972755005 (residential)",
      "points": [
        [
          -168.7,
          363.9
        ],
        [
          -99.9,
          312.8
        ],
        [
          -99.4,
          307.4
        ],
        [
          -114.3,
          286.2
        ]
      ]
    }
  ],
  "buildings": [
    {
      "name": "Academic Block 1",
      "type": "academic",
      "center_px": [
        78.2,
        -58.9
      ],
      "width_m": 68.8,
      "depth_m": 64,
      "height_m": 14.4,
      "floors": 4,
      "rotation": -0.936,
      "color": "#e9e2d5",
      "confidence": "osm-footprint",
      "source": "OpenStreetMap way 930127778 incl. building:levels"
    },
    {
      "name": "Academic Block 2",
      "type": "academic",
      "center_px": [
        37.7,
        -110.9
      ],
      "width_m": 59.5,
      "depth_m": 37.6,
      "height_m": 21.6,
      "floors": 6,
      "rotation": 0.618,
      "color": "#e9e2d5",
      "confidence": "osm-footprint",
      "source": "OpenStreetMap way 930127781 incl. building:levels"
    },
    {
      "name": "Girls Hostel",
      "type": "hostel",
      "center_px": [
        541.0,
        180.5
      ],
      "width_m": 55.5,
      "depth_m": 45.6,
      "height_m": 17,
      "floors": 5,
      "rotation": 2.155,
      "color": "#e9e2d5",
      "confidence": "osm-footprint",
      "source": "OpenStreetMap way 930269655; height estimated"
    },
    {
      "name": "Academic Block 7",
      "type": "academic",
      "center_px": [
        308.7,
        -152.4
      ],
      "width_m": 69.6,
      "depth_m": 27.8,
      "height_m": 18,
      "floors": 5,
      "rotation": 0.613,
      "color": "#e9e2d5",
      "confidence": "osm-footprint",
      "source": "OpenStreetMap way 1370782459; height estimated"
    },
    {
      "name": "Academic Block 8",
      "type": "academic",
      "center_px": [
        329.9,
        -134.3
      ],
      "width_m": 78.4,
      "depth_m": 25.6,
      "height_m": 18,
      "floors": 5,
      "rotation": 0.61,
      "color": "#e9e2d5",
      "confidence": "osm-footprint",
      "source": "OpenStreetMap way 1370782460; height estimated"
    },
    {
      "name": "AB-3 (Mechanical Block)",
      "type": "academic",
      "center_px": [
        247.1,
        -111.5
      ],
      "width_m": 50.9,
      "depth_m": 44.7,
      "height_m": 18,
      "floors": 5,
      "rotation": 0.689,
      "color": "#e9e2d5",
      "confidence": "osm-footprint",
      "source": "OpenStreetMap way 1370782461; height estimated"
    },
    {
      "name": "GD Subway",
      "type": "canteen",
      "center_px": [
        467.3,
        65.4
      ],
      "width_m": 77.4,
      "depth_m": 8.8,
      "height_m": 4.5,
      "floors": 1,
      "rotation": -2.549,
      "color": "#e9e2d5",
      "confidence": "osm-footprint",
      "source": "OpenStreetMap way 1370782462; height estimated"
    },
    {
      "name": "ITM Canteen",
      "type": "canteen",
      "center_px": [
        39.7,
        7.9
      ],
      "width_m": 38.7,
      "depth_m": 19.1,
      "height_m": 4.5,
      "floors": 1,
      "rotation": -2.538,
      "color": "#e9e2d5",
      "confidence": "osm-footprint",
      "source": "OpenStreetMap way 1370782463; height estimated"
    },
    {
      "name": "Academic Block 9",
      "type": "academic",
      "center_px": [
        295.8,
        243.3
      ],
      "width_m": 81.6,
      "depth_m": 27.9,
      "height_m": 18,
      "floors": 5,
      "rotation": 2.171,
      "color": "#e9e2d5",
      "confidence": "osm-footprint",
      "source": "OpenStreetMap way 1370782464; height estimated"
    },
    {
      "name": "Academic Block 10",
      "type": "academic",
      "center_px": [
        349.0,
        204.4
      ],
      "width_m": 79.4,
      "depth_m": 27.6,
      "height_m": 18,
      "floors": 5,
      "rotation": 2.176,
      "color": "#e9e2d5",
      "confidence": "osm-footprint",
      "source": "OpenStreetMap way 1370782465; height estimated"
    },
    {
      "name": "AB-11 (CSED Building)",
      "type": "academic",
      "center_px": [
        324.4,
        222.9
      ],
      "width_m": 81.7,
      "depth_m": 26.7,
      "height_m": 18,
      "floors": 5,
      "rotation": 2.221,
      "color": "#e9e2d5",
      "confidence": "osm-footprint",
      "source": "OpenStreetMap way 1370782466; height estimated"
    },
    {
      "name": "Academic Block 4",
      "type": "academic",
      "center_px": [
        303.2,
        -42.4
      ],
      "width_m": 43.6,
      "depth_m": 40.9,
      "height_m": 18,
      "floors": 5,
      "rotation": 0.562,
      "color": "#e9e2d5",
      "confidence": "osm-footprint",
      "source": "OpenStreetMap way 1370782468; height estimated"
    },
    {
      "name": "Academic Block 5",
      "type": "academic",
      "center_px": [
        318.6,
        -12.5
      ],
      "width_m": 40.6,
      "depth_m": 33.3,
      "height_m": 18,
      "floors": 5,
      "rotation": -2.481,
      "color": "#e9e2d5",
      "confidence": "osm-footprint",
      "source": "OpenStreetMap way 1370782469; height estimated"
    },
    {
      "name": "Academic Block 6",
      "type": "academic",
      "center_px": [
        336.3,
        33.2
      ],
      "width_m": 70.4,
      "depth_m": 56.2,
      "height_m": 18,
      "floors": 5,
      "rotation": 2.204,
      "color": "#e9e2d5",
      "confidence": "osm-footprint",
      "source": "OpenStreetMap way 1370782470; height estimated"
    },
    {
      "name": "Academic Block 12",
      "type": "academic",
      "center_px": [
        434.1,
        370.5
      ],
      "width_m": 98,
      "depth_m": 50.0,
      "height_m": 18,
      "floors": 5,
      "rotation": 0.593,
      "color": "#e9e2d5",
      "confidence": "osm-footprint",
      "source": "OpenStreetMap way 1370809634; height estimated"
    },
    {
      "name": "GLA ITM",
      "type": "academic",
      "center_px": [
        150,
        -92
      ],
      "width_m": 56,
      "depth_m": 34,
      "height_m": 16,
      "floors": 5,
      "rotation": 0.1,
      "color": "#e9e2d5",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    },
    {
      "name": "GLAIPS & IPR",
      "type": "academic",
      "center_px": [
        215,
        -78
      ],
      "width_m": 48,
      "depth_m": 30,
      "height_m": 15,
      "floors": 4,
      "rotation": 0.55,
      "color": "#e9e2d5",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    },
    {
      "name": "Pharmaceutical & Research Block",
      "type": "academic",
      "center_px": [
        262,
        -68
      ],
      "width_m": 44,
      "depth_m": 28,
      "height_m": 15,
      "floors": 4,
      "rotation": 0.55,
      "color": "#e9e2d5",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    },
    {
      "name": "A Block",
      "type": "academic",
      "center_px": [
        378,
        -38
      ],
      "width_m": 42,
      "depth_m": 28,
      "height_m": 16,
      "floors": 5,
      "rotation": 0.55,
      "color": "#e9e2d5",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    },
    {
      "name": "B Block",
      "type": "academic",
      "center_px": [
        414,
        -68
      ],
      "width_m": 44,
      "depth_m": 28,
      "height_m": 16,
      "floors": 5,
      "rotation": 0.1,
      "color": "#e9e2d5",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    },
    {
      "name": "D Block",
      "type": "academic",
      "center_px": [
        348,
        -86
      ],
      "width_m": 40,
      "depth_m": 27,
      "height_m": 15,
      "floors": 4,
      "rotation": 0.55,
      "color": "#e9e2d5",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    },
    {
      "name": "E Block",
      "type": "academic",
      "center_px": [
        462,
        -98
      ],
      "width_m": 48,
      "depth_m": 30,
      "height_m": 16,
      "floors": 5,
      "rotation": 0.55,
      "color": "#e9e2d5",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    },
    {
      "name": "Institute of Business Management",
      "type": "academic",
      "center_px": [
        478,
        -18
      ],
      "width_m": 58,
      "depth_m": 36,
      "height_m": 18,
      "floors": 5,
      "rotation": 0.55,
      "color": "#e9e2d5",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    },
    {
      "name": "C Block Mess",
      "type": "mess",
      "center_px": [
        392,
        -152
      ],
      "width_m": 42,
      "depth_m": 28,
      "height_m": 10,
      "floors": 3,
      "rotation": 0.1,
      "color": "#d8b893",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    },
    {
      "name": "CV Ramayan Boys Hostel",
      "type": "hostel",
      "center_px": [
        436,
        -128
      ],
      "width_m": 54,
      "depth_m": 34,
      "height_m": 18,
      "floors": 6,
      "rotation": 0.55,
      "color": "#e3d3b8",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    },
    {
      "name": "E & F Block Mess",
      "type": "mess",
      "center_px": [
        505,
        -138
      ],
      "width_m": 56,
      "depth_m": 34,
      "height_m": 11,
      "floors": 3,
      "rotation": 0.55,
      "color": "#d8b893",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    },
    {
      "name": "F Block Hostel",
      "type": "hostel",
      "center_px": [
        532,
        -102
      ],
      "width_m": 50,
      "depth_m": 32,
      "height_m": 18,
      "floors": 6,
      "rotation": 0.55,
      "color": "#e3d3b8",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    },
    {
      "name": "GLA Mini Canteen",
      "type": "canteen",
      "center_px": [
        458,
        28
      ],
      "width_m": 26,
      "depth_m": 18,
      "height_m": 5,
      "floors": 1,
      "rotation": 0.1,
      "color": "#f0c08a",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    },
    {
      "name": "GLA University Polytechnic",
      "type": "academic",
      "center_px": [
        368,
        262
      ],
      "width_m": 62,
      "depth_m": 38,
      "height_m": 16,
      "floors": 5,
      "rotation": 0.55,
      "color": "#e9e2d5",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    },
    {
      "name": "Functional Material Lab",
      "type": "academic",
      "center_px": [
        332,
        292
      ],
      "width_m": 38,
      "depth_m": 26,
      "height_m": 11,
      "floors": 3,
      "rotation": 0.55,
      "color": "#e9e2d5",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    },
    {
      "name": "BK Hostel",
      "type": "hostel",
      "center_px": [
        148,
        238
      ],
      "width_m": 52,
      "depth_m": 32,
      "height_m": 18,
      "floors": 6,
      "rotation": 0.55,
      "color": "#e3d3b8",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    },
    {
      "name": "GLA Staff Residence 1",
      "type": "residence",
      "center_px": [
        562,
        108
      ],
      "width_m": 48,
      "depth_m": 24,
      "height_m": 15,
      "floors": 5,
      "rotation": 0.1,
      "color": "#dccbb0",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    },
    {
      "name": "GLA Staff Residence 2",
      "type": "residence",
      "center_px": [
        594,
        80
      ],
      "width_m": 48,
      "depth_m": 24,
      "height_m": 15,
      "floors": 5,
      "rotation": 0.55,
      "color": "#dccbb0",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    },
    {
      "name": "GLA Guest House",
      "type": "residence",
      "center_px": [
        536,
        132
      ],
      "width_m": 36,
      "depth_m": 24,
      "height_m": 10,
      "floors": 3,
      "rotation": 0.55,
      "color": "#dccbb0",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    },
    {
      "name": "Wing's Mess",
      "type": "mess",
      "center_px": [
        648,
        82
      ],
      "width_m": 42,
      "depth_m": 28,
      "height_m": 10,
      "floors": 3,
      "rotation": 0.55,
      "color": "#d8b893",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    },
    {
      "name": "Godavari Hostel",
      "type": "hostel",
      "center_px": [
        592,
        258
      ],
      "width_m": 54,
      "depth_m": 34,
      "height_m": 18,
      "floors": 6,
      "rotation": 0.1,
      "color": "#e3d3b8",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    },
    {
      "name": "BI Block Hostel",
      "type": "hostel",
      "center_px": [
        792,
        196
      ],
      "width_m": 58,
      "depth_m": 36,
      "height_m": 19,
      "floors": 6,
      "rotation": 0.55,
      "color": "#e3d3b8",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    },
    {
      "name": "I&J Block Hostel",
      "type": "hostel",
      "center_px": [
        802,
        118
      ],
      "width_m": 58,
      "depth_m": 36,
      "height_m": 19,
      "floors": 6,
      "rotation": 0.55,
      "color": "#e3d3b8",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    },
    {
      "name": "I&J Mess",
      "type": "mess",
      "center_px": [
        796,
        182
      ],
      "width_m": 44,
      "depth_m": 26,
      "height_m": 10,
      "floors": 3,
      "rotation": 0.55,
      "color": "#d8b893",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    },
    {
      "name": "Boys Wings Hostel A",
      "type": "hostel",
      "center_px": [
        622,
        112
      ],
      "width_m": 58,
      "depth_m": 30,
      "height_m": 18,
      "floors": 6,
      "rotation": 0.1,
      "color": "#e3d3b8",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    },
    {
      "name": "Boys Wings Hostel B",
      "type": "hostel",
      "center_px": [
        682,
        152
      ],
      "width_m": 58,
      "depth_m": 30,
      "height_m": 18,
      "floors": 6,
      "rotation": 0.55,
      "color": "#e3d3b8",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    },
    {
      "name": "Boys Wings Hostel C",
      "type": "hostel",
      "center_px": [
        732,
        104
      ],
      "width_m": 58,
      "depth_m": 30,
      "height_m": 18,
      "floors": 6,
      "rotation": 0.55,
      "color": "#e3d3b8",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    },
    {
      "name": "G Block Boys Hostel",
      "type": "hostel",
      "center_px": [
        838,
        18
      ],
      "width_m": 58,
      "depth_m": 36,
      "height_m": 19,
      "floors": 6,
      "rotation": 0.55,
      "color": "#e3d3b8",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    },
    {
      "name": "G Block",
      "type": "academic",
      "center_px": [
        888,
        -118
      ],
      "width_m": 56,
      "depth_m": 36,
      "height_m": 19,
      "floors": 6,
      "rotation": 0.1,
      "color": "#e9e2d5",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    },
    {
      "name": "G & H Block Mess",
      "type": "mess",
      "center_px": [
        748,
        -118
      ],
      "width_m": 48,
      "depth_m": 30,
      "height_m": 11,
      "floors": 3,
      "rotation": 0.55,
      "color": "#d8b893",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    },
    {
      "name": "Hindu Temple",
      "type": "temple",
      "center_px": [
        758,
        -72
      ],
      "width_m": 24,
      "depth_m": 24,
      "height_m": 12,
      "floors": 2,
      "rotation": 0.55,
      "color": "#f3e3c2",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    },
    {
      "name": "Yamuna Hostel",
      "type": "hostel",
      "center_px": [
        -72,
        -238
      ],
      "width_m": 56,
      "depth_m": 34,
      "height_m": 19,
      "floors": 6,
      "rotation": 0.55,
      "color": "#e3d3b8",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    },
    {
      "name": "Nation First / Laxmi Nagar",
      "type": "academic",
      "center_px": [
        58,
        -38
      ],
      "width_m": 34,
      "depth_m": 24,
      "height_m": 10,
      "floors": 3,
      "rotation": 0.1,
      "color": "#e9e2d5",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    },
    {
      "name": "Mechanical Workshop",
      "type": "academic",
      "center_px": [
        300,
        -178
      ],
      "width_m": 64,
      "depth_m": 36,
      "height_m": 11,
      "floors": 3,
      "rotation": 0.55,
      "color": "#e9e2d5",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    },
    {
      "name": "Central Library",
      "type": "academic",
      "center_px": [
        405,
        8
      ],
      "width_m": 52,
      "depth_m": 36,
      "height_m": 18,
      "floors": 5,
      "rotation": 0.55,
      "color": "#e9e2d5",
      "confidence": "reference-estimate",
      "source": "Position estimated from user-labelled reference screenshots relative to OSM anchors; dimensions estimated"
    }
  ],
  "green_areas": [
    {
      "name": "KC Ground",
      "kind": "ground",
      "points": [
        [
          120,
          -205
        ],
        [
          205,
          -215
        ],
        [
          250,
          -150
        ],
        [
          205,
          -95
        ],
        [
          125,
          -105
        ],
        [
          105,
          -160
        ]
      ],
      "confidence": "osm+reference"
    },
    {
      "name": "Ninad Ground",
      "kind": "ground",
      "points": [
        [
          165,
          -95
        ],
        [
          255,
          -105
        ],
        [
          285,
          -25
        ],
        [
          240,
          35
        ],
        [
          170,
          25
        ],
        [
          150,
          -35
        ]
      ],
      "confidence": "osm+reference"
    },
    {
      "name": "Cricket Ground",
      "kind": "cricket",
      "center": [
        655,
        -18
      ],
      "radius": [
        92,
        62
      ],
      "confidence": "reference-estimate"
    },
    {
      "name": "Football Ground",
      "kind": "football",
      "center": [
        472,
        258
      ],
      "radius": [
        62,
        40
      ],
      "confidence": "reference-estimate"
    },
    {
      "name": "Basketball Court",
      "kind": "court",
      "center": [
        392,
        58
      ],
      "radius": [
        26,
        17
      ],
      "confidence": "reference-estimate"
    },
    {
      "name": "Handball Court",
      "kind": "court",
      "center": [
        762,
        28
      ],
      "radius": [
        30,
        19
      ],
      "confidence": "reference-estimate"
    },
    {
      "name": "Children Ground",
      "kind": "ground",
      "center": [
        432,
        178
      ],
      "radius": [
        48,
        34
      ],
      "confidence": "reference-estimate"
    },
    {
      "name": "Lawn Tennis Court",
      "kind": "court",
      "center": [
        562,
        -38
      ],
      "radius": [
        30,
        18
      ],
      "confidence": "reference-estimate"
    },
    {
      "name": "GLA Helipad",
      "kind": "helipad",
      "center": [
        520,
        330
      ],
      "radius": [
        26,
        26
      ],
      "confidence": "reference-estimate"
    }
  ],
  "parking": [
    {
      "name": "Bus Parking",
      "center": [
        192,
        272
      ],
      "size": [
        96,
        46
      ],
      "rotation": 0.5
    },
    {
      "name": "Main Gate Parking",
      "center": [
        62,
        58
      ],
      "size": [
        64,
        36
      ],
      "rotation": 0.2
    },
    {
      "name": "Academic Block Parking",
      "center": [
        302,
        102
      ],
      "size": [
        76,
        42
      ],
      "rotation": 0.55
    },
    {
      "name": "G Block Parking",
      "center": [
        820,
        -58
      ],
      "size": [
        70,
        40
      ],
      "rotation": 0.1
    }
  ],
  "labels": [
    {
      "name": "Academic Block 1",
      "point": [
        78.2,
        -58.9
      ]
    },
    {
      "name": "Academic Block 2",
      "point": [
        37.7,
        -110.9
      ]
    },
    {
      "name": "Girls Hostel",
      "point": [
        541.0,
        180.5
      ]
    },
    {
      "name": "Academic Block 7",
      "point": [
        308.7,
        -152.4
      ]
    },
    {
      "name": "Academic Block 8",
      "point": [
        329.9,
        -134.3
      ]
    },
    {
      "name": "AB-3 (Mechanical Block)",
      "point": [
        247.1,
        -111.5
      ]
    },
    {
      "name": "GD Subway",
      "point": [
        467.3,
        65.4
      ]
    },
    {
      "name": "ITM Canteen",
      "point": [
        39.7,
        7.9
      ]
    },
    {
      "name": "Academic Block 9",
      "point": [
        295.8,
        243.3
      ]
    },
    {
      "name": "Academic Block 10",
      "point": [
        349.0,
        204.4
      ]
    },
    {
      "name": "AB-11 (CSED Building)",
      "point": [
        324.4,
        222.9
      ]
    },
    {
      "name": "Academic Block 4",
      "point": [
        303.2,
        -42.4
      ]
    },
    {
      "name": "Academic Block 5",
      "point": [
        318.6,
        -12.5
      ]
    },
    {
      "name": "Academic Block 6",
      "point": [
        336.3,
        33.2
      ]
    },
    {
      "name": "Academic Block 12",
      "point": [
        434.1,
        370.5
      ]
    },
    {
      "name": "GLA ITM",
      "point": [
        150,
        -92
      ]
    },
    {
      "name": "GLAIPS & IPR",
      "point": [
        215,
        -78
      ]
    },
    {
      "name": "Pharmaceutical & Research Block",
      "point": [
        262,
        -68
      ]
    },
    {
      "name": "A Block",
      "point": [
        378,
        -38
      ]
    },
    {
      "name": "B Block",
      "point": [
        414,
        -68
      ]
    },
    {
      "name": "D Block",
      "point": [
        348,
        -86
      ]
    },
    {
      "name": "E Block",
      "point": [
        462,
        -98
      ]
    },
    {
      "name": "Institute of Business Management",
      "point": [
        478,
        -18
      ]
    },
    {
      "name": "C Block Mess",
      "point": [
        392,
        -152
      ]
    },
    {
      "name": "CV Ramayan Boys Hostel",
      "point": [
        436,
        -128
      ]
    },
    {
      "name": "E & F Block Mess",
      "point": [
        505,
        -138
      ]
    },
    {
      "name": "F Block Hostel",
      "point": [
        532,
        -102
      ]
    },
    {
      "name": "GLA Mini Canteen",
      "point": [
        458,
        28
      ]
    },
    {
      "name": "GLA University Polytechnic",
      "point": [
        368,
        262
      ]
    },
    {
      "name": "Functional Material Lab",
      "point": [
        332,
        292
      ]
    },
    {
      "name": "BK Hostel",
      "point": [
        148,
        238
      ]
    },
    {
      "name": "GLA Staff Residence 1",
      "point": [
        562,
        108
      ]
    },
    {
      "name": "GLA Staff Residence 2",
      "point": [
        594,
        80
      ]
    },
    {
      "name": "GLA Guest House",
      "point": [
        536,
        132
      ]
    },
    {
      "name": "Wing's Mess",
      "point": [
        648,
        82
      ]
    },
    {
      "name": "Godavari Hostel",
      "point": [
        592,
        258
      ]
    },
    {
      "name": "BI Block Hostel",
      "point": [
        792,
        196
      ]
    },
    {
      "name": "I&J Block Hostel",
      "point": [
        802,
        118
      ]
    },
    {
      "name": "I&J Mess",
      "point": [
        796,
        182
      ]
    },
    {
      "name": "Boys Wings Hostel A",
      "point": [
        622,
        112
      ]
    },
    {
      "name": "Boys Wings Hostel B",
      "point": [
        682,
        152
      ]
    },
    {
      "name": "Boys Wings Hostel C",
      "point": [
        732,
        104
      ]
    },
    {
      "name": "G Block Boys Hostel",
      "point": [
        838,
        18
      ]
    },
    {
      "name": "G Block",
      "point": [
        888,
        -118
      ]
    },
    {
      "name": "G & H Block Mess",
      "point": [
        748,
        -118
      ]
    },
    {
      "name": "Hindu Temple",
      "point": [
        758,
        -72
      ]
    },
    {
      "name": "Yamuna Hostel",
      "point": [
        -72,
        -238
      ]
    },
    {
      "name": "Nation First / Laxmi Nagar",
      "point": [
        58,
        -38
      ]
    },
    {
      "name": "Mechanical Workshop",
      "point": [
        300,
        -178
      ]
    },
    {
      "name": "Central Library",
      "point": [
        405,
        8
      ]
    },
    {
      "name": "KC Ground",
      "point": [
        168.3,
        -155.0
      ]
    },
    {
      "name": "Ninad Ground",
      "point": [
        210.8,
        -33.3
      ]
    },
    {
      "name": "Cricket Ground",
      "point": [
        655,
        -18
      ]
    },
    {
      "name": "Football Ground",
      "point": [
        472,
        258
      ]
    },
    {
      "name": "Basketball Court",
      "point": [
        392,
        58
      ]
    },
    {
      "name": "Handball Court",
      "point": [
        762,
        28
      ]
    },
    {
      "name": "Children Ground",
      "point": [
        432,
        178
      ]
    },
    {
      "name": "Lawn Tennis Court",
      "point": [
        562,
        -38
      ]
    },
    {
      "name": "GLA Helipad",
      "point": [
        520,
        330
      ]
    }
  ],
  "estimates": [
    "Building heights/floors where OSM has no building:levels",
    "Supplemental landmark positions and dimensions from reference screenshots",
    "Ground/court sizes for Cricket, Football, Basketball, Handball, Children and Tennis areas",
    "Boundary wall line, parking bay layout and parked vehicle positions",
    "Surrounding highway/city/bridge expansion is a game environment, not a surveyed recreation"
  ]
};

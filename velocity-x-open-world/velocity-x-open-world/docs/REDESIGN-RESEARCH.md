# VELOCITY X — Redesign Research Brief

**Date:** 2026-12-25 · **Scope:** research only, no game code changed · **Stack:** Three.js 0.180.0, Vite, WebGL2
**Targets:** mid-range laptop (integrated GPU) + iPhone 14-class Safari/Chrome, 60 fps goal, 30 fps floor on Low.
**Rule:** all art procedural/original. No ripped models, textures, logos, liveries, map tiles, or satellite imagery in-game. GLA geometry derived from OpenStreetMap stays © OpenStreetMap contributors, ODbL 1.0.

---

## 0. Executive verdict

VELOCITY X is **not starting from zero** — the expensive-looking basics are already in, and the redesign should build on them rather than replace the renderer:

| Already good (keep) | Evidence in repo |
|---|---|
| sRGB output + ACES tone mapping, exposure 1.05 | `src/main.js` `createRenderer()` |
| PMREM `RoomEnvironment` image-based lighting | `src/main.js` (`scene.environment`) |
| PCFSoft shadows, 220 m shadow box following the car, bias/normalBias set | `src/main.js` |
| Quality presets capping pixel ratio (1 / 1.25 / 1.75) + shadow size (0 / 1024 / 2048) + fog range | `src/settings.js` |
| Instancing for trees, bushes, flowers, rocks, clouds, dashes, parked cars, walls, lamps, guardrails, skids | `scenery.js`, `campus.js`, `world.js`, `expansion.js`, `effects.js` |
| Canvas facade + sign textures with `SRGBColorSpace`, anisotropy 4 | `src/campus.js` |
| Clearcoat physical paint/glass on sports cars | `src/car.js` |
| OSM-anchored campus: 50 buildings, 58 road segments, 9 green areas, 4 car parks, 59 labels | `data/gla-campus.js` / `.json` |
| Minimap with GLA labels + destination arrow, speed/gear/RPM/nitro/drift HUD, touch controls | `src/hud.js`, `style.css` |

**The five highest-impact gaps** (in order):

1. **Flat, untextured large surfaces** — asphalt, terrain grass, roofs and most walls are flat colours. At driving speed the road fills half the screen; a procedural asphalt/grass/concrete texture set is the single biggest "AAA" jump per millisecond.
2. **No contact grounding** — no baked AO / darkening under buildings, trees, kerbs, parked cars. Objects float visually even with shadows. Cheap gradient decals fix this.
3. **Environment mismatch** — `RoomEnvironment` is a neutral studio; it makes paint look good but reflects a "room" in glass/water. A procedural sky-derived env (same gradient as the sky shader) would unify sky, fog, paint and water for near-zero cost.
4. **Draw calls in campus detail** — each generic block spawns ~15–25 meshes (wings, parapet, tower, fins, sunshades, sign, tank…). 50 blocks ⇒ roughly 750–1,250 meshes before scenery. This, not triangles, is the likely CPU bottleneck on iPhone. Merge/instance the repeated trim.
5. **HUD/minimap legibility vs. the reference** — current HUD is rectangular glass panels; the reference screenshot (`d83270…jpg`) and CarX/Forza convention is circular minimap top-left, circular/arc speedo bottom-right, minimal centre. Cheap CSS/canvas change, big perceived quality.

**Do not** chase: ray tracing, SSAO, depth of field, real-time reflections, volumetric clouds, photogrammetry, licensed car models. None survive iPhone Safari thermals in WebGL2, and none are needed for the look — the reference games fake all of them with lighting, colour and density.

---

## 1. What to steal from the reference games (translated to WebGL)

| Game | Signature look | Feasible translation for VELOCITY X | Skip |
|---|---|---|---|
| **Forza Horizon 5** | Saturated sun, warm/cool contrast, dense roadside props, festival colour pops against natural terrain, clean minimal HUD, skill/drift popups centre-screen | Golden-hour palette (§6), prop density along the *driven* corridor only, one accent colour (gold) for UI/nitro/drift, drift popup animation | Photogrammetry, seasons, ray-traced reflections, huge draw distance |
| **CarX Street** | Mobile-first: glossy paint, strong bloom on lights, circular minimap + arc speedo, dense city blocks from repeated facades, traffic | Circular HUD (§2.9), facade atlas reuse, emissive + selective bloom on High only, parked-car instancing (already done) | Live traffic AI (later, cheap version in §8 P3), interiors |
| **NFS Heat** | Neon night, wet-road reflections, heavy bloom, stylised UI | Optional "dusk" preset: darker sky, emissive windows/signs, fake wet road = lower roughness + env reflection on asphalt. No planar reflection pass | Full night city, rain simulation |
| **The Crew Motorfest** | Bright, clean, toy-like saturation; landmarks readable at speed; generous FOV kick | Landmark silhouettes (gate, temple spire, blue-roof shed, cricket oval), FOV-by-speed (already present), colour-coded zones | Licensed vehicles, Hawaii scale |
| **Assetto Corsa** | Neutral, physical light; cockpit detail; track-surface texture detail | Cockpit dash texture, asphalt aggregate normal/roughness detail near camera, restrained exposure | Laser-scanned tracks, tyre model depth |

Common thread: **the look is 70% lighting + colour grade + surface texture, 20% prop density near the road, 10% post-processing.** Budget effort in that ratio.

---

## 2. Visual techniques (Three.js r180, WebGL2)

### 2.1 Procedural canvas PBR-ish textures — highest priority

Generate once at load on `<canvas>`, reuse everywhere. For each surface make **two** maps from the same drawing pass: `map` (sRGB) and `roughnessMap` (linear, no colour space) — optionally a cheap `bumpMap` reusing the roughness canvas (bump is far cheaper than normal-map generation and reads fine at speed). Rules:

- Colour maps: `texture.colorSpace = THREE.SRGBColorSpace`. Data maps (roughness/bump/AO): leave `NoColorSpace`. Getting this backwards is the #1 cause of washed-out or crunchy results in r152+.
- `wrapS/wrapT = RepeatWrapping`, power-of-two sizes: 512² for most, 1024² only for asphalt (fills the screen).
- `anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())` on road/ground textures (grazing angles); 4 is enough for facades. Anisotropy is nearly free on tile-based mobile GPUs and transforms road markings/texture at distance.
- Tile in **world units**: set repeat from metres (e.g. asphalt tile = 8 m × 8 m) so scale never drifts between road widths. Road ribbons need UVs along arc length — if `buildRibbon` doesn't emit distance-based UVs yet, adding them is prerequisite work.
- Break tiling: overlay a second, larger-scale noise multiply (vertex colours or a 256² noise texture at 60–100 m repeat via a second UV/`onBeforeCompile` is overkill — vertex-colour tinting on the ribbon every few metres is enough).

Texture set to build (all original, drawn with noise/speckle/rects):

| Texture | Size | Draw | Material settings |
|---|---|---|---|
| Asphalt | 1024² | Dark blue-grey base `#2e3238`, aggregate speckle (light/dark dots), faint patches, tar seams, subtle wheel-track darkening bands | roughness 0.94 map, bump 0.02 |
| Concrete / paving | 512² | Light warm grey, expansion-joint grid, stains | roughness 0.9 |
| Grass (campus lawn) | 512² | Two-green noise, mow stripes variant for grounds | roughness 1.0 |
| Dirt / gravel shoulder | 512² | Tan speckle, stones | roughness 1.0 |
| Facade atlas (extend existing) | 1024² | 2×2 variants: academic (existing), hostel (smaller windows + balconies), mess/canteen (ground-floor glazing), city tower (lit windows) | roughness 0.82; emissiveMap variant for dusk |
| Roof | 512² | Grey membrane, seams, stains, parapet shadow line | roughness 0.95 |
| Brick/stone boundary wall | 512² | Course lines + noise | roughness 0.9 |
| Court surfaces | 512² | Basketball/handball/tennis colours + line markings drawn in texture | roughness 0.85 |

Memory: ~8 textures ≤1024² ≈ 25 MB GPU with mips. Fine. KTX2/Basis would shrink download but canvas textures have **zero download** — keep canvas.

### 2.2 Tone mapping / exposure / colour

- Keep `outputColorSpace = SRGBColorSpace` (default since r152, set explicitly anyway) + `ACESFilmicToneMapping`. ACES desaturates highlights toward white and shifts saturated reds orange — acceptable and filmic for a driving game. If car paint colours must match the garage swatches exactly, trial `NeutralToneMapping` (Khronos, r162+) at exposure ~1.15; it preserves hue better but looks flatter. **Recommendation: stay ACES, exposure 1.05–1.15, and saturate albedo colours slightly to compensate.**
- Tune in this order: sun intensity → hemisphere/env intensity → exposure last. Current sun 2.9 + hemi 1.5 + env is plausibly hot; with textured (darker) asphalt the balance will change — re-tune after §2.1 lands, not before.
- `scene.environmentIntensity` (r163+) gives one global IBL dial instead of per-material `envMapIntensity`; set ~0.5–0.7 for exteriors so the sun does the modelling, keep car paint at envMapIntensity ~1.0–1.2 locally.

### 2.3 Sky, fog, atmosphere

- Current: gradient sky dome shader (top `#2e6fc4`, horizon `#f2cf9e`, sun glow) + linear `Fog` matched to horizon. That's the right architecture. Improvements, all cheap:
  - Add a **horizon haze band** and slight vertical warm-to-cool shift in the sky shader; add a proper sun disc (small, high intensity) so bloom (High) has something to catch.
  - Fog colour must equal horizon colour or distant terrain silhouettes against the sky. Keep them driven from one constant.
  - Fog range by preset already exists (950 / 1200 / 1400 m far). On Low, nearer fog also hides LOD pop — that's a feature.
  - Clouds: instanced icosahedron blobs already; flatten bottoms (scale y), tint undersides via vertex colour or hemisphere-friendly emissive, keep count ≤40. No volumetrics.
- **Time-of-day presets** (cheap, high perceived value): Late Afternoon (default), Midday (cooler, shorter shadows), Dusk (NFS-Heat-lite: orange horizon, emissive windows/signs/headlights matter, fog denser). Each preset = sun colour/intensity/angle + sky uniforms + fog + env intensity + emissive intensities. No new geometry.

### 2.4 Shadows

- One directional shadow is correct for this scope. Current 220 m box at 1024/2048 ⇒ ~21 cm / 11 cm texels — soft but stable. Options:
  - Tighten box to ~160 m on Medium (sharper, more pop at edge) — test visually; campus buildings are 15–22 m tall so 160 m still covers the street canyon.
  - Snap shadow camera to texel grid as it follows the car to kill shimmering (standard technique; small code).
  - `PCFSoftShadowMap` keep; `VSM` is blurrier but leaks and costs more — skip.
  - Only hero objects cast: car, buildings, trees near road, gate, lamps. Dashes, kerbs, signs' posts, flowers, bushes: `castShadow = false`. Audit this — shadow pass redraws every caster.
  - Low preset already disables shadows: compensate with blob/contact shadows (§2.6) so Low doesn't look broken.

### 2.5 Environment reflections

- Replace/augment `RoomEnvironment` with a **procedural sky env**: render the sky gradient (+ sun disc + ground colour) into a small scene and PMREM it, exactly as now but with sky colours. Paint/glass/water then reflect blue-above/warm-horizon instead of studio softboxes. Regenerate only when time-of-day preset changes (one-time ~ms cost).
- Water: current standard material roughness 0.08 + env is fine; add a scrolling normal-ish bump from a canvas noise texture for sparkle. No reflection pass.
- Car paint: `MeshPhysicalMaterial` clearcoat already; add `metalness 0.0–0.2` for solid colours (metalness 0.5 darkens non-metal paint under ACES), flake via roughnessMap noise at 256² for metallic colours. Defender: keep satin (roughness ~0.5, clearcoat 0) — contrast with glossy sports cars is good.

### 2.6 Fake AO / contact grounding (very cheap, very effective)

- Gradient dark decal planes (canvas radial gradient, multiply/transparent black) under: buildings (perimeter strip), parked cars, trees, gate, signs, bridge pillars. Instanced where repeated.
- Darken facade texture bottom row (dirt/splash zone) and add a shadow line under parapets/sunshades in the texture itself.
- Vertex-colour AO on terrain where it meets roads/buildings is already partially there via shoulder ribbons — extend with a darker "verge" ribbon.

### 2.7 Bloom / FXAA / post-processing — tradeoffs

Current: no composer, hardware MSAA via `antialias: true`. **This is the right default for iPhone.** Facts:

- Adding `EffectComposer` **disables canvas MSAA** (rendering goes to offscreen targets). You must then pay for FXAA/SMAA or a multisampled target (`WebGLRenderTarget({ samples: 4 })`, WebGL2) to get edges back.
- `UnrealBloomPass` = bright-pass + 5 mip blur levels ×2 + composite, half-float targets. Rough cost ~1–2 ms at 1080p on a mid GPU, more at iPhone native resolution; it is fill-rate/bandwidth bound, exactly what mobile GPUs lack. It also needs `OutputPass` last (tone mapping + sRGB happen there, not in the renderer) and HalfFloat targets or emissive >1 clips before bloom sees it.
- FXAA: one cheap pass, slight blur of fine detail (sign text, minimap-like detail in world). SMAA: crisper, ~3 passes. MSAA target: best quality, bandwidth cost, WebGL2-only (fine here).

**Recommendation:**
- **Low/Medium (and all touch devices by default): no composer.** MSAA + emissive materials + sprite glows (additive radial-gradient sprites on headlights, lamps, nitro) fake bloom at ~zero cost.
- **High (desktop): optional composer** — `RenderPass → UnrealBloomPass(strength 0.25–0.4, radius 0.6, threshold 0.85) → OutputPass`, multisampled HalfFloat target `samples: 4`, composer pixel ratio = renderer pixel ratio capped 1.5. Threshold high so only sun disc, headlights, nitro, signs bloom — not white buildings.
- Never stack MSAA + FXAA. If composer ships, test sign-text legibility; if FXAA blur hurts, use MSAA target instead of FXAA.
- Skip SSAO (2–4 ms, noisy at this scale), DOF, motion blur (speed lines + FOV kick already sell speed), chromatic aberration (one cheap shader pass if wanted at nitro only — optional garnish, P3).

### 2.8 Instancing, merging, LOD, culling

Budgets to aim for (visible, per frame): **≤150 draw calls on iPhone, ≤300 laptop; ≤350k triangles mobile.** Draw calls, not triangles, are the usual WebGL ceiling.

- Already instanced: vegetation, clouds, dashes, parked cars, walls, lamps, rails, skids. Extend to: campus trim (fins, sunshades, parapets, tanks, sign posts, columns), kerb segments, fence posts, court props, city windows are texture-only (good).
- **Merge static campus geometry by material** (`BufferGeometryUtils.mergeGeometries`): e.g. all cream trim boxes → 1 mesh, all roof boxes → 1, all dark-glass entrances → 1. Sign faces stay individual (unique textures) but share one atlas eventually. This is the biggest single perf win available (§0.4).
- `BatchedMesh` (r156+) suits many different geometries sharing one material with per-instance culling — candidate for building volumes with per-instance colour. Evaluate after simple merging; merging is simpler and static.
- LOD: use distance tiers by **zone**, not per-object `THREE.LOD` everywhere (LOD objects still cost CPU checks): 
  - Near (<250 m): full detail.
  - Mid (250–700 m): buildings as textured boxes only (hide fins/signs/tanks), trees as single instanced canopy.
  - Far (>700 m / beyond fog): skyline silhouettes only — city towers, mountains, temple/gate markers.
  Implement as group visibility toggles checked every ~0.25 s against car position (campus / city / highway zones), not per frame.
- Frustum culling is automatic per mesh — another reason to merge by zone chunks (e.g. campus in 4 quadrants) rather than one giant merged mesh that never culls, or 1,000 tiny meshes. Quadrant chunks ≈ sweet spot.
- Terrain: 500×500 segments = 500k triangles for the whole 4 km² — that's a lot for mobile even if mostly off-screen (it's one mesh, never culled). Reduce to ~256×256 (≈131k tris, 15.6 m cells) with detail from texture, or chunk terrain 4×4 with per-chunk culling. Campus area is flat — it doesn't need dense vertices. **Check this first when profiling.**
- `renderer.info.render.calls/triangles` — add a hidden debug overlay (key toggle) before optimising anything. Measure, then cut.

### 2.9 Roads, buildings, vegetation, vehicles, HUD

**Roads.** Texture (§2.1) + world-scale UVs; edge lines and centre dashes already exist as geometry — keep dashes instanced, but bake edge lines into a road-edge texture strip to save ribbon geometry. Add: darker wheel tracks (in texture), patch/repair rectangles (texture variants), manhole/drain decals near campus (instanced planes), zebra crossings + stop lines at gate and main junctions (canvas decal), speed-breaker humps on campus roads (instanced low boxes with yellow/black stripe texture — very GLA, very readable), kerb + footpath with paving texture on campus streets (footpaths exist; texture them), junction aprons (flat polygon fans where ribbons cross, to hide overlap seams — current known limitation).

**Buildings.** Keep courtyard-wing massing (matches satellite). Per-type facade variants (§2.1), roof texture + parapet, ground-floor band (darker, entrance glazing), sign board (existing), rooftop clutter instanced (tanks, AC units, stair towers — partially there). Colour discipline: ivory/cream academic, slightly warmer hostel, accent only on mess/canteen awnings + temple. One hero building (Main Academic Block) gets the detail budget; the other 49 share the kit.

**Vegetation.** Instanced trees exist; improve canopy shape (2–3 merged icosahedron blobs per tree in one geometry, vertex-colour variation, instance colour tint), alpha-tested leaf-card texture is an alternative but alphaTest overdraw hurts mobile — solid low-poly canopy + good colour beats cards here. Add: hedge rows along campus roads (instanced rounded boxes, dark green), lawn mow stripes on grounds, flower beds near gate/plaza only, palm rows on Delhi Road approach (already some palms in campus), farmland patchwork outside campus (§5) instead of more trees.

**Vehicles.** Paint/glass as §2.5; add tyre sidewall texture (canvas: tread + ring), rim spoke geometry or texture, brake-light emissive flare (exists), headlight glow sprites + fake light pool decal on road at dusk, number plate (canvas, original text), dirt gradient on lower body via vertex colours. Parked cars: instance colour variety exists; add 2–3 body variants (hatch/sedan/SUV silhouettes) as separate InstancedMeshes.

**HUD (from reference screenshot + CarX/Forza convention).**
- Circular minimap top-left, rotating heading-up option (current is north-up square, 320 m view) with route line, GLA marker, landmark dots; north indicator on rim.
- Circular/arc speedometer bottom-right: big digital km/h centre, RPM arc, gear, nitro arc in accent colour. On touch devices keep clear of gas/brake buttons (reference puts speedo top-right on mobile — adopt that under 820 px).
- Centre: drift/skill popups only, animated, never persistent panels. Top-centre: route name + distance-to-GLA pill. Everything else (time/distance/top speed) → pause screen or small top-right stack, toggleable.
- Style: dark glass, 1px light border, backdrop blur (already used — note `backdrop-filter` over a WebGL canvas can cost on iPhone; keep blur radius small or replace with translucent fill on touch), one accent (gold `#ffd166` already in minimap), tabular numerals, safe-area insets.

---

## 3. GLA campus inventory

### 3.1 Sources used

| Source | What it shows | Reliability |
|---|---|---|
| `Screenshot_2026-12-24_135644.png` | Satellite, whole campus + surroundings, north up. NH highway diagonal on west, campus east of it, farmland patchwork all around, blue-roof shed north-central, courtyard blocks, cricket oval east, W-shaped hostel wings SE-central, dense tree belt south | Shape/relative position: high. No labels |
| `Screenshot_2026-12-24_140017.png` | Satellite + measure path (total 6.13 km — a drawn path, **not** campus size). Labels: GLA University Main Gate on highway; 220 KV UPPTCL Vrindavan and Ekta Cricket Academy to the east/SE — **outside** campus, do not model as GLA | Gate/highway relation: high |
| `Screenshot_2026-12-24_140208.png` | Street-map crop, central campus: Yamuna Hostel NW, GLA ITM, C Block Mess, Mess E & F Block, D Block, E Block, GLA Rd, GLNA Rd, G Block Rd, Wings Path, Staff Residence 1/2, Bank of Baroda (Ajhai Khurd) east, Gla Helipad south edge | Road names/topology: high |
| `Screenshot_2026-12-25_095821.png` | Mappls 3D view, west/central: Agra Delhi Road (Old NH-2), Institute of Engg & Technology, Mechanical Block, Institute of Business Management, Lawn Tennis Court, GLA University Polytechnic, Ajay Hostel, Dev Hostel, Layi Girls Hostel, Sisodia Hostel, Shri Govind Hostel & Mess, Hanuman Ji Ka Mandir (NW, off/highway side) | Labels: medium (some are off-campus/private hostels west of gate); massing stylised |
| `Screenshot_2026-12-25_100516.jpg` | Labelled satellite (gla-map style), full campus — richest label set, see §3.3 | Label positions: medium-high |
| `Screenshot_2026-12-25_100557.png` | Same labels on 2D street map (© OpenStreetMap contributors) | Road topology: high |
| `d83270b2542c47fdea6f23dcae30629c.jpg` | **Not campus** — racing-game reference: red car, cable-stayed bridge, circular minimap top-left, circular speedo top-right (121 km/h), touch buttons | HUD/art reference only |
| `data/gla-campus.js` | Existing OSM-based data (below) | See confidence flags |
| https://gla-map.vercel.app/ | Fetch attempted 2026-12-25: page returned no extractable text (JS app). **Not** scraped; screenshots above appear to be from it and were used instead | — |
| Mappls link | No URL was supplied in the task/conversation excerpt; only the Mappls screenshot above. No tile scraping attempted | — |

### 3.2 Coordinate frame (existing data — keep it)

Origin = Main Gate approx. **27.605135, 77.592406**; local metres, +x east, +z south, north = −z; game world gate at (920, 30), spawn on Delhi Road west of gate facing east. Road bounding box in local metres: x −185…898, z −400…457 (≈1.08 km × 0.86 km of mapped network; campus core ≈ 900 m E–W). 1 unit = 1 m — keep true scale; it makes speed, building heights and road widths honest.

### 3.3 Landmarks by zone (local metres from Main Gate; x east, z south)

Confidence: **OSM** = footprint/levels from OpenStreetMap way · **REF** = placed from labelled screenshots relative to OSM anchors (position/dimensions estimated).

**West / gate zone (x −100…200)**
- Main Gate (0,0) on Agra–Delhi Road; ITM Canteen (40,8) OSM; Nation First / Laxmi Nagar (58,−38) REF; Academic Block 2 (38,−111) OSM 6f; Academic Block 1 (78,−59) OSM 4f; GLA ITM (150,−92) REF; KC Ground (168,−155) OSM+REF; Ninad Ground (211,−33) OSM+REF; Yamuna Hostel (−72,−238) REF (NW, highway side); BK Hostel (148,238) REF + Bus Parking (192,272) SW.

**North-central academic belt (x 200…550, z −200…0)**
- GLAIPS & IPR (215,−78) REF; AB-3 Mechanical (247,−112) OSM; Pharmaceutical & Research (262,−68) REF; Academic Block 7 (309,−152) OSM; AB-8 (330,−134) OSM; Mechanical Workshop (300,−178) REF — satellite shows the big **blue-roof shed** here, a strong landmark: model the blue roof; D Block (348,−86) REF; C Block Mess (392,−152) REF; CV Ramayan Boys Hostel (436,−128) REF; E & F Block Mess (505,−138) REF; F Block Hostel (532,−102) REF; A Block (378,−38), B Block (414,−68), E Block (462,−98) REF; AB-4 (303,−42), AB-5 (319,−12) OSM.

**Centre (x 300…600, z 0…180)**
- AB-6 (336,33) OSM; Basketball Court (392,58) REF; Central Library (405,8) REF; GLA Mini Canteen (458,28) REF; Institute of Business Management (478,−18) REF; Lawn Tennis Court (562,−38) REF; GD Subway (467,65) OSM (long low block 77×9 m); Children Ground (432,178) REF; Guest House (536,132), Staff Residence 1 (562,108), Staff Residence 2 (594,80) REF; Girls Hostel (541,180) OSM footprint.

**South academic (x 280…480, z 190…380)**
- AB-10 (349,204), AB-11 CSED (324,223), AB-9 (296,243) OSM — the Polytechnic cluster; GLA University Polytechnic (368,262) REF; Functional Material Lab (332,292) REF; Football Ground (472,258) REF; GLA Helipad (520,330) REF; AB-12 (434,370) OSM (largest footprint, 98×50 m).

**East / hostel + sports (x 580…900)**
- Cricket Ground (655,−18, r≈92×62 m) REF — the oval in satellite, east of centre; Handball Court (762,28) REF; Hindu Temple (758,−72) REF; G & H Block Mess (748,−118) REF; G Block (888,−118) REF; G Block Boys Hostel (838,18) REF + G Block Roundabout (labelled in screenshots, ~east end of G Block Rd); Boys Wings Hostels A/B/C (622,112 / 682,152 / 732,104) REF — the W/Z-shaped wings in satellite; Wing's Mess (648,82) REF; Godavari Hostel (592,258) REF; I&J Block Hostel (802,118), BI Block Hostel (792,196), I&J Mess (796,182) REF.

**Counts:** 50 buildings = 26 academic, 12 hostel, 5 mess, 3 canteen, 3 residence, 1 temple. Heights 4–22 m (mostly 15–19 m, 5–6 floors). 9 green areas, 4 car parks (Bus, Main Gate, Academic Block, G Block).

### 3.4 Labels in screenshots but **not** in data (gaps / decisions needed)

- **EC and EN Block** (top edge, 100516/100557) — north of AB-7/8; not in data.
- **Ajay Hostel, Dev Hostel, Layi Girls Hostel, Sisodia Hostel, Shri Govind Hostel & Mess, Hanuman Ji Ka Mandir** (Mappls) — mostly west/NW of gate, likely private/off-campus; add only as highway-side dressing if wanted, labelled as such.
- **Bank of Baroda, Ajhai Khurd branch** — east edge on G Block Rd; small landmark, easy add.
- **G Block Roundabout Landmark** — labelled; roundabout geometry should be explicit (see §4).
- **I&J Mess / BI Block** spelling varies between screenshots (BI / BII / El Block) — data uses BI Block Hostel; keep one spelling everywhere.
- Satellite-only features: blue-roof workshop shed (north-central), solar-panel-like arrays on some hostel roofs (east), boundary wall line, internal courtyards with green centres, dense tree belt along south boundary, farmland + village clusters west of highway.

### 3.5 Verified vs. estimated — be explicit in-game and in README

| Verified (OSM-derived) | Estimated (reference screenshots / judgement) |
|---|---|
| 53 of 58 road segments (geometry), incl. GLA Rd, GLNA Rd, G Block Rd, Wings Path alignments | 5 road segments (Main Gate Link, and reference versions of G Block Rd / Wings Path / GLNA Rd / Cricket Ground Road) |
| 15 building footprints: AB-1,2,3,4,5,6,7,8,9,10,11,12, GD Subway, ITM Canteen, Girls Hostel (way IDs in data) | Other 35 buildings: position, footprint, rotation |
| AB-1 (4 levels) and AB-2 (6 levels) heights from `building:levels` | All other heights/floors (uniform 18 m / 5f assumption is visibly repetitive — vary by type) |
| KC + Ninad ground polygons (OSM+reference) | Cricket/football/court sizes, helipad, parking layout, boundary wall, gate design, Main Academic Block hero model |
| Main Gate reference coordinate, road names | Everything outside campus: Delhi Road connector, highway ring, coast, bridge, Velocity City (game fiction) |

This is a recognisable recreation, not a survey. Keep that sentence in the README and credits; it protects the project and sets player expectations.

---

## 4. Road network plan

**Hierarchy (widths = full asphalt; data halfWidths in brackets):**

| Tier | Roads | Width | Markings / dressing |
|---|---|---|---|
| Highway | Agra–Delhi Road (NH-19) [9 m half], Delhi Road, Coastal Highway | 16–18 m | Median, edge lines, dashes, lamps, guardrail, signs (Mathura/Delhi/GLA), palms |
| Campus spine | Main Gate Link → central east–west axis → G Block Rd [4.2–4.5] | 8.4–9 m | Centre dashes, footpaths both sides, lamps, hedges, speed breakers, zebra at gate |
| Campus streets | GLA Rd, GLNA Rd, North/Campus/East/South Campus Rds [3.6 typical] | 7.2 m | Edge lines only, one footpath, parked cars, trees |
| Lanes/paths | Wings Path [3.2], I&J lanes, mess lanes | 6–6.4 m | No centre line, narrower, bollards/planters; drivable but slow |

**Topology to preserve (from OSM + screenshots):** highway runs NW–SE west of campus; Main Gate Link heads NE into campus; GLA Rd loops the west academic blocks (AB-1/2, ITM, KC/Ninad); north road serves AB-7/8/3 → C Mess → CV Ramayan → E&F Mess; central axis passes AB-4/5/6, Library, Mini Canteen, then splits: north-east to Cricket Ground/Temple/G Block, south-east via Wings Path to Boys Wings/BI/I&J; GLNA Rd is the southern diagonal (AB-6 → GD Subway → Staff Residences → south to Polytechnic/AB-9/10/11, BK Hostel, Bus Parking); G Block Rd east end terminates in the **G Block roundabout** — model it as a real roundabout (annulus ribbon + centre island + temple/mess sightlines), it's a natural turning landmark.

**Fixes that matter more than new roads:**
1. Junction aprons + corner kerb radii where ribbons overlap (known limitation) — flat fans with asphalt texture, zebra/stop lines on spine junctions.
2. Campus roads are currently the same 11 m ribbon system as highways in places — enforce tier widths above so campus feels like a campus and highway feels fast. Speed should come from width + dressing, not just physics.
3. Reset/spawn points on spine + each zone (gate, library, cricket, G Block, polytechnic) for the R key and future checkpoints.
4. Minimap route line to a selected landmark (tap label → gold route polyline from road graph). The graph already exists implicitly in samples; a simple Dijkstra over segment endpoints is enough. High gameplay value, moderate code.
5. Keep off-road driving possible but slow (exists); add grass/dirt rumble via camera shake + dust, not walls, except boundary wall + building colliders.

---

## 5. Terrain & environment design

- **Campus = flat, manicured, built.** Flatten terrain inside campus bounds (already effectively), lawn texture + mow stripes on grounds, paved plazas at gate/library/canteens, hedge/tree rows. Cricket oval: striped outfield, pitch strip, sight screens, small pavilion — instantly recognisable from the satellite.
- **Immediately outside = Braj farmland, not generic hills.** Patchwork fields (large flat quads, 4–6 crop colours: green, mustard yellow, wheat tan, fallow brown, ploughed dark), field bund lines, scattered village house clusters west of highway, tree lines along field edges and the south campus boundary, electricity pylons marching east (the 220 KV line in the measure screenshot is real context). This is cheap (flat coloured geometry + instanced houses/trees) and will read as "Mathura" far more than mountains near campus.
- **Far world = game fiction, keep it but push it out.** Mountains/lakes/coast/city/bridge stay as the playground beyond ~1.5 km, fog-softened. Ensure the Delhi Road drive transitions farmland → gate → campus without the fantasy elements visible from inside campus (fog + tree belt + boundary wall do this).
- **Water:** lakes only (existing). Add a small campus pond/fountain plaza (exists in campus code) with animated bump; no river needed.
- **Sky life:** birds (instanced V sprites, cheap), drifting clouds (exist), heat-haze is a shader too far — skip. Dust motes/pollen near ground at dusk: one Points system, optional.

---

## 6. Graphics & lighting direction

**One sentence:** warm late-afternoon sun over ivory campus + deep green lawns + gold accent UI; saturated but not neon; the car is the most saturated object on screen.

| Element | Direction |
|---|---|
| Sun | Warm `#ffdfae`, low-ish west/northwest (existing `SUN_DIR`), long shadows across roads; intensity ~2.6–3.0 re-tuned after textures |
| Sky | Top `#2e6fc4` → horizon `#f2cf9e`; fog = horizon colour; sun disc + glow |
| Hemisphere/env | Sky blue / warm-green ground bounce; envIntensity 0.5–0.7; sky-derived PMREM (§2.5) |
| Palette | Ivory `#e9e2d5` buildings, dark glass `#31566c`, lawn `#4f7d3a–#6e9a45`, asphalt `#2e3238`, accent gold `#ffd166`, awning red, temple gold, blue workshop roof as landmark pop |
| Exposure | ACES, 1.05–1.15; whites should sit just below clip, glass should stay dark |
| Dusk preset | Sun orange/low, sky indigo-orange, emissive windows/signs/lamps up, headlight pools on, fog nearer — NFS Heat flavour without a night rebuild |
| UI | Dark glass + gold accent + white tabular numerals; no gradients-for-decoration |

Avoid: pure-white buildings (clip under ACES), pure-black shadows (hemisphere fill), grey fog against warm horizon, saturated green terrain everywhere (vary with farmland/lawn/dirt).

---

## 7. Performance strategy

**Budgets (measure with `renderer.info` + FPS overlay before/after each change):**

| Metric | iPhone 14 / Low–Medium | Mid laptop / High |
|---|---|---|
| Frame rate | 60 target, ≥30 floor, no thermal collapse after 10 min | 60 |
| Pixel ratio cap | 1.0 Low / 1.25 Medium (existing) | 1.75 max, composer 1.5 |
| Draw calls (visible) | ≤150 | ≤300 |
| Triangles (visible) | ≤350k | ≤1M |
| Shadow map | 0 Low / 1024 Medium | 2048 |
| Post | none (MSAA only) | optional bloom composer |
| Texture memory | ≤64 MB | ≤128 MB |

**Rules:**
1. Dynamic resolution: if frame time >20 ms sustained 2 s, step pixel ratio down 0.15 (floor 0.75); recover slowly. This one system saves more iPhone sessions than any preset.
2. Auto-preset on first run: touch + small screen → Medium; `hardwareConcurrency`/memory hints are weak signals — prefer a 1-second benchmark scene or just default Medium and let dynamic resolution adapt.
3. Merge/instance before adding detail (§2.8); every new prop type must answer "which InstancedMesh does this join?"
4. No per-frame allocations in the loop (reuse vectors/matrices); minimap redraw at 15–20 Hz, not 60; water/cloud updates throttled (water already 24 Hz).
5. `backdrop-filter` blur over canvas: cap radius, disable on Low/touch if profiling shows compositor cost.
6. Test on the actual iPhone 14 in Safari (not just desktop Chrome device emulation) — tile GPU + thermal behaviour differ. Test 10-minute soak, not 30-second bursts.
7. Keep total download small: procedural everything already achieves this; Three.js CDN + code only. Don't add HDRIs/model files.

---

## 8. Prioritised implementation checklist (visual impact ÷ perf cost)

### P0 — do first (days, transformative, ~zero perf cost)
- [ ] Procedural texture set (§2.1): asphalt, concrete, grass, dirt, roof, wall, court; world-scale road UVs; anisotropy 8 on ground.
- [ ] Contact-shadow decals + facade dirt band (§2.6).
- [ ] Sky-derived PMREM env; `environmentIntensity` tuning; re-tune sun/hemi/exposure after textures.
- [ ] Shadow audit: casters only where visible; texel-snapped shadow follow.
- [ ] Debug overlay: FPS, draw calls, triangles, pixel ratio (toggle key, hidden by default).
- [ ] HUD circular minimap + arc speedo; centre drift popups; mobile layout per reference (§2.9).

### P1 — next (big wins, moderate code)
- [ ] Merge campus trim by material / quadrant chunks; instance fins, sunshades, tanks, columns, speed breakers, manholes, zebra decals (§2.8). Target: campus draw calls −60%+.
- [ ] Terrain resolution/chunking fix if profiling confirms cost (§2.8).
- [ ] Road tier widths + junction aprons + G Block roundabout + campus footpath/kerb textures (§4).
- [ ] Facade atlas variants per building type; roof texture; blue-roof Mechanical Workshop; cricket oval dressing (pitch, stripes, sight screens).
- [ ] Farmland patchwork + village clusters + pylon line outside campus (§5).
- [ ] Dynamic resolution + auto-preset (§7).
- [ ] Time-of-day presets: Afternoon / Midday / Dusk (§2.3, §6) incl. emissive windows at dusk.
- [ ] Car detail pass: tyre texture, plate, glow sprites, paint metalness fix (§2.5, §2.9); parked-car variants.

### P2 — polish (after P0/P1 measured)
- [ ] Optional High-only bloom composer with MSAA HalfFloat target (§2.7); sprite-glow fallback elsewhere.
- [ ] Minimap tap-to-route (Dijkstra over road graph) + landmark search list mirroring gla-map categories (Academic Blocks / Hostels / Gates).
- [ ] Zone LOD visibility tiers (§2.8); hedge rows, flower beds at gate/plaza, birds, dust.
- [ ] Missing labels decision: EC/EN Block, Bank of Baroda, off-campus hostels as dressing (§3.4); vary estimated building heights by type.
- [ ] Audio: engine loop pitch by RPM, wind, drift scrub, UI clicks (WebAudio, procedural/oscillator or small samples) — not visual, but the largest remaining immersion gap after graphics.

### P3 — later / only if perf headroom proven
- [ ] Light traffic: instanced cars on highway + spine, simple lane following, no AI claims.
- [ ] Checkpoints / time trial / drift zones using existing road graph + landmarks.
- [ ] Photo mode (pause, orbit, FOV, hide HUD) — cheap, shareable.
- [ ] Weather: overcast preset (grey sky, soft shadows off, wet-look asphalt roughness down). Rain particles only on High.

**Acceptance test for each item:** before/after screenshot from same spawn (Delhi Road → gate, library junction, cricket ground, G Block roundabout), FPS + draw calls on iPhone 14 and laptop, `npm test` + build pass. No item ships on "looks better on my monitor" alone.

---

## 9. Honest limits

- This will not match Forza/CarX asset density, traffic, or lighting simulation. The win condition is **recognisable GLA + clean saturated light + smooth 60 fps in a browser tab**, which none of the reference games offer for this campus.
- 35 of 50 buildings and all heights except AB-1/2 are estimates; the Main Academic Block hero model is an artistic interpretation. Anyone who studies at GLA will spot differences — labels, relative positions and road topology are the recognition anchors, so protect those over facade detail.
- iPhone Safari WebGL2 memory/thermal limits are real: half-float composer + 2048 shadows + pixel ratio 2 will throttle. Presets + dynamic resolution are not optional extras.
- No copyrighted assets means cars stay generic (Defender-style utility build and original sports silhouettes, no badges), no real logos/signage artwork beyond text labels, no map/satellite tiles in-game.

---

## Sources

- Repo: `README.md`, `src/main.js`, `src/world.js`, `src/campus.js`, `src/car.js`, `src/hud.js`, `src/settings.js`, `src/config.js`, `data/gla-campus.js` (Three.js 0.180.0).
- Reference screenshots listed in §3.1 (owner-supplied, `~/workspace/user/media_library/image/`).
- Three.js colour/tone mapping: https://threejsresources.com/guides/color-management · https://www.akshaypachouri.com/blog/fix-threejs-washed-out-colors/
- PMREM RoomEnvironment + ACES setup: https://metaworldos.com/en/blog/tank-battle-post-processing-stack-bloom-fxaa-pmrem · https://www.agskills.dev/majidmanzarpour/threejs-game-skills/threejs-aaa-graphics-builder?file=references%2Fshader-cookbook.md
- Bloom/FXAA/MSAA costs: https://www.masterallarts.com/learn/threejs-from-zero/07-post-processing/ · https://docs.nodetool.ai/research/threejs-game-performance.html · https://www.mysimulator.uk/content/tutorials/post-processing-threejs.html
- Instancing/LOD/draw-call budgets: https://www.masterallarts.com/learn/threejs-from-zero/09-performance-instancing-lod/ · https://docs.mint.gg/guides/webgpu-and-threejs-instancedmesh-batchedmesh-and-lod-performance-guide
- GLA campus context (110 acres, sports/hostel scale): https://www.shiksha.com/university/gla-university-mathura-36995/infrastructure
- CarX Street context: https://wreckedmagazine.com/blogs/news/carx-street-brings-open-world-fun-and-in-depth-customization-to-enthusiasts
- https://gla-map.vercel.app/ — fetch attempted, no extractable text (JS app); not scraped.

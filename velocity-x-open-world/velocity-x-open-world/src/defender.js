import * as THREE from 'three';

/**
 * Procedural TRAILMASTER 110 off-road utility vehicle (original design).
 *
 * Local axes: +Y up, +Z forward, +X vehicle-right.
 * Units: metres. Root origin: ground plane, midway between the two axles.
 * This is a named, rig-friendly visual hierarchy for the game's existing
 * arcade vehicle controller; it does not add a separate rigid-body solver.
 */
export const DEFENDER_SPEC = Object.freeze({
  length: 4.60,
  width: 1.85,
  height: 2.05,
  bodyHeight: 1.92,
  wheelbase: 2.79,
  track: 1.56,
  wheelRadius: 0.41,
  wheelWidth: 0.26,
  groundClearance: 0.25,
  mass: 2150,
  suspensionTravel: 0.22,
  origin: 'Ground plane at the midpoint between the front and rear axle centres; +Z forward.'
});

export function buildDefender(colorHex = 0x6e7478) {
  const root = new THREE.Group();
  root.name = 'Defender_110_Root';

  const tilt = new THREE.Group();
  tilt.name = 'Suspension_Tilt';
  root.add(tilt);

  const chassis = new THREE.Group();
  chassis.name = 'Chassis_Mesh';
  tilt.add(chassis);

  const paint = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    metalness: 0.12,
    roughness: 0.42,
    clearcoat: 0.55,
    clearcoatRoughness: 0.22,
    envMapIntensity: 1.25
  });
  const paintDark = new THREE.MeshStandardMaterial({
    color: 0x565b60,
    metalness: 0.18,
    roughness: 0.5
  });
  const steel = new THREE.MeshStandardMaterial({
    color: 0x292d31,
    metalness: 0.58,
    roughness: 0.68
  });
  const trim = new THREE.MeshStandardMaterial({
    color: 0x171a1d,
    metalness: 0.12,
    roughness: 0.82
  });
  const rubber = new THREE.MeshStandardMaterial({
    color: 0x111315,
    metalness: 0.02,
    roughness: 0.92
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x18232b,
    metalness: 0.12,
    roughness: 0.08,
    transmission: 0.08,
    transparent: true,
    opacity: 0.94,
    clearcoat: 0.8,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.6
  });
  const chrome = new THREE.MeshStandardMaterial({
    color: 0xaeb6bb,
    metalness: 0.72,
    roughness: 0.31
  });
  const headlampMat = new THREE.MeshStandardMaterial({
    color: 0xe9f3ff,
    emissive: 0x91bde8,
    emissiveIntensity: 0.75,
    roughness: 0.22
  });
  const roofLampMat = new THREE.MeshStandardMaterial({
    color: 0xf5f5e8,
    emissive: 0xd8e7c6,
    emissiveIntensity: 1.05,
    roughness: 0.18
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0x7a171b,
    emissive: 0x4b0508,
    emissiveIntensity: 0.55,
    roughness: 0.3
  });
  const reverseMat = new THREE.MeshStandardMaterial({
    color: 0xe8edf0,
    emissive: 0x48515a,
    emissiveIntensity: 0.45,
    roughness: 0.25
  });
  const rubberGlass = glass;

  function addMesh(parent, name, geometry, material, position, rotation) {
    const object = new THREE.Mesh(geometry, material);
    object.name = name;
    if (position) object.position.set(position[0], position[1], position[2]);
    if (rotation) object.rotation.set(rotation[0], rotation[1], rotation[2]);
    object.castShadow = true;
    object.receiveShadow = true;
    parent.add(object);
    return object;
  }

  function box(parent, name, material, size, position, rotation = [0, 0, 0]) {
    return addMesh(parent, name, new THREE.BoxGeometry(size[0], size[1], size[2]), material, position, rotation);
  }

  function cylinder(parent, name, material, radius, depth, position, axis = 'x', segments = 24) {
    const geometry = new THREE.CylinderGeometry(radius, radius, depth, segments);
    if (axis === 'x') geometry.rotateZ(Math.PI / 2);
    else if (axis === 'z') geometry.rotateX(Math.PI / 2);
    return addMesh(parent, name, geometry, material, position);
  }

  function bar(parent, name, material, start, end, radius = 0.025, segments = 10) {
    const a = new THREE.Vector3(...start);
    const b = new THREE.Vector3(...end);
    const direction = new THREE.Vector3().subVectors(b, a);
    const length = direction.length();
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, segments), material);
    mesh.name = name;
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function discGroup(parent, name, x, y, z, radius, depth, material, axis = 'z') {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(x, y, z);
    parent.add(group);
    cylinder(group, name + '_Housing', material, radius, depth, [0, 0, 0], axis);
    return group;
  }

  // Ladder frame chassis and underbody. The visible body starts above the
  // grounded origin; the wheel contact points remain at y = 0.
  box(chassis, 'Frame_Rail_Left', steel, [0.13, 0.22, 4.08], [-0.66, 0.40, -0.02]);
  box(chassis, 'Frame_Rail_Right', steel, [0.13, 0.22, 4.08], [0.66, 0.40, -0.02]);
  for (const z of [-1.72, -0.68, 0.55, 1.72]) {
    box(chassis, 'Frame_Crossmember', steel, [1.38, 0.13, 0.12], [0, 0.39, z]);
  }
  box(chassis, 'Floor_Pan', paintDark, [1.54, 0.14, 3.86], [0, 0.51, -0.02]);
  box(chassis, 'Underbody_Guard', steel, [1.55, 0.08, 1.02], [0, 0.30, 1.42]);

  // Lower body and separate sill sections leave the wheel openings clear.
  box(chassis, 'Body_Lower_Front', paint, [1.80, 0.31, 0.36], [0, 0.49, 1.94]);
  box(chassis, 'Body_Lower_Rear', paint, [1.80, 0.31, 0.34], [0, 0.49, -2.00]);
  box(chassis, 'Sill_Left', paintDark, [0.12, 0.30, 1.72], [-0.91, 0.48, 0]);
  box(chassis, 'Sill_Right', paintDark, [0.12, 0.30, 1.72], [0.91, 0.48, 0]);
  box(chassis, 'Front_Wing_Top', paint, [1.82, 0.13, 0.48], [0, 0.99, 1.72]);
  box(chassis, 'Rear_Quarter_Top', paint, [1.80, 0.13, 0.42], [0, 0.99, -1.93]);

  // Continuous side panels with curved wheel-arch cut-outs.
  const sideShape = new THREE.Shape();
  sideShape.moveTo(-2.16, 0.58);
  sideShape.lineTo(-1.94, 0.58);
  sideShape.bezierCurveTo(-1.84, 0.80, -1.77, 0.96, -1.395, 0.98);
  sideShape.bezierCurveTo(-1.02, 0.96, -0.94, 0.80, -0.84, 0.58);
  sideShape.lineTo(0.84, 0.58);
  sideShape.bezierCurveTo(0.94, 0.80, 1.02, 0.96, 1.395, 0.98);
  sideShape.bezierCurveTo(1.77, 0.96, 1.84, 0.80, 1.94, 0.58);
  sideShape.lineTo(2.10, 0.58);
  sideShape.lineTo(2.10, 1.10);
  sideShape.lineTo(-2.16, 1.10);
  sideShape.closePath();

  for (const side of [-1, 1]) {
    const sideGeometry = new THREE.ExtrudeGeometry(sideShape, {
      depth: 0.075,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 1
    });
    sideGeometry.rotateY(side > 0 ? -Math.PI / 2 : Math.PI / 2);
    addMesh(chassis, side < 0 ? 'Body_Side_Left' : 'Body_Side_Right',
      sideGeometry, paint, [side * 0.91, 0, 0]);

    // Charcoal arch lips and discreet wheel-well liners.
    for (const wheelZ of [-1.395, 1.395]) {
      const points = [];
      for (let i = 0; i <= 24; i++) {
        const a = Math.PI - (Math.PI * i / 24);
        points.push(new THREE.Vector3(
          side * 0.955,
          0.41 + 0.515 * Math.sin(a),
          wheelZ + 0.515 * Math.cos(a)
        ));
      }
      const curve = new THREE.CatmullRomCurve3(points);
      addMesh(chassis, 'Wheel_Arch_Flare',
        new THREE.TubeGeometry(curve, 32, 0.035, 8, false), trim);
      box(chassis, 'Wheel_Well_Liner', trim, [0.025, 0.52, 0.92], [side * 0.855, 0.63, wheelZ]);
    }

    // Five pillars and three side panes make the upright Defender greenhouse.
    const pillarZ = [-2.00, -1.06, -0.13, 0.60];
    for (let i = 0; i < pillarZ.length; i++) {
      box(chassis, 'Cabin_Pillar_' + (side < 0 ? 'L' : 'R') + '_' + i,
        paintDark, [0.075, 0.73, 0.075], [side * 0.855, 1.48, pillarZ[i]]);
    }
    box(chassis, 'Window_Sill_' + side, paint, [0.065, 0.09, 2.67], [side * 0.86, 1.13, -0.69]);
    box(chassis, 'Window_Header_' + side, paint, [0.065, 0.085, 2.72], [side * 0.855, 1.82, -0.68]);

    const panes = [
      { z: -1.53, length: 0.76, name: 'Cargo' },
      { z: -0.60, length: 0.78, name: 'RearDoor' },
      { z: 0.32, length: 0.58, name: 'FrontDoor' }
    ];
    for (const pane of panes) {
      box(chassis, 'Side_Glass_' + pane.name + '_' + side,
        rubberGlass, [0.018, 0.49, pane.length], [side * 0.895, 1.49, pane.z]);
      box(chassis, 'Window_Lower_Rail_' + side + '_' + pane.name,
        paintDark, [0.035, 0.035, pane.length + 0.02], [side * 0.91, 1.23, pane.z]);
    }

    // Door seams, hinges and handles are kept as separately named parts.
    const frontDoor = new THREE.Group();
    frontDoor.name = side < 0 ? 'Door_FL' : 'Door_FR';
    frontDoor.position.set(side * 0.925, 0.82, 0.47);
    chassis.add(frontDoor);
    box(frontDoor, 'Door_Skin', paint, [0.035, 0.40, 0.89], [0, 0, -0.51]);
    box(frontDoor, 'Door_Seam', steel, [0.012, 0.73, 0.016], [side * 0.025, 0.37, -0.98]);
    box(frontDoor, 'Door_Handle', steel, [0.025, 0.045, 0.17], [side * 0.025, 0.40, -0.18]);
    for (const z of [-0.82, -0.30]) {
      box(frontDoor, 'Door_Hinge', chrome, [0.04, 0.13, 0.055], [side * 0.035, 0.10, z]);
    }

    // Side mirrors.
    bar(chassis, 'Mirror_Arm', steel, [side * 0.88, 1.37, 0.76], [side * 1.07, 1.47, 0.79], 0.025);
    box(chassis, 'Mirror_Housing', steel, [0.10, 0.20, 0.24], [side * 1.105, 1.49, 0.82]);
    box(chassis, 'Mirror_Glass', chrome, [0.012, 0.15, 0.18], [side * 1.16, 1.49, 0.82]);

    // Door-edge and lower sill trim.
    box(chassis, 'Side_Protection_Rail', steel, [0.06, 0.055, 1.62], [side * 0.96, 0.36, 0]);
    for (const z of [-1.72, -0.98, -0.03, 0.84]) {
      box(chassis, 'Door_Body_Seam', steel, [0.014, 0.42, 0.018], [side * 0.952, 0.83, z]);
    }
  }

  // Bonnet, raised cowl and classic upright cabin.
  box(chassis, 'Bonnet', paint, [1.74, 0.15, 1.22], [0, 1.105, 1.43]);
  box(chassis, 'Bonnet_Inset', paintDark, [1.18, 0.014, 0.44], [0, 1.188, 1.47]);
  box(chassis, 'Bonnet_Rib_Left', paintDark, [0.025, 0.018, 0.92], [-0.62, 1.19, 1.43]);
  box(chassis, 'Bonnet_Rib_Right', paintDark, [0.025, 0.018, 0.92], [0.62, 1.19, 1.43]);
  box(chassis, 'Cowl', paint, [1.76, 0.17, 0.20], [0, 1.14, 0.77]);

  // Roof and roof-side rails.
  box(chassis, 'Cab_Roof', paint, [1.74, 0.12, 2.98], [0, 1.86, -0.65]);
  for (const side of [-1, 1]) {
    bar(chassis, 'Roof_Gutter', steel, [side * 0.89, 1.80, -2.10], [side * 0.89, 1.80, 0.88], 0.025);
  }

  // Front windscreen frame: the glass is leaned back slightly from vertical.
  const windscreen = box(chassis, 'Windscreen_Glass', glass, [1.55, 0.63, 0.025],
    [0, 1.53, 0.78], [-0.27, 0, 0]);
  windscreen.material.side = THREE.DoubleSide;
  bar(chassis, 'Windscreen_Frame_Top', paintDark, [-0.83, 1.84, 0.66], [0.83, 1.84, 0.66], 0.035);
  bar(chassis, 'Windscreen_Frame_Bottom', paintDark, [-0.86, 1.22, 0.87], [0.86, 1.22, 0.87], 0.035);
  for (const x of [-0.82, 0.82]) {
    bar(chassis, 'Windscreen_A_Pillar', paintDark, [x, 1.18, 0.88], [x * 0.96, 1.86, 0.65], 0.04);
  }

  // Hinged split rear door and glazing are children of one named pivot group.
  const rearDoor = new THREE.Group();
  rearDoor.name = 'Door_Rear';
  rearDoor.position.set(0, 0, -2.17);
  chassis.add(rearDoor);
  box(rearDoor, 'Rear_Barn_Door_Left', paint, [0.82, 0.86, 0.07], [-0.41, 1.02, 0.01]);
  box(rearDoor, 'Rear_Barn_Door_Right', paint, [0.82, 0.86, 0.07], [0.41, 1.02, 0.01]);
  box(rearDoor, 'Rear_Glass', glass, [1.43, 0.48, 0.018], [0, 1.52, -0.035]);
  box(rearDoor, 'Rear_Glass_Divider', paintDark, [0.045, 0.55, 0.035], [0, 1.51, -0.05]);
  box(rearDoor, 'Rear_Door_Handle', steel, [0.12, 0.055, 0.035], [0.64, 1.02, -0.05]);
  for (const x of [-0.77, 0.77]) {
    box(rearDoor, 'Rear_Door_Hinge', chrome, [0.06, 0.16, 0.055], [x, 1.09, -0.05]);
  }

  // Front grille, round lamps, indicator lenses and heavy utility bumpers.
  box(chassis, 'Front_Grille', trim, [0.78, 0.37, 0.055], [0, 0.94, 2.125]);
  for (let i = -3; i <= 3; i++) {
    box(chassis, 'Grille_Slat', steel, [0.025, 0.30, 0.025], [i * 0.105, 0.94, 2.16]);
  }
  for (const side of [-1, 1]) {
    const head = discGroup(chassis, side < 0 ? 'Headlight_L' : 'Headlight_R',
      side * 0.63, 0.96, 2.14, 0.17, 0.07, steel, 'z');
    cylinder(head, 'Headlight_Lens', headlampMat, 0.135, 0.018, [0, 0, 0.045], 'z');
    cylinder(chassis, 'Front_Indicator', roofLampMat, 0.055, 0.025,
      [side * 0.84, 0.86, 2.13], 'z', 16);
    const tailLamp = new THREE.Group();
    tailLamp.name = side < 0 ? 'Taillight_L' : 'Taillight_R';
    tailLamp.position.set(side * 0.76, 0.91, -2.20);
    chassis.add(tailLamp);
    box(tailLamp, 'Taillight_Housing', steel, [0.17, 0.28, 0.07], [0, 0, 0]);
    box(tailLamp, 'Brake_Mat', tailMat, [0.12, 0.07, 0.025], [0, -0.06, -0.055]);
    box(tailLamp, 'Taillight_Lens', tailMat, [0.12, 0.10, 0.025], [0, 0.045, -0.055]);
    box(tailLamp, 'Reverse_Mat', reverseMat, [0.12, 0.06, 0.025], [0, -0.13, -0.055]);
  }
  box(chassis, 'Front_Bumper', steel, [2.02, 0.19, 0.19], [0, 0.48, 2.16]);
  box(chassis, 'Front_Bumper_Centre', paintDark, [0.58, 0.13, 0.22], [0, 0.50, 2.25]);
  box(chassis, 'Rear_Bumper', steel, [1.96, 0.18, 0.18], [0, 0.46, -2.18]);
  for (const x of [-0.73, 0.73]) {
    box(chassis, 'Bumper_End_Cap', trim, [0.17, 0.23, 0.22], [x, 0.49, 2.17]);
  }

  // Seats, dashboard and steering wheel remain visible through the glass.
  box(chassis, 'Dashboard', trim, [1.55, 0.18, 0.32], [0, 1.19, 0.55]);
  box(chassis, 'Dashboard_Fascia', steel, [1.42, 0.10, 0.025], [0, 1.18, 0.72]);
  for (const x of [-0.43, 0.43]) {
    box(chassis, 'Front_Seat_Base', trim, [0.60, 0.15, 0.55], [x, 0.91, 0.02]);
    box(chassis, 'Front_Seat_Back', trim, [0.60, 0.58, 0.17], [x, 1.22, -0.22], [-0.08, 0, 0]);
  }
  box(chassis, 'Rear_Bench_Base', trim, [1.42, 0.16, 0.46], [0, 0.91, -1.42]);
  box(chassis, 'Rear_Bench_Back', trim, [1.42, 0.48, 0.16], [0, 1.19, -1.67]);
  const steeringPivot = new THREE.Group();
  steeringPivot.name = 'Steering_Pivot';
  steeringPivot.position.set(0.42, 1.20, 0.62);
  chassis.add(steeringPivot);
  const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 10, 28), trim);
  steeringWheel.name = 'SteeringWheel_Mesh';
  steeringPivot.add(steeringWheel);
  bar(steeringPivot, 'Steering_Column', steel, [0, 0, -0.02], [0, -0.17, -0.20], 0.035);
  const driverSeat = new THREE.Object3D();
  driverSeat.name = 'Seat_Driver';
  driverSeat.position.set(0.43, 0.88, 0.03);
  chassis.add(driverSeat);

  // Utility roof rack: four stands, side rails and cross-members.
  const rack = new THREE.Group();
  rack.name = 'RoofRack';
  chassis.add(rack);
  const rackY = 1.99;
  const rackFront = 0.79;
  const rackRear = -1.82;
  for (const side of [-1, 1]) {
    bar(rack, 'RoofRack_SideRail', steel, [side * 0.77, rackY, rackRear], [side * 0.77, rackY, rackFront], 0.028);
    for (const z of [-1.60, -0.72, 0.18, 0.70]) {
      bar(rack, 'RoofRack_Support', steel, [side * 0.70, 1.88, z], [side * 0.77, rackY, z], 0.026);
    }
  }
  bar(rack, 'RoofRack_FrontRail', steel, [-0.77, rackY, rackFront], [0.77, rackY, rackFront], 0.028);
  bar(rack, 'RoofRack_RearRail', steel, [-0.77, rackY, rackRear], [0.77, rackY, rackRear], 0.028);
  for (const z of [-1.55, -1.02, -0.48, 0.06, 0.56]) {
    bar(rack, 'RoofRack_Crossbar', steel, [-0.73, rackY, z], [0.73, rackY, z], 0.022);
  }
  box(rack, 'RoofRack_Floor', steel, [1.34, 0.025, 2.45], [0, 1.94, -0.50]);

  // Four forward-facing roof spotlights.
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.39;
    const lamp = discGroup(rack, 'RoofLight_' + (i + 1), x, 1.965, 0.91, 0.08, 0.12, steel, 'z');
    cylinder(lamp, 'RoofLight_Lens', roofLampMat, 0.060, 0.018, [0, 0, 0.07], 'z');
    bar(rack, 'RoofLight_Bracket', steel, [x, 1.92, 0.84], [x, 1.95, 0.91], 0.018);
  }

  // Rear-mounted full-size spare tyre on the split rear door.
  const spare = new THREE.Group();
  spare.name = 'SpareWheel';
  spare.position.set(0, 1.02, -0.095);
  rearDoor.add(spare);
  cylinder(spare, 'Spare_Tire', rubber, 0.39, 0.22, [0, 0, 0], 'z', 36);
  cylinder(spare, 'Spare_Rim', chrome, 0.215, 0.235, [0, 0, -0.012], 'z', 24);
  cylinder(spare, 'Spare_Hub', steel, 0.105, 0.245, [0, 0, -0.02], 'z', 20);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI * 2 / 8;
    cylinder(spare, 'Spare_Lug', chrome, 0.018, 0.018,
      [0.15 * Math.cos(a), 0.15 * Math.sin(a), -0.14], 'z', 8);
  }
  // A subtle tread band gives the spare a rugged side profile.
  const spareTread = new THREE.Mesh(new THREE.TorusGeometry(0.335, 0.018, 6, 32), rubber);
  spareTread.name = 'Spare_Tread_Band';
  spareTread.position.z = 0.045;
  spare.add(spareTread);

  // Rear access ladder along the vehicle-right rear corner.
  const ladder = new THREE.Group();
  ladder.name = 'Rear_Ladder';
  ladder.position.set(0.82, 0.42, -2.17);
  chassis.add(ladder);
  for (const x of [-0.12, 0.12]) {
    bar(ladder, 'Ladder_SideRail', steel, [x, 0, 0], [x, 1.48, 0], 0.026);
    bar(ladder, 'Ladder_Mount', steel, [x, 0.25, 0], [x, 0.25, 0.16], 0.025);
    bar(ladder, 'Ladder_Mount', steel, [x, 1.25, 0], [x, 1.25, 0.16], 0.025);
  }
  for (let i = 0; i < 6; i++) {
    const y = 0.14 + i * 0.235;
    bar(ladder, 'Ladder_Rung', chrome, [-0.12, y, 0], [0.12, y, 0], 0.018);
  }

  // Side steps, exhaust and utility details.
  for (const side of [-1, 1]) {
    box(chassis, 'Side_Step', steel, [0.18, 0.07, 1.52], [side * 0.97, 0.29, 0]);
    box(chassis, 'Fuel_Filler', steel, [0.025, 0.12, 0.16], [side * 0.925, 1.02, -1.67]);
  }
  cylinder(chassis, 'Exhaust_Tip_Mesh', chrome, 0.055, 0.28, [0.63, 0.28, -1.78], 'z', 16);

  // Named steering/wheel pivots; the existing controller drives these pivots.
  const wheels = [];
  const frontZ = DEFENDER_SPEC.wheelbase / 2;
  const rearZ = -DEFENDER_SPEC.wheelbase / 2;
  const halfTrack = DEFENDER_SPEC.track / 2;
  const tireGeometry = new THREE.CylinderGeometry(
    DEFENDER_SPEC.wheelRadius, DEFENDER_SPEC.wheelRadius,
    DEFENDER_SPEC.wheelWidth, 36
  ).rotateZ(Math.PI / 2);
  const rimGeometry = new THREE.CylinderGeometry(0.225, 0.225, 0.275, 24).rotateZ(Math.PI / 2);
  const brakeGeometry = new THREE.CylinderGeometry(0.17, 0.17, 0.035, 24).rotateZ(Math.PI / 2);
  const hubGeometry = new THREE.CylinderGeometry(0.085, 0.085, 0.29, 16).rotateZ(Math.PI / 2);
  const tireSidewall = new THREE.MeshStandardMaterial({ color: 0x24282b, roughness: 0.94 });
  const wheelPositions = [
    { x: -halfTrack, z: frontZ, front: true, name: 'Wheel_FL' },
    { x: halfTrack, z: frontZ, front: true, name: 'Wheel_FR' },
    { x: -halfTrack, z: rearZ, front: false, name: 'Wheel_RL' },
    { x: halfTrack, z: rearZ, front: false, name: 'Wheel_RR' }
  ];
  for (const spec of wheelPositions) {
    const pivot = new THREE.Group();
    pivot.name = spec.name;
    pivot.position.set(spec.x, DEFENDER_SPEC.wheelRadius, spec.z);
    tilt.add(pivot);

    const spin = new THREE.Group();
    spin.name = spec.name + '_Spin';
    pivot.add(spin);

    addMesh(spin, 'Tire', tireGeometry, rubber);
    addMesh(spin, 'Rim', rimGeometry, chrome);
    addMesh(spin, 'BrakeDisc', brakeGeometry, steel);
    addMesh(spin, 'Wheel_Hub', hubGeometry, paintDark);

    for (const side of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.012, 8, 28), tireSidewall);
      ring.name = 'Tire_Sidewall_Ring';
      ring.rotation.y = Math.PI / 2;
      ring.position.x = side * 0.133;
      spin.add(ring);
    }

    const lugRing = new THREE.Group();
    lugRing.name = 'Wheel_Lug_Nuts';
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI * 2 / 8;
      const lug = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), chrome);
      lug.position.set(0.245, 0.15 * Math.cos(a), 0.15 * Math.sin(a));
      lugRing.add(lug);
    }
    spin.add(lugRing);
    wheels.push({ pivot, spin, front: spec.front, radius: DEFENDER_SPEC.wheelRadius });
  }

  // Named camera and interaction sockets are available to later rig upgrades.
  const cameraChase = new THREE.Object3D();
  cameraChase.name = 'Camera_Chase';
  cameraChase.position.set(0, 2.45, -3.9);
  chassis.add(cameraChase);
  const cameraHood = new THREE.Object3D();
  cameraHood.name = 'Camera_Hood';
  cameraHood.position.set(0, 1.32, 1.24);
  chassis.add(cameraHood);
  const exhaustSocket = new THREE.Object3D();
  exhaustSocket.name = 'Exhaust_Tip';
  exhaustSocket.position.set(0.63, 0.28, -1.94);
  chassis.add(exhaustSocket);

  // The game's current obstacle system is circular, so these hidden boxes are
  // descriptive collider proxies for a future compound-collider implementation.
  const bodyCollider = new THREE.Mesh(
    new THREE.BoxGeometry(1.78, 1.35, 4.30),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  bodyCollider.name = 'Body_Col';
  bodyCollider.position.set(0, 0.99, -0.02);
  bodyCollider.visible = false;
  chassis.add(bodyCollider);
  const rackCollider = new THREE.Mesh(
    new THREE.BoxGeometry(1.62, 0.16, 2.64),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  rackCollider.name = 'RoofRack_Col';
  rackCollider.position.set(0, 1.98, -0.5);
  rackCollider.visible = false;
  rack.add(rackCollider);

  return {
    root,
    tilt,
    shell: chassis,
    wheels,
    body: bodyCollider,
    paint,
    spec: DEFENDER_SPEC,
    brakeMats: [tailMat],
    headMats: [headlampMat],
    exhausts: [[0.63, 0.28, -1.98], [0.63, 0.28, -1.98]]
  };
}

/* Exercise library. Each exercise has 1-3 illustrated key positions (frames). */
(function () {
  const WK = (window.WK = window.WK || {});
  const F = 182; // ankle height for a flat foot on the floor
  const stand = (x, extra) => Object.assign({
    hip: [x, 101], t: -90,
    lN: { to: [x + 2, F], bend: 1 }, lF: { to: [x - 3, F], bend: 1 },
    aN: [93, 88], aF: [86, 92]
  }, extra || {});
  const seated = (hipX) => ({ type: 'seat', hipX });

  const E = [
    // ---------------- Dumbbell strength ----------------
    {
      id: 'goblet-squat', name: 'Goblet squat', equip: 'db', kind: 'strength', unit: 'reps', weight: true,
      muscles: 'Legs, glutes, core',
      cues: ['Hold one dumbbell upright at your chest, elbows tucked', 'Sit hips back and down, chest tall, knees track over toes', 'Drive through the whole foot to stand'],
      hold: ['goblet'], anchor: 'ankleN',
      frames: [
        stand(105, { aN: { to: [17, 13], rel: 'sh', bend: -1 }, aF: { to: [15, 14], rel: 'sh', bend: -1 } }),
        { hip: [80, 141], t: -58, lN: { to: [107, F], bend: 1 }, lF: { to: [102, F], bend: 1 }, aN: { to: [17, 13], rel: 'sh', bend: -1 }, aF: { to: [15, 14], rel: 'sh', bend: -1 } }
      ]
    },
    {
      id: 'db-reverse-lunge', name: 'Dumbbell reverse lunge', equip: 'db', kind: 'strength', unit: 'reps', weight: true, perSide: true,
      muscles: 'Quads, glutes',
      cues: ['Dumbbells at your sides, stand tall', 'Step one foot back and lower the back knee towards the floor', 'Push through the front heel to return, then switch legs'],
      hold: ['dbN', 'dbF'], anchor: 'ankleN',
      frames: [
        stand(112, { lN: { to: [125, F], bend: 1 }, lF: { to: [109, F], bend: 1 }, hip: [117, 101] }),
        { hip: [98, 139], t: -88, lN: { to: [125, F], bend: 1 }, lF: { to: [52, 171], bend: 1 }, fF: 48, aN: [93, 90], aF: [87, 90] }
      ]
    },
    {
      id: 'db-shoulder-press', name: 'Dumbbell shoulder press', equip: 'db', kind: 'strength', unit: 'reps', weight: true,
      muscles: 'Shoulders, triceps',
      cues: ['Dumbbells at shoulder height, palms forward', 'Brace your core and press straight overhead', 'Lower with control back to your shoulders'],
      hold: ['dbN', 'dbF'],
      frames: [
        stand(105, { aN: [30, -88], aF: [26, -90] }),
        stand(105, { aN: [-92, -91], aF: [-88, -89] })
      ]
    },
    {
      id: 'db-one-arm-row', name: 'One-arm dumbbell row', equip: 'db', kind: 'strength', unit: 'reps', weight: true, perSide: true,
      muscles: 'Back, biceps',
      cues: ['Free hand on a bench, back flat, hips back', 'Pull the dumbbell towards your hip, elbow close to your side', 'Lower until the arm is straight, then switch sides'],
      hold: ['dbN'], props: [{ type: 'bench', x1: 136, x2: 210, y: 146 }],
      frames: [
        { hip: [80, 116], t: -14, lN: { to: [101, F], bend: 1 }, lF: { to: [58, F], bend: 1 }, aF: { to: [159, 143], bend: -1 }, aN: [92, 91] },
        { hip: [80, 116], t: -14, lN: { to: [101, F], bend: 1 }, lF: { to: [58, F], bend: 1 }, aF: { to: [159, 143], bend: -1 }, aN: { to: [-24, 12], rel: 'sh', bend: -1 } }
      ]
    },
    {
      id: 'db-bent-row', name: 'Dumbbell bent-over row', equip: 'db', kind: 'strength', unit: 'reps', weight: true,
      muscles: 'Back, rear shoulders',
      cues: ['Hinge at the hips with a flat back, knees soft', 'Row both dumbbells to your lower ribs', 'Squeeze shoulder blades, lower slowly'],
      hold: ['dbN', 'dbF'],
      frames: [
        { hip: [84, 108], t: -24, lN: { to: [104, F], bend: 1 }, lF: { to: [100, F], bend: 1 }, aN: [91, 90], aF: [88, 90] },
        { hip: [84, 108], t: -24, lN: { to: [104, F], bend: 1 }, lF: { to: [100, F], bend: 1 }, aN: { to: [-22, 13], rel: 'sh', bend: -1 }, aF: { to: [-24, 12], rel: 'sh', bend: -1 } }
      ]
    },
    {
      id: 'db-rdl', name: 'Dumbbell Romanian deadlift', equip: 'db', kind: 'strength', unit: 'reps', weight: true,
      muscles: 'Hamstrings, glutes, back',
      cues: ['Dumbbells in front of your thighs, knees soft', 'Push hips back, keep the weights close to your legs', 'Stop at mid-shin with a flat back, squeeze glutes to stand'],
      hold: ['dbN', 'dbF'], anchor: 'ankleN',
      frames: [
        stand(105, { aN: [96, 92], aF: [93, 91] }),
        { hip: [82, 106], t: -14, lN: { to: [107, F], bend: 1 }, lF: { to: [104, F], bend: 1 }, aN: [91, 90], aF: [88, 89] }
      ]
    },
    {
      id: 'db-bench-press', name: 'Dumbbell bench press', equip: 'bench', kind: 'strength', unit: 'reps', weight: true,
      muscles: 'Chest, shoulders, triceps',
      cues: ['Lie on a bench, feet flat, dumbbells over your chest', 'Lower until elbows are just below the bench, at about 45° from your body', 'Press back up to straight arms'],
      hold: ['dbN', 'dbF'], props: [{ type: 'bench', x1: 34, x2: 150, y: 146 }],
      frames: [
        { hip: [125, 134], t: 180, lN: { to: [162, F], bend: 1 }, lF: { to: [158, F], bend: 1 }, aN: [-90, -90], aF: [-88, -89] },
        { hip: [125, 134], t: 180, lN: { to: [162, F], bend: 1 }, lF: { to: [158, F], bend: 1 }, aN: { to: [3, -10], rel: 'sh', bend: -1 }, aF: { to: [1, -11], rel: 'sh', bend: -1 } }
      ]
    },
    {
      id: 'db-floor-press', name: 'Dumbbell floor press', equip: 'db', kind: 'strength', unit: 'reps', weight: true,
      muscles: 'Chest, triceps',
      cues: ['Lie on the floor, knees bent, dumbbells over your chest', 'Lower until your upper arms touch the floor', 'Press back up, keep wrists stacked over elbows'],
      hold: ['dbN', 'dbF'], anchor: 'hip',
      frames: [
        { hip: [115, 175], t: 180, lN: { to: [150, F], bend: 1 }, lF: { to: [146, F], bend: 1 }, aN: [-90, -90], aF: [-88, -89] },
        { hip: [115, 175], t: 180, lN: { to: [150, F], bend: 1 }, lF: { to: [146, F], bend: 1 }, aN: [10, -90], aF: [12, -89] }
      ]
    },
    {
      id: 'db-curl', name: 'Dumbbell biceps curl', equip: 'db', kind: 'strength', unit: 'reps', weight: true,
      muscles: 'Biceps, forearms',
      cues: ['Stand tall, elbows pinned to your sides', 'Curl the dumbbells up without swinging', 'Lower all the way down slowly'],
      hold: ['dbN', 'dbF'],
      frames: [stand(105, { aN: [92, 90], aF: [88, 90] }), stand(105, { aN: [96, -70], aF: [92, -74] })]
    },
    {
      id: 'db-overhead-ext', name: 'Overhead triceps extension', equip: 'db', kind: 'strength', unit: 'reps', weight: true,
      muscles: 'Triceps',
      cues: ['Hold one dumbbell overhead with both hands', 'Keep elbows pointing up and lower it behind your head', 'Straighten your arms to press it back up'],
      hold: ['dbBoth'],
      frames: [stand(105, { aN: [-88, -90], aF: [-86, -88] }), stand(105, { aN: [-86, 150], aF: [-84, 152] })]
    },
    {
      id: 'db-lateral-raise', name: 'Dumbbell lateral raise', equip: 'db', kind: 'strength', unit: 'reps', weight: true,
      muscles: 'Side shoulders',
      cues: ['Dumbbells at your sides, slight bend in the elbows', 'Raise your arms out to shoulder height', 'Lower slowly, no shrugging'],
      hold: ['dbN'],
      frames: [{ view: 'front', hip: [110, 101], a: [96, 94], l: [92, 90] }, { view: 'front', hip: [110, 101], a: [180, 176], l: [92, 90] }]
    },
    {
      id: 'db-thruster', name: 'Dumbbell thruster', equip: 'db', kind: 'strength', unit: 'reps', weight: true,
      muscles: 'Full body',
      cues: ['Dumbbells at your shoulders, squat down', 'Drive up out of the squat', 'Use the momentum to press the weights overhead'],
      hold: ['dbN', 'dbF'], anchor: 'ankleN',
      frames: [
        { hip: [80, 141], t: -62, lN: { to: [107, F], bend: 1 }, lF: { to: [102, F], bend: 1 }, aN: [28, -100], aF: [24, -102] },
        stand(105, { aN: [-92, -91], aF: [-88, -89] })
      ]
    },
    {
      id: 'db-swing', name: 'Dumbbell swing', equip: 'db', kind: 'strength', unit: 'reps', weight: true,
      muscles: 'Glutes, hamstrings, core',
      cues: ['Hold one dumbbell with both hands, feet wide', 'Hinge and swing it back between your legs', 'Snap your hips forward to swing it to chest height'],
      hold: ['dbBoth'], anchor: 'ankleN', tempo: 650,
      frames: [
        { hip: [80, 110], t: -22, lN: { to: [106, F], bend: 1 }, lF: { to: [101, F], bend: 1 }, aN: [110, 110], aF: [108, 108] },
        stand(105, { aN: [-4, -4], aF: [-2, -2] })
      ]
    },
    // ---------------- Bodyweight strength ----------------
    {
      id: 'squat', name: 'Bodyweight squat', equip: 'none', kind: 'strength', unit: 'reps',
      muscles: 'Legs, glutes',
      cues: ['Feet shoulder-width apart, arms out in front', 'Sit back and down until thighs are about parallel', 'Stand up tall, squeeze your glutes at the top'],
      anchor: 'ankleN',
      frames: [
        stand(105, { aN: [0, 0], aF: [3, 3] }),
        { hip: [80, 141], t: -55, lN: { to: [107, F], bend: 1 }, lF: { to: [102, F], bend: 1 }, aN: [-6, -6], aF: [-3, -3] }
      ]
    },
    {
      id: 'squat-jump', name: 'Squat jump', equip: 'none', kind: 'cardio', unit: 'reps',
      muscles: 'Legs, power',
      cues: ['Squat down with arms back', 'Jump explosively, swinging your arms up', 'Land softly and go straight into the next squat'],
      tempo: 600,
      frames: [
        { hip: [80, 141], t: -55, lN: { to: [107, F], bend: 1 }, lF: { to: [102, F], bend: 1 }, aN: [120, 120], aF: [118, 118] },
        { hip: [105, 90], t: -90, lN: [92, 92], lF: [88, 88], fN: 45, fF: 48, aN: [-95, -95], aF: [-88, -88] }
      ]
    },
    {
      id: 'push-up', name: 'Push-up', equip: 'none', kind: 'strength', unit: 'reps',
      muscles: 'Chest, shoulders, triceps, core',
      cues: ['Hands under shoulders, body in a straight line', 'Lower your chest towards the floor, elbows at about 45°', 'Push back up; drop to your knees if needed'],
      anchor: 'toeN',
      frames: [
        { hip: [117, 150], t: -23, lN: { to: [45, 180] }, lF: { to: [45, 180] }, fN: 100, aN: { to: [166, 179], bend: -1 }, aF: { to: [163, 179], bend: -1 } },
        { hip: [123, 163], t: -10, lN: { to: [45, 180] }, lF: { to: [45, 180] }, fN: 100, aN: { to: [166, 179], bend: -1 }, aF: { to: [163, 179], bend: -1 } }
      ]
    },
    {
      id: 'pike-push-up', name: 'Pike push-up', equip: 'none', kind: 'strength', unit: 'reps',
      muscles: 'Shoulders, triceps',
      cues: ['Hips high in an upside-down V, hands shoulder-width', 'Bend your elbows to lower the top of your head towards the floor', 'Press back up'],
      anchor: 'handN',
      frames: [
        { hip: [88, 108], t: 23, h: -10, lN: { to: [58, 180] }, lF: { to: [58, 180] }, fN: 70, aN: { to: [150, 179], bend: -1 }, aF: { to: [147, 179], bend: -1 } },
        { hip: [92, 110], t: 48, h: -10, lN: { to: [58, 180] }, lF: { to: [58, 180] }, fN: 70, aN: { to: [150, 179], bend: -1 }, aF: { to: [147, 179], bend: -1 } }
      ]
    },
    {
      id: 'reverse-lunge', name: 'Reverse lunge', equip: 'none', kind: 'strength', unit: 'reps', perSide: true,
      muscles: 'Quads, glutes',
      cues: ['Hands on hips, stand tall', 'Step back and lower the back knee towards the floor', 'Push through the front heel to return, then switch legs'],
      anchor: 'ankleN',
      frames: [
        stand(112, { hip: [117, 101], lN: { to: [125, F], bend: 1 }, lF: { to: [109, F], bend: 1 }, aN: { to: [6, 44], rel: 'sh', bend: -1 }, aF: { to: [3, 44], rel: 'sh', bend: -1 } }),
        { hip: [98, 139], t: -88, lN: { to: [125, F], bend: 1 }, lF: { to: [52, 171], bend: 1 }, fF: 48, aN: { to: [6, 44], rel: 'sh', bend: -1 }, aF: { to: [3, 44], rel: 'sh', bend: -1 } }
      ]
    },
    {
      id: 'split-squat', name: 'Split squat', equip: 'none', kind: 'strength', unit: 'reps', perSide: true,
      muscles: 'Quads, glutes',
      cues: ['Long split stance, back heel up', 'Drop straight down until the back knee nearly touches', 'Drive back up; do all reps then switch'],
      anchor: 'ankleN',
      frames: [
        { hip: [96, 111], t: -89, lN: { to: [128, F], bend: 1 }, lF: { to: [58, 172], bend: 1 }, fF: 48, aN: { to: [6, 44], rel: 'sh', bend: -1 }, aF: { to: [3, 44], rel: 'sh', bend: -1 } },
        { hip: [97, 140], t: -89, lN: { to: [128, F], bend: 1 }, lF: { to: [58, 172], bend: 1 }, fF: 48, aN: { to: [6, 44], rel: 'sh', bend: -1 }, aF: { to: [3, 44], rel: 'sh', bend: -1 } }
      ]
    },
    {
      id: 'glute-bridge', name: 'Glute bridge', equip: 'none', kind: 'strength', unit: 'reps',
      muscles: 'Glutes, hamstrings',
      cues: ['Lie on your back, knees bent, feet flat', 'Drive through your heels to lift your hips', 'Squeeze your glutes at the top, lower slowly'],
      anchor: 'ankleN',
      frames: [
        { hip: [105, 175], t: 180, lN: { to: [140, F], bend: 1 }, lF: { to: [136, F], bend: 1 }, aN: [6, 2], aF: [4, 1] },
        { hip: [98, 150], t: 150, h: 30, lN: { to: [140, F], bend: 1 }, lF: { to: [136, F], bend: 1 }, aN: [4, 0], aF: [3, 0] }
      ]
    },
    {
      id: 'tricep-dip', name: 'Bench or chair dip', equip: 'none', kind: 'strength', unit: 'reps',
      muscles: 'Triceps, chest',
      cues: ['Hands on the edge of a sturdy bench or chair behind you', 'Bend your elbows straight back to lower your hips', 'Press up until arms are straight'],
      props: [{ type: 'bench', x1: 8, x2: 76, y: 146 }],
      frames: [
        { hip: [93, 146], t: -92, lN: { to: [160, F], bend: 1 }, lF: { to: [156, F], bend: 1 }, aN: { to: [74, 145], bend: -1 }, aF: { to: [72, 145], bend: -1 } },
        { hip: [95, 172], t: -91, lN: { to: [160, F], bend: 1 }, lF: { to: [156, F], bend: 1 }, aN: { to: [74, 145], bend: -1 }, aF: { to: [72, 145], bend: -1 } }
      ]
    },
    {
      id: 'calf-raise', name: 'Calf raise', equip: 'none', kind: 'strength', unit: 'reps',
      muscles: 'Calves',
      cues: ['Stand tall, hold a wall for balance if needed', 'Rise up onto the balls of your feet', 'Pause at the top, lower slowly'],
      frames: [stand(105, { aN: [93, 88] }), { hip: [109, 92], t: -90, lN: { to: [110, 173] }, lF: { to: [107, 173] }, fN: 38, fF: 38, aN: [93, 88], aF: [86, 92] }]
    },
    {
      id: 'wall-sit', name: 'Wall sit', equip: 'none', kind: 'strength', unit: 'time',
      muscles: 'Quads',
      cues: ['Back flat against a wall', 'Slide down until your knees are at 90°', 'Hold, breathing steadily'],
      props: [{ type: 'wall', x: 62 }],
      frames: [{ hip: [76, 142], t: -90, lN: [0, 90], lF: [3, 92], aN: [70, 10], aF: [72, 8] }]
    },
    // ---------------- Core ----------------
    {
      id: 'plank', name: 'Forearm plank', equip: 'none', kind: 'core', unit: 'time',
      muscles: 'Core, shoulders',
      cues: ['Elbows under shoulders, forearms on the floor', 'Body in a straight line from head to heels', 'Squeeze glutes and brace your stomach'],
      frames: [{ hip: [120, 164], t: -11.5, lN: { to: [42, 179] }, lF: { to: [42, 179] }, fN: 100, aN: [90, 0], aF: [88, 2] }]
    },
    {
      id: 'mountain-climber', name: 'Mountain climbers', equip: 'none', kind: 'cardio', unit: 'time',
      muscles: 'Core, cardio',
      cues: ['Start in a high plank, hands under shoulders', 'Drive one knee towards your chest', 'Switch legs quickly, keep hips low'],
      anchor: 'handN', tempo: 450,
      frames: [
        { hip: [117, 150], t: -23, lN: { to: [113, 172], bend: 1 }, lF: { to: [45, 180] }, fN: 120, fF: 100, aN: { to: [166, 179], bend: -1 }, aF: { to: [163, 179], bend: -1 } },
        { hip: [117, 150], t: -23, lN: { to: [45, 180] }, lF: { to: [113, 172], bend: 1 }, fN: 100, fF: 120, aN: { to: [166, 179], bend: -1 }, aF: { to: [163, 179], bend: -1 } }
      ]
    },
    {
      id: 'dead-bug', name: 'Dead bug', equip: 'none', kind: 'core', unit: 'reps', perSide: true,
      muscles: 'Deep core',
      cues: ['On your back, arms up, knees bent at 90°', 'Lower one arm overhead and the opposite leg out straight', 'Keep your lower back pressed to the floor, then switch'],
      frames: [
        { hip: [118, 175], t: 180, lN: [-90, 0], lF: [-86, 3], aN: [-90, -90], aF: [-86, -86] },
        { hip: [118, 175], t: 180, lN: [-90, 0], lF: [-6, -4], aN: [184, 182], aF: [-86, -86] }
      ]
    },
    {
      id: 'bird-dog', name: 'Bird dog', equip: 'none', kind: 'core', unit: 'reps', perSide: true,
      muscles: 'Core, back, glutes',
      cues: ['On hands and knees, hands under shoulders, knees under hips', 'Reach one arm forward and the opposite leg back', 'Hold for a breath, return, switch sides'],
      frames: [
        { hip: [98, 133], t: 0, lN: [92, 180], lF: [90, 180], fN: 180, fF: 180, aN: { to: [151, 179], bend: -1 }, aF: { to: [148, 179], bend: -1 } },
        { hip: [98, 133], t: 0, lN: [92, 180], lF: [182, 180], fN: 180, fF: 175, aN: [-4, -4], aF: { to: [148, 179], bend: -1 } }
      ]
    },
    {
      id: 'superman', name: 'Superman', equip: 'none', kind: 'core', unit: 'reps',
      muscles: 'Lower back, glutes',
      cues: ['Lie face down, arms reaching forward', 'Lift arms, chest and legs off the floor together', 'Hold for a second, lower with control'],
      frames: [
        { hip: [86, 175], t: 0, lN: [180, 180], lF: [181, 181], fN: 175, fF: 175, aN: [0, 0], aF: [1, 1] },
        { hip: [86, 175], t: -12, h: -6, lN: [190, 192], lF: [191, 193], fN: 185, fF: 185, aN: [-16, -16], aF: [-14, -14] }
      ]
    },
    // ---------------- Cardio ----------------
    {
      id: 'jumping-jack', name: 'Jumping jacks', equip: 'none', kind: 'cardio', unit: 'time',
      muscles: 'Full body, cardio', tempo: 450,
      cues: ['Start with feet together, arms by your sides', 'Jump your feet out and swing your arms overhead', 'Jump back in, keep a steady rhythm'],
      frames: [{ view: 'front', hip: [110, 101], a: [96, 94], l: [92, 90] }, { view: 'front', hip: [110, 106], a: [-122, -112], l: [110, 108] }]
    },
    {
      id: 'high-knees', name: 'High knees', equip: 'none', kind: 'cardio', unit: 'time',
      muscles: 'Cardio, hip flexors', tempo: 380, anchor: 'hip',
      cues: ['Run on the spot', 'Drive each knee up to hip height', 'Pump your arms, stay on the balls of your feet'],
      frames: [
        { hip: [105, 101], t: -88, lN: [-8, 90], lF: { to: [103, 181] }, fN: 15, fF: 20, aN: [118, 30], aF: [55, -55] },
        { hip: [105, 101], t: -88, lF: [-8, 90], lN: { to: [107, 181] }, fF: 15, fN: 20, aF: [118, 30], aN: [55, -55] }
      ]
    },
    {
      id: 'march', name: 'March or jog on the spot', equip: 'none', kind: 'cardio', unit: 'time',
      muscles: 'Warm-up, cardio', tempo: 500, anchor: 'hip',
      cues: ['Lift your knees to a comfortable height', 'Swing your arms naturally', 'Build the pace gradually'],
      frames: [
        { hip: [105, 101], t: -90, lN: [40, 120], lF: { to: [103, F] }, fN: 10, aN: [110, 50], aF: [65, -10] },
        { hip: [105, 101], t: -90, lF: [40, 120], lN: { to: [107, F] }, fF: 10, aF: [110, 50], aN: [65, -10] }
      ]
    },
    {
      id: 'burpee', name: 'Burpee', equip: 'none', kind: 'cardio', unit: 'reps',
      muscles: 'Full body, cardio', tempo: 550, anchor: 'hip',
      cues: ['Squat down and place your hands on the floor', 'Jump your feet back to a plank', 'Jump your feet in and stand (or jump) up'],
      frames: [
        stand(110),
        { hip: [105, 147], t: -25, lN: { to: [124, F], bend: 1 }, lF: { to: [120, F], bend: 1 }, aN: { to: [156, 179], bend: -1 }, aF: { to: [153, 179], bend: -1 } },
        { hip: [107, 150], t: -23, lN: { to: [35, 180] }, lF: { to: [35, 180] }, fN: 100, aN: { to: [156, 179], bend: -1 }, aF: { to: [153, 179], bend: -1 } }
      ]
    },
    {
      id: 'rower', name: 'Rowing machine', equip: 'machine', kind: 'cardio', unit: 'time',
      muscles: 'Full body, cardio', tempo: 900, anchor: 'ankleN',
      cues: ['Push with your legs first, then lean back slightly', 'Pull the handle to your lower ribs', 'Return arms, body, then knees'],
      props: [{ type: 'rower' }], seat: true,
      frames: [
        { hip: [104, 146], t: -62, lN: { to: [150, 158], bend: 1 }, lF: { to: [148, 158], bend: 1 }, fN: -60, fF: -60, aN: [4, 4], aF: [6, 6] },
        { hip: [70, 146], t: -108, lN: { to: [150, 158] }, lF: { to: [148, 158] }, fN: -60, fF: -60, aN: { to: [24, 28], rel: 'sh', bend: -1 }, aF: { to: [22, 29], rel: 'sh', bend: -1 } }
      ]
    },
    {
      id: 'bike', name: 'Exercise bike', equip: 'machine', kind: 'cardio', unit: 'time',
      muscles: 'Legs, cardio', tempo: 500, anchor: 'hip',
      cues: ['Seat at hip height, slight bend in the knee at the bottom', 'Keep a smooth, steady cadence', 'Add resistance for the hard intervals'],
      props: [{ type: 'bike' }],
      frames: [
        { hip: [100, 113], t: -68, lN: { to: [131, 166], bend: 1 }, lF: { to: [125, 142], bend: 1 }, fN: 5, fF: -5, aN: { to: [152, 91], bend: 1 }, aF: { to: [150, 92], bend: 1 } },
        { hip: [100, 113], t: -68, lF: { to: [131, 166], bend: 1 }, lN: { to: [125, 142], bend: 1 }, fF: 5, fN: -5, aN: { to: [152, 91], bend: 1 }, aF: { to: [150, 92], bend: 1 } }
      ]
    },
    {
      id: 'treadmill', name: 'Treadmill run', equip: 'machine', kind: 'cardio', unit: 'time',
      muscles: 'Cardio', tempo: 420, anchor: 'hip',
      cues: ['Stand tall, look ahead', 'Short, quick steps landing under your hips', 'Raise speed or incline for the hard intervals'],
      props: [{ type: 'treadmill' }],
      frames: [
        { hip: [104, 86], t: -84, lN: { to: [128, 164], bend: 1 }, lF: [118, 165], fN: -5, fF: 100, aN: [120, 40], aF: [50, -50] },
        { hip: [104, 86], t: -84, lF: { to: [128, 164], bend: 1 }, lN: [118, 165], fF: -5, fN: 100, aF: [120, 40], aN: [50, -50] }
      ]
    },
    // ---------------- Stretches ----------------
    {
      id: 'hip-flexor-stretch', name: 'Kneeling hip flexor stretch', equip: 'none', kind: 'stretch', unit: 'time', perSide: true,
      muscles: 'Hip flexors, quads',
      cues: ['Kneel in a lunge, back knee on the floor', 'Tuck your hips under and shift forward gently', 'Reach your arms up, hold, then switch sides'],
      frames: [{ hip: [96, 143], t: -94, lN: { to: [134, F], bend: 1 }, lF: [124, 180], fF: 180, aN: [-96, -96], aF: [-92, -92] }]
    },
    {
      id: 'hamstring-stretch', name: 'Standing hamstring stretch', equip: 'none', kind: 'stretch', unit: 'time',
      muscles: 'Hamstrings, lower back',
      cues: ['Feet hip-width, knees soft', 'Hinge forward and let your hands slide down your legs', 'Breathe out and relax a little deeper each breath'],
      frames: [{ hip: [86, 102], t: 32, h: 8, lN: { to: [101, F] }, lF: { to: [98, F] }, aN: { to: [104, 168], bend: -1 }, aF: { to: [101, 168], bend: -1 } }]
    },
    {
      id: 'childs-pose', name: "Child's pose", equip: 'none', kind: 'stretch', unit: 'time',
      muscles: 'Back, hips',
      cues: ['Kneel and sit back towards your heels', 'Walk your hands forward and rest your forehead down', 'Breathe slowly into your back'],
      frames: [{ hip: [70, 163], t: 6, h: 6, lN: [22, 180], lF: [24, 180], fN: 180, fF: 180, aN: [2, 0], aF: [3, 0] }]
    }
  ];

  WK.EX = {};
  E.forEach((e) => (WK.EX[e.id] = e));
  WK.EX_LIST = E;
})();

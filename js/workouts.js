/* Workout templates and the generator that turns a template + duration into timed steps. */
(function () {
  const WK = (window.WK = window.WK || {});

  WK.TEMPLATES = [
    {
      id: 'gym-full', name: 'Full body strength', equip: 'gym', focus: 'Strength',
      desc: 'Squat, push, pull, lunge, press. A solid all-round session.',
      main: ['goblet-squat', 'push-up', 'db-one-arm-row', 'db-reverse-lunge', 'db-shoulder-press']
    },
    {
      id: 'gym-lower', name: 'Lower body & core', equip: 'gym', focus: 'Strength',
      desc: 'Hinge, squat and lunge with dumbbells, finished with core.',
      main: ['db-rdl', 'goblet-squat', 'db-reverse-lunge', 'glute-bridge', 'plank']
    },
    {
      id: 'gym-upper', name: 'Upper body', equip: 'gym', focus: 'Strength',
      desc: 'Press, row and arms. Swap in bench press if there is a bench.',
      main: ['db-floor-press', 'db-bent-row', 'db-shoulder-press', 'db-curl', 'db-overhead-ext']
    },
    {
      id: 'gym-conditioning', name: 'Dumbbell conditioning', equip: 'gym', focus: 'Fitness',
      desc: 'Bigger full-body moves for a sweatier session.',
      main: ['db-thruster', 'db-swing', 'push-up', 'db-bent-row', 'mountain-climber']
    },
    {
      id: 'bw-full', name: 'Bodyweight full body', equip: 'none', focus: 'Strength',
      desc: 'No kit needed. Legs, push, glutes and core.',
      main: ['squat', 'push-up', 'reverse-lunge', 'glute-bridge', 'plank']
    },
    {
      id: 'bw-room', name: 'Hotel room strength', equip: 'none', focus: 'Strength',
      desc: 'Harder bodyweight moves using a chair or the bed edge and a wall.',
      main: ['split-squat', 'pike-push-up', 'tricep-dip', 'wall-sit', 'superman']
    },
    {
      id: 'bw-hiit', name: 'Bodyweight HIIT', equip: 'none', focus: 'Fitness',
      desc: 'Fast intervals to get your heart rate up.',
      main: ['jumping-jack', 'squat-jump', 'mountain-climber', 'burpee', 'high-knees']
    },
    {
      id: 'bw-core', name: 'Core & mobility', equip: 'none', focus: 'Core',
      desc: 'Controlled core work that is kind to your back.',
      main: ['dead-bug', 'bird-dog', 'plank', 'glute-bridge', 'superman']
    }
  ];

  // Swaps offered in the player and the preview
  WK.ALTS = {
    'db-floor-press': ['db-bench-press', 'push-up'],
    'db-bench-press': ['db-floor-press', 'push-up'],
    'push-up': ['db-floor-press', 'pike-push-up'],
    'goblet-squat': ['squat', 'split-squat', 'db-thruster'],
    'db-reverse-lunge': ['split-squat', 'reverse-lunge'],
    'reverse-lunge': ['split-squat', 'db-reverse-lunge'],
    'split-squat': ['reverse-lunge', 'squat'],
    'db-one-arm-row': ['db-bent-row'],
    'db-bent-row': ['db-one-arm-row', 'superman'],
    'db-shoulder-press': ['pike-push-up', 'db-lateral-raise'],
    'db-lateral-raise': ['db-shoulder-press'],
    'db-rdl': ['glute-bridge', 'db-swing'],
    'db-curl': ['db-bent-row'],
    'db-overhead-ext': ['tricep-dip'],
    'tricep-dip': ['db-overhead-ext', 'push-up'],
    'pike-push-up': ['push-up', 'db-shoulder-press'],
    'wall-sit': ['squat', 'split-squat'],
    'glute-bridge': ['db-rdl', 'superman'],
    'plank': ['dead-bug', 'mountain-climber'],
    'superman': ['bird-dog', 'glute-bridge'],
    'dead-bug': ['plank', 'bird-dog'],
    'bird-dog': ['dead-bug', 'superman'],
    'mountain-climber': ['high-knees', 'plank'],
    'squat-jump': ['squat', 'jumping-jack'],
    'burpee': ['squat-jump', 'mountain-climber'],
    'high-knees': ['march', 'jumping-jack'],
    'jumping-jack': ['march', 'high-knees'],
    'db-thruster': ['goblet-squat', 'db-shoulder-press'],
    'db-swing': ['db-rdl', 'squat-jump'],
    'squat': ['split-squat', 'wall-sit'],
    'calf-raise': ['squat']
  };

  // Exercises where you do one side then the other inside one station
  WK.SWITCH_HALF = { 'db-one-arm-row': 1, 'split-squat': 1, 'hip-flexor-stretch': 1 };

  // Shape of each duration: [warm-up secs, rounds, stations, finisher secs, cool-down plan]
  const PLAN = {
    10: { warm: 90, rounds: 2, stations: 4, fin: 0, cool: [['hamstring-stretch', 30]] },
    15: { warm: 180, rounds: 2, stations: 5, fin: 0, cool: [['hip-flexor-stretch', 60], ['hamstring-stretch', 60]] },
    20: { warm: 180, rounds: 3, stations: 4, fin: 240, cool: [['hamstring-stretch', 30], ['childs-pose', 30]] },
    30: { warm: 300, rounds: 3, stations: 5, fin: 360, cool: [['easy', 120], ['hip-flexor-stretch', 60], ['hamstring-stretch', 60]] }
  };
  WK.DURATIONS = [10, 15, 20, 30];
  WK.WORK = 45; WK.REST = 15;

  // opts: {cardio:'rower'|'bike'|'treadmill', swaps:{origId:newId}}
  WK.build = function (tpl, minutes, opts) {
    opts = opts || {};
    const plan = PLAN[minutes];
    const gym = tpl.equip === 'gym';
    const cardio = opts.cardio || 'rower';
    const swap = (id) => (opts.swaps && opts.swaps[id]) || id;
    const steps = [];
    const add = (phase, exId, secs, extra) => steps.push(Object.assign({ phase, exId, secs, kind: 'work' }, extra || {}));

    // Warm-up
    if (gym) add('Warm-up', cardio, plan.warm, { note: 'Easy pace, build up gradually' });
    else {
      const w = plan.warm;
      if (w <= 90) { add('Warm-up', 'march', 45); add('Warm-up', 'jumping-jack', 45); }
      else { add('Warm-up', 'march', Math.round(w * 0.4)); add('Warm-up', 'jumping-jack', Math.round(w * 0.3)); add('Warm-up', 'squat', w - Math.round(w * 0.4) - Math.round(w * 0.3), { note: 'Slow and easy, no counting' }); }
    }
    // Main circuit
    const list = tpl.main.slice(0, plan.stations).map(swap);
    for (let r = 1; r <= plan.rounds; r++) {
      list.forEach((id, i) => {
        add('Circuit', id, WK.WORK, { round: r, rounds: plan.rounds, log: true, station: i });
        add('Circuit', id, WK.REST, { kind: 'rest', round: r, rounds: plan.rounds, nextIdx: true });
      });
    }
    // Finisher: 30 s hard / 30 s easy
    if (plan.fin) {
      const n = plan.fin / 60;
      for (let k = 1; k <= n; k++) {
        if (gym) {
          add('Finisher', cardio, 30, { round: k, rounds: n, note: 'Hard: about 8/10 effort' });
          add('Finisher', cardio, 30, { kind: 'rest', round: k, rounds: n, note: 'Easy pace, keep moving', easy: true });
        } else {
          add('Finisher', k % 2 ? 'high-knees' : 'mountain-climber', 30, { round: k, rounds: n, note: 'Hard: about 8/10 effort' });
          add('Finisher', k % 2 ? 'high-knees' : 'mountain-climber', 30, { kind: 'rest', round: k, rounds: n, note: 'Rest' });
        }
      }
    }
    // Cool-down
    plan.cool.forEach(([id, s]) => {
      if (id === 'easy') add('Cool-down', gym ? cardio : 'march', s, { note: 'Very easy pace, let your breathing settle' });
      else add('Cool-down', id, s);
    });
    // fix rest "next" pointers
    steps.forEach((s, i) => { if (s.nextIdx) s.nextIdx = i + 1 < steps.length ? i + 1 : null; });
    // drop the very last rest of the circuit if a finisher follows directly? keep: it is the transition
    return steps;
  };

  WK.totalSecs = (steps) => steps.reduce((a, s) => a + s.secs, 0);
})();

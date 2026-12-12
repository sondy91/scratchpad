import type { PhotoMedia } from './model';

// Curated, visually reviewed pairs. Provenance and hashes: public/media/photos/attribution.json.
export const photoLibrary: Record<string, PhotoMedia> = {
  squat: {
    kind: 'photos',
    frames: [
      {
        asset: '/media/photos/squat/start.jpg',
        alt: 'Male demonstrator: Goblet Squat, position 1. Stand tall with the weight held close to your chest. The photo uses a kettlebell; your plan may use a dumbbell. Log the total weight of the single implement.',
        label: 'Start position',
        caption:
          'Stand tall with the weight held close to your chest. The photo uses a kettlebell; your plan may use a dumbbell. Log the total weight of the single implement.',
      },
      {
        asset: '/media/photos/squat/finish.jpg',
        alt: 'Male demonstrator: Goblet Squat, position 2. Sit down between your hips to a depth you can control, keeping feet planted. Stand back up without bouncing.',
        label: 'Finish position',
        caption:
          'Sit down between your hips to a depth you can control, keeping feet planted. Stand back up without bouncing.',
      },
    ],
    attribution: {
      name: 'Free Exercise DB',
      url: 'https://github.com/yuhonas/free-exercise-db',
      license: 'Unlicense',
      revision: 'c8b21064cd8f2f36263125e21edb98eab00286b6',
    },
  },
  db_bench: {
    kind: 'photos',
    frames: [
      {
        asset: '/media/photos/db_bench/start.jpg',
        alt: 'Male demonstrator: Dumbbell Bench Press, position 1. With feet planted, lower the dumbbells to a comfortable position beside your chest. Keep wrists above forearms.',
        label: 'Start position',
        caption:
          'With feet planted, lower the dumbbells to a comfortable position beside your chest. Keep wrists above forearms.',
      },
      {
        asset: '/media/photos/db_bench/finish.jpg',
        alt: 'Male demonstrator: Dumbbell Bench Press, position 2. Press the dumbbells up under control. Keep your shoulders supported by the bench, then lower slowly.',
        label: 'Finish position',
        caption:
          'Press the dumbbells up under control. Keep your shoulders supported by the bench, then lower slowly.',
      },
    ],
    attribution: {
      name: 'Free Exercise DB',
      url: 'https://github.com/yuhonas/free-exercise-db',
      license: 'Unlicense',
      revision: 'c8b21064cd8f2f36263125e21edb98eab00286b6',
    },
  },
  cable_row: {
    kind: 'photos',
    frames: [
      {
        asset: '/media/photos/cable_row/start.jpg',
        alt: 'Male demonstrator: Seated Cable Rows, position 1. Brace your feet and sit tall with arms reaching forward. Avoid rounding or letting the stack pull you forward.',
        label: 'Start position',
        caption:
          'Brace your feet and sit tall with arms reaching forward. Avoid rounding or letting the stack pull you forward.',
      },
      {
        asset: '/media/photos/cable_row/finish.jpg',
        alt: 'Male demonstrator: Seated Cable Rows, position 2. Pull the handle toward your torso with elbows moving back. Keep your torso steady, then return slowly.',
        label: 'Finish position',
        caption:
          'Pull the handle toward your torso with elbows moving back. Keep your torso steady, then return slowly.',
      },
    ],
    attribution: {
      name: 'Free Exercise DB',
      url: 'https://github.com/yuhonas/free-exercise-db',
      license: 'Unlicense',
      revision: 'c8b21064cd8f2f36263125e21edb98eab00286b6',
    },
  },
  lat_pull: {
    kind: 'photos',
    frames: [
      {
        asset: '/media/photos/lat_pull/start.jpg',
        alt: 'Male demonstrator: Wide-Grip Lat Pulldown, position 1. Adjust the thigh pad and reach up with a comfortable grip. The photos show a wider grip; use a width you can control.',
        label: 'Start position',
        caption:
          'Adjust the thigh pad and reach up with a comfortable grip. The photos show a wider grip; use a width you can control.',
      },
      {
        asset: '/media/photos/lat_pull/finish.jpg',
        alt: 'Male demonstrator: Wide-Grip Lat Pulldown, position 2. Pull the bar toward the upper chest, in front of your head. Avoid swinging and return slowly.',
        label: 'Finish position',
        caption:
          'Pull the bar toward the upper chest, in front of your head. Avoid swinging and return slowly.',
      },
    ],
    attribution: {
      name: 'Free Exercise DB',
      url: 'https://github.com/yuhonas/free-exercise-db',
      license: 'Unlicense',
      revision: 'c8b21064cd8f2f36263125e21edb98eab00286b6',
    },
  },
  db_row: {
    kind: 'photos',
    frames: [
      {
        asset: '/media/photos/db_row/start.jpg',
        alt: 'Male demonstrator: One-Arm Dumbbell Row, position 1. Support your hand and knee on a stable bench. Let the dumbbell hang with your back position steady.',
        label: 'Start position',
        caption:
          'Support your hand and knee on a stable bench. Let the dumbbell hang with your back position steady.',
      },
      {
        asset: '/media/photos/db_row/finish.jpg',
        alt: 'Male demonstrator: One-Arm Dumbbell Row, position 2. Bring your elbow toward your hip without twisting your torso. Lower slowly and repeat on the other side.',
        label: 'Finish position',
        caption:
          'Bring your elbow toward your hip without twisting your torso. Lower slowly and repeat on the other side.',
      },
    ],
    attribution: {
      name: 'Free Exercise DB',
      url: 'https://github.com/yuhonas/free-exercise-db',
      license: 'Unlicense',
      revision: 'c8b21064cd8f2f36263125e21edb98eab00286b6',
    },
  },
  farmer: {
    kind: 'photos',
    frames: [
      {
        asset: '/media/photos/farmer/start.jpg',
        alt: "Male demonstrator: Farmer's Walk, position 1. Brace before picking up a weight in each hand. The photo uses carry handles; dumbbells work too. Start light and log weight per hand.",
        label: 'Start position',
        caption:
          'Brace before picking up a weight in each hand. The photo uses carry handles; dumbbells work too. Start light and log weight per hand.',
      },
      {
        asset: '/media/photos/farmer/finish.jpg',
        alt: "Male demonstrator: Farmer's Walk, position 2. Stand tall and walk with controlled steps on a clear path. Keep breathing, then set the weights down under control.",
        label: 'Finish position',
        caption:
          'Stand tall and walk with controlled steps on a clear path. Keep breathing, then set the weights down under control.',
      },
    ],
    attribution: {
      name: 'Free Exercise DB',
      url: 'https://github.com/yuhonas/free-exercise-db',
      license: 'Unlicense',
      revision: 'c8b21064cd8f2f36263125e21edb98eab00286b6',
    },
  },
  glute_bridge: {
    kind: 'photos',
    frames: [
      {
        asset: '/media/photos/glute_bridge/start.jpg',
        alt: 'Male demonstrator: Butt Lift (Bridge), position 1. Lie on your back with knees bent and feet planted. Keep your arms relaxed beside you.',
        label: 'Start position',
        caption:
          'Lie on your back with knees bent and feet planted. Keep your arms relaxed beside you.',
      },
      {
        asset: '/media/photos/glute_bridge/finish.jpg',
        alt: 'Male demonstrator: Butt Lift (Bridge), position 2. Press through your feet and lift your hips. Pause without arching your lower back, then lower slowly.',
        label: 'Finish position',
        caption:
          'Press through your feet and lift your hips. Pause without arching your lower back, then lower slowly.',
      },
    ],
    attribution: {
      name: 'Free Exercise DB',
      url: 'https://github.com/yuhonas/free-exercise-db',
      license: 'Unlicense',
      revision: 'c8b21064cd8f2f36263125e21edb98eab00286b6',
    },
  },
  deadlift: {
    kind: 'photos',
    frames: [
      {
        asset: '/media/photos/deadlift/start.jpg',
        alt: 'Male demonstrator: Barbell Deadlift, position 1. Set the bar close to your shins and brace before lifting. Begin with a light load and raise the starting height if needed for control.',
        label: 'Start position',
        caption:
          'Set the bar close to your shins and brace before lifting. Begin with a light load and raise the starting height if needed for control.',
      },
      {
        asset: '/media/photos/deadlift/finish.jpg',
        alt: 'Male demonstrator: Barbell Deadlift, position 2. Push through your feet to stand, keeping the bar close. Finish tall without leaning back, then lower under control.',
        label: 'Finish position',
        caption:
          'Push through your feet to stand, keeping the bar close. Finish tall without leaning back, then lower under control.',
      },
    ],
    attribution: {
      name: 'Free Exercise DB',
      url: 'https://github.com/yuhonas/free-exercise-db',
      license: 'Unlicense',
      revision: 'c8b21064cd8f2f36263125e21edb98eab00286b6',
    },
  },
  ohp: {
    kind: 'photos',
    frames: [
      {
        asset: '/media/photos/ohp/start.jpg',
        alt: 'Male demonstrator: Dumbbell Shoulder Press, position 1. Hold the dumbbells at shoulder height. The photos show the seated variation; use a stable bench with back support if seated.',
        label: 'Start position',
        caption:
          'Hold the dumbbells at shoulder height. The photos show the seated variation; use a stable bench with back support if seated.',
      },
      {
        asset: '/media/photos/ohp/finish.jpg',
        alt: 'Male demonstrator: Dumbbell Shoulder Press, position 2. Press overhead through a comfortable range without leaning back. Lower to shoulder height slowly. Log weight per hand.',
        label: 'Finish position',
        caption:
          'Press overhead through a comfortable range without leaning back. Lower to shoulder height slowly. Log weight per hand.',
      },
    ],
    attribution: {
      name: 'Free Exercise DB',
      url: 'https://github.com/yuhonas/free-exercise-db',
      license: 'Unlicense',
      revision: 'c8b21064cd8f2f36263125e21edb98eab00286b6',
    },
  },
  leg_press: {
    kind: 'photos',
    frames: [
      {
        asset: '/media/photos/leg_press/start.jpg',
        alt: 'Male demonstrator: Leg Press, position 1. Adjust the seat and safety stops. Start with a light load and feet planted; keep a slight knee bend rather than forcing a lockout.',
        label: 'Start position',
        caption:
          'Adjust the seat and safety stops. Start with a light load and feet planted; keep a slight knee bend rather than forcing a lockout.',
      },
      {
        asset: '/media/photos/leg_press/finish.jpg',
        alt: 'Male demonstrator: Leg Press, position 2. Lower only as far as you can keep your pelvis supported. Press away under control. Machine angles and loads vary; record your setup.',
        label: 'Finish position',
        caption:
          'Lower only as far as you can keep your pelvis supported. Press away under control. Machine angles and loads vary; record your setup.',
      },
    ],
    attribution: {
      name: 'Free Exercise DB',
      url: 'https://github.com/yuhonas/free-exercise-db',
      license: 'Unlicense',
      revision: 'c8b21064cd8f2f36263125e21edb98eab00286b6',
    },
  },
};

export function bundledPhotos(id: string): PhotoMedia | null {
  return Object.hasOwn(photoLibrary, id) ? structuredClone(photoLibrary[id]) : null;
}

import { safeHttpUrl } from './url'

export const exerciseImages = [
  { name: 'Press de banca con barra (GIF)', path: '/exercises/bench-press.gif' },
  { name: 'Press inclinado con mancuernas (GIF)', path: '/exercises/incline-db-press.gif' },
  { name: 'Press en suelo con mancuernas (GIF)', path: '/exercises/dumbbell-floor-press.gif' },
  { name: 'Flexiones de pecho (GIF)', path: '/exercises/push-up.gif' },
  { name: 'Jalón al pecho en polea (GIF)', path: '/exercises/lat-pulldown.gif' },
  { name: 'Remo con mancuerna a una mano (GIF)', path: '/exercises/single-arm-db-row.gif' },
  { name: 'Remo sentado en polea baja (GIF)', path: '/exercises/seated-cable-row.gif' },
  { name: 'Superman / Extensión dorsal (GIF)', path: '/exercises/superman.gif' },
  { name: 'Sentadilla a cajón o con barra (GIF)', path: '/exercises/box-squat.gif' },
  { name: 'Sentadilla con peso corporal (GIF)', path: '/exercises/bodyweight-squat.gif' },
  { name: 'Prensa de piernas (GIF)', path: '/exercises/leg-press.gif' },
  { name: 'Zancadas con mancuernas (GIF)', path: '/exercises/db-lunge.gif' },
  { name: 'Peso muerto rumano (GIF)', path: '/exercises/romanian-deadlift.gif' },
  { name: 'Curl femoral en máquina (GIF)', path: '/exercises/leg-curl.gif' },
  { name: 'Puente de glúteos / Hip Thrust (GIF)', path: '/exercises/glute-bridge.gif' },
  { name: 'Puente femoral unilateral (GIF)', path: '/exercises/single-leg-glute-bridge.gif' },
  { name: 'Press militar con mancuernas (GIF)', path: '/exercises/dumbbell-shoulder-press.gif' },
  { name: 'Elevaciones laterales (GIF)', path: '/exercises/lateral-raise.gif' },
  { name: 'Face Pull en polea (GIF)', path: '/exercises/face-pull.gif' },
  { name: 'Flexiones en pica / Pike Push-up (GIF)', path: '/exercises/pike-push-ups.gif' },
  { name: 'Curl de bíceps con mancuernas (GIF)', path: '/exercises/bicep-curl.gif' },
  { name: 'Extensión de tríceps en polea (GIF)', path: '/exercises/tricep-pushdown.gif' },
  { name: 'Extensión de tríceps con mancuerna (GIF)', path: '/exercises/dumbbell-tricep-extension.gif' },
  { name: 'Fondos en banco (GIF)', path: '/exercises/bench-dips.gif' },
  { name: 'Plancha abdominal (GIF)', path: '/exercises/plank.gif' },
  { name: 'Dead Bug / Bicho muerto (GIF)', path: '/exercises/dead-bug.gif' },
  { name: 'Elevación de talones / Pantorrilla (GIF)', path: '/exercises/calf-raise.gif' },
  { name: 'Movilidad 90/90 de cadera (GIF)', path: '/exercises/mobility-90-90.gif' },
  { name: 'Cat-Cow / Gato-Vaca (GIF)', path: '/exercises/cat-cow.gif' },
  { name: 'Escaladores / Paso del oso (GIF)', path: '/exercises/mountain-climbers.gif' },
]

const LEGACY_WEBP_TO_GIF: Record<string, string> = {
  '/exercises/bench-press-start.webp': '/exercises/bench-press.gif',
  '/exercises/bicep-curl-start.webp': '/exercises/bicep-curl.gif',
  '/exercises/box-squat-start.webp': '/exercises/box-squat.gif',
  '/exercises/glute-bridge-start.webp': '/exercises/glute-bridge.gif',
  '/exercises/lat-pulldown-start.webp': '/exercises/lat-pulldown.gif',
  '/exercises/plank-main.webp': '/exercises/plank.gif',
  '/exercises/romanian-deadlift-start.webp': '/exercises/romanian-deadlift.gif',
}

export function safeMediaUrl(value: string) {
  if (!value) return ''
  if (value in LEGACY_WEBP_TO_GIF) return value
  if (exerciseImages.some((image) => image.path === value)) return value
  return safeHttpUrl(value)
}

const KEYWORD_GIF_RULES: [RegExp, string][] = [
  [/inclinad/i, '/exercises/incline-db-press.gif'],
  [/suelo.*press|floor press|pecho.*mancuerna/i, '/exercises/dumbbell-floor-press.gif'],
  [/pica|pike/i, '/exercises/pike-push-ups.gif'],
  [/flexi[oó]n|push[- ]?up|lagartija/i, '/exercises/push-up.gif'],
  [/press.*banca|bench press/i, '/exercises/bench-press.gif'],
  [/jal[oó]n|dominada|pulldown|pull[- ]?up/i, '/exercises/lat-pulldown.gif'],
  [/remo.*polea|remo.*sentado|cable row/i, '/exercises/seated-cable-row.gif'],
  [/remo|row/i, '/exercises/single-arm-db-row.gif'],
  [/superman|lumbar|dorsal en suelo/i, '/exercises/superman.gif'],
  [/prensa|leg press/i, '/exercises/leg-press.gif'],
  [/zancada|b[uú]lgara|desplante|lunge/i, '/exercises/db-lunge.gif'],
  [/sentadilla.*corporal|sentadilla controlada|air squat/i, '/exercises/bodyweight-squat.gif'],
  [/sentadilla|squat/i, '/exercises/box-squat.gif'],
  [/peso muerto|deadlift|buenos d[ií]as/i, '/exercises/romanian-deadlift.gif'],
  [/curl femoral|femoral en m[aá]quina|leg curl/i, '/exercises/leg-curl.gif'],
  [/unilateral.*gl[uú]teo|puente femoral unilateral|single[- ]leg/i, '/exercises/single-leg-glute-bridge.gif'],
  [/puente|hip thrust|gl[uú]teo/i, '/exercises/glute-bridge.gif'],
  [/lateral/i, '/exercises/lateral-raise.gif'],
  [/face pull|posterior/i, '/exercises/face-pull.gif'],
  [/militar|press.*hombro|shoulder press|overhead/i, '/exercises/dumbbell-shoulder-press.gif'],
  [/b[ií]ceps|martillo|predicador|curl/i, '/exercises/bicep-curl.gif'],
  [/fondo|dip/i, '/exercises/bench-dips.gif'],
  [/tras nuca|patada|franc[eé]s|mancuerna.*tr[ií]ceps/i, '/exercises/dumbbell-tricep-extension.gif'],
  [/tr[ií]ceps|pushdown/i, '/exercises/tricep-pushdown.gif'],
  [/dead bug|bicho muerto|crunch|abdom/i, '/exercises/dead-bug.gif'],
  [/plancha|plank/i, '/exercises/plank.gif'],
  [/tal[oó]n|pantorrilla|gemelo|calf/i, '/exercises/calf-raise.gif'],
  [/cat[- ]?cow|gato|cuadrupedia/i, '/exercises/cat-cow.gif'],
  [/90\/90|movilidad|estiramiento/i, '/exercises/mobility-90-90.gif'],
  [/escalador|oso|burpee|climber|cardio/i, '/exercises/mountain-climbers.gif'],
]

const MUSCLE_GROUP_FALLBACK_GIF: Record<string, string> = {
  pecho: '/exercises/bench-press.gif',
  espalda: '/exercises/lat-pulldown.gif',
  hombros: '/exercises/dumbbell-shoulder-press.gif',
  'bíceps': '/exercises/bicep-curl.gif',
  biceps: '/exercises/bicep-curl.gif',
  'tríceps': '/exercises/tricep-pushdown.gif',
  triceps: '/exercises/tricep-pushdown.gif',
  'cuádriceps': '/exercises/box-squat.gif',
  cuadriceps: '/exercises/box-squat.gif',
  piernas: '/exercises/box-squat.gif',
  isquiotibiales: '/exercises/romanian-deadlift.gif',
  'glúteos': '/exercises/glute-bridge.gif',
  gluteos: '/exercises/glute-bridge.gif',
  core: '/exercises/plank.gif',
  pantorrillas: '/exercises/calf-raise.gif',
  movilidad: '/exercises/mobility-90-90.gif',
  'cuerpo completo': '/exercises/mountain-climbers.gif',
}

export function resolveExerciseMedia(mediaUrl?: string, exerciseName = '', muscleGroup = ''): string {
  if (mediaUrl) {
    if (mediaUrl in LEGACY_WEBP_TO_GIF) return LEGACY_WEBP_TO_GIF[mediaUrl]
    const checked = safeMediaUrl(mediaUrl)
    if (checked) return checked
  }

  for (const [pattern, gifPath] of KEYWORD_GIF_RULES) {
    if (pattern.test(exerciseName)) return gifPath
  }

  const normalizedMuscle = muscleGroup.trim().toLowerCase()
  if (normalizedMuscle && normalizedMuscle in MUSCLE_GROUP_FALLBACK_GIF) {
    return MUSCLE_GROUP_FALLBACK_GIF[normalizedMuscle]
  }

  return '/exercises/bodyweight-squat.gif'
}

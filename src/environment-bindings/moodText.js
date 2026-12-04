// The mood widget's strings in the languages of Ultra-Water (SCENE-ENVIRONMENT-SPEC §5.7 p.3):
// the module keeps English only (MOOD_TEXT_EN); main.js hands the scene's language to the widget
// with createMoodPad({ text }) and moodPad.setText(). Keys — those of MOOD_TEXT_EN.
import { MOOD_TEXT_EN } from '../environment/ui/moodPad.js';

/** @type {Record<'uk' | 'en' | 'es', typeof MOOD_TEXT_EN>} */
export const MOOD_TEXT = {
  uk: {
    lang: 'uk',
    button: 'Погода й час доби', arc: 'Час доби', pad: 'Погода',
    sliderV: 'Ясно — хмарно', sliderA: 'Тиша — вітер', quiet: 'Затихнути', flow: 'Плин дня',
    day: ['світанок', 'полудень', 'захід'],
    dayText: ['світанок', 'ранок', 'полудень', 'по обіді', 'захід'],
    vText: ['хмарно', 'радше хмарно', 'посередині', 'радше ясно', 'ясно'],
    aText: ['тиша', 'радше тихо', 'посередині', 'радше вітряно', 'вітер'],
    edges: { wind: 'вітер', quiet: 'тиша', cloudy: 'хмарно', clear: 'ясно' },
    invite: ['Зробіть вдих і довгий видих.', 'Спрямуйте внутрішній зір на те, що ви відчуваєте.',
      'Оберіть погоду, яка відповідає вашому стану або стану, до якого ви хотіли б прийти.'],
    names: { storm: 'Шторм', 'torn-clouds': 'Рвані хмари', breeze: 'Бриз', overcast: 'Похмуро',
      'sun-through-clouds': 'Сонце з-за хмар', 'warm-sun': 'Тепле сонце', fog: 'Туман',
      'quiet-cloudy': 'Тихо й хмарно', calm: 'Штиль' },
    words: { tension: 'напруга', 'too-much': 'забагато всього', excitement: 'хвилювання', focus: 'зібраність',
      joy: 'радість', energy: 'енергія', sadness: 'смуток', heaviness: 'важкість', balance: 'рівновага',
      ordinary: 'звичайно', contentment: 'задоволення', gratitude: 'вдячність', muted: 'приглушено',
      distant: 'віддалено', tiredness: 'втома', pensiveness: 'задумливість', calm: 'спокій', peace: 'умиротворення' },
  },
  en: MOOD_TEXT_EN,
  es: {
    lang: 'es',
    button: 'Tiempo y hora del día',
    arc: 'Hora del día',
    pad: 'Tiempo',
    sliderV: 'De despejado a nublado',
    sliderA: 'De calma a viento',
    quiet: 'Calmar',
    flow: 'Paso del día',
    day: ['amanecer', 'mediodía', 'atardecer'],
    dayText: ['amanecer', 'mañana', 'mediodía', 'tarde', 'atardecer'],
    vText: ['nublado', 'algo nublado', 'intermedio', 'algo despejado', 'despejado'],
    aText: ['calma', 'bastante tranquilo', 'intermedio', 'algo ventoso', 'viento'],
    edges: { wind: 'viento', quiet: 'calma', cloudy: 'nublado', clear: 'despejado' },
    invite: [
      'Inhala y exhala lentamente.',
      'Dirige tu atención a lo que sientes.',
      'Elige el tiempo que refleje cómo te sientes o cómo te gustaría sentirte.',
    ],
    names: {
      storm: 'Tormenta',
      'torn-clouds': 'Nubes dispersas',
      breeze: 'Brisa',
      overcast: 'Cielo cubierto',
      'sun-through-clouds': 'Sol entre las nubes',
      'warm-sun': 'Sol cálido',
      fog: 'Niebla',
      'quiet-cloudy': 'Nublado y en calma',
      calm: 'Calma',
    },
    words: {
      tension: 'tensión', 'too-much': 'demasiado a la vez', excitement: 'entusiasmo', focus: 'concentración',
      joy: 'alegría', energy: 'energía', sadness: 'tristeza', heaviness: 'pesadez', balance: 'equilibrio',
      ordinary: 'normalidad', contentment: 'satisfacción', gratitude: 'gratitud', muted: 'desánimo',
      distant: 'distancia', tiredness: 'cansancio', pensiveness: 'reflexión', calm: 'calma', peace: 'paz',
    },
  },
};

/** The strings for a scene language; an unknown one gets English. @param {string} locale */
export const moodTextOf = (locale) => Object.hasOwn(MOOD_TEXT, locale) ? MOOD_TEXT[/** @type {'uk' | 'en' | 'es'} */ (locale)] : MOOD_TEXT_EN;

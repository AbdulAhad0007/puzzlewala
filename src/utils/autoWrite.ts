export type Pt = readonly [number, number];
export type StrokePts = Pt[];

function linePts(a: Pt, b: Pt): StrokePts {
  return [a, b];
}

function arcPts(cx: number, cy: number, rx: number, ry: number, startDeg: number, endDeg: number, steps = 22): StrokePts {
  const out: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const rad = ((startDeg + ((endDeg - startDeg) * i) / steps) * Math.PI) / 180;
    out.push([cx + rx * Math.cos(rad), cy + ry * Math.sin(rad)]);
  }
  return out;
}

function shiftStrokes(strokes: StrokePts[], dx: number, dy: number): StrokePts[] {
  return strokes.map((st) => st.map(([x, y]) => [x + dx, y + dy] as const));
}

function polyPath(pts: StrokePts): string {
  if (pts.length === 0) return '';
  return pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
}

// Reusable Devanagari base components inside a 100x120 box (Shirorekha at y=28, baseline y=96).
const HINDI_A_BASE: StrokePts[] = [
  [...arcPts(37, 43, 15, 14, -140, 90, 18), ...arcPts(38, 76, 18, 18, -95, 165, 22)],
  linePts([42, 60], [66, 60]),
  linePts([66, 28], [66, 96]),
];

const HINDI_I_BODY: StrokePts[] = [
  linePts([52, 28], [52, 37]),
  [
    [52, 37],
    ...arcPts(47, 48, 17, 11, -75, -270, 18),
    ...arcPts(49, 70, 18, 12, -90, 130, 20),
    [31, 74],
    [28, 80],
    [34, 84],
    [64, 98],
  ],
];

const HINDI_AA_STROKE_LIST: StrokePts[] = [
  ...shiftStrokes(HINDI_A_BASE, -6, 0),
  linePts([76, 28], [76, 96]),
  linePts([42, 28], [86, 28]),
];

const HINDI_E_BASE: StrokePts[] = [
  [[33, 28], [33, 62], [58, 95]],
  [[66, 28], [66, 56], ...arcPts(52, 56, 14, 14, 0, 110, 14)],
  linePts([20, 28], [80, 28]),
];

const HINDI_DA_STROKES: StrokePts[] = [
  linePts([56, 28], [56, 38]),
  [...arcPts(44, 50, 14, 12, -45, -265, 16), ...arcPts(50, 76, 18, 16, -90, 155, 20)],
  linePts([22, 28], [78, 28]),
];

const HINDI_DHA_STROKES: StrokePts[] = [
  linePts([58, 28], [58, 44]),
  [...arcPts(48, 68, 21, 22, -65, -335, 24), ...arcPts(59, 75, 7, 7, 130, -210, 16)],
  linePts([22, 28], [80, 28]),
];

const HINDI_PA_STROKES: StrokePts[] = [
  [[32, 28], [32, 58], ...arcPts(50, 58, 18, 18, 180, 10, 18), [68, 54]],
  linePts([68, 28], [68, 96]),
  linePts([20, 28], [82, 28]),
];

/**
 * Natural handwriting strokes inside a 100x120 character box for English A-Z, Digits 0-9,
 * and every Devanagari Swar & Vyanjan in Hindi Varnmala.
 */
export const GLYPH_STROKES: Record<string, StrokePts[]> = {
  A: [linePts([50, 16], [20, 104]), linePts([50, 16], [80, 104]), linePts([30, 74], [70, 74])],
  B: [
    linePts([26, 16], [26, 104]),
    [[26, 16], [48, 16], ...arcPts(48, 38, 22, 22, -90, 90), [48, 60], [26, 60]],
    [[26, 60], [50, 60], ...arcPts(50, 82, 24, 22, -90, 90), [50, 104], [26, 104]],
  ],
  C: [arcPts(52, 60, 28, 44, -35, -325, 28)],
  D: [linePts([28, 16], [28, 104]), [[28, 16], [48, 16], ...arcPts(48, 60, 28, 44, -90, 90, 24), [48, 104], [28, 104]]],
  E: [
    linePts([28, 16], [28, 104]),
    linePts([28, 16], [74, 16]),
    linePts([28, 60], [64, 60]),
    linePts([28, 104], [74, 104]),
  ],
  F: [linePts([28, 16], [28, 104]), linePts([28, 16], [74, 16]), linePts([28, 60], [64, 60])],
  G: [
    arcPts(52, 60, 28, 44, -35, -360, 28),
    [[50, 62], [78, 62], [78, 102]],
  ],
  H: [linePts([26, 16], [26, 104]), linePts([74, 16], [74, 104]), linePts([26, 60], [74, 60])],
  I: [linePts([50, 16], [50, 104]), linePts([30, 16], [70, 16]), linePts([30, 104], [70, 104])],
  J: [[[70, 16], [70, 78], ...arcPts(48, 78, 22, 26, 0, 170, 20)], linePts([50, 16], [82, 16])],
  K: [linePts([28, 16], [28, 104]), linePts([74, 16], [28, 62]), linePts([44, 46], [76, 104])],
  L: [[[28, 16], [28, 104], [74, 104]]],
  M: [linePts([20, 16], [20, 104]), [[20, 16], [50, 70], [80, 16], [80, 104]]],
  N: [linePts([24, 16], [24, 104]), [[24, 16], [76, 104], [76, 16]]],
  O: [arcPts(50, 60, 28, 44, -90, -450, 32)],
  P: [linePts([28, 16], [28, 104]), [[28, 16], [50, 16], ...arcPts(50, 40, 24, 24, -90, 90, 20), [50, 64], [28, 64]]],
  Q: [arcPts(50, 58, 28, 42, -90, -450, 32), linePts([56, 78], [80, 108])],
  R: [
    linePts([28, 16], [28, 104]),
    [[28, 16], [50, 16], ...arcPts(50, 40, 24, 24, -90, 90, 20), [50, 64], [28, 64]],
    linePts([48, 64], [76, 104]),
  ],
  S: [[...arcPts(50, 38, 22, 22, -25, -270, 22), ...arcPts(50, 82, 24, 22, -90, 160, 22)]],
  T: [linePts([20, 16], [80, 16]), linePts([50, 16], [50, 104])],
  U: [[[24, 16], [24, 72], ...arcPts(50, 72, 26, 32, 180, 0, 22), [76, 16]]],
  V: [[[22, 16], [50, 104], [78, 16]]],
  W: [[[16, 16], [34, 104], [50, 48], [66, 104], [84, 16]]],
  X: [linePts([24, 16], [76, 104]), linePts([76, 16], [24, 104])],
  Y: [linePts([24, 16], [50, 60]), linePts([76, 16], [50, 60]), linePts([50, 60], [50, 104])],
  Z: [[[24, 16], [76, 16], [24, 104], [76, 104]]],

  '0': [arcPts(50, 60, 26, 44, -90, -450, 32)],
  '1': [[[34, 34], [52, 16], [52, 104]], linePts([32, 104], [70, 104])],
  '2': [[...arcPts(50, 38, 24, 22, 195, 385, 22), [24, 104], [76, 104]]],
  '3': [arcPts(48, 38, 22, 22, 200, 450, 22), arcPts(50, 82, 24, 22, -90, 160, 22)],
  '4': [[[64, 16], [22, 76], [78, 76]], linePts([64, 16], [64, 104])],
  '5': [[[74, 16], [30, 16], [28, 56], ...arcPts(50, 78, 25, 26, 230, 510, 26)]],
  '6': [[...arcPts(54, 48, 28, 32, -55, -185, 16), [26, 78], ...arcPts(50, 78, 24, 26, 180, 540, 28)]],
  '7': [[[24, 16], [76, 16], [38, 104]]],
  '8': [arcPts(50, 37, 21, 21, 90, 450, 26), arcPts(50, 81, 24, 23, 270, 630, 26)],
  '9': [arcPts(50, 42, 24, 25, 0, -360, 28), [[74, 42], [74, 70], ...arcPts(50, 70, 24, 34, 0, 135, 18)]],

  // Hindi Swar (Vowels)
  'अ': [...HINDI_A_BASE, linePts([48, 28], [80, 28])],
  'आ': HINDI_AA_STROKE_LIST,
  'इ': [...HINDI_I_BODY, linePts([22, 28], [78, 28])],
  'ई': [
    ...HINDI_I_BODY,
    linePts([22, 28], [78, 28]),
    [[50, 28], [46, 17], ...arcPts(58, 17, 12, 8, 180, 340, 16)],
  ],
  'उ': [
    [...arcPts(48, 43, 17, 15, -140, 90, 18), ...arcPts(49, 76, 20, 19, -95, 165, 22)],
    linePts([24, 28], [76, 28]),
  ],
  'ऊ': [
    [...arcPts(42, 43, 16, 15, -140, 90, 18), ...arcPts(43, 76, 19, 19, -95, 165, 22)],
    [...arcPts(60, 68, 16, 15, -140, 25, 18), [73, 88]],
    linePts([20, 28], [82, 28]),
  ],
  'ऋ': [
    linePts([50, 28], [50, 96]),
    [[24, 44], [50, 58], [26, 86]],
    [[50, 58], [68, 42], ...arcPts(70, 52, 12, 10, -45, 210, 14), ...arcPts(66, 76, 13, 14, -90, 200, 16)],
    linePts([18, 28], [84, 28]),
  ],
  'ए': HINDI_E_BASE,
  'ऐ': [
    ...HINDI_E_BASE,
    [[64, 28], [46, 12], ...arcPts(42, 12, 5, 5, 0, 360, 12)],
  ],
  'ओ': [
    ...HINDI_AA_STROKE_LIST,
    [[76, 28], [54, 12], ...arcPts(50, 12, 5, 5, 0, 360, 12)],
  ],
  'औ': [
    ...HINDI_AA_STROKE_LIST,
    [[76, 28], [48, 13], ...arcPts(44, 13, 4.5, 4.5, 0, 360, 12)],
    [[76, 28], [68, 11], ...arcPts(64, 11, 4.5, 4.5, 0, 360, 12)],
  ],
  'अं': [
    ...HINDI_A_BASE,
    linePts([48, 28], [80, 28]),
    arcPts(66, 13, 5, 5, 0, 360, 14),
  ],
  'अः': [
    ...shiftStrokes(HINDI_A_BASE, -6, 0),
    linePts([42, 28], [72, 28]),
    arcPts(78, 50, 5, 5, 0, 360, 14),
    arcPts(78, 76, 5, 5, 0, 360, 14),
  ],

  // Hindi Vyanjan (Consonants)
  'क': [
    linePts([50, 28], [50, 96]),
    arcPts(35, 58, 15, 14, 0, -360, 24),
    [[50, 58], ...arcPts(65, 62, 15, 16, -90, 75, 18)],
    linePts([18, 28], [82, 28]),
  ],
  'ख': [
    [...arcPts(36, 40, 12, 12, -145, 45, 16), [26, 72], ...arcPts(48, 72, 22, 16, 175, 10, 18), [72, 74]],
    arcPts(61, 58, 11, 12, 0, -360, 22),
    linePts([72, 28], [72, 96]),
    linePts([20, 28], [84, 28]),
  ],
  'ग': [
    [[36, 28], [36, 66], ...arcPts(28, 66, 8, 8, 0, 250, 16)],
    linePts([66, 28], [66, 96]),
    linePts([20, 28], [80, 28]),
  ],
  'घ': [
    [...arcPts(43, 43, 15, 14, 215, 85, 16), ...arcPts(46, 71, 18, 15, 235, 15, 20), [68, 64]],
    linePts([68, 28], [68, 96]),
    linePts([20, 28], [82, 28]),
  ],
  'ङ': [
    ...shiftStrokes(HINDI_DA_STROKES, -4, 0),
    arcPts(76, 56, 4.5, 4.5, 0, 360, 14),
  ],
  'च': [
    [[22, 54], [42, 54], ...arcPts(52, 62, 16, 18, 165, 10, 18), [68, 54]],
    linePts([68, 28], [68, 96]),
    linePts([20, 28], [82, 28]),
  ],
  'छ': [
    [...arcPts(43, 42, 14, 13, 215, 80, 16), ...arcPts(46, 70, 18, 16, 225, -20, 20), ...arcPts(57, 63, 7, 7, 15, -290, 18)],
    linePts([58, 28], [58, 56]),
    linePts([20, 28], [78, 28]),
  ],
  'ज': [
    [[24, 54], ...arcPts(35, 68, 16, 16, 175, -15, 18)],
    linePts([48, 56], [70, 56]),
    linePts([70, 28], [70, 96]),
    linePts([20, 28], [82, 28]),
  ],
  'झ': [
    ...shiftStrokes(HINDI_I_BODY, -12, 0),
    linePts([48, 62], [72, 62]),
    linePts([72, 28], [72, 96]),
    linePts([18, 28], [84, 28]),
  ],
  'ञ': [
    [...arcPts(36, 58, 16, 18, -130, 130, 20), [36, 76]],
    linePts([52, 58], [68, 58]),
    linePts([68, 28], [68, 96]),
    linePts([20, 28], [82, 28]),
  ],
  'ट': [
    linePts([58, 28], [58, 44]),
    arcPts(48, 68, 21, 22, -65, -315, 24),
    linePts([22, 28], [80, 28]),
  ],
  'ठ': [
    linePts([50, 28], [50, 44]),
    arcPts(50, 68, 21, 23, -90, -450, 28),
    linePts([22, 28], [78, 28]),
  ],
  'ड': HINDI_DA_STROKES,
  'ढ': HINDI_DHA_STROKES,
  'ण': [
    [[26, 28], [26, 62], ...arcPts(39, 62, 13, 18, 180, 0, 18), [52, 28]],
    linePts([68, 28], [68, 96]),
    linePts([18, 28], [82, 28]),
  ],
  'त': [
    linePts([68, 28], [68, 96]),
    [[68, 54], ...arcPts(48, 72, 18, 18, -70, -185, 18), [31, 94]],
    linePts([20, 28], [80, 28]),
  ],
  'थ': [
    [...arcPts(35, 41, 10, 10, -20, -340, 20), ...arcPts(48, 64, 17, 16, 170, 15, 18), [68, 56]],
    linePts([68, 28], [68, 96]),
    linePts([54, 28], [82, 28]),
  ],
  'द': [
    linePts([58, 28], [58, 42]),
    [...arcPts(47, 62, 19, 19, -55, -320, 22), [56, 72], [50, 68], [46, 74], [52, 79], [66, 98]],
    linePts([22, 28], [78, 28]),
  ],
  'ध': [
    arcPts(36, 39, 8.5, 8.5, 0, -320, 18),
    [...arcPts(44, 49, 14, 13, 210, 75, 16), ...arcPts(47, 72, 18, 15, 230, 15, 20), [68, 64]],
    linePts([68, 28], [68, 96]),
    linePts([54, 28], [82, 28]),
  ],
  'न': [
    [[68, 56], [28, 56], ...arcPts(27, 63, 7, 7, -90, -430, 16)],
    linePts([68, 28], [68, 96]),
    linePts([20, 28], [82, 28]),
  ],
  'प': HINDI_PA_STROKES,
  'फ': [
    [[28, 28], [28, 54], ...arcPts(39, 54, 11, 14, 180, 10, 14), [50, 52]],
    linePts([50, 28], [50, 96]),
    [[50, 54], ...arcPts(66, 62, 15, 16, -90, 75, 18)],
    linePts([18, 28], [82, 28]),
  ],
  'ब': [
    arcPts(48, 58, 20, 21, 0, -360, 26),
    linePts([35, 45], [61, 71]),
    linePts([68, 28], [68, 96]),
    linePts([20, 28], [82, 28]),
  ],
  'भ': [
    arcPts(34, 40, 8.5, 8.5, 0, -330, 18),
    [[42, 40], [42, 74], ...arcPts(34, 74, 8, 8, 0, 270, 16), [38, 65], [68, 65]],
    linePts([68, 28], [68, 96]),
    linePts([54, 28], [82, 28]),
  ],
  'म': [
    [[34, 28], [34, 72], ...arcPts(27, 72, 7, 7, 0, 270, 16), [32, 64], [68, 64]],
    linePts([68, 28], [68, 96]),
    linePts([20, 28], [82, 28]),
  ],
  'य': [
    [[30, 32], ...arcPts(39, 44, 12, 14, -90, 105, 14), ...arcPts(45, 68, 19, 14, 150, 10, 18), [68, 62]],
    linePts([68, 28], [68, 96]),
    linePts([20, 28], [82, 28]),
  ],
  'र': [
    [[34, 30], ...arcPts(48, 48, 16, 17, -110, 100, 18), [36, 65], [30, 59], [36, 54], [66, 94]],
    linePts([22, 28], [78, 28]),
  ],
  'ल': [
    [[30, 88], ...arcPts(37, 70, 14, 18, 195, 345, 16), ...arcPts(57, 62, 11, 11, 180, 360, 14)],
    linePts([68, 28], [68, 96]),
    linePts([20, 28], [82, 28]),
  ],
  'व': [
    arcPts(48, 58, 19, 18, 0, -360, 24),
    linePts([67, 28], [67, 96]),
    linePts([22, 28], [80, 28]),
  ],
  'श': [
    arcPts(36, 40, 9.5, 9.5, 0, 360, 18),
    [[45, 40], ...arcPts(43, 56, 15, 16, -45, 115, 16), [28, 70], [24, 63], [32, 60], [54, 94]],
    linePts([72, 28], [72, 96]),
    linePts([58, 28], [84, 28]),
  ],
  'ष': [
    HINDI_PA_STROKES[0],
    linePts([34, 40], [66, 70]),
    HINDI_PA_STROKES[1],
    HINDI_PA_STROKES[2],
  ],
  'स': [
    [[30, 32], ...arcPts(38, 48, 14, 14, -95, 100, 16), [26, 62], [22, 57], [28, 53], [48, 94]],
    linePts([46, 58], [70, 58]),
    linePts([70, 28], [70, 96]),
    linePts([20, 28], [82, 28]),
  ],
  'ह': [
    linePts([54, 28], [54, 40]),
    [...arcPts(45, 49, 13, 10, -50, -255, 14), ...arcPts(49, 76, 20, 18, -95, -310, 20)],
    arcPts(52, 70, 11, 10, -40, 130, 14),
    linePts([22, 28], [78, 28]),
  ],
  'क्ष': [
    [...arcPts(35, 39, 10, 9, -20, -340, 18), ...arcPts(36, 56, 14, 12, -110, 105, 16), ...arcPts(34, 76, 13, 12, -90, 160, 18), [44, 94]],
    linePts([46, 56], [70, 56]),
    linePts([70, 28], [70, 96]),
    linePts([54, 28], [84, 28]),
  ],
  'त्र': [
    linePts([66, 28], [66, 96]),
    [[66, 56], [42, 44], [28, 50]],
    linePts([66, 56], [28, 88]),
    linePts([20, 28], [82, 28]),
  ],
  'ज्ञ': [
    [[26, 52], [44, 52], ...arcPts(40, 65, 14, 13, -80, 145, 18), [28, 72], [44, 94]],
    linePts([44, 52], [70, 52]),
    linePts([70, 28], [70, 96]),
    linePts([18, 28], [84, 28]),
  ],
  'श्र': [
    [...arcPts(35, 42, 10, 9, 170, -160, 18), [42, 50], [68, 56]],
    linePts([54, 54], [28, 86]),
    linePts([68, 28], [68, 96]),
    linePts([52, 28], [84, 28]),
  ],
  'ड़': [
    ...HINDI_DA_STROKES,
    arcPts(48, 102, 4.5, 4.5, 0, 360, 14),
  ],
  'ढ़': [
    ...HINDI_DHA_STROKES,
    arcPts(48, 102, 4.5, 4.5, 0, 360, 14),
  ],
};

export interface MeasuredStroke {
  pts: StrokePts;
  cum: number[];
  len: number;
  fullPath: string;
}

function measureStroke(raw: StrokePts): MeasuredStroke {
  const cum = [0];
  let total = 0;
  for (let i = 1; i < raw.length; i++) {
    const dx = raw[i][0] - raw[i - 1][0];
    const dy = raw[i][1] - raw[i - 1][1];
    total += Math.hypot(dx, dy);
    cum.push(total);
  }
  return { pts: raw, cum, len: Math.max(1, total), fullPath: polyPath(raw) };
}

export function sliceStroke(s: MeasuredStroke, ratio: number): { d: string; tip: Pt } {
  if (ratio <= 0) return { d: '', tip: s.pts[0] };
  if (ratio >= 1) return { d: s.fullPath, tip: s.pts[s.pts.length - 1] };
  const target = s.len * ratio;
  const out: Pt[] = [s.pts[0]];
  for (let i = 1; i < s.pts.length; i++) {
    if (s.cum[i] < target) {
      out.push(s.pts[i]);
    } else {
      const segLen = Math.max(0.001, s.cum[i] - s.cum[i - 1]);
      const t = (target - s.cum[i - 1]) / segLen;
      const tip: Pt = [
        s.pts[i - 1][0] + (s.pts[i][0] - s.pts[i - 1][0]) * t,
        s.pts[i - 1][1] + (s.pts[i][1] - s.pts[i - 1][1]) * t,
      ];
      out.push(tip);
      return { d: polyPath(out), tip };
    }
  }
  return { d: s.fullPath, tip: s.pts[s.pts.length - 1] };
}

const CHAR_CELL = 100;
const CHAR_STEP = 92;

export interface StrokePlan {
  kind: 'vector';
  strokes: MeasuredStroke[];
  viewWidth: number;
  totalLen: number;
  strokeWidth: number;
}

export interface TextPlan {
  kind: 'text';
  text: string;
}

/** Build an auto-writing plan for any glyph/word (stroke-by-stroke vectors for all A-Z, 0-9, and Hindi). */
export function buildWritePlan(rawText: string): StrokePlan | TextPlan {
  const trimmed = rawText.trim();
  if (!trimmed) return { kind: 'text', text: '' };

  // Match whole Devanagari conjunct/ligature glyphs (e.g. 'अं', 'त्र', 'ड़') before splitting characters.
  const exactDefs =
    GLYPH_STROKES[trimmed] ??
    GLYPH_STROKES[trimmed.normalize('NFC')] ??
    GLYPH_STROKES[trimmed.normalize('NFD')];
  if (exactDefs) {
    const strokes = exactDefs.map(measureStroke);
    const totalLen = strokes.reduce((acc, s) => acc + s.len, 0);
    return { kind: 'vector', strokes, viewWidth: CHAR_CELL, totalLen, strokeWidth: 9.2 };
  }

  const upper = trimmed.toUpperCase();
  const chars = [...upper];
  const canVector = chars.some((c) => c !== ' ') && chars.every((ch) => ch === ' ' || Boolean(GLYPH_STROKES[ch]));
  if (!canVector) return { kind: 'text', text: trimmed };

  const strokes: MeasuredStroke[] = [];
  let cursorX = 0;
  for (const ch of chars) {
    if (ch === ' ') {
      cursorX += 56;
      continue;
    }
    const defs = GLYPH_STROKES[ch];
    for (const st of defs) {
      const shifted: StrokePts = st.map(([x, y]) => [x + cursorX, y] as const);
      strokes.push(measureStroke(shifted));
    }
    cursorX += CHAR_STEP;
  }
  const viewWidth = Math.max(CHAR_CELL, cursorX + (CHAR_CELL - CHAR_STEP));
  const totalLen = strokes.reduce((acc, s) => acc + s.len, 0);
  const nonSpaceCount = chars.filter((c) => c !== ' ').length;
  const strokeWidth = nonSpaceCount <= 1 ? 10.5 : nonSpaceCount <= 4 ? 9.5 : 8.5;
  return { kind: 'vector', strokes, viewWidth, totalLen, strokeWidth };
}

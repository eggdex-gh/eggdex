/**
 * Pixel-art sprites for the Egg Debt Clock, authored as character grids so the
 * art matches the pixel font on that page. `.` is transparent.
 */
export type PixelMap = readonly string[]

export const PIXEL_PALETTE: Record<string, string> = {
  K: '#1a1410',
  W: '#fff8ee',
  S: '#e6d5bd',
  Y: '#f5b942',
  D: '#d4920f',
}

export const EGG_WHOLE: PixelMap = [
  '.....KK.....',
  '...KKWWKK...',
  '..KWWWWWWK..',
  '.KWWWWWWWWK.',
  '.KWWWWWWWWK.',
  'KWWWWWWWWWWK',
  'KWWWWWWWWWWK',
  'KWWWWWWWWWWK',
  'KWWWWWWWWWWK',
  'KWWWWWWWWSWK',
  'KWWWWWWWSSWK',
  '.KWWWWWWSSK.',
  '.KWWWWWWSSK.',
  '..KWWWWWSK..',
  '...KWWWWK...',
  '....KKKK....',
]

/** Top half of a cracked egg — rows 0-7 of the whole egg, with a jagged rim. */
export const EGG_TOP: PixelMap = [
  '.....KK.....',
  '...KKWWKK...',
  '..KWWWWWWK..',
  '.KWWWWWWWWK.',
  '.KWWWWWWWWK.',
  'KWWWWWWWWWWK',
  'KWWWWWWWWWWK',
  'KKWKKWWKKWKK',
]

/** Bottom half — drawn at y=8 so it lines up under EGG_TOP. */
export const EGG_BOTTOM: PixelMap = [
  'KKWWKKWWKKWK',
  'KWWWWWWWWWWK',
  'KWWWWWWWWSWK',
  'KWWWWWWWSSWK',
  '.KWWWWWWSSK.',
  '.KWWWWWWSSK.',
  '..KWWWWWSK..',
  '...KWWWWK...',
  '....KKKK....',
]

export const EGG_YOLK: PixelMap = [
  '...DDDD...',
  '..DYYYYD..',
  '.DYYWYYYD.',
  'DYYYYYYYYD',
  'DYYYYYYYYD',
  '.DYYYYYYD.',
  '..DYYYYD..',
  '...DDDD...',
]

export const CRACK_LINE: PixelMap = ['.K.K...K.K..', 'K...K.K...K.']

export const EGG_SPLATS: readonly PixelMap[] = [
  [
    '....W......W....',
    '..W.WW....WWW...',
    '.WWWWWWWWWWWWW..',
    'WWWWWWYYYYWWWWW.',
    '.WWWWYYYYYYWWWWW',
    'WWWWWYYYYYYWWWW.',
    '.WWWWWYYYYWWWWWW',
    'WWWWWWWWWWWWWW..',
    '..WWWW.WWWWWW...',
    '.W...W...WW..W..',
    '.....W....W.....',
    '..........W.....',
  ],
  [
    '..W....W........',
    '.WWW..WWW...W...',
    'WWWWWWWWWWWWWW..',
    '.WWWWYYYYWWWWWW.',
    'WWWWYYYYYYWWWWW.',
    '.WWWYYYYYYYWWWW.',
    'WWWWWYYYYYWWWWWW',
    '.WWWWWWWWWWWWW..',
    '..W.WWWWWW..W...',
    '.....W...WW.....',
    '..W.......W.....',
    '................',
  ],
  [
    '.....W.....W....',
    '...WWW...WWW....',
    '..WWWWWWWWWWWW..',
    '.WWWWWYYYYWWWWW.',
    'WWWWWYYYYYYWWWW.',
    'WWWWYYYYYYYWWWWW',
    '.WWWWWYYYYWWWWW.',
    '..WWWWWWWWWWWW..',
    '.WW.WWWW.WWWW...',
    'W..W...W...W.W..',
    '...........W....',
    '....W...........',
  ],
]

export function pixelMapWidth(map: PixelMap): number {
  return map.reduce((width, row) => Math.max(width, row.length), 0)
}

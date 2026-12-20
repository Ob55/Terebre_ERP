import { Font } from '@react-pdf/renderer'

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'

Font.register({
  family: 'Heading',
  fonts: [
    { src: `${BASE}/fonts/century-gothic.ttf` },
    { src: `${BASE}/fonts/century-gothic-bold.ttf`, fontWeight: 700 },
  ],
})

Font.register({
  family: 'Body',
  fonts: [
    { src: `${BASE}/fonts/calibri.ttf` },
    { src: `${BASE}/fonts/calibri-bold.ttf`, fontWeight: 700 },
  ],
})

Font.registerHyphenationCallback((word) => [word])

import type { EssayMeta } from '../types'

export const meta: EssayMeta = {
  slug: 'qr-code',
  status: 'published',
  title: 'How a QR code survives damage',
  promise: 'Why a scratched or logo-covered code still scans',
  published: '2026-12-25',
  updated: '2026-12-25',
  factsChecked: '2026-12-25',
  // 1,565 words at 200 a minute, and 40 seconds for each of the seven figures.
  readingMinutes: 12,
  signatureFigure: 1,
  sources: [
    {
      title: 'ISO/IEC 18004, QR code bar code symbology specification (2024; the numbers here follow the 2006 edition)',
      publisher: 'ISO/IEC',
      url: 'https://www.iso.org/standard/83389.html',
    },
    {
      title: 'Error Correction Feature',
      publisher: 'Denso Wave',
      url: 'https://www.qrcode.com/en/about/error_correction.html',
    },
    {
      title: 'Information capacity and versions of the QR Code',
      publisher: 'Denso Wave',
      url: 'https://www.qrcode.com/en/about/version.html',
    },
    {
      title: 'Point for determining the code area',
      publisher: 'Denso Wave',
      url: 'https://www.qrcode.com/en/howto/code.html',
    },
    { title: 'History of QR Code', publisher: 'Denso Wave', url: 'https://www.qrcode.com/en/history/' },
    { title: 'FAQ', publisher: 'Denso Wave', url: 'https://www.qrcode.com/en/faq.html' },
    {
      title: 'QR Code generator library',
      publisher: 'Project Nayuki',
      url: 'https://github.com/nayuki/QR-Code-generator',
    },
    { title: 'ZXing', publisher: 'ZXing project', url: 'https://github.com/zxing/zxing' },
  ],
  sourcesNote: 'QR Code is a registered trademark of Denso Wave Incorporated.',
}

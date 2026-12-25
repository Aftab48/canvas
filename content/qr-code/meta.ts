import type { EssayMeta } from '../types'

export const meta: EssayMeta = {
  slug: 'qr-code',
  status: 'published',
  title: 'How a QR code survives damage',
  promise: 'Why a scratched or logo-covered code still scans',
  published: '2026-12-25',
  updated: '2026-12-25',
  factsChecked: '2026-12-25',
  // 1,564 words at 200 a minute, and 40 seconds for each of the seven figures.
  readingMinutes: 12,
  signatureFigure: 1,
  sources: [
    {
      title:
        'ISO/IEC 18004:2024, QR code bar code symbology specification, preview of the current edition (the tables were checked against the 2006 edition)',
      publisher: 'ISO/IEC, at VDE Verlag',
      url: 'https://www.vde-verlag.de/iec-normen/preview-pdf/info_isoiec18004%7Bed4.0%7Den.pdf',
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
    {
      title: 'qr, a QR code generator and reader (the second reader in the last section)',
      publisher: 'Paul Miller',
      url: 'https://github.com/paulmillr/qr',
    },
  ],
  sourcesNote: 'QR Code is a registered trademark of Denso Wave Incorporated.',
}

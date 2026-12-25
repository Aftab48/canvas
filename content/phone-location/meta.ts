import type { EssayMeta } from '../types'

export const meta: EssayMeta = {
  slug: 'phone-location',
  status: 'published',
  title: 'How your phone finds you',
  promise: 'How a phone turns radio signals into a blue dot',
  published: '2026-12-25',
  updated: '2026-12-25',
  factsChecked: '2026-12-25',
  // 1,565 words at 200 a minute, and 40 seconds for each of the seven figures.
  readingMinutes: 12,
  signatureFigure: 1,
  sources: [
    { title: 'GPS Accuracy', publisher: 'GPS.gov', url: 'https://www.gps.gov/gps-accuracy' },
    {
      title: 'The World’s First GPS MOOC & Worldwide Lab using Smartphones (slides, November 2015)',
      publisher: 'Frank van Diggelen and Per Enge, Stanford PNT',
      url: 'https://web.stanford.edu/group/scpnt/pnt/PNT15/2015_Presentation_Files/I15-vanDiggelen-GPS_MOOC-Smartphones.pdf',
    },
    { title: 'FAQ (satellites as lighthouses)', publisher: 'GPS.gov', url: 'https://www.gps.gov/faq' },
    { title: 'Space Segment', publisher: 'GPS.gov', url: 'https://www.gps.gov/space-segment' },
    {
      title: 'GPS Frequently Asked Questions',
      publisher: 'US Coast Guard Navigation Center',
      url: 'https://www.navcen.uscg.gov/gps-frequently-asked-questions',
    },
    { title: 'FAQ on Navigation', publisher: 'ISRO', url: 'https://www.isro.gov.in/FAQ_Navigation.html' },
    { title: 'Speed of light in vacuum', publisher: 'NIST', url: 'https://physics.nist.gov/cgi-bin/cuu/Value?c' },
    {
      title: 'IS-GPS-200N, Interface Specification',
      publisher: 'US Space Force, at the US Coast Guard Navigation Center',
      url: 'https://www.navcen.uscg.gov/sites/default/files/pdf/gps/IS-GPS-200N.pdf',
    },
    {
      title: 'GPS Navigation Message',
      publisher: 'ESA Navipedia',
      url: 'https://gssc.esa.int/navipedia/index.php/GPS_Navigation_Message',
    },
    {
      title: 'TS 38.305, UE positioning in NG-RAN',
      publisher: '3GPP and ETSI',
      url: 'https://www.etsi.org/deliver/etsi_ts/138300_138399/138305/17.00.00_60/ts_138305v170000p.pdf',
    },
    {
      title: 'IRNSS-1F successfully completed its mission life of 10 years, 13 March 2026',
      publisher: 'ISRO',
      url: 'https://www.isro.gov.in/IRNSS-F_successfully.html',
    },
    {
      title: 'Operational status of NavIC constellation, 29 July 2026',
      publisher: 'Press Information Bureau, Government of India',
      url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2291079&reg=48&lang=1',
    },
    {
      title: 'Update on GSLV-F18/NVS-03 Mission, 4 December 2026',
      publisher: 'ISRO',
      url: 'https://www.isro.gov.in/Update_on_GSLV_F18_NVS_03.html',
    },
    {
      title: 'GPS Operational Advisory, 24 December 2026',
      publisher: 'US Coast Guard Navigation Center',
      url: 'https://www.navcen.uscg.gov/sites/default/files/gps/opsadvisory/current_opsadvisory.oa1',
    },
    {
      title: 'GLONASS constellation status',
      publisher: 'Roscosmos, Information and Analysis Centre',
      url: 'https://glonass-iac.ru/en/sostavOG/',
    },
    {
      title: 'Constellation Information (Galileo)',
      publisher: 'European GNSS Service Centre',
      url: 'https://www.gsc-europa.eu/system-service-status/constellation-information',
    },
    {
      title: 'BDS Constellation Status (BeiDou)',
      publisher: 'CSNO Test and Assessment Research Center',
      url: 'https://www.csno-tarc.cn/status/constellation?lang=en',
    },
    {
      title: 'iPhone 17 Technical Specifications (India)',
      publisher: 'Apple',
      url: 'https://www.apple.com/in/iphone-17/specs/',
    },
    {
      title: 'Pixel 10 specs (India)',
      publisher: 'Google',
      url: 'https://store.google.com/in/product/pixel_10_specs?hl=en-IN',
    },
    {
      title: 'Relativistic Effects in the Global Positioning System',
      publisher: 'Neil Ashby, AAPT',
      url: 'https://www.aapt.org/doorway/tgru/articles/ashbyarticle.pdf',
    },
    {
      title: 'Relativity and the Global Positioning System, May 2002',
      publisher: 'Neil Ashby, Physics Today',
      url: 'https://physicstoday.aip.org/features/relativity-and-the-global-positioning-system',
    },
    {
      title: 'Inside the box: GPS and relativity, 9 October 2023',
      publisher: 'Pratap Misra, GPS World',
      url: 'https://www.gpsworld.com/inside-the-box-gps-and-relativity/',
    },
    {
      title: 'Dilution of Precision, May 1999',
      publisher: 'Richard Langley, GPS World',
      url: 'http://gauss.gge.unb.ca/papers.pdf/gpsworld.may99.pdf',
    },
    {
      title: 'Intelligent GNSS Positioning using 3D Mapping, 2016',
      publisher: 'Groves and others, University College London',
      url: 'https://discovery.ucl.ac.uk/id/eprint/1524033/2/Groves_INC2016%20Groves%20et%20al%20EDITED.pdf',
    },
    {
      title: 'Find & improve your location’s accuracy in Google Maps',
      publisher: 'Google',
      url: 'https://support.google.com/maps/answer/2839911',
    },
    {
      title: 'Manage your Android device’s location settings',
      publisher: 'Google',
      url: 'https://support.google.com/android/answer/3467281',
    },
    {
      title: 'Location Services and Privacy',
      publisher: 'Apple',
      url: 'https://www.apple.com/legal/privacy/data/en/location-services/',
    },
  ],
}

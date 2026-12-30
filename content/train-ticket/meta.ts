import type { EssayMeta } from '../types'

const ENQUIRY = 'CRIS, the railways’ enquiry site'
const PIB = 'Press Information Bureau'

export const meta: EssayMeta = {
  slug: 'train-ticket',
  status: 'published',
  title: 'How a waitlisted train ticket gets confirmed',
  promise: 'What has to come free before your WL turns into CNF',
  published: '2026-12-30',
  updated: '2026-12-30',
  factsChecked: '2026-12-30',
  // About 1,600 words at 200 a minute, and a little over half a minute for each of the seven figures.
  readingMinutes: 12,
  signatureFigure: 1,
  sources: [
    {
      title: 'PNR enquiry, with its table of symbols (the two status columns, CNF, RAC and the letters before WL)',
      publisher: ENQUIRY,
      url: 'https://www.indianrail.gov.in/enquiry/PNR/PnrEnquiry.html',
    },
    {
      title: 'Lok Sabha question 666, 23 July 2025 (the order of booking, and what moves the list)',
      publisher: 'Lok Sabha',
      url: 'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/185/AU666_PLFFfc.pdf?source=lsapps',
    },
    {
      title: 'Tatkal Scheme (one berth in several legs)',
      publisher: ENQUIRY,
      url: 'https://www.indianrail.gov.in/enquiry/StaticPages/StaticEnquiry.jsp?StaticPage=tatkal_Scheme.html&locale=en',
    },
    {
      title: 'New facility for public viewing of train charts and vacant berths, 27 February 2019',
      publisher: PIB,
      url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=1566500',
    },
    {
      title: 'Lok Sabha question 1576, 4 December 2024 (what RAC is for, and its fare)',
      publisher: 'Lok Sabha',
      url: 'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/183/AU1576_ZalrlW.pdf?source=lsapps',
    },
    {
      title: 'Ministry increases RAC berths, 19 December 2016',
      publisher: PIB,
      url: 'https://www.pib.gov.in/newsite/PrintRelease.aspx?relid=155650',
    },
    {
      title: 'Reply on fares, lower berths and the Vande Bharat Sleeper, 11 March 2026',
      publisher: PIB,
      url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2238430',
    },
    {
      title: 'Quotas in Indian Railways (the 19 codes)',
      publisher: ENQUIRY,
      url: 'https://www.indianrail.gov.in/enquiry/StaticPages/StaticEnquiry.jsp?StaticPage=quota_Code.html&locale=en',
    },
    {
      title: 'Transfer of vacant berths to the next station, 29 September 2016 (the pooled quota)',
      publisher: PIB,
      url: 'https://www.pib.gov.in/newsite/PrintRelease.aspx?relid=151255',
    },
    {
      title: 'Five new reforms under Reform Express, 24 March 2026 (when the first chart is made)',
      publisher: PIB,
      url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2244597',
    },
    {
      title: 'New India Samachar, 16 to 30 April 2026, page 7 (the same hours for the first chart)',
      publisher: PIB,
      url: 'https://newindiasamachar.pib.gov.in/WriteReadData/flipbook/2026/Apr/2nd/English/files/basic-html/page7.html',
    },
    {
      title: 'Annual Report and Accounts 2024-25, pages 26 and 27 (the second chart, and berths empty on the way)',
      publisher: 'Ministry of Railways',
      url: 'https://rb.indianrailways.gov.in/public/cms/pdf/reports/Indian_Railways_Annual_Statistical_Statements,_2024-25_(Bilingual)/Indian_Railways_Annual_Report_&_Accounts,_2024-25_(English)/2026/06/1782386716259INDIAN_RAILWAYS_ANNUAL_REPORT__ACCOUNTS,_2024-25_(ENGLISH)_(1).pdf',
    },
    {
      title: 'Refund and cancellation rules (names dropped at the chart, and clerkage)',
      publisher: 'IRCTC',
      url: 'https://contents.irctc.co.in/en/RefundCancellationRules.pdf',
    },
    {
      title: 'Rajya Sabha question 750, 24 July 2026 (clerkage)',
      publisher: 'Rajya Sabha',
      url: 'https://sansad.in/getFile/annex/271/AU750_bKy9Ny.pdf?source=pqars',
    },
    {
      title: 'Rules regarding reservation, about 2014 (no travel on a waitlisted ticket)',
      publisher: 'South Central Railway',
      url: 'https://scr.indianrailways.gov.in/scr-view/HQ/Head%20Quarter/1406196638569-Rules%20regarding%20Reservation.pdf',
    },
    {
      title: 'Lok Sabha question 2957, 17 December 2025 (how many stayed on the waiting list)',
      publisher: 'Lok Sabha',
      url: 'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/186/AU2957_hOInf2.pdf?source=lsapps',
    },
    {
      title: 'From Queues to Clicks, 6 August 2026 (the new reservation system)',
      publisher: PIB,
      url: 'https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/aug/doc202686945401.pdf',
    },
  ],
}

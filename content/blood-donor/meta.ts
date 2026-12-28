import type { EssayMeta } from '../types'

export const meta: EssayMeta = {
  slug: 'blood-donor',
  // It has a page that nothing links to until a medical reviewer has read it.
  status: 'unlisted',
  title: 'How a blood request finds a donor',
  promise: 'Who can give to whom, and why so few can be asked',
  note: 'This explains how matching works. Blood banks test every unit and decide eligibility at each donation.',
  published: '2026-12-25',
  updated: '2026-12-28',
  factsChecked: '2026-12-28',
  // 1,566 words at 200 a minute, and 40 seconds for each of the seven figures.
  readingMinutes: 12,
  signatureFigure: 1,
  sources: [
    {
      title: 'ABO and Rh (D) group distribution and gene frequency; the first multicentric study in India (2014)',
      publisher: 'Asian Journal of Transfusion Science',
      url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4140055/',
    },
    {
      title: 'Drugs and Cosmetics (Second Amendment) Rules, 2020, G.S.R. 166(E), with the earlier blood bank rules (donor rules on PDF pages 64 and 65, testing on page 33)',
      publisher: 'Gazette of India, copy at CDSCO',
      url: 'https://cdsco.gov.in/opencms/resources/UploadCDSCOWeb/2018/UploadBloodBank/Guidelines_for_blood_bank-merged-with-GSR-166E-dated-11.03.2020.pdf',
    },
    {
      title: 'Guidelines for Voluntary Blood Donation (2024)',
      publisher: 'National Blood Transfusion Council, Ministry of Health and Family Welfare',
      url: 'https://dghs.mohfw.gov.in/uploads/assets/LObdj4B2n7cnlXdHGOqgsP47FOkbuWeyLU3Vt6u0.pdf',
    },
    {
      title: 'Compliance order on blood centres, 6 August 2026',
      publisher: 'Food and Drug Administration, Maharashtra',
      url: 'https://cdnbbsr.s3waas.gov.in/s3e14d02262d6510598edccb6180462efd/uploads/2026/08/202608271011311791.pdf',
    },
    {
      title: 'National standards for blood centres and blood transfusion services, second edition (2022)',
      publisher: 'Directorate General of Health Services',
      url: 'https://clinicalestablishments.mohfw.gov.in/sites/default/files/2022-07/1491_1.pdf',
    },
    {
      title: 'Handbook of Transfusion Medicine, 5th edition (2013)',
      publisher: 'United Kingdom Blood Services, copy at the Infected Blood Inquiry',
      url: 'https://www.infectedbloodinquiry.org.uk/sites/default/files/2023-06-28%20Oral%20Evidence%20Docs%20-%20Rows%20not%20downloaded%20copy/2023-06-28%20Oral%20Evidence%20Docs%20-%20Rows%20not%20downloaded%20copy/RLIT0000812%20-%20Handbook%20of%20Transfusion%20Medicine%20-%2001%20Jan%202013.pdf',
    },
    {
      title: 'The Clinical Use of Blood: Handbook',
      publisher: 'World Health Organization',
      url: 'https://iris.who.int/server/api/core/bitstreams/6bc292eb-88b2-4dd8-84f3-9cee8afe9eca/content',
    },
    {
      title: 'Blood types',
      publisher: 'NHS Blood and Transplant',
      url: 'https://www.blood.co.uk/why-give-blood/blood-types/',
    },
    {
      title: 'Blood types (for the number of other markers)',
      publisher: 'American Red Cross',
      url: 'https://www.redcrossblood.org/donate-blood/blood-types.html',
    },
    {
      title: 'Why waiting 16 weeks is better for women',
      publisher: 'NHS Blood and Transplant',
      url: 'https://www.blood.co.uk/news-and-campaigns/the-donor-magazine-summer-2018/why-waiting-16-weeks-is-better-for-women',
    },
    {
      title: 'Haemologix source code, commit 8a29de3, 22 December 2026',
      publisher: 'Haemologix, on GitHub',
      url: 'https://github.com/Aftab48/Haemologix/tree/8a29de388513794cd9b0cc25e12dba7e2e678d00',
    },
  ],
}

import type { EssayMeta } from '../types'

export const meta: EssayMeta = {
  slug: 'lift',
  status: 'published',
  title: 'How a lift decides where to stop',
  promise: 'Why it goes straight past you, and what stopping would cost',
  published: '2026-12-30',
  updated: '2026-12-30',
  factsChecked: '2026-12-30',
  // 1,565 words at 200 a minute, and 40 seconds for each of the seven figures.
  readingMinutes: 12,
  signatureFigure: 1,
  sources: [
    {
      title: 'IS 14665 (Part 2/Sec 1):2000, since withdrawn',
      publisher: 'Bureau of Indian Standards, hosted by Public.Resource.Org',
      url: 'https://law.resource.org/pub/in/bis/S05/is.14665.2.1-2.2000.pdf',
    },
    {
      title: 'Lifts committee, published and withdrawn standards',
      publisher: 'Bureau of Indian Standards',
      url: 'https://www.services.bis.gov.in/php/BIS_2.0/bisconnect/pow_new/Pow/download_pow_pdf_dept_commtt/65/259/',
    },
    {
      title: 'The History of Lift Traffic Control (2014)',
      publisher: 'Gina Barney, Symposium on Lift and Escalator Technologies',
      url: 'https://liftescalatorlibrary.org/paper_indexing/papers/00000073.pdf',
    },
    {
      title: 'The Application of Simulation to Traffic Design and Dispatcher Testing (the times)',
      publisher: 'Richard Peters, Symposium on Lift and Escalator Technologies',
      url: 'https://liftescalatorlibrary.org/paper_indexing/papers/00000049.pdf',
    },
    {
      title: 'Operating Systems: Three Easy Pieces, chapter 37 (the elevator algorithm)',
      publisher: 'R. and A. Arpaci-Dusseau',
      url: 'https://pages.cs.wisc.edu/~remzi/OSTEP/file-disks.pdf',
    },
    {
      title: 'Glossary (bypass load: when a lift counts as full)',
      publisher: 'KONE',
      url: 'https://www.kone.com.au/tools-downloads/glossary/',
    },
    {
      title: 'US 4,363,381, relative system response elevator call assignments (1982)',
      publisher: 'Otis, on Google Patents',
      url: 'https://patents.google.com/patent/US4363381A/en',
    },
    {
      title: 'Beyond the Up Peak (the hotel in Zurich)',
      publisher: 'Richard Peters and Anthony Sung',
      url: 'https://download.peters-research.com/library/Beyond_the_Up_Peak.pdf',
    },
    {
      title: 'Guide to the ADA Standards, chapter 4 (the close button)',
      publisher: 'US Access Board',
      url: 'https://www.access-board.gov/ada/guides/chapter-4-elevators-and-platform-lifts/',
    },
    {
      title: 'IS 17900 (Part 7/Sec 4):2025, Standard of the Month (door times)',
      publisher: 'Bureau of Indian Standards',
      url: 'https://www.bis.gov.in/som_january_2026/?lang=en',
    },
    {
      title: 'Elevator Dispatching (2014)',
      publisher: 'Richard Peters',
      url: 'https://download.peters-research.com/library/Elevator_Dispatching.pdf',
    },
    {
      title: 'Understanding the Benefits and Limitations of Destination Dispatch (2006)',
      publisher: 'Richard Peters',
      url: 'https://download.peters-research.com/library/Understanding_the_Benefits_and_Limitations_of_Destination_Dispatch.pdf',
    },
    {
      title: 'BCO Guide to Specification 2014: Vertical Transportation (who goes where, morning and lunch)',
      publisher: 'Adam Scott, Symposium on Lift and Escalator Technologies',
      url: 'https://liftescalatorlibrary.org/paper_indexing/papers/00000054.pdf',
    },
    {
      title: 'Optimal Parking in Group Elevator Control (2004)',
      publisher: 'Mitsubishi Electric Research Laboratories',
      url: 'https://merl.com/publications/docs/TR2004-044.pdf',
    },
  ],
}

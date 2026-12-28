import type { EssayMeta } from '../types'

const ARCHIVED = 'NPCI, at the Internet Archive'

export const meta: EssayMeta = {
  slug: 'upi-payment',
  status: 'published',
  title: 'How a UPI payment travels',
  promise: 'Where the money goes after you tap Pay',
  published: '2026-12-28',
  updated: '2026-12-28',
  factsChecked: '2026-12-28',
  // 1,507 words at 200 a minute, and 40 seconds for each of the six figures.
  readingMinutes: 12,
  signatureFigure: 1,
  sources: [
    {
      title: 'UPI Consolidated Circular, version 1.0, 18 September 2026',
      publisher: 'NPCI',
      url: 'https://www.npci.org.in/uploads/UPI_Consolidated_Circular_f9c023a0ef.pdf',
    },
    {
      title: 'Unified Payment Interface: API and Technology Specifications, version 1.2, February 2016',
      publisher: ARCHIVED,
      url: 'https://web.archive.org/web/20160411175127/http://npci.org.in/documents/Payme_ntInterface-API%20Technology_Specifications-v1_2_march_16.pdf',
    },
    {
      title: 'UPI Procedural Guidelines, version 1.6, December 2016 (the two locks on the PIN)',
      publisher: ARCHIVED,
      url: 'https://web.archive.org/web/20200413132629/https://www.npci.org.in/sites/default/files/UPI-PG-RBI_Final.pdf',
    },
    {
      title: 'UPI Procedural Guidelines, another copy (who turns an address into an account)',
      publisher: 'NPCI, at YASHADA',
      url: 'https://www.yashada.org/yashada_2019/pdfs/e_library_cit/edpri_UPI_Procedural_Guidelines.pdf',
    },
    {
      title: 'UPI Common Library Specifications, version 1.7, May 2021 (the number pad)',
      publisher: 'NPCI, at Razorpay',
      url: 'https://razorpay.com/docs/build/browser/assets/images/upi-common-library-spec-android-17.pdf',
    },
    {
      title: 'UPI Linking Specifications, version 1.6, draft, November 2017',
      publisher: ARCHIVED,
      url: 'https://web.archive.org/web/20200921110005/https://www.npci.org.in/sites/default/files/UPI%20Linking%20Specs_ver%201.6.pdf',
    },
    {
      title: 'Operating Circular 101A, the name shown to the payer, 24 April 2025',
      publisher: ARCHIVED,
      url: 'https://web.archive.org/web/20250429075608/https://www.npci.org.in/PDF/npci/upi/circular/2025/UPI-OC-No-101-A-FY-2025-26-Strengthening-beneficiary-name-verification-and-display-during-UPI-transactions.pdf',
    },
    {
      title: 'Operating Circular 214, response times, 26 April 2025',
      publisher: ARCHIVED,
      url: 'https://web.archive.org/web/20250915195259/https://www.npci.org.in/PDF/npci/upi/circular/2025/UPI-OC-No-214-FY-2025-26-Reduction-in-response-time-of-UPI-Transaction.pdf',
    },
    {
      title: 'Operating Circular 104, one status check, 5 March 2021',
      publisher: ARCHIVED,
      url: 'https://web.archive.org/web/20241006080521/https://www.npci.org.in/PDF/npci/upi/circular/2021/UPI-OC-104-Revising-the-number-of-Check-TXNs-in-UPI.pdf',
    },
    {
      title: 'Operating Circular 45, the request to undo a credit, 12 February 2018',
      publisher: ARCHIVED,
      url: 'https://web.archive.org/web/20250806100333/https://www.npci.org.in/PDF/npci/upi/circular/2018/UPI%20OC%2045%20-%20Solutions%20to%20reduce%20deemed%20approved%20transaction.pdf',
    },
    {
      title: 'Operating Circular 79, deemed approval, 27 January 2017',
      publisher: ARCHIVED,
      url: 'https://web.archive.org/web/20250805103651/https://www.npci.org.in/PDF/npci/imps/circular/2017/IMPS-I-OC-79-I-FY-16-17-I-Implementation-of-deemed-approved-process-in-UPI-&-Segregation-of-UPI-and-IMPS-settlements.pdf',
    },
    {
      title: 'Operating Circular 17, debit reversals and deemed approval, 9 March 2017',
      publisher: ARCHIVED,
      url: 'https://web.archive.org/web/20250810073617/https://www.npci.org.in/PDF/npci/upi/circular/2017/Circular-17-Debit-Reversals-and-Deemed-Approval_0.pdf',
    },
    {
      title: 'Operating Circular 106, automatic reversal, 23 March 2021 (a late return, in figure 5)',
      publisher: ARCHIVED,
      url: 'https://web.archive.org/web/20241006073846/https://www.npci.org.in/PDF/npci/upi/circular/2021/oc-106-udir-auto-reversal-facility-for-deemed-approved-cases-marked-as-ret-by-beneficiary.pdf',
    },
    {
      title: 'Operating Circular 39A, deemed approval shown as success, 26 May 2025',
      publisher: ARCHIVED,
      url: 'https://web.archive.org/web/20250919115348/https://www.npci.org.in/PDF/npci/upi/circular/2025/UPI-OC-No.-39-A-FY-2025-26-Handling-of-Deemed-Approval-Deemed-Acceptance-or-DA-status-in-UPI-for-P2M-transaction-where-Acquiring-PSP-and-Merchant-Bank-are-the-same.pdf',
    },
    {
      title: 'Harmonisation of Turn Around Time and customer compensation, RBI/2019-20/67 (five days, ₹100 a day)',
      publisher: 'Reserve Bank of India',
      url: 'https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=11693&Mode=0',
    },
    {
      title: 'Operating Circular 197, ten settlement cycles, 14 June 2024',
      publisher: ARCHIVED,
      url: 'https://web.archive.org/web/20240714022114/https://www.npci.org.in/PDF/npci/upi/circular/2024/UPI-OC-No-197-FY-24-25-Implementation-of-10-settlement-cycles-&-revised-business-day-cutover.pdf',
    },
    {
      title: 'UPI Settlement Process',
      publisher: ARCHIVED,
      url: 'https://web.archive.org/web/20221208221051/https://www.npci.org.in/PDF/npci/others/UPI-Settlement-Process.pdf',
    },
    {
      title: 'UPI Product Booklet',
      publisher: ARCHIVED,
      url: 'https://web.archive.org/web/20241007101808/https://www.npci.org.in/PDF/npci/upi/Product-Booklet.pdf',
    },
    {
      title: 'UPI roles and responsibilities',
      publisher: 'NPCI',
      url: 'https://www.npci.org.in/product/upi/roles-responsibilities',
    },
    {
      title: 'UPI Product Statistics, November 2026',
      publisher: 'NPCI',
      url: 'https://www.npci.org.in/product/upi/product-statistics',
    },
  ],
}

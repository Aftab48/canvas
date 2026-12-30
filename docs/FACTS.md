# Facts and sources

Each essay on this site makes claims that somebody could check. This file lists them, with the wording an essay may use, the source that settled each one and the date it was read. Every source was opened on 25 December 2026 unless a row says otherwise. A second pass then checked each row again and corrected several, and the tables give the corrected wording.

A row has one of four statuses:

- **confirmed**: the source says it, and the essay may too.
- **softened**: the brief's stronger claim is not supported, so the essay may say only the weaker wording given here.
- **cut**: the essay does not say it.
- **open**: it needs a person, or it could not be settled.

Rows starting with V are the items the essay's brief asked to have verified before publishing. An item that covers more than one question is split into a, b and c. Rows starting with F are facts the essay relies on, including a few that came up in the brief's figures and build notes. "Worked out here" marks arithmetic done for this project from sourced figures. Where this file says what an essay or a figure does, it describes what that essay must do when it is published, and some are not built yet.

## Essay 1: How a QR code survives damage

ISO/IEC 18004:2006, the second edition of the QR code standard, was read in full in [the copy posted by Public.Resource.Org][iso2006]. Its tables were also compared with three independent reproductions: [Thonky's tutorial][thonky-table], [Project Nayuki's generator][nayuki] and [the ZXing source][zxing-version]. The current edition is ISO/IEC 18004:2024. It is sold, and only [ISO's official preview][iso2024] was seen, so nothing here has been checked against its tables. The preview's foreword lists two main changes, to print-quality grading and to a clarified reference decoding algorithm.

Page numbers are the ones printed in the 2006 standard. Every number the essay prints that has no row here is worked out by the site's own code and pinned in `tests/qr/essay.test.ts`, apart from the sums with 7, 4 and 9, which are plain arithmetic.

### Verify before publishing

| Item | What the essay may state | Status | Settled by | Checked |
| --- | --- | --- | --- | --- |
| V1. Blocks and check bytes per block | Any value in Table 9 for versions 1 to 6. For example, a version 3 code at level M is one block of 70 bytes, 44 data and 26 check bytes, and can repair 13. | confirmed, against the 2006 edition | [ISO/IEC 18004:2006][iso2006], ISO/IEC, Table 9 (pp. 38, 39) and Table 7 (pp. 33, 34). All 24 rows agree with [Thonky][thonky-table], [Nayuki][nayuki] and [ZXing][zxing-version]. Byte capacities agree with [Denso Wave's table][denso-capacity]. | 25 Dec 2026 |
| V2. Mask constant and penalty weights | The 15 format bits are combined with 101010000010010 (hex 5412). The four penalty weights are 3, 3, 40 and 10. | confirmed, against the 2006 edition | [ISO/IEC 18004:2006][iso2006], clause 6.9.1 (p. 55), Annex C (p. 78), clause 6.8.2.1 (p. 53) and Table 11 (p. 54). [Nayuki][nayuki], ZXing ([constant][zxing-format], [weights][zxing-mask]) and Thonky ([constant][thonky-format], [weights][thonky-mask]) use the same values. | 25 Dec 2026 |
| V3. The encoder against three published vectors and a second implementation | That the encoder reproduces the published examples and agrees with two other encoders. The essay does not say so. | confirmed | `tests/qr/encode.test.ts`, "published codes", redraws the codes of [ISO/IEC 18004:2006][iso2006], Annex I.2 (pp. 94 to 96) and Figure 1 (p. 7), Thonky's [version 5 example][thonky-final] and [ZXing's encoder tests][zxing-tests]. `tests/qr/reed-solomon.test.ts`, "gives the published check bytes", adds Thonky's [version 1 example][thonky-coding] and [Reed-Solomon codes for coders][wikiversity], Wikiversity. `tests/qr/cross-check.test.ts`, "draws the same squares as uqr and as qr", compares 576 codes with [uqr][uqr], a port of Nayuki's encoder, and with [qr][paulmillr-qr], and "is read by the second decoder" reads the site's codes with qr. | 25 Dec 2026 |

The first line of page 55 says the mask with the highest score is chosen. That sentence belongs to the clause on Micro QR; for an ordinary QR code the lowest score wins (pp. 50 and 54).

### Facts the essay relies on

| Item | What the essay may state | Status | Settled by | Checked |
| --- | --- | --- | --- | --- |
| F1. Size | A version *v* code has 17 + 4*v* squares a side: 21 for version 1, 29 for version 3, 177 for version 40. | confirmed | [ISO/IEC 18004:2006][iso2006], clause 5.3.1.1 (p. 9). [Information capacity and versions of the QR Code][denso-version], Denso Wave. | 25 Dec 2026 |
| F2. The four levels | Levels L, M, Q and H repair about 7%, 15%, 25% and 30% of the code's bytes. | confirmed, with "about" and "of the code's bytes" | [ISO/IEC 18004:2006][iso2006], clause 5.1 f (p. 6) and Table 8 (p. 37). [Error Correction Feature][denso-ec], Denso Wave. | 25 Dec 2026 |
| F3. Reed-Solomon | Every two check bytes buy back one corrupted byte, wherever it is in the block. With a formula: up to half as many, rounded down. The arithmetic runs over a field of 256 elements. | confirmed, with a correction for small codes below | [ISO/IEC 18004:2006][iso2006], clauses 6.5.1 (p. 37) and 6.5.2 (p. 45), and note b to Table 9 (p. 44). [Error Correction Feature][denso-ec], Denso Wave. | 25 Dec 2026 |
| F4. Version 1 | It holds 26 bytes: 19 data and 7 check bytes at level L, 9 and 17 at level H. | confirmed | [ISO/IEC 18004:2006][iso2006], Table 9 (p. 38). | 25 Dec 2026 |
| F5. Format information | Level and mask are 15 bits with their own error correction, stored twice near the corner markers. Each copy survives up to 3 wrong bits. | confirmed | [ISO/IEC 18004:2006][iso2006], clause 6.9.1 and Figure 25 (pp. 55, 56), Annex C (p. 78). | 25 Dec 2026 |
| F6. Masks | There are eight. The encoder scores each on four penalty rules and keeps the lowest score. | confirmed | [ISO/IEC 18004:2006][iso2006], clause 6.8 and Table 10 (p. 50), clause 6.8.2.1 (p. 53), Table 11 (p. 54). | 25 Dec 2026 |
| F7. Quiet margin | A light margin four squares wide is required all round. | confirmed | [ISO/IEC 18004:2006][iso2006], clause 5.3.7 (p. 17). [Point for determining the code area][denso-area], Denso Wave. | 25 Dec 2026 |
| F8. Three corners matter completely | "With any one marker blanked out, neither this page's reader nor a second one, written by somebody else, could read the code." | softened | [ISO/IEC 18004:2006][iso2006], clause 5.3.2.1 (p. 16) and clause 11 b (p. 63), for reading from the three corners. The result with two readers is this project's own: `tests/qr/cross-check.test.ts`, "neither reads a code with any one corner wiped", 96 codes of this page's address at every level, mask and corner. The second reader is [qr][paulmillr-qr] 0.7.2, Paul Miller. | 25 Dec 2026 |
| F9. The corner marker's ratio | Dark, light, dark, light, dark in the ratio 1:1:3:1:1 through the centre. Denso Wave says its team surveyed fliers, magazines, cardboard boxes and other printed matter, and picked the ratio that turned up least often. | confirmed | [ISO/IEC 18004:2006][iso2006], clause 5.3.2.1 (p. 16), Figure 12 (p. 17), clause 11 b (p. 63). [History of QR Code][denso-history], Denso Wave. | 25 Dec 2026 |
| F10. What the corner markers do | They show a reader where the code is and which way up it sits. | confirmed | [ISO/IEC 18004:2006][iso2006], clause 5.3.2.1 (p. 16). | 25 Dec 2026 |
| F11. Timing lines | A row and a column of alternating squares that let a reader work out where every other square falls. | confirmed | [ISO/IEC 18004:2006][iso2006], clause 4.1.23 (p. 4). | 25 Dec 2026 |
| F12. Alignment marker | It helps a reader keep its place when the picture is moderately distorted. | confirmed | [ISO/IEC 18004:2006][iso2006], clause 4.1.1 (p. 2). | 25 Dec 2026 |
| F13. What the squares are for | At level M this page's address takes 841 squares: 352 for the message with its header and padding, 208 for check bytes, 274 for markers, timing lines and format strip, and 7 spare. | confirmed, worked out here | `tests/qr/essay.test.ts`, "has these squares in each part". | 25 Dec 2026 |
| F14. Losing the format strip | A reader that loses both copies can't make sense of the rest. | confirmed for this page's reader | `tests/qr/decode.test.ts`, "gives its own reason when both copies are lost, even though every byte is sound". | 25 Dec 2026 |
| F15. Reed-Solomon elsewhere | Music CDs use it too. | confirmed | [Error Correction Feature][denso-ec], Denso Wave, note at the foot. | 25 Dec 2026 |
| F16. A repair can go wrong | With two check bytes, and the "e" and the "t" of "Seat 14B" wrong, the repair goes through and the message is still wrong. | confirmed, worked out here | `tests/qr/essay.test.ts`, `repairs into the wrong message for 3 of the 45 pairs with 2 check bytes, "e" and the first "t" among them`. | 25 Dec 2026 |
| F17. Blocks dealt in turn | The encoder lays a byte from each block in turn, so at level H bytes laid one after another belong to different blocks. | confirmed | [ISO/IEC 18004:2006][iso2006], clause 6.6 and Figure 15 (pp. 45, 46). `tests/qr/encode.test.ts`, "lays 5-H in the order of ISO figure 15". That no two neighbours in the whole order share a block was checked once with a throwaway test on this page's level H code. | 25 Dec 2026 |
| F18. The code with the shuffle off | It is not a real QR code, and only this page's reader can read it. Figure 5 says so; the essay does not repeat it. | confirmed | [ISO/IEC 18004:2006][iso2006], clause 6.6 (pp. 45, 46), which requires the interleaving. `tests/qr/essay.test.ts`, "is read by this page alone with the shuffle off, even when it is whole": the second reader and this page's ordinary reading both fail on it, undamaged. | 25 Dec 2026 |
| F19. Why there are masks | Blank patches, and stripes like the one through a corner marker, can slow a reader down, so the encoder flips squares to even out dark and light and break such patterns up. | confirmed | [ISO/IEC 18004:2006][iso2006], clause 4.1.3 (p. 2) and clause 6.8 (p. 50). [History of QR Code][denso-history], Denso Wave, on a mark that a reader mistakes for a corner marker. | 25 Dec 2026 |
| F20. A logo in the middle | On this page's address, this page's reader copes with a centred logo up to 34% of the code's width at level M; at L, Q and H the figures are 20%, 42% and 43%. | confirmed, worked out here | `tests/qr/essay.test.ts`, "scans centred up to 20% of the width at L, 34% at M, 42% at Q and 43% at H, and never beyond". | 25 Dec 2026 |
| F21. Any one square outside the markers | "Outside the corner markers, you can change any one square of this code and it still reads." | confirmed for this page's address and reader | `tests/qr/essay.test.ts`, "reads the code with any one square outside the corner markers changed, either way, at all four levels". | 25 Dec 2026 |
| F22. The 27 squares inside them | "Inside them, lose any one of 27 particular squares, nine to a marker, and this page's reader is stuck." Each marker has 33 dark squares, so never write that it has nine. | confirmed for this page's reader only | `tests/qr/essay.test.ts`, "is stopped by any one of 27 dark squares going light: those on the middle row and column of each marker". | 25 Dec 2026 |
| F23. A design over a code | Denso Wave asks for care, because a design uses up the code's repairs and can slow a reader down or stop it. | confirmed, paraphrased | [FAQ][denso-faq], Denso Wave, the question about colours and inserted illustrations. | 25 Dec 2026 |
| F24. Tighter ways to pack text | The standard has them for digits, capitals and kanji: 10 bits for three digits, 11 for two capitals, 13 for a kanji that would take two bytes. | confirmed | [ISO/IEC 18004:2006][iso2006], clauses 6.3.2, 6.3.3 and 6.3.5 (pp. 20, 21). | 25 Dec 2026 |

On F2, the share is of all bytes, message and check bytes together, and not of the picture's area. It varies by version (10% for version 3 at L, 32.8% for version 5 at H), and it counts in full only if the damage is spread evenly between blocks.

On F4, the 19 and the 9 are bytes, not letters. A short header comes first, so the longest messages are 17 and 7 bytes.

On F22, the second reader stops at the same 27 squares at levels L, M and Q. At level H that depends on the size of the picture: at 6 pixels a square it still read the code without 24 of them (`tests/qr/essay.test.ts`, "stops the second reader with the same 27 squares, though at H not in a picture of every size"). So the essay never says "always" or "any reader", and it says that some readers manage with a damaged corner that stops this one.

### Where the brief was corrected

- **No single square matters.** True only outside the corner markers (F21). Inside them, 27 squares each stop this page's reader (F22), so the essay says both.
- **Three corners matter completely.** This holds for the two readers tried, not for every reader that could exist. A cleverer one might infer a missing corner, and losing a few squares of a corner is not always fatal. Say "could not read", because the second reader sometimes got past the finding step and failed later.
- **Check bytes in small codes.** For three small codes the standard promises less than half: version 1 at L is rated at 2 repairs, version 1 at M at 4 and version 2 at L at 4, where halving gives 3, 5 and 5. This page's reader repairs the larger number (`tests/qr/decode.test.ts`, "repairs any damage within the limit of every block, and says which bytes it repaired"), and the essay's last section says that the standard promises less.
- **Version 3 for figure 1.** The essay's own address is 37 bytes long. Version 3 holds 53 bytes at L and 42 at M, but only 32 at Q and 24 at H, so the code has to grow to 33 squares a side at Q and 37 at H.
- **Which mask the encoder picks.** Real encoders count the penalties differently and choose different masks for the same message, and the code still scans. The essay does not say that every encoder picks the same one.
- **Seventeen characters in figure 3.** The limit is 17 bytes. An accented letter such as "é" takes two and most emoji take four.

### Still open

- Resolved: the site's own encoder tests (V3) and its corner test (F8) pass, on 25 December 2026.
- Resolved: Denso Wave [asks publications and websites][denso-faq] that use the words "QR Code" to say that it is their registered trademark. The line stands under the essay's source list.
- Cut: no official statement was found of how a given phone's camera copes with a damaged code, so the essay makes no claim about particular phones.
- Left for the owner: the tables of the 2024 edition were not seen, and neither the 2000 nor the 2015 edition was opened. The essay says that its numbers follow the 2006 edition and that the current one has to be bought. Its source list links the preview of the 2024 edition, because the 2006 text that was read is a copy posted by a third party.

## Essay 2: How a UPI payment travels

The message names and the handling of the PIN come from public NPCI documents of 2016, 2017 and 2021; the current versions go to members only. Timers, cycles and roles come from NPCI's consolidated circular of 18 September 2026.

That circular carries a "Confidential" watermark, although NPCI lists it on [its public circulars page][npci-circulars] and publishes the file on its own site. This project links to it and hosts no copy. Two older circulars, OC 214 and OC 197, support the bank timers and the ten cycles without it.

NPCI has rebuilt its site and refuses plain downloads, so several links go to the Internet Archive's copies of its files.

Older circulars still count. The 2026 circular says (p. 5, section 1.4) that every operating circular issued up to 31 July 2026 stays in effect until NPCI withdraws it, and it lists the withdrawn ones in Annexure G (pp. 53-54). None of the circulars this section cites as current is on that list.

A row dated 28 Dec 2026 had its sources opened again on that day, just before the essay went out. Archived and third-party files were downloaded again and compared byte for byte with the copies read on 25 December, and all were the same. NPCI's pages for roles, circulars and statistics were read live. Every number the essay or a figure prints that has no row here is worked out by the site's own code and pinned in `tests/upi/essay.test.ts`.

### Verify before publishing

| Item | What the essay may state | Status | Settled by | Checked |
| --- | --- | --- | --- | --- |
| V1. Order and names of the messages | Your app's bank asks the switch to pay (ReqPay). The switch asks the shop's side which account the address means (ReqAuthDetails, answered by RespAuthDetails). It asks your bank to take the money out (ReqPay, type DEBIT) and their bank to put it in (ReqPay, type CREDIT), each answered by RespPay. Then it tells both sides (RespPay to yours, ReqTxnConfirmation to the shop's). | confirmed, from documents of 2016 and 2017 | [API and Technology Specifications v1.2][upi-spec], NPCI, February 2016, pp. 22-23, 35-36 and 61. [UPI Procedural Guidelines][upi-pg], NPCI, copy hosted by YASHADA, p. 38, "Four Party Model (Push)". | 28 Dec 2026 |
| V2a. How the PIN is locked, and who holds the key | "The PIN is locked on the phone with the switch's key. The switch opens it, locks it again with your bank's key, and passes it on. Your app and its bank carry a box they cannot open, and only your bank checks whether the PIN is right." Date it: "as NPCI's published guidelines describe it". | confirmed, and it overturns the brief | [UPI Procedural Guidelines v1.6][upi-pg16], NPCI, December 2016, p. 13 and Annexure VI part A (p. 35). [Common Library Specifications v1.7][upi-cl], NPCI, copy hosted by Razorpay, last change dated 6 May 2021 (p. 2), p. 11, for the first key. [Consolidated Circular][upi-cc], NPCI, p. 8 item 3.5, for who checks it. | 28 Dec 2026 |
| V2b. Who can see the shop's account number | "A payment address is a nickname. The shop's payment bank turns it into an account number and tells the switch. Your app only needs the nickname to pay." | softened | [UPI Procedural Guidelines][upi-pg], NPCI, pp. 9 and 38. [API and Technology Specifications v1.2][upi-spec], NPCI, February 2016, pp. 30-31 and 41-42. | 28 Dec 2026 |
| V3a. Timeout lengths | The switch gives a bank 15 seconds to answer a debit or credit request, and 10 seconds to answer a status check, a reversal or an address check. As of 18 September 2026. | confirmed | [Consolidated Circular][upi-cc], NPCI, 18 September 2026, p. 15, table in 12.1. First set by [OC 214][upi-oc214], NPCI, 26 April 2025, in force from 16 June 2025. | 28 Dec 2026 |
| V3b. Automatic reversal | If your account was debited and the other person's was not credited, the money must be credited or sent back by the day after the payment. If you paid a shop and it got no confirmation, the reversal must happen within five days. After that the bank owes 100 rupees for each day of delay, without your having to ask. | confirmed | [Harmonisation of Turn Around Time, RBI/2019-20/67][rbi-tat], Reserve Bank of India, 20 September 2019, annex row 4 and paragraph 5, in force from 15 October 2019. [Consolidated Circular][upi-cc], NPCI, p. 35 section 31, tells UPI members to follow it. | 28 Dec 2026 |
| V3c. When a credit counts without a reply | If the shop's bank never answers the credit request, the switch checks once and then asks it to undo the credit. If there is still no usable answer, the payment is treated as "deemed approved" and settled as a success, and the bank must later credit the money or return it. | confirmed | [OC 45][upi-oc45], NPCI, 12 February 2018, pp. 3-4. [OC 79][upi-oc79], NPCI, 27 January 2017, Annexure A. [OC 17][upi-oc17], NPCI, 9 March 2017, Annexure II. [OC 104][upi-oc104], NPCI, 5 March 2021, for the single check, from 9 March 2021. | 28 Dec 2026 |
| V4. Settlement cycles | Banks settle payments ten times a day, plus two cycles a day kept for disputes and corrections. As of 18 September 2026. | confirmed | [Consolidated Circular][upi-cc], NPCI, p. 51, Annexure E, and p. 34 section 29. [OC 197][upi-oc197], NPCI, 14 June 2024: ten cycles from 1 August 2024, up from eight. | 28 Dec 2026 |
| V5. Fields in a payment link | The code holds a link that starts `upi://pay?` and carries the payee's address and name, and optionally an amount, a note and a reference. It normally carries an address, not an account number. | confirmed, against v1.6 of November 2017, which is marked as a draft | [UPI Linking Specifications v1.6][upi-link], NPCI, November 2017, pp. 5-6 and 11. [OC 18][upi-oc18], NPCI, 2017, Table 1. | 28 Dec 2026 |
| V6a. Volume | In November 2026 UPI carried 24,715 million payments worth 31.13 lakh crore rupees, with 763 banks live. | confirmed | [UPI Product Statistics][upi-stats], NPCI, monthly table, row November-2026: 24,715.00 million, 31,12,916.56 crore, 763 banks. | 28 Dec 2026 |
| V6b. Transaction limits | The ordinary limit is 1 lakh rupees a payment, with higher limits for some kinds of verified merchant. The essay does not say it. | cut | [UPI frequently asked questions][upi-faq], NPCI, page 3. [OC 185B][upi-oc185b], NPCI, 28 August 2025. | 25 Dec 2026 |

On V1, NPCI's documents disagree with each other about the final notices: the worked example of a push payment sends RespPay to both sides, while the table of messages says the second provider is told through the confirmation message. They also disagree about the order: the numbered steps tell the shop's side first (specification p. 23, steps 16 and 17), while the worked example gives your side's message first (p. 102). The essay follows the table for the names, and its note says that the documents disagree about which side hears first.

The times in V3a are the longest waits allowed, not measured speeds. On V3b, say "the bank owes" and not "you are paid", because the penalty for a late credit goes to the person who should have received it.

On V6a, the month works out here at about 824 million payments a day, or about 9,500 a second, averaging about 1,260 rupees; two seconds at that rate is about 19,000 payments (`tests/upi/essay.test.ts`, "works out the averages of November 2026 from the two published totals"). It was not a record: October 2026 was higher, at 25,466.70 million.

### Facts the essay relies on

| Item | What the essay may state | Status | Settled by | Checked |
| --- | --- | --- | --- | --- |
| F1. Who runs UPI | NPCI owns and operates UPI. A payment service provider (PSP) bank connects to it and gives apps access. | confirmed | [UPI roles and responsibilities][upi-roles], NPCI. [Consolidated Circular][upi-cc], NPCI, p. 42. | 28 Dec 2026 |
| F2. The two banks | The remitter bank debits the payer's account and checks the PIN. The beneficiary bank receives the credit. | confirmed | [UPI Product Booklet][upi-booklet], NPCI, p. 13. [Consolidated Circular][upi-cc], NPCI, pp. 8, 39 and 41. | 28 Dec 2026 |
| F3. Two factors | The payment checks the phone itself and, usually, the PIN. A fingerprint or face check on the phone can now replace the PIN. | confirmed, with that addition | [UPI Product Booklet][upi-booklet], NPCI, p. 10. [Consolidated Circular][upi-cc], NPCI, p. 8 items 3.4-3.5 and p. 13 section 9. | 28 Dec 2026 |
| F4. Settlement | NPCI works out each member's net position and settles it through accounts at the Reserve Bank of India, in rupees. | confirmed | [UPI Settlement Process][upi-settle], NPCI, pp. 2-3. [Consolidated Circular][upi-cc], NPCI, p. 34 section 29. | 28 Dec 2026 |
| F5. The number pad | The PIN is typed on NPCI's own number pad, which sits inside the app, and the rules say the app must not be able to capture it. | confirmed | [UPI Procedural Guidelines][upi-pg], NPCI, p. 11, "NPCI Libraries", and p. 42 item d. [Common Library Specifications v1.7][upi-cl], NPCI, p. 26 section 8.3. | 28 Dec 2026 |
| F6. A PIN's length | It has four or six digits. Figure 4 says so. | confirmed | [UPI Procedural Guidelines][upi-pg], NPCI, p. 10. | 28 Dec 2026 |
| F7. One bank in two parts | Where your app's bank is also your own bank, the 2016 guidelines let it check the PIN itself and send NPCI a payment already approved. | confirmed, dated 2016 | [UPI Procedural Guidelines v1.6][upi-pg16], NPCI, December 2016, p. 13 and Annexure VI part B (p. 35). | 28 Dec 2026 |
| F8. The PIN and the shop's banks | The PIN is not sent to either of the shop's banks. | confirmed, from documents of 2016 | [UPI Procedural Guidelines v1.6][upi-pg16], NPCI, p. 13: from the phone to NPCI, and from NPCI to the bank that issued it. The request to the shop's payment bank has no place for a PIN: [API and Technology Specifications v1.2][upi-spec], NPCI, section 5.4 (pp. 42-43). | 28 Dec 2026 |
| F9. Acknowledgements | Every message gets a quick acknowledgement, apart from its answer. The figures leave these out and the essay says so. | confirmed, from a document of 2016 | [API and Technology Specifications v1.2][upi-spec], NPCI, pp. 30 and 34 (section 5.1, the same `Ack` for every message). | 28 Dec 2026 |
| F10. The rest of a real shop's code | By NPCI's draft rules of 2017 a code should also carry a signature and a few other small fields. | confirmed, against the draft | [UPI Linking Specifications v1.6][upi-link], NPCI, November 2017, marked as a draft, pp. 5-6: `sign`, `mode` and `orgid` are mandatory. Page 9 says what an app does when the signature is missing. | 28 Dec 2026 |
| F11. An amount set in the code | If the code has an amount and no minimum, the payer can't change it. Figure 2 says so. | confirmed, against the draft of 2017 | [UPI Linking Specifications v1.6][upi-link], NPCI, p. 11 note 2. | 28 Dec 2026 |
| F12. What you see of the account number | An app may show at most its last four digits. Figure 3 says so. | confirmed | [Consolidated Circular][upi-cc], NPCI, p. 9 item 4.7. | 28 Dec 2026 |
| F13. A no after the debit | If the shop's bank refuses the credit, or can't be reached, the switch asks your bank to put the money back as part of the same exchange. A no before the debit takes nothing. | confirmed | [API and Technology Specifications v1.2][upi-spec], NPCI, p. 24, failures at steps 12, 13 and 15. [OC 45][upi-oc45], NPCI, 2018, Annexure B, for a bank out of reach. | 28 Dec 2026 |
| F14. A late return | When the shop's bank sends the money back after a deemed approval, the switch can ask your bank online to put it into your account. This is figure 5's "Sends it back". | confirmed | [OC 106][upi-oc106], NPCI, 23 March 2021, p. 1. [Consolidated Circular][upi-cc], NPCI, p. 36 items 32.3 and 32.8. | 28 Dec 2026 |
| F15. Lost news | An app's bank must wait 60 seconds before it asks for a result that never came, and may ask at most three times. Figure 5 prints "1 min or more". | confirmed, as of 18 September 2026 | [Consolidated Circular][upi-cc], NPCI, p. 17 item 4. | 28 Dec 2026 |
| F16. Banks with two parts, and small banks | One bank can play two of the parts, and a small bank settles through a sponsor bank's account. | confirmed | [UPI Procedural Guidelines][upi-pg], NPCI, p. 11: at most four parties. [Consolidated Circular][upi-cc], NPCI, p. 34 section 29. | 28 Dec 2026 |
| F17. When a round closes | A payment at 10:15 falls in the round that closes at 11:00. Eight of the ten rounds last two hours. Money moves after the close, and for the round that closes at midnight from 04:00. | confirmed, as of 18 September 2026 | [Consolidated Circular][upi-cc], NPCI, p. 51, Annexure E and its note. `tests/upi/essay.test.ts`, "has eight of the ten rounds last two hours, and puts 10:15 in the one that closes at 11:00". | 28 Dec 2026 |
| F18. Steps and messages | One payment takes 17 steps, 14 of them messages. At step 13 both accounts have changed and neither side has been told. | confirmed, worked out here | `tests/upi/essay.test.ts`, "has 17 steps and 14 messages among six parties, five of whom send or receive one" and "has changed both accounts at step 13, when neither phone nor shop has heard". The order is V1's. | 28 Dec 2026 |
| F19. The two codes | The link is 53 characters in 29 squares a side, and with ₹180 in it 70 characters in 33. | confirmed, worked out here | `tests/upi/essay.test.ts`, "starts with a link of 53 characters, 29 squares a side, and no amount" and "grows to 70 characters and 33 squares with 180 typed, and the shop sets the amount". | 28 Dec 2026 |
| F20. The invented day | 200 payments worth ₹1,06,433 come down to two banks paying and two being paid, and 37 paise in each rupee moves. The banks and the payments are invented, and the essay says so. | confirmed, worked out here | `tests/upi/essay.test.ts`, "has these four rows for the whole day" and "brings ₹1,06,433 in 200 payments down to ₹39,444, so 63% cancels and 37 paise in the rupee moves". | 28 Dec 2026 |
| F21. The counter speaker | Nothing about which party sends it the amount. The essay only says that you hear it. | cut | No source found. | 28 Dec 2026 |
| F22. The screens after a late ending | That figure 5 guesses at them, because NPCI's public documents don't describe them. | softened | None of the NPCI documents linked in this section says what either side shows once the answer comes in. [NPCI's help page][upi-faq] has one answer about "Pending": the payment went through, and the money arrives within 48 hours. The essay leaves that out, because figure 5 also shows a payment that is sent back, as F14 allows. | 28 Dec 2026 |

"Device fingerprint" in NPCI's booklet means a record that identifies the phone and has nothing to do with a finger. On F4, small banks settle through a sponsor bank's account, and the real net figure also includes fees and corrections, which figure 6 leaves out.

### Where the brief was corrected

- **The PIN as a sealed box.** The brief had everyone between the phone and the bank carrying a box they can't open. NPCI's guidelines say the switch opens it with its own key and locks it again for your bank, so figure 4 has to show that. The guidelines also let one bank that is both the app's bank and the payer's bank check the PIN itself (F7); the essay says so, and its example keeps them separate.
- **Who knows the account number.** The brief said only the shop's side can turn the address into an account number and that your app never sees it. The switch and the shop's bank both receive the number, and the reply to the payer's side has an optional field for it that no public document explains. The essay does not write "never sees".
- **No account number in the code.** The format does allow an address built from an account number and branch code. Payment banks must no longer put complete account numbers in the addresses they issue ([Consolidated Circular][upi-cc], p. 8 item 4.3), so "normally" is the right word.
- **The payee's name in the code.** Apps must show the name fetched from the bank side and not the one in the code ([OC 101A][upi-oc101a], NPCI, 24 April 2025). That circular covers payments to people and to small merchants, and was due by 30 June 2025. The [Consolidated Circular][upi-cc] (p. 8 items 2.14-2.15) now covers every payment, and lets a verified merchant appear under its checked brand name. Changing the name in figure 2 changes the drawing but would not fool a real app.
- **The address lookup.** There is one more exchange before the PIN: the app looks up the address to show who will be paid (ReqValAdd, RespValAdd). The names are official. That the lookup is routed through the switch to the shop's payment bank is inferred from the circular's list of who must answer it ([Consolidated Circular][upi-cc], p. 15, table in 12.1), and the essay's first note says so. The 2016 form for the message has room for the payer's address too, so the essay never says that the lookup carries only the shop's.
- **"Every party has agreed".** This fails for a deemed approval, where the shop's bank never answered. A truer line is "Paid means the accounts have been changed. The banks settle with each other later."
- **What "pending" looks like.** Since 30 June 2025, when the shop's payment bank and its account bank are the same, the switch reports a deemed approval as a plain success ([OC 39A][upi-oc39a], NPCI, 26 May 2025, item 1). A silent bank does not always look pending to the shopper.
- **The shop's app.** The address book is held by the shop's payment bank, not its app. In the same way, your messages are sent by your app's bank and not by the app on your phone.
- **Dead links.** The three NPCI addresses in the brief no longer work. The links in this section replace them.

### Still open

- Left for the owner: NPCI's current procedural guidelines and technical specification go to members only. The public text about the PIN is about ten years old, so the essay dates it, and says in its last section that the names and the order of the messages come from documents of 2016 and 2017. No newer public document was found that contradicts either.
- Resolved by softening: no public document settles whether the payer's side ever receives the shop's account number. The essay and figure 3 say so.
- Cut: the start of the separate rounds for disputes. OC 222 of September 2025, which split them off, could not be opened, because the archived file is an empty page, and other sites disagree on the date. The essay gives no date, and quotes the two rounds as of September 2026 from the circular of that month.
- Resolved: real timings for each hop are not published. Figure 1's speed is invented and its caption says so. The essay's "a couple of seconds" is what a reader remembers from a counter, not a measurement.
- Left for the owner: nobody has tried the link from figure 2 in a real payment app. NPCI also publishes no complete list of address endings, so the invented ones were checked only against the lists that could be found.
- Cut: any comparison with India's population, which was never sourced, and the transaction limits (V6b).

## Essay 3: How your phone finds you

Every source in the two tables was opened again on 28 December 2026. Every number the essay reads off a figure is worked out by the site's own code and pinned in `tests/gps/essay.test.ts`; rows F13 to F18 say where. They belong to the figures' model and not to any real phone.

### Verify before publishing

| Item | What the essay may state | Status | Settled by | Checked |
| --- | --- | --- | --- | --- |
| V1. Open-sky accuracy of a phone | "About 5 metres on average" under open sky, and "about 17 metres out on average" in towns and cities, "going by a 2015 study of more than a thousand tests with people's own phones". | confirmed, as averages | The 4.9 m stands in two places: [GPS Accuracy][gps-accuracy], GPS.gov, gives it as typical, with no date on the page ([the archived page][gps-accuracy-old] was last modified on 3 March 2022), and slide 11 of [The World's First GPS MOOC & Worldwide Lab using Smartphones][gps-mooc], van Diggelen and Enge, Stanford PNT symposium, November 2015, marks it as a mean. The 16.8 m stands on that slide only, as the mean for "city/town". The slide counts 1,087 experiments. | 28 Dec 2026 |
| V2a. Systems a current phone uses | "The iPhone 17 and Pixel 10 sold in India list all four systems and two more, including NavIC." Both pages list GPS, GLONASS, Galileo, QZSS, BeiDou and NavIC. | confirmed, for those models | [iPhone 17 Technical Specifications][iphone17], Apple. [Pixel 10 specs][pixel10], Google. [iPhone 18 Pro Technical Specifications][iphone18], Apple, lists the same six; the essay does not name it. | 28 Dec 2026 |
| V2b. Satellites in service | "As of December 2026, more than 110 satellites work across the four global systems." On the day checked: GPS 32, GLONASS 24, Galileo 27, BeiDou 37, which is 120, with QZSS 5 and NavIC 4 beside them. | confirmed on the date checked | Each operator's own status page, listed in the table below. | 28 Dec 2026 |
| V2c. NavIC | "On 13 March 2026 the atomic clock stopped on one of India's own satellites, IRNSS-1F, days after it completed its planned ten years. It was 3 December before India's system, NavIC, could give positions again, with a new satellite to make it four." | confirmed, from ISRO's own pages | [IRNSS-1F mission life][isro-1f], ISRO, 13 March 2026: ten years completed on 10 March, the clock stopped on 13 March. [Update on GSLV-F18/NVS-03 Mission][isro-nvs03], ISRO, 4 December 2026: the new satellite in service from 3 December, and positioning restored "with the four satellites". | 28 Dec 2026 |
| V3a. Relativity and the clocks | Relativity makes the satellites' clocks gain about 38 millionths of a second a day on clocks on the ground. Engineers correct for it. | confirmed | [Relativistic Effects in the Global Positioning System][ashby-aapt], Neil Ashby, AAPT, equations 23, 30 and 34. [IS-GPS-200N][is-gps], US Space Force, section 3.3.1.1, gives the same net figure. | 28 Dec 2026 |
| V3b. The error that would cause | In that time radio travels more than 11 kilometres, so left alone, each day would add about that much error to every measured distance. | softened: distance, not position | [Relativity and the Global Positioning System][ashby-pt], Neil Ashby, Physics Today, May 2002. [Inside the box: GPS and relativity][misra], Pratap Misra, GPS World, 9 October 2023. `tests/gps/essay.test.ts`, "has radio travel more than 11 km in 38 millionths of a second". | 28 Dec 2026 |

On V1, 4.9 m is a mean, so many fixes were worse. The essay does not say "at most", "always" or "95% of the time". The authors' paper was not read, so the 16.8 m rests on one slide.

On V2a, the list depends on where a phone is sold: Google gives only GPS, GLONASS and Galileo for US versions of the Pixel 9 and 10 ([Pixel hardware specifications][pixel-hw]). The essay does not say "every phone". India's Department of Space said in February 2026 that more than 60 handset models support NavIC ([Press Information Bureau][pib-phones], 12 February 2026).

On V2c, no page of ISRO's was found that says how many satellites were left between March and December. A written reply in the Lok Sabha does: three, one short of the four that a position needs, with the timing service still working ([Press Information Bureau][pib-navic], 29 July 2026). It is a ministry's answer and not an ISRO page, so the essay leaves the number out.

The counts behind V2b:

| System | Run by | In service | Source and its own date |
| --- | --- | --- | --- |
| GPS | United States | 32 | [Operational Advisory 362][navcen-advisory], US Coast Guard Navigation Center, 28 December 2026 |
| GLONASS | Russia | 24 | [GLONASS constellation status][glonass], Roscosmos, 28 December 2026 |
| Galileo | European Union | 27 | [Constellation Information][galileo], European GNSS Service Centre, live page with no date, read on 28 December 2026 |
| BeiDou | China | 37 | [BDS Constellation Status][beidou], CSNO Test and Assessment Research Center, 28 December 2026 |
| QZSS | Japan | 5 | [Constellation Information][qzss], Cabinet Office, Government of Japan, 28 December 2026. One of the five, QZS03, is in a planned outage until 30 December |
| NavIC | India | 4 | [Update on GSLV-F18/NVS-03 Mission][isro-nvs03], ISRO, 4 December 2026 |

### Facts the essay relies on

| Item | What the essay may state | Status | Settled by | Checked |
| --- | --- | --- | --- | --- |
| F1. Speed of radio | Radio travels at the speed of light, 299,792 km a second: 30 cm in a billionth of a second, 300 m in a millionth. | confirmed; exact in a vacuum | [Speed of light in vacuum][nist-c], NIST. [Metre][bipm-metre], BIPM. | 28 Dec 2026 |
| F2. Orbit and travel time | GPS satellites orbit about 20,200 km up, one and a half times the width of the Earth, and circle it twice a day. A signal from directly overhead takes about 67 thousandths of a second. | confirmed; the comparison and the travel time are worked out here | [Space Segment][gps-space], GPS.gov. [GPS Frequently Asked Questions][navcen-faq], US Coast Guard Navigation Center. [Earth Fact Sheet][nasa-earth], NASA, for the width at the equator, 12,756 km. `tests/gps/essay.test.ts`, "takes 67 thousandths of a second from 20,200 km up, one and a half times the width of the Earth". | 28 Dec 2026 |
| F3. Four unknowns | A real receiver solves for three numbers of position and one clock error, so it needs at least four satellites. | confirmed | [GPS Frequently Asked Questions][navcen-faq], US Coast Guard Navigation Center. [FAQ on Navigation][isro-faq], ISRO, question 12. | 28 Dec 2026 |
| F4. Relativity | As V3a and V3b. | clock figure confirmed, 11 km softened | As V3a and V3b. | 28 Dec 2026 |
| F5. Orbit details and assisted GPS | Each GPS satellite sends out the details of its orbit at 50 bits a second, "two or three lines of text every half minute". Your phone fetches the same details over the mobile network instead, and can fix its position much sooner. That's assisted GPS. | first sentence confirmed, for the original GPS signal; "in seconds" softened to "much sooner" | [IS-GPS-200N][is-gps], US Space Force, sections 20.3.1 and 20.3.2. [GPS Navigation Message][navipedia], ESA Navipedia. [TS 38.305][etsi-38305], 3GPP and ETSI, section 8.1.1. `tests/gps/essay.test.ts`, "has the orbit message take 30 seconds at 50 bits a second, for 188 bytes". | 28 Dec 2026 |
| F6. Wi-Fi and cell towers | Phones combine satellites with nearby Wi-Fi hotspots, cell towers and motion sensors, which helps particularly indoors and near large buildings. | confirmed; no accuracy in metres was found, so none is given | [Manage your Android device's location settings][google-location], Google. [Location Services and Privacy][apple-location], Apple. | 28 Dec 2026 |
| F7. The circle round the dot | In Google Maps a pale blue circle appears round the dot when the app is unsure, and you could be anywhere inside it. | confirmed | [Google Maps Help][google-maps], Google. | 28 Dec 2026 |
| F8. Satellites as lighthouses | "Like lighthouses", the satellites "have no idea you're there". | confirmed | [Frequently Asked Questions About GPS][gps-faq], GPS.gov, which calls them beacons that track nothing on the ground. | 28 Dec 2026 |
| F9. A signal carries the time it left | "Each signal carries the time it left the satellite, and your phone notes the time it arrived." The gap between the two gives a distance. | confirmed | [GPS Frequently Asked Questions][navcen-faq], US Coast Guard Navigation Center. [FAQ on Navigation][isro-faq], ISRO, question 11. | 28 Dec 2026 |
| F10. The phone's clock | "Your phone's clock doesn't agree with the clocks on the satellites", which is why a fourth satellite is needed. | softened: the brief's "cheap clock" has no source | [FAQ on Navigation][isro-faq], ISRO, question 12. | 28 Dec 2026 |
| F11. Layout and height | Engineers score a layout by its dilution of precision. The ground hides every satellite below you, "which is one reason a phone is less sure of its height than of its place on the map". | confirmed | [Dilution of Precision][langley], Richard Langley, GPS World, May 1999, p. 56, "HDOP versus VDOP". | 28 Dec 2026 |
| F12. Blocked and reflected signals | Buildings stop some signals and bounce others, and a bounced one gives a distance that is too long. | confirmed | [GPS Accuracy][gps-accuracy], GPS.gov. [Groves and others][groves], University College London, 2016, introduction. | 28 Dec 2026 |
| F13. Figure 1 | Three presses of "Measure again" put the dot 2, 6 and 3 metres off. Moving a satellite straight in or out does next to nothing. | confirmed, worked out here | `tests/gps/essay.test.ts`, "has the dot 2, 6 and 3 m off after "Measure again", with the oval as it was" and "does not change the oval when a satellite moves nearer or farther in the same direction". | 28 Dec 2026 |
| F14. Figure 3 | At the start circle C misses the second crossing by 413 metres. With the satellites in a line it runs through both. | confirmed, worked out here | `tests/gps/essay.test.ts`, "starts with one place: 439, 510 and 289 m, and circle C 413 m short of the second crossing, 415 m away" and "has two places once C is on the line of A and B, and one place 25 m off it, where C misses by 46 m". | 28 Dec 2026 |
| F15. Figure 4 | A billionth of a second is worth 30 cm, and a millionth is worth 300 metres, the length of the three pitches drawn. | confirmed, worked out here | `tests/gps/essay.test.ts`, "turns these errors into these distances" and "draws the measured circle at 225 and 405 units at rest, and ends level with the third pitch". A pitch is drawn 100 m long, which is a convention. | 28 Dec 2026 |
| F16. Figure 5 | Every circle is 150 metres too big, two would have crossed all the same, and all three meet only at 500 billionths of a second. The solver's first try takes off 606 billionths, and its third has both answers. | confirmed, worked out here | `tests/gps/essay.test.ts`, "starts with each circle 150 m too big, by the same amount to the millimetre at every place of the slider", "has every two circles crossing from 0 to 640 and not from 660 on", "meets at 500 and at no other of the 51 places" and "solves in three visible steps, takes off too much first, then grows back". | 28 Dec 2026 |
| F17. Figure 6 | Bunched up, four satellites let the oval reach 67 metres where it reached 9, "more than seven times as far". It points at the bunch. | confirmed, worked out here | `tests/gps/essay.test.ts`, "goes from 9 m to 67 m, more than 7 times, by the readouts and by the exact values" and "has captions that hold over 20,000 random layouts, with the two for a poor fix parted at 90 degrees". | 28 Dec 2026 |
| F18. Figure 7 | At the corner two of six signals are blocked, satellite A's comes 44 metres further, and the dot is 32 metres off. The help cuts the worst miss from about 250 metres to about 65, and in the open turns a typical 4 metres into 9. The timings are out by about 5 m, the phone allows for 20 m and the Wi-Fi guess is 24 m out. | confirmed, worked out here | `tests/gps/essay.test.ts`, "starts with 4 of 6 signals, one of them 44 m late, two blocked, and the dot 32 m off", "has worse places than those between the steps and beside the city area: 253 m alone and 64 m with help", "in the open, x up to 150: 4 m alone and 9 m with help in the middle", "has a rough place 24 m out to the same side everywhere, with a circle of 49 m" and "says in its description what the model was told". | 28 Dec 2026 |
| F19. What was left out | The air slows the signals a little, and some receivers listen on two frequencies. | confirmed | [Dilution of Precision][langley], Richard Langley, GPS World, May 1999, on the delays in the ionosphere and the troposphere. [GPS Accuracy][gps-accuracy], GPS.gov, on receivers for two frequencies. | 28 Dec 2026 |

On F7, Android separately gives apps an accuracy radius with a 68% chance of holding your true position ([Location, getAccuracy()][android-location], Android Developers). No source says that Google Maps draws exactly that radius, and the essay does not mention it.

On F12, GPS.gov calls any signal reflected off a wall "multipath", and the essay follows it. Groves and others keep the word for a signal that arrives both straight and reflected, and call the case in figure 7, where only the reflection arrives, non-line-of-sight reception. The essay's definition covers both.

### Where the brief was corrected

- **Eleven kilometres a day.** This is error in the measured distance to each satellite, not in your position. Every satellite's clock gains by the same amount, and a receiver already solves for one shared clock error. Ashby and Misra disagree about the effect on position, so the essay states only the part both support.
- **A first fix "in seconds".** The sources say that help from the network shortens the start, and no typical figure was found. The nearest is a pass mark for 4G phones, at most 20 seconds in ideal test conditions ([TS 36.171][etsi-36171], 3GPP and ETSI, table 5.6).
- **Satellites in a line.** A line is not bad in itself. The fix gets worse when the satellites bunch in one direction as seen from the phone, or when the phone is near the line they make. Figure 6 is captioned by direction (worked out here).
- **Three satellites on a flat map.** With the phone's clock error unknown, three satellites can fit two different points perfectly. A fourth nearly always removes the second answer: about 1 random layout of four in 100 still had one (`tests/gps/essay.test.ts`, "has captions that hold over 20,000 random layouts, with the two for a poor fix parted at 90 degrees"). So the essay says "nearly always".
- **Wi-Fi and cell help.** It does not always help. In the model it makes the dot worse at 23% of the city places that had one, and at 99% of the places in the open (`tests/gps/essay.test.ts`, "over the city area, 2 m grid: 10% without a fix, then 30 and 248 m alone, 19 and 57 m with help" and "in the open, x up to 150: 4 m alone and 9 m with help in the middle"). The essay says what it costs in the open.

### Still open

- Resolved: every row of the V2b table was read again on 28 December 2026, the day of publication. GLONASS had gone from 23 to 24 since 25 December, and the other counts stood. They change from week to week, so whoever changes the essay's date reads them again.
- Left for the owner: the paper behind the 4.9 m figure was not read, because its publisher refused the request. The authors' slides were read instead.
- Left for the owner: Misra's article could be read only as extracted text; the site refuses a direct download.
- Resolved: how a given phone weighs satellites against Wi-Fi is not published, as far as could be found. The blend in figure 7 is a model, and the figure and the essay both say so.
- Cut: the size, price or quality of a phone's clock, a typical time to a first fix, and any accuracy in metres for real Wi-Fi or cell positioning. No official source was found for them.

## Essay 4: How a blood request finds a donor

The matching rules were read from the public repository [Aftab48/Haemologix][hx] at commit `8a29de388513794cd9b0cc25e12dba7e2e678d00`, dated 22 December 2026. The files named in rows dated 28 December 2026 were read again at that commit on that day.

The UK handbook, the WHO handbook, the CDSCO file, the 2024 guidelines, the Maharashtra order and the 2022 standards were opened again on 28 December 2026. All six are the same files, byte for byte, that were read on 25 December, and the pages cited in rows of that date were read again. Page numbers are the printed ones unless a row says PDF. Every number the essay prints that has no row here is worked out by `lib/blood` and pinned in `tests/blood/essay.test.ts`; it is true of the invented map and says nothing about real people.

### Verify before publishing

| Item | What the essay may state | Status | Settled by | Checked |
| --- | --- | --- | --- | --- |
| V1. Share of each blood group | In a study of 9,686 blood donors from five Indian cities, 37.12% were group O, 32.26% B, 22.88% A and 7.74% AB; 94.61% were Rh positive and 5.39% Rh negative. Samples from July 2009 to June 2011, published in 2014. | confirmed; the eight combined shares are worked out here and labelled so | [ABO and Rh (D) group distribution and gene frequency; the first multicentric study in India][blood-india], Agrawal and others, Asian Journal of Transfusion Science, 2014, Table 4. `tests/blood/essay.test.ts`, "quotes the study as published". | 28 Dec 2026 |
| V2. National values for age, weight and haemoglobin | India's national rules ask for a donor between 18 and 65 (no older than 60 for a first donation), at least 45 kg for a 350 ml donation, haemoglobin of at least 12.5 g/dL, and a gap of 90 days for men and 120 days for women. Haemologix's matching is stricter in two places: it asks for 50 kg, and for 13.0 g/dL in men. The figure shows the Haemologix rules. As of December 2026. | confirmed | [Drugs and Cosmetics (Second Amendment) Rules, 2020, G.S.R. 166(E)][gsr166], Gazette of India, copy hosted by CDSCO, PDF pp. 64-65. [Guidelines for Voluntary Blood Donation][nbtc-2024], National Blood Transfusion Council, 2024, pp. 5-7 and 16. [Compliance order][fda-mh], Food and Drug Administration, Maharashtra, 6 August 2026, section 6.6. The [2017 donor selection guidelines][nbtc-2017], National Blood Transfusion Council, were read in the Internet Archive's copy on 25 December only. | 28 Dec 2026 |
| V3. Platelets and storage life | "Platelets follow different matching rules, and nothing here covers how a blood centre separates a donation into parts." Nothing about storage life. | cut, apart from that line | [National standards for blood centres][dghs-2022], 8.12.4 (PDF p. 60): platelets of any group may be given in a shortage. | 28 Dec 2026 |
| V4. Read-through by a medical reviewer | Nothing: the essay doesn't mention a review. | done | The owner confirmed on 29 December 2026 that the review was done, and the essay was published. This file doesn't know who the reviewer was. | 29 Dec 2026 |

On V1, these are donors at centres that agreed to take part, not a random sample of the population, so the essay says "among donors in one study". Shares also differ by region: group O runs from 29.43% in the north to 43.24% in the centre.

The study doesn't publish the eight combined groups. The table below multiplies each letter's share by the Rh share, which assumes the two are independent. The same method was tried on [a study of 16,925 donors in Delhi][blood-delhi] (Bioinformation, 2023) that does publish all eight, and it came within 0.26 percentage points of each.

| Group | Combined share, worked out here | Dots in a crowd of 100 |
| --- | --- | --- |
| O+ | 35.12% | 35 |
| B+ | 30.52% | 31 |
| A+ | 21.65% | 22 |
| AB+ | 7.33% | 7 |
| O- | 2.00% | 2 |
| B- | 1.74% | 2 |
| A- | 1.23% | 1 |
| AB- | 0.42% | 0 |

The shares are worked out from the study's counts, not from its rounded percentages, which would give 7.32% for AB positive. They are pinned in `tests/blood/donors.test.ts`, "combine into the eight worked out in the notes".

AB negative gets no dot because at about 1 in 240 a crowd of 100 would usually contain nobody with it. The caption says so.

The rules behind V2, side by side:

| Rule | National rule | Rule in figure 5 |
| --- | --- | --- |
| Age | 18 to 65 | 18 to 65 |
| Highest age for a first donation | 60 | not modelled |
| Weight | 45 kg for 350 ml | 50 kg |
| Haemoglobin, men | 12.5 g/dL | 13.0 g/dL |
| Haemoglobin, women | 12.5 g/dL | 12.5 g/dL |
| Gap, men | 90 days | 90 days |
| Gap, women | 120 days | 120 days |

The CDSCO file prints the older criteria first; the rules in force are on its PDF page 64. For a 450 ml donation the national weight is higher: more than 55 kg in the gazette, 55 kg or more in the 2024 guidelines.

### Facts the essay relies on

| Item | What the essay may state | Status | Settled by | Checked |
| --- | --- | --- | --- | --- |
| F1. Eight groups from two systems | A, B, AB or O, each positive or negative. The sign refers to the D marker only. | confirmed | [Handbook of Transfusion Medicine, 5th edition][uk-handbook], United Kingdom Blood Services, 2013, pp. 8-9, copy at the Infected Blood Inquiry. [Blood types][nhsbt-types], NHS Blood and Transplant. | 28 Dec 2026 |
| F2. Who can give to whom | "For red cells, O negative can go to any of the eight groups, and an AB positive patient can take from any of them. Plasma turns the letters round: AB plasma can go to anyone, and an O patient can take plasma from anyone. The plus or minus does not matter for plasma." | red cells confirmed; plasma softened to the letter only | [Blood types][nhsbt-types], NHS Blood and Transplant, all eight pages (read on 25 December). [The Clinical Use of Blood: Handbook][who-handbook], World Health Organization, p. 46. [Handbook of Transfusion Medicine][uk-handbook], p. 22. [National standards for blood centres][dghs-2022], Directorate General of Health Services, 2022, 7.6, 8.12.1 and 8.12.3. | 28 Dec 2026 |
| F3. The gap between donations | The minimum gap between whole blood donations is 90 days for men and 120 days for women. | confirmed | [G.S.R. 166(E)][gsr166], Gazette of India, Gazette p. 19 (PDF p. 64). Further reading: [The 90 vs 120-day trap][hx-article], Haemologix, 17 September 2026. | 28 Dec 2026 |
| F4. The matching rules in the code | A donor must be approved, 18 to 65, at least 50 kg and past a gap that depends on sex, with haemoglobin at or above a floor and no result on file other than negative. | confirmed, with corrections below | [donorAgent.ts][hx-donor], Haemologix, lines 159-243. [donorScoring.ts][hx-scoring], Haemologix, lines 10-17. The limits are pinned in `tests/blood/essay.test.ts`, "prints these limits in the key". | 28 Dec 2026 |
| F5. The 35 km radius | "When nobody has set a distance, Haemologix starts a request it rates high urgency at 35 km." "The form a hospital fills in starts at 10." | softened | [hospitalAgent.ts][hx-hospital], Haemologix, lines 135-148. [The hospital's form][hx-form], Haemologix, line 306. | 28 Dec 2026 |
| F6. Distance | Distance is measured along the curve of the Earth (great-circle distance), rounded to one decimal of a kilometre. | confirmed | [donorAgent.ts][hx-distance], Haemologix, lines 115-136. | 25 Dec 2026 |
| F7. Who each step alerts | "Each step asks only people who haven't been asked yet." | softened | [donorAgent.ts][hx-dedupe], Haemologix, lines 535-541. [donorNotifyPolicy.ts][hx-notify], Haemologix, line 99. | 28 Dec 2026 |
| F8. Why a mismatch is attacked | "Your plasma carries antibodies against whichever of A and B your own cells lack. You have them from early infancy, without ever having had a transfusion. The D marker works differently: a D negative patient has no antibody to it at first, and usually makes one after meeting D positive blood." | softened | [Handbook of Transfusion Medicine][uk-handbook], pp. 7-9. [The Clinical Use of Blood: Handbook][who-handbook], World Health Organization, pp. 45 and 47. | 28 Dec 2026 |
| F9. Rare groups need more steps | "For O negative the search asked 1 person, then 2, 1 and 1." A common group fills its first ten at once. Said only of this invented map, with the hospital in the city. | confirmed, of the figure only | `tests/blood/essay.test.ts`, "asks 1, 3, 4 and then 5 people for O negative" and "asks its first ten at once for a common group". The 100 km ceiling: [escalationLadder.ts][hx-ladder], Haemologix. | 28 Dec 2026 |
| F10. Why the wait protects donors | "The UK's blood service puts its own wait down to iron: the body needs time to rebuild it after a donation, and women generally need longer." | softened | [Why waiting 16 weeks is better for women][nhsbt-iron], NHS Blood and Transplant. | 28 Dec 2026 |
| F11. Emergency exceptions | "In an emergency a hospital may have to set the sign aside and give O positive red cells to somebody with a minus. It doesn't do that with the letters, because red cells with the wrong letter can kill." The essay does not say that every empty square has exceptions. | confirmed | [National standards for blood centres][dghs-2022], 8.12.1 (PDF p. 60) and 8.19.8.2 (PDF p. 65). [Handbook of Transfusion Medicine][uk-handbook], pp. 7, 8 and 10, which counts giving red cells of the wrong letter among the events that must never happen. | 28 Dec 2026 |
| F12. What a mismatch does | "Inside a body that destroys the donor's cells, and it can be fatal." Said of A and B, where the antibodies are already there. The UK handbook says "often fatal"; the WHO handbook puts severe or fatal reactions at 10% or more of such mistakes, so the essay uses the wording both support. | confirmed | [Handbook of Transfusion Medicine][uk-handbook], section 2.4.1, p. 8. [The Clinical Use of Blood: Handbook][who-handbook], pp. 45 to 47. | 28 Dec 2026 |
| F13. Why D positive blood is usually avoided for a D negative patient | "So nothing attacked the cells in that last mixture, but next time something could, which is why hospitals usually avoid it." | confirmed | [The Clinical Use of Blood: Handbook][who-handbook], pp. 45 and 47. [National standards for blood centres][dghs-2022], 8.12.1 (PDF p. 60). | 28 Dec 2026 |
| F14. Why plasma ignores the sign | "Plasma ignores the sign because it has no red cells in it to carry D." With plasma it is the donor's antibodies that have to suit the patient's cells. | confirmed | [Handbook of Transfusion Medicine][uk-handbook], p. 22. [The Clinical Use of Blood: Handbook][who-handbook], p. 46. | 28 Dec 2026 |
| F15. Other markers and rare groups | "Red cells carry hundreds of other markers, and some people have rare groups that the grid doesn't show." | confirmed | [Handbook of Transfusion Medicine][uk-handbook], p. 7 (more than 300 blood groups) and p. 64 (patients with rare groups). [The Clinical Use of Blood: Handbook][who-handbook], p. 47. The American Red Cross page used before refused the request on 28 December, so the essay no longer lists it. | 28 Dec 2026 |
| F16. Tests on the patient's blood | "A lab also screens the patient's plasma for other antibodies and cross-matches it with the unit." | confirmed | [Handbook of Transfusion Medicine][uk-handbook], sections 2.7.1 and 2.7.2, p. 10. [National standards for blood centres][dghs-2022], 8.19.8.1 (PDF p. 65), which calls cross-matching routine. | 28 Dec 2026 |
| F17. Checks on the day | "On the day the blood centre also checks things like blood pressure, recent illness and medicines, and under India's rules a first-time donor can't be older than 60." | confirmed | [G.S.R. 166(E)][gsr166], Gazette of India, Gazette pp. 19 to 22 (PDF pp. 64 to 67). | 28 Dec 2026 |
| F18. Every unit is tested before use | "India's rules want every unit tested before anybody uses it." | confirmed | The same [CDSCO file][gsr166], Schedule F, Part XII-B, item K, PDF p. 33. | 28 Dec 2026 |
| F19. How long a circle is given | "When a critical request finds only a few people in its first circle, five at most, Haemologix waits just ten minutes or so before widening it." With more than five it waits an hour, and at most ten people are asked at each step for two units. "Or so", because a timer that runs every few minutes does the widening. An empty circle is not waited on, so the essay says "a few". | confirmed | [donorNotifyPolicy.ts][hx-notify], Haemologix, lines 27 to 41 and 85 to 99. [escalationPolicy.ts][hx-policy], Haemologix, lines 32 to 44. [escalationLadder.ts][hx-ladder], Haemologix. `tests/blood/essay.test.ts`, "calls the first circle thin for the four Rh negative groups only, and up to 5 people". | 28 Dec 2026 |
| F20. Stock comes first | "Haemologix looks for blood already in stock before it widens a search. Every figure here assumes there was none." | confirmed | [coordinatorAgent.ts][hx-coordinator], Haemologix, lines 455 to 473. | 28 Dec 2026 |
| F21. The words it defines | Plasma: "the liquid part of blood, without the cells". Marker: "molecules on the surface of a red cell that an antibody can fit; doctors call them antigens". Antibody: "proteins in plasma, each kind shaped to lock on to one particular marker". D: "the marker behind the plus or minus in a blood group, also called RhD". Haemoglobin: "the protein in red cells that carries oxygen". Unit: "the blood from one donation; India's rules describe donations of 350 ml and 450 ml". | confirmed, in plain words | [Handbook of Transfusion Medicine][uk-handbook]: plasma, glossary, p. 157; markers, section 2.1, p. 7; antibodies, sections 2.2 to 2.4, pp. 7 and 8, with immunoglobulins named as plasma proteins on p. 157; D, section 2.5, p. 9. Haemoglobin: [Why waiting 16 weeks is better for women][nhsbt-iron], NHS Blood and Transplant. Unit: [G.S.R. 166(E)][gsr166], Gazette p. 19. | 28 Dec 2026 |
| F22. The model's runs | "At 5%", 765 of 1,000 runs end with nobody for O negative and 134 for O positive; at 20%, about one O negative run in three. Five people to ask against up to 40. Always called this model's numbers, with the hospital in the city. | confirmed, worked out here | `tests/blood/essay.test.ts`, "ends with nobody in about a third of O negative runs at 20%, and gives a middle first yes at about 20 minutes" and "asks 1, 3, 4 and then 5 people for O negative, which is everyone who passes, and 40 for each positive group". | 28 Dec 2026 |

On F10, no Indian document that was opened gives a reason for the 120 days. The essay credits the UK service and does not say India's rule was set for that reason. It also avoids "time to replace the iron", because the page's own figures work out at 100 to 250 days.

### Where the brief was corrected

- **Plasma is the reverse of red cells.** That is true of the letter and not of the sign. AB plasma, positive or negative, can go to anyone. The plasma half of figure 2 is written from the medical sources above, not ported from Haemologix.
- **Plasma attacks markers it has never seen.** Antibodies to A and B are there from infancy, but the one to D normally appears only after the body has met D positive cells. The brief's sentence has the D marker the wrong way round.
- **Weight and haemoglobin.** The brief's 50 kg is Haemologix's figure; the national floor is 45 kg for a 350 ml donation. The national haemoglobin floor is 12.5 g/dL for everyone, while the matching rule asks 13.0 of men. Write "Haemologix's matching", because approving a donor also involves a check on body mass index.
- **Clear screening results.** A missing result does not exclude a donor. It lowers their place in the ranking, and the blood centre does the testing.
- **35 km as the default.** It is only the starting distance for a high-urgency request with no distance set. Without one, a critical request starts at 20 km, a medium one at 50 and a low one at 75. The hospital's form always sends a distance and starts at 10 km.
- **Alerting only the new ring.** A step alerts the best-placed donors not yet asked anywhere in the wider circle, up to a cap, so somebody nearer who missed the cap can be asked at the next step.
- **Many more steps for rare groups.** By default the circle stops growing at 100 km. From 10 km it goes to 35, 70 and 100, so three widenings is the most any request from the form's starting distance can have.
- **Two units within the hour.** Indian rules require every unit to be tested before use ([G.S.R. 166(E) with the earlier rules][gsr166], CDSCO copy, PDF p. 33), so a donor who walks in can't usually meet that. The essay's message says "two units of O negative today" and names no hour.
- **Where the radius steps live.** The brief points to `escalation.ts`. The arithmetic is in `escalationLadder.ts`.

### Still open

- Resolved: the medical review, which the owner confirmed on 29 December 2026. A change to any of these needs a new look:
  - the outcomes in figure 3, above all D positive cells meeting a D negative patient for the first time;
  - what the essay says of emergencies, that hospitals may set the sign aside and not the letter;
  - "can be fatal" and "can kill", said of red cells with the wrong letter;
  - the plasma grid, which ignores the sign and leaves out the tested plasma of another letter that hospitals sometimes use;
  - the caption for AB patients in figure 3;
  - the choice to show 50 kg and 13.0 g/dL when the national figures are 45 and 12.5;
  - the opening, "today", given that units are tested before use;
  - the iron explanation, which comes from the UK;
  - the word "compatible", which appears before the essay mentions antibody screening;
  - the six definitions.
- Resolved: no reviewer is named on the published Haemologix article, so the essay does not mention one.
- Resolved: the official address of the 2017 guidelines (naco.gov.in) did not answer. Blogs describe a revised version from February 2025, but no official copy could be opened, so it is not cited. The essay relies on the gazette and the 2024 guidelines.
- Resolved: the response rate in figure 7 is an assumption the reader sets, and the essay says so. No published rate fit to cite was found.
- Resolved: figure 6 is built and F9 is settled by its tests.

## Essay 5: How a phone decides to ring

Pager's rules were read from the public repository [Aftab48/Pager][pager] at commit `47d6f341346f406304a558d6bee39b742c254c71`, dated 24 December 2026.

The essay names Android 17 and December 2026. Statements about Android come from its documentation and, where a row says so, from Android 17's published source code. None of them has been tried on a phone.

Every source in the two tables was opened again on 29 December 2026, the day the essay went out. The sources of `lib/ring` were first read on 25 December; all 29 quotes and all six Doze values it rests on were unchanged on the 29th.

Every number the essay or a figure prints that has no row here is worked out by the site's own code and pinned in `tests/ring/essay.test.ts`. "One slow breath" and "about as long as a song" are everyday comparisons with no source.

### Verify before publishing

| Item | What the essay may state | Status | Settled by | Checked |
| --- | --- | --- | --- | --- |
| V1a. How a dozing phone treats push messages | A phone left still, unplugged and with its screen off goes into Doze after a while. A normal-priority push waits until the phone leaves Doze or opens a short maintenance window. Firebase tries to deliver a high-priority push at once, and it may wake the phone. | confirmed | [Set and manage Android message priority][fcm-priority], Firebase, updated 18 December 2026. [Power management resource limits][power-limits], Android Developers. [Optimize for Doze and App Standby][doze], Android Developers. | 29 Dec 2026 |
| V1b. How high priority is limited | High priority is meant for things the user sees. If an app keeps using it for messages that show no notification, Google may treat its messages as normal. That judgement looks at 7 days of behaviour, per installed copy of the app. | softened: no page gives a number | [Set and manage Android message priority][fcm-priority], Firebase. [Power management resource limits][power-limits], Android Developers. | 29 Dec 2026 |
| V2. Who may use a full-screen intent | Android 14 reserved taking over the whole screen for apps that make calls or set alarms. Google Play enforces this by removing the permission, at install, from apps that do neither, and the user can grant or withdraw it in Settings. If the phone is locked or its screen is off, the call screen opens. If you are using the phone, you get a banner with answer and decline buttons that stays until you deal with it. Without the permission, the banner lasts 60 seconds, even on a locked phone. | confirmed; under Do Not Disturb the banner is held back too, so the essay says "with Do Not Disturb off" | [Full-screen intent limits][fsi], Android Open Source Project, updated 16 December 2026. [Notification.Builder.setFullScreenIntent][set-fsi], Android Developers. [Behavior changes: apps targeting Android 14][android14], Android Developers. | 29 Dec 2026 |
| V3a. Time to show the notification | Once the app starts its call service, Android's documentation gives it five seconds to show the notification. | confirmed, as the documented limit | [Services overview][services], Android Developers, updated 23 December 2026. [ANRs][anr], Android Developers. [Telecom library for calling apps][telecom], Android Developers, sets a second five-second limit for apps that register calls. | 29 Dec 2026 |
| V3b. What happens if it misses | Android can close an app that misses the limit. Android 17's published code waits longer by default. | softened: "can", and not at exactly five seconds | [Troubleshoot foreground services][fgs-trouble], Android Developers. [ActivityManagerConstants.java][am-constants], Android 17 source, where the default is 30 seconds and then 10 more (lines 311 and 313). | 29 Dec 2026 |
| V3c. Starting the service from a push | An app in the background may not normally start such a service. Receiving a high-priority push is one of the exceptions, and it is brief. If the push was lowered to normal priority, that exception no longer applies. | confirmed; the length of "brief" is not published | [Restrictions on starting a foreground service from the background][fgs-bg], Android Developers, updated 24 December 2026. | 29 Dec 2026 |
| V4. Do Not Disturb, vibrate and silent | Do Not Disturb silences sound and vibration unless the user has let the app, or that kind of call, through. A call notification that is held back still sits in the list, but by default it does not open the full screen or pop up as a banner. Vibrate mode turns the ringtone off and buzzes. Silent mode does neither. The pages on both speak only of sound and vibration, so the call screen "should" still light up. | confirmed; the default hiding of screen and banner rests on Android's source code, and the lit call screen on vibrate and silent is inferred | [About notifications][notifications], Android Developers. [NotificationManager][notif-manager] and [NotificationManager.Policy][notif-policy], Android Developers. [AudioManager][audio-manager], Android Developers. [Set up Do Not Disturb and other modes][google-dnd], Google Help. [ZenModeConfig.java][zen-config], Android 17 source, lines 369-385. | 29 Dec 2026 |
| V5. Battery managers added by phone makers | Some phone makers add their own battery managers, which can stop an app from running in the background whatever the rules above say. This varies by maker. Google's compatibility rules for Android 17 allow it, but require the maker to tell the user when a restriction is applied automatically, to let the user switch it off for each app, and to publish how it works. | confirmed; "can", not "will" | [Android 17 Compatibility Definition][cdd17], Android Open Source Project, section 3.5.1. [App power management][app-mgmt], Android Open Source Project. [App Standby Buckets][buckets], Android Developers. | 29 Dec 2026 |

On V4, the user can allow calls from anyone, from contacts or from starred contacts, allow a second call from the same person within 15 minutes, or allow chosen apps. "Unless you have let the app through" is true whatever defaults a maker ships. The essay does not claim that Pager's second ring gets through as a repeat caller.

On V5, those duties apply only where the maker's mechanism is stricter than Android's own "restricted" setting, and they have exceptions. The essay leaves them out, never says "your phone will tell you", and names no maker.

### Facts the essay relies on

| Item | What the essay may state | Status | Settled by | Checked |
| --- | --- | --- | --- | --- |
| F1. How often Pager checks | Pager checks for new email about every 30 seconds and decides between a call, a message, the daily digest, or nothing. | confirmed; 30 seconds is the checking interval, not the time to a ring | [README.md][pager-readme], Pager, line 13. [server/pager.ts][pager-server], Pager, lines 142-145. [server/decide.ts][pager-decide], Pager, line 5. | 29 Dec 2026 |
| F2. A missed call | A missed call rings once more, three minutes later, then becomes a message in the app. Declining does not ring again: it goes straight to a message. | confirmed, with that condition | [README.md][pager-readme], Pager, line 19. [server/pager.ts][pager-missed], Pager, lines 695-714. | 29 Dec 2026 |
| F3. The rules and their defaults | Quiet hours from 23:00 to 08:00, no call for an event over 30 minutes old, one call per thread in 2 hours, and at most 5 calls a day by default. The owner of the phone can change the quiet hours and the daily limit. The first rule that refuses decides, and the others are not asked. | confirmed, with the additions below | [server/decide.ts][pager-decide], Pager, lines 10-22 and 129-154. [SettingsActivity.kt][pager-settings], Pager, lines 99-105. | 29 Dec 2026 |
| F4. The relay | Server, push network, phone, app, screen, voice: six stops and five handovers. The push carries only a call ID. | confirmed, with one earlier step below | [server/pager.ts][pager-relay], Pager, lines 660-668. [server/phone.ts][pager-phone], Pager. [PushService.kt and CallService.kt][pager], Pager. | 29 Dec 2026 |
| F5. What the phone app uses | Firebase Cloud Messaging, a service of the phone-call and microphone types, a call-style notification with a full-screen intent on a high-importance channel, and the ringtone set on that channel. | confirmed, with two corrections below | [Pager source][pager], AndroidManifest.xml and CallService.kt. | 29 Dec 2026 |
| F6. The Android version | Android 17 is API level 37, released on 16 June 2026. | confirmed | [uses-sdk element][uses-sdk], Android Developers. [Android 17 is Here][android17], Android Developers' Blog, 16 June 2026. [Behaviour changes for all apps][android17-all] and [for apps targeting 17][android17-target], Android Developers. | 29 Dec 2026 |
| F7. An app that plays its own ringtone | On Android 17, an app that plays sound with no screen showing and no foreground service running makes no sound and gets no error. Pager lets the notification carry the ringtone, which avoids this. | confirmed | [Background audio hardening][bg-audio], Android Developers, updated 24 December 2026. [CallService.kt][pager-call], Pager, lines 371-376. | 29 Dec 2026 |
| F8. Battery Saver | Battery Saver restricts apps in the background, and the phone's maker decides exactly how. Ordinary alerts may arrive late. An app the owner has exempted from battery optimisation, as Pager asks to be, is let off the background limit, so its call "should" ring. | softened: that the exempt app's call rings is inferred, and no page says what happens without the exemption | [Power management][power-pie], Android Developers. [Use Battery Saver on a Pixel phone][pixel-saver], Google Help. [Restrictions on background starts][fgs-bg], Android Developers. [Checks.kt][pager-checks], Pager, lines 50-54, for what Pager asks. | 29 Dec 2026 |
| F9. Pager's own times | Pager rings for 40 seconds at most. Its call push is good for 60 seconds. The server gives up on a try after 2 min 20 s, counted from the start of the try. It waits 3 minutes before the second ring, and there are at most two. Figure 2 also prints up to 20 seconds for the voice to be ready and 5 minutes for a call. | confirmed | [CallService.kt][pager-call], Pager, line 335 (ringing). [server/phone.ts][pager-phone], Pager, lines 7, 8 and 37 (voice and push), and [PushService.kt][pager-push], Pager, lines 8 and 15. [server/pager.ts][pager-missed], Pager, lines 656 and 679 (2 min 20 s), 695 and 696 (second ring). [server/agent.ts][pager-agent], Pager, line 10 (longest call). Printed as in `tests/ring/essay.test.ts`, "has Pager's own limits, as they are printed". | 29 Dec 2026 |
| F10. The 3-second backstop | Pager registers the call with Android's own phone system before it shows the call. If that is slow, it shows the call after 3 seconds anyway. | confirmed | [CallService.kt][pager-call], Pager, lines 87-90 (3 seconds), 111-118 and 137-169 (the order). | 29 Dec 2026 |
| F11. The voice is ready first | The server starts the voice, waits until it is ready, and only then sends the push. The phone connects to it while it rings. | confirmed | [server/pager.ts][pager-relay], Pager, lines 660-668. [server/agent.ts][pager-agent], Pager, lines 213-216. [CallService.kt][pager-call], Pager, lines 175-177. | 29 Dec 2026 |
| F12. A maker's battery setting | Pager asks the owner to look at one such setting, because the phone won't tell the app whether it is on. | confirmed; the essay names no maker | [Checks.kt][pager-checks], Pager, lines 60-63. [README.md][pager-readme], Pager, line 94. | 29 Dec 2026 |
| F13. Lists, bulk mail and the AI model | A sender on the never-call list goes to the digest. One on the always-call list passes quiet hours only with night calls on, and the other rules still apply. Bulk mail goes to the daily digest. An AI model judges the rest. Pager is off until its owner turns it on. | confirmed | [server/decide.ts][pager-decide], Pager, lines 12, 34-44, 108-124 and 148-152. [README.md][pager-readme], Pager, lines 23-26 and 98. | 29 Dec 2026 |
| F14. Who holds a push, and for how long | Google's servers hold a push for a dozing phone until the phone is out of Doze. One not delivered within its lifetime is dropped, never late. The default lifetime is four weeks, which figure 4's ordinary alert uses. | confirmed | [Set the lifespan of a message][fcm-lifespan], Firebase, updated 18 December 2026. | 29 Dec 2026 |
| F15. Sleeps and maintenance windows | By default Android 17 sleeps for 1 hour, then 2, then 4, then 6 at a time. A window lasts 5 minutes at most the first time and 10 after that, so the essay says "10 minutes at most". | confirmed, as default values read from Android 17's code | [Doze default values][doze-config], Android 17 source, lines 91-109, and [DeviceIdleController.java][doze-code], Android 17 source, lines 4077-4112, which doubles them up to those limits. [Android's guide to Doze][doze-aosp], Android Open Source Project, says only that the sleeps grow to a few hours, so figure 4 calls the numbers defaults. | 29 Dec 2026 |
| F16. The night in figure 4 | With sleep from 00:00 the windows open at 01:00, 03:05 and 07:15. An ordinary alert sent at 01:30 waits 1 h 35 min. The longest wait is 3 h 57 min, sent at 03:18. | worked out here from F15 | `tests/ring/essay.test.ts`, "opens three windows on this night, 5, 10 and 10 minutes at most, after sleeps of 1, 2 and 4 hours", "sends both at 01:30: one waits 1 h 35 min for the window at 03:05, the other does not wait" and "has its longest wait at 03:18, three minutes after a window closed: 3 h 57 min". | 29 Dec 2026 |
| F17. A call treated as ordinary | For an app without the battery exemption the call is lost at every place in figure 4: its push expires before a window opens or, when a window is open, Android refuses to start the call. | worked out here from V1a, V3c, F9 and F15 | `tests/ring/essay.test.ts`, "drops a call treated as ordinary after 1 min, except at the five places where a window is open" and "cannot start the call even then, by the rule for an app with no battery exemption". | 29 Dec 2026 |
| F18. The order of the steps | With figure 5's own lengths the call shows after 0.4 s if it is first, and misses the five seconds by 0.5 s if it is last. Shown first, no length of the ringtone or the voice makes it late. | worked out here; the lengths (0.7, 0.4, 0.9 and 4.2 s) are invented and the figure says so | `tests/ring/essay.test.ts`, "starts in time, 0.4 s in, with 4.6 s to spare", "misses by 0.5 s with the same lengths and the call shown last, while the voice connects" and "keeps every promise of its captions for every length the reader can set". | 29 Dec 2026 |
| F19. Missed twice | A call missed twice becomes a message 4 min 20 s after the first ring began: 40 s, 3 min and 40 s. | worked out here from F9, with a relay that takes no time, which figure 6's note says is invented | `tests/ring/essay.test.ts`, "starts with rings from 0:00 to 0:40 and 3:40 to 4:20, and then the message". | 29 Dec 2026 |
| F20. A second ring at night | A call missed at 22:58 rings again at 23:01, inside quiet hours, because the second ring does not go through the rules. | worked out here from F2, F3 and F9 | `tests/ring/essay.test.ts`, "has a second ring in quiet hours at one time only: rung at 22:58, it rings again at 23:01". [server/pager.ts][pager-missed], Pager, lines 695 and 696. | 29 Dec 2026 |
| F21. A missed start-up limit in figure 6 | Nobody tells the server, so it waits 2 min 20 s and tries again. | inferred from Pager's code, and the figure's note says so; the real app shows its call after 3 seconds anyway (F10) | `tests/ring/essay.test.ts`, "ends like this for every break, for somebody who answers both times". | 29 Dec 2026 |

On F9, "waits 2 min 20 s" leaves out that the time runs from the start of the try, so any wait for the voice comes out of it. Figure 6 also uses an invented 8 seconds for the owner to respond. The times that rest on it, 3 min 48 s and 3 min 16 s, stay in the figure, and the essay does not quote them. A snooze starts a new call after 30 minutes, which can ring twice as well ([server/pager.ts][pager-missed], Pager, lines 759 and 775); only figure 6 says so.

Each rule about Android that the essay or a figure states cites at least one page in these two tables that is also in the essay's source list. `lib/ring/sources.ts` has the pages that the figures' logic uses.

### Where the brief was corrected

- **A sleeping phone collects ordinary alerts for later.** Firebase's servers hold them, not the phone ([Set the lifespan of a message][fcm-lifespan], Firebase).
- **High-priority alerts are rationed.** Google can take the privilege away, but no current page gives a number an app may send.
- **The system shuts the app down.** Five seconds is the documented limit, and the published code is more forgiving. Figure 5 says "Missed the limit" and that Android can close the app, and never "killed at 5.0 s".
- **Four steps against one deadline.** In Pager only showing the call notification races the clock. Waking comes before the clock starts, the system plays the ringtone with the notification, and the voice connects while it rings.
- **Which apps get the full screen by default.** The rule is meant for calling and alarm apps, but Android itself leaves the permission on, and Google Play then removes it from the others. Pager is installed by hand and not from Play, so it should start with the permission; that is inferred, not tested.
- **The wake lock.** Pager's only wake lock turns the screen off when the phone is at your ear. The push does the waking.
- **The ringtone.** Pager does not play it. The system does, from the notification channel.
- **The app refuses most calls itself.** Nobody has counted. Five of Pager's rules can refuse an urgent email, and the relay can break in ten ways, so the essay says only which calls Pager won't make (`tests/ring/essay.test.ts`, "does not support “most of the ways a call can die are Pager’s own rules”: 5 gates against 10 breaks").
- **The list of gates.** The brief gave no number for the daily limit, which is 5. It also left out a master switch that is off by default, a rule that sends bulk mail to the digest, a minimum confidence of 0.8 for calls the model proposes, and "night calls" for the always-call list.
- **"No call: quiet hours".** The app's full words are "no call: quiet hours, held until 08:00".
- **The first step of the relay.** Before it sends the push, the server starts the voice agent and waits until it is ready.
- **The second ring.** It follows a missed call, or one the phone could not start or join. It does not go through the rules again, so it can fall inside quiet hours.

### Still open

- Left for the owner: nothing about Android here has been tried on a real phone. The owner can settle Do Not Disturb, Battery Saver and silent mode by pressing Pager's test call in each state.
- Resolved by softening: no official page says what happens to a call when Battery Saver is on and the app has no exemption. Figure 1 shows the exempt case, its verdict is "Should ring", and the essay says that without the exemption it is up to the maker.
- Resolved by softening: that the call screen still lights up on a silent or vibrating phone is inferred, so the essay says "should" and gives the reason.
- Resolved by softening: no official page says whether a call push lowered to normal priority gets through to a sleeping phone when the app has the battery exemption. The essay and figure 4's note say so, and figure 6 prints "Not documented". That such a push can still ring on a phone that is awake is inferred from two entries on one list, and figure 6's note says that.
- Cut: Firebase is moving from priorities to message types. Its page still called the new format [a preview][fcm-v2] on 29 December 2026, although [Android's guide to Doze for apps][doze] already calls the old one deprecated. The essay leaves this out. Recheck it before a later update.
- Cut: how an iPhone does the same job. No source was read, so the essay only says it is left out.
- Left for the owner: Android 18 was in beta in December 2026 and nothing was checked against it. Pager will also change, which is why this file cites a commit.

## Essay 6: How a waitlisted train ticket gets confirmed

The stations, the train and the passengers are invented. Which rules are the railways' own and which belong to this page's model is said row by row below, and "ours" marks the second kind. Nothing here says how the real system picks a berth, whether its list skips somebody whose trip doesn't fit, or which waiting list has better chances, because no official page was found that does.

Every source in the two tables was read on 30 December 2026, the day the essay was finished. The five releases on the Press Information Bureau's own site (PIB below) were read early that day, for the research and again for the plan or the prose. In a last check that afternoon the site answered 403 to every try, so those five are not part of that check. All the others were opened again in it.

Every number the essay or a figure prints that has no row here is worked out by the site's own code and pinned in `tests/rail/essay.test.ts`. A figure's title in this section means the group of that name in that file.

### Verify before publishing

| Item | What the essay may state | Status | Settled by | Checked |
| --- | --- | --- | --- | --- |
| V1a. When the first chart is made | The ministry said in March 2026 that it happens 9 to 18 hours before departure. "Before you wake up" for a morning train is our arithmetic: 9 hours before noon is 03:00. | confirmed, dated in the sentence | [Five new reforms under Reform Express][pib-reforms], PIB, 24 March 2026. [New India Samachar, 16 to 30 April 2026][nis-apr26], p. 7, gives the same hours. No later change was found. | 30 Dec 2026 |
| V1b. The quota page | As of December 2026 the railways list 19 quota codes, among them foreign tourists (FT) and railway staff on duty for the train (RE). | confirmed, counted on the page | [Quotas in Indian Railways][cris-quota], CRIS. | 30 Dec 2026 |
| V1c. One berth for several legs | The same Tatkal berth may be booked for several stretches of the route. The page's words are "multiple legs", until the charts are made; the essay says "stretches", as the figures do. | confirmed | [Tatkal Scheme][cris-tatkal], CRIS. | 30 Dec 2026 |
| V1d. Whether RAC still exists | It does, and the Vande Bharat Sleeper, as of March 2026, has none. | confirmed. Talk of ending it is in the press only, and the essay doesn't mention it | [PNR enquiry][cris-pnr], CRIS, still lists it. [From Queues to Clicks][pib-queues], PIB, 6 August 2026, names it among the things the system manages. [Reply on fares and the Vande Bharat Sleeper][pib-vbs], PIB, 11 March 2026, for the train without it. | 30 Dec 2026 |
| V2a. How the system picks a berth, and whether the list skips | That neither is published. | confirmed as far as it can be: nothing official was found. The essay calls its own rule this page's own rule, and later its guess | The official pages in this section say only that tickets go in order of booking and that the list updates itself. | 30 Dec 2026 |
| V2b. Which list has better chances | That none of the official pages the essay lists says so. | confirmed for the pages listed; no list is ranked | All 17 sources of the essay. | 30 Dec 2026 |

### Facts the essay relies on

| Item | What the essay may state | Status | Settled by | Checked |
| --- | --- | --- | --- | --- |
| F1. The order, and what moves the list | Tickets go in the order people book them: confirmed first, then RAC and the waiting list. The list moves up by itself when somebody who booked earlier cancels, and when unused quota is released at the first chart. | confirmed | [Lok Sabha question 666][ls-666], 23 July 2025. | 30 Dec 2026 |
| F2. The two statuses and the codes | The enquiry page gives a booking status and a current status. CNF is confirmed, WL a waiting-list number, GNWL the general list and PQWL the pooled quota's. | confirmed. No page explains the two statuses in words, so the essay only names them | [PNR enquiry][cris-pnr], CRIS, the column headings and the table of symbols. | 30 Dec 2026 |
| F3. What the number counts | How many people are ahead of you in your queue. From WL 14 to WL 6, eight of them got a place or gave up, and five are left. | the plain meaning of a place in a queue; no official page says it in words | F1 and F2, and plain subtraction. | 30 Dec 2026 |
| F4. Berths are sold in stretches | "The railways sell real berths this way too, though you have to piece it together from two official pages." The public chart shows a berth as occupied for the full journey, for part of it, or empty. | softened: no page states it as a general rule in one sentence, so the essay names both | V1c, and [New facility for public viewing of train charts][pib-charts], PIB, 27 February 2019. | 30 Dec 2026 |
| F5. Tatkal | Tickets that go on sale the day before the train leaves. | confirmed | [Tatkal Scheme][cris-tatkal], CRIS, whose example is a train on the 6th and booking on the 5th. | 30 Dec 2026 |
| F6. What RAC gives you | You may board, you have a seat, and you pay the full fare. It exists for berths that fall empty because somebody cancelled or didn't turn up. | confirmed | [Lok Sabha question 1576][ls-1576], 4 December 2024, for the purpose and the fare. [Rules regarding reservation][scr-rules], South Central Railway, for boarding with a seat. [Quotas in Indian Railways][cris-quota], CRIS, note, for a berth split into seats. | 30 Dec 2026 |
| F7. How many berths are shared | In 2016 the ministry raised it to seven in each sleeper coach of the older kind, enough for 14 people. | confirmed, for 2016 and for coaches that are not LHB; no figure for LHB coaches was found | [Ministry increases RAC berths][pib-rac], PIB, 19 December 2016: five side-lower berths became seven. | 30 Dec 2026 |
| F8. Lists of their own | Several quotas have one. | confirmed | [PNR enquiry][cris-pnr], CRIS, which has separate codes for the general, remote, pooled, roadside, Tatkal and duty-pass lists. | 30 Dec 2026 |
| F9. The pooled quota at stations on the way | In 2016 the ministry said that people who boarded there got a confirmed berth only if somebody cancelled one in the pooled quota given to that station. | confirmed, as of 2016 and dated in the sentence | [Transfer of vacant berths][pib-transfer], PIB, 29 September 2016. | 30 Dec 2026 |
| F10. Unused quota | Berths that a quota hasn't used go to RAC and the waiting list when the first chart is made. | confirmed; which of the people waiting gets them is not published | [Lok Sabha question 666][ls-666], 23 July 2025. | 30 Dec 2026 |
| F11. The second chart | It is made 30 to 15 minutes before the train leaves. | confirmed | [Annual Report and Accounts 2024-25][ar-2425], Ministry of Railways, p. 27. The file had answered 502 earlier the same day; it opened at the last check. | 30 Dec 2026 |
| F12. Dropped and refunded | If you booked online and everybody on the ticket is still waiting after the chart, the names are dropped and the fare comes back without your asking, less clerkage. | confirmed for e-tickets | [Refund and cancellation rules][irctc-refund], IRCTC, section 4(a). | 30 Dec 2026 |
| F13. Clerkage | ₹60 a passenger as of December 2026, plus tax in the AC classes. | confirmed | [Refund and cancellation rules][irctc-refund], IRCTC, section 2. [Rajya Sabha question 750][rs-750], 24 July 2026. | 30 Dec 2026 |
| F14. Nobody travels on the list | Nobody still on the waiting list is allowed in a reserved coach. | confirmed; the page is from about 2014 | [Rules regarding reservation][scr-rules], South Central Railway. | 30 Dec 2026 |
| F15. How many were left | In 2024-25, 7.5 per cent of reserved passengers stayed on the waiting list, which is 3 in every 40. | confirmed; the 3 in 40 is worked out here | [Lok Sabha question 2957][ls-2957], 17 December 2025. The prose, "puts 7.5 per cent as 3 in every 40, and 7 shared berths as 14 people". | 30 Dec 2026 |
| F16. Empty on the way | A berth whose passenger doesn't turn up can go to somebody with RAC or on to a later station. | confirmed in outline; no order is given | F6 for RAC. [Annual Report and Accounts 2024-25][ar-2425], p. 27, and [Transfer of vacant berths][pib-transfer], PIB, for later stations. | 30 Dec 2026 |
| F17. The new system | A new reservation system has been taking over trains since August 2026. | confirmed | [From Queues to Clicks][pib-queues], PIB, 6 August 2026, the table of milestones. | 30 Dec 2026 |
| F18. The six stations | Arkheda, Belmoti, Chitvan, Dumreli, Ekpali and Fulpeth are invented. | confirmed as far as it can be | Each was typed into the station box of the railways' own [enquiry site][cris-trains], which offered no station of that name. The nearest were Takarkheda, Belmuri, Chital, Dumri, Nekpur and Fuleswar. | 30 Dec 2026 |
| F19. The gap goes to the first who fits | "That's this page's own rule." Figure 7 can turn it off, and then whoever is first and doesn't fit holds up the rest. | ours; the essay and the notes under figures 1, 4, 6 and 7 say so | Not published (V2a). Figure 1, "confirms you past the people ahead only when what was left is too short for them", and figure 7, "holds you up behind somebody who doesn’t fit, while a place is empty for you". | 30 Dec 2026 |
| F20. One berth for the whole trip | "A ticket here keeps one berth from start to finish (another rule of this page's)." | ours; the essay and the note under figure 3 say so. So is giving the lowest-numbered berth that fits, which only the notes mention | No official page found states either. | 30 Dec 2026 |
| F21. A berth stays in its quota until the chart | In the figures a cancelled berth goes only to its own quota's queue, and at the chart the quotas become one pool. | ours as a general rule, and the note under figure 5 says so. F9 supports the first half for 2016, and F10 the second. That the general queue is asked first is ours too, and a caption of figure 7 says so | Figure 5, "moves only the queue of the berth, in all 98 states". | 30 Dec 2026 |
| F22. Seven cancellations, one at a time | In figure 1 two confirm you, two only move your number, and three do nothing for you. After Kavya's or Imran's, Nikhil gets in from behind you. | worked out here | Figure 1, "has two taps that confirm you, two that only move your number and three that do nothing for you". | 30 Dec 2026 |
| F23. Five on two berths | Asha and Gopal fill one, Peter, Rukhsar and Manju the other, and six never fit. | worked out here | Figure 2, "never seats more than five", "leaves only Yusuf out when every stretch is sold" and "is solved by the keys of the end-to-end test". | 30 Dec 2026 |
| F24. Fifteen trips and 190 | Six stations make 15 possible trips and twenty make 190. | worked out here | The prose, "counts trips: 15 between six stations and 190 between twenty". | 30 Dec 2026 |
| F25. Empty everywhere, and full | Every stretch of figure 3 has an empty berth, and the whole way would still take two changes. Belmoti to Ekpali gets a berth; Chitvan to Fulpeth, also three stretches, doesn't. | worked out here | Figure 3, "has an empty berth on every leg of every trip, whether or not you wait", "would take two changes of berth, for example at the third and the fourth station" and "makes five trips wait at WL 1 and confirms the other ten". | 30 Dec 2026 |
| F26. One cancellation, three people | Pooja's moves Bashir, you and Divya. Zoya's berth goes to Divya, because Bashir needs one from Arkheda. | worked out here, by the rule in F19 | Figure 4, "moves three with one cancellation, or two, or nobody". | 30 Dec 2026 |
| F27. Two number ones | Only Salim or Maria can get you in, whatever else has been cancelled. | worked out here, by the rule in F21 | Figure 5, "moves only the queue of the berth, in all 98 states". | 30 Dec 2026 |
| F28. The six steps | You go from WL 5 to WL 4 and WL 3, the quotas become one at step 4, and you get the part of berth 4 that was empty from the start. Noor only waited, and freed nothing. | worked out here, by the rules in F19 and F21 | Figure 6, "has six steps, and these tickets for the reader", "has berth 4 empty for you from the start, in the other quota" and "releases berths too short for Gita, Paul and Asif, and long enough for you". | 30 Dec 2026 |
| F29. The same number, different endings | In figure 7 you're WL 6 in every setting. Arkheda to Dumreli with 14 cancelling reaches WL 1 and is dropped; Belmoti to Chitvan in the pooled queue with 10 is WL 5 and gets in. With 0, nobody does. | worked out here | Figure 7, "books you as WL 6 behind 23 on the lists in every setting", "drops a WL 1 and confirms a WL 5: the two settings the prose sends the reader to" and "lets nobody in and drops all 23 when nobody cancels". | 30 Dec 2026 |
| F30. Only a cancellation helps | "Once every stretch of this train is sold", more bookings only make the list longer, and it takes a cancellation to let anybody in. | true of the model, and the sentence says "this train" | Figure 7, "never lets anybody in without a cancellation once every stretch is sold, on 200 crowds and by both rules". | 30 Dec 2026 |
| F31. What the switch changes | For most settings nothing. Where it changes your result you usually do better with skipping, and Arkheda to Dumreli in the general queue with 14 cancelling gets a seat only with the switch off. | worked out here. The counts are settings of an invented train and are not printed | Figure 7, "ends better for you with skipping in 145 of 630 cases, worse in 16 and the same in the rest". | 30 Dec 2026 |

### Where the brief was corrected

- **Past a point nobody new gets in.** False: with up to 20 cancellations the number who get in goes on rising after a level stretch (`tests/rail/figures.test.ts`, "levels off without coming to a stop"). F30 stands in its place.
- **A third does nothing for you.** It is two things, and the captions tell them apart: in two of the three somebody behind you gets in, and in one nobody does.
- **Trips dragged onto one berth.** Figure 2 has two, because five passengers need two.
- **Tatkal is left out.** It is named once, because its page is the clearest official statement that a berth is sold in stretches.

### Still open

- Left for the owner: open the five PIB pages once in an ordinary browser before publishing. They were read on 30 December 2026, but the site refused the last check that day. V1a has a second source that did open. The Vande Bharat Sleeper in V1d, the public chart in F4, F7 and F9 rest on them alone.
- Left for the owner: the first chart's hours have changed several times since July 2025, and a new reservation system is taking over. Recheck V1a, V1d and F17 before a later update.
- Resolved by softening: the ministry announced new refund cut-offs in March 2026 and told the Rajya Sabha in July that the old ones hold for most trains. The essay mentions neither, only the clerkage for people still waiting, which both the July reply and IRCTC's page give.
- Cut: that berths are given out to balance the coach. Nothing official was found, and the essay leaves the claim alone.
- Cut: booking opens 60 days ahead. The essay doesn't need it.
- Cut: that the Vande Bharat Sleeper has no waiting list. The ministry's own reply speaks of its waiting-list passengers.

## Essay 7: How a lift decides where to stop

The building, its people and its crowds are invented, and every time the essay or a figure prints is worked out by `lib/lift` and pinned in `tests/lift/essay.test.ts`. Such a number is true of that model and says nothing about a real building. The whole file was run again on 30 December 2026.

Every source below was opened on 30 December 2026, the day the essay was written, and the passage named was read. "Beyond the Up Peak" is a scan and was read as pictures of its pages, and so was the Hindi page of the BIS note. The essay describes no maker's present system: it goes by standards, patents and papers that are open to anybody.

### Verify before publishing

| Item | What the essay may state | Status | Settled by | Checked |
| --- | --- | --- | --- | --- |
| V1. Which Indian standard is in force | IS 14665, from 2000, is India's older lift standard and has been withdrawn. The essay quotes it with its year and as withdrawn. IS 17900 has taken its place, and the essay calls the part it uses "India's 2025 standard for disabled access". | confirmed; no date of withdrawal is given, and nothing on whether the new standard is compulsory | [Lifts committee, published and withdrawn standards][lift-bis-list], Bureau of Indian Standards, a list generated on 30 December 2026: every part of IS 14665 is in Annexure I, "Withdrawn/Superseded", Part 2/Sec 1 as entry 16. | 30 Dec 2026 |
| V2. Nothing quoted from a standard that was not open | The text of the new Indian lift standard, ISO 8100-32 and CIBSE Guide D was not found open to read, and the essay takes nothing from it. What it says of the 2025 standard is what the Bureau's own public note on it says. | confirmed | [IS 17900 (Part 7/Sec 4):2025, Standard of the Month][lift-bis-door], Bureau of Indian Standards, January 2026. [IS 14665 (Part 2/Sec 1):2000][lift-is14665] is open in full. | 30 Dec 2026 |
| V3. Every number from the simulation, run again | Each number has a test. The rows F19 to F29 name them. | confirmed | `tests/lift/essay.test.ts`, all tests of the finished library. | 30 Dec 2026 |
| V4. The court case and the patents | Nothing about the 1938 case or the patents of 1922 and 1925. The essay uses the Otis patent of 1982 only (F7, F13). | cut for length; the passages were opened again and F5 holds | [Otis Elevator Co. v. 570 Building Corp.][lift-court], 1938. [US 1,694,823][lift-1694823], [US 1,904,647][lift-1904647], [US 4,363,381][lift-otis] and [US 4,991,694][lift-friedli], Google Patents. | 30 Dec 2026 |

On V2, the English page of the Bureau's note says only that the time the doors stay open is adjustable. The 3 and the 20 seconds are on its Hindi page.

### Facts the essay relies on

| Item | What the essay may state | Status | Settled by | Checked |
| --- | --- | --- | --- | --- |
| F1. Floor order | Collective control is the commonest way to run a single lift. The lift takes floors as it comes to them, whatever order people pressed in. | confirmed; "commonest" is given as Barney's, of automatic control, in 2014 | [The History of Lift Traffic Control][lift-barney], Gina Barney, 2014, section 2.2. [IS 14665 (Part 2/Sec 1):2000][lift-is14665], since withdrawn, 8.2.4 (p. 13). | 30 Dec 2026 |
| F2. One button | A one-button kind, suited to flats, takes every call from a landing to mean down and ignores it on the way up. So a lift that climbs past you with room inside "may be" doing what it was set to do. | confirmed; "suited to", never "common in", because nobody was found to have counted | [Barney][lift-barney], section 2.4. [IS 14665][lift-is14665], 8.2.6 (p. 14). | 30 Dec 2026 |
| F3. Two buttons | A lift stops for calls in its own direction and answers the others when it has turned. Two buttons on the landing tell it which way each caller is going. | confirmed | [Barney][lift-barney], section 2.5. [IS 14665][lift-is14665], 8.2.7 (p. 14). | 30 Dec 2026 |
| F4. A full lift | A lift can pass you because it is full, and it keeps your call for later. By KONE's glossary that is usually at 60 to 80 per cent of rated load. | confirmed; "can", because the old standard describes it as something that can be provided, and the percentages only as KONE's own | [IS 14665][lift-is14665], 8.3.3 (p. 15). [Glossary][lift-kone], KONE, "bypass load function", an undated page that does not say who sets the limit. | 30 Dec 2026 |
| F5. Who patented it | Nothing. If a sentence comes back: Otis applied for the one-button version in 1922 and the two-button version in 1925, and a court described both in 1938. | cut for length, not for doubt; never "invented", and not "patents of the 1920s", because they were granted in December 1928 and April 1933 | [Otis Elevator Co. v. 570 Building Corp.][lift-court], 1938. [US 1,694,823][lift-1694823] and [US 1,904,647][lift-1904647], Google Patents. | 30 Dec 2026 |
| F6. The elevator algorithm | A disk arm that always went to the nearest request could leave a far one waiting. Sweeping back and forth gives the far ones their turn, and that is called the elevator algorithm. | confirmed; not "borrowed" from lifts, which no source says | [Operating Systems: Three Easy Pieces][lift-ostep], chapter 37, R. and A. Arpaci-Dusseau, p. 11 and the page after. | 30 Dec 2026 |
| F7. What a stop costs | A 1982 patent from Otis allows 10 or 11 seconds. | confirmed: 11 for a call from a landing, 10 for one from inside. Filed in 1979, granted on 14 December 1982 | [US 4,363,381][lift-otis], Google Patents, the steps that add stop times. | 30 Dec 2026 |
| F8. The times of the model | The times for doors, starting and stopping are rounded from a worked example by Richard Peters. | confirmed; the rounding is ours. He has 1.8 s to open, 2.9 s to close, 2 s open and 1.2 s for each person in or out, which the model makes 2, 3 and at least 3. The speed of 1.5 m/s and the 3 m floors are ours, not his | [The Application of Simulation to Traffic Design and Dispatcher Testing][lift-peters-sim], Richard Peters, Table 1 (p. 129). `lib/lift/time.ts`. | 30 Dec 2026 |
| F9. A faster lift in a hotel | Peters and Sung simulated a hotel in Zurich, where 3.15 metres a second was hardly any better than 2.5. | confirmed, for the average wait at the morning peak; not "twice the speed" | [Beyond the Up Peak][lift-zurich], Richard Peters and Anthony Sung, example 3 (pp. 281-282). They give the same reason: the lifts stop so often that they rarely run at full speed. | 30 Dec 2026 |
| F10. Door times in India | India's 2025 standard for disabled access has the time the doors stay open adjustable, from 3 seconds to 20. | confirmed; keep "adjustable" | [IS 17900 (Part 7/Sec 4):2025, Standard of the Month][lift-bis-door], Bureau of Indian Standards, January 2026, Hindi page. | 30 Dec 2026 |
| F11. The close button in the US | Under US accessibility rules it can't cut the first 3 seconds short. | confirmed; "accessibility rules", because no other US rule was read | [Guide to the ADA Standards, chapter 4][lift-ada], US Access Board. | 30 Dec 2026 |
| F12. Estimated time of arrival | Barney dates it to the 1970s and wrote in 2014 that many systems on sale were still built on it. | confirmed, dated 2014 | [Barney][lift-barney], section 5.1. | 30 Dec 2026 |
| F13a. How often a choice is worked out | The routine in the Otis patent is meant to run about five times a second. | confirmed; "is meant to", because the patent says that it is contemplated, and it describes no product | [US 4,363,381][lift-otis], Google Patents. | 30 Dec 2026 |
| F13b. Changing its mind | Most systems will give your call to another lift if things change, Peters wrote in 2014. By the rule accepted in Japan in 2004 a first choice stands, as it does in these figures. | confirmed, with both dates | [Elevator Dispatching][lift-dispatch], Richard Peters, 2014, section 5.3. [Optimal Parking in Group Elevator Control][lift-merl], Mitsubishi Electric Research Laboratories, 2004, section II. | 30 Dec 2026 |
| F14. What makers publish | "As of December 2026 no maker seems to publish that." | softened to what was found | Nobody was found who publishes the rules of a system on sale. [Elevator Dispatching][lift-dispatch], section 6, says that suppliers' claims rest on their own assumptions and that checking them needs open data. | 30 Dec 2026 |
| F15. Saying your floor first | Barney credits the idea to Leo Port, in 1961. | confirmed; given as Barney's, because "first" is hers | [Barney][lift-barney], section 5.3.2. [Understanding the Benefits and Limitations of Destination Dispatch][lift-destination], Richard Peters, 2006, reference 1, has his Australian patent application of 14 February 1961. | 30 Dec 2026 |
| F16. When it helps | The wait may be longer and the whole trip shorter. In a lunch that Peters simulated in 2006, the two systems did about equally well. | confirmed, in simulation | [Barney][lift-barney], section 5.3.2. [Peters 2006][lift-destination], sections 4 and 5. | 30 Dec 2026 |
| F17. Who goes where | Of a hundred people in the model, 85 go up, 10 down and 5 between floors in the morning, and 45, 45 and 10 at lunch. The essay says only that people go both ways at lunch and that most are on their way down in the evening. | confirmed for morning and lunch; the evening is ours, the morning turned round | [BCO Guide to Specification 2014: Vertical Transportation][lift-scott], Adam Scott, 2014, Table 2. `MIX` in `lib/lift/crowd.ts`. | 30 Dec 2026 |
| F18. Ways to share out the calls | Four lifts and five calls can be paired in 1,024 ways. | confirmed | [Elevator Dispatching][lift-dispatch], section 4.3. `tests/lift/essay.test.ts`, "has 1,024 ways to give five calls to four lifts". | 30 Dec 2026 |
| F19. The same second | The lift goes by after 12 seconds with one passenger and room for seven more, and you are on the seventh floor after 57 seconds either way. If it stops, you are inside 23 seconds sooner and the other passenger is out 11 seconds later. | worked out here | `tests/lift/essay.test.ts`, "steps through these moments, and passes you at 12 seconds with one of eight places taken", "brings somebody going up home in the same second, from floor 6 up" and "gets you in 23 seconds sooner and the other passenger out 11 seconds later by stopping". | 30 Dec 2026 |
| F20. When being passed does cost you | To the fourth floor it takes 28 seconds if the lift stops and takes you straight up, and 51 by the lift's rule. The other passenger is out after 47 seconds instead of 21. | worked out here; figure 1 does not offer this floor | `tests/lift/essay.test.ts`, "does not for 4 and 5, where the nearest rule takes them up before it takes the rider down". | 30 Dec 2026 |
| F21. Three callers | All down after 78 seconds by the oldest call, and after 62 by the other two rules. Asha waits 28 seconds instead of 9. Nearest first has the shortest average wait, 26 seconds against 28. | worked out here | `tests/lift/essay.test.ts`, "passes the one who pressed first, and all three are home 16 seconds sooner than by age" and "has these waits, for Asha, Bilal and Chitra, and nearest first has the lowest average". | 30 Dec 2026 |
| F22. The eighth floor | With a short trip every 20 seconds Zoya waits 10 min 43 s, until the others stop coming, and 39 seconds under the lift's rule at every setting. The others wait 12 seconds on average under either rule. | worked out here | `tests/lift/essay.test.ts`, "leaves her there for as long as the stream lasts, once it is dense enough", "fetches her in 39 seconds under the lift rule, however many come" and "has these waits for everybody else, 12 seconds on average under both rules at one every 20 seconds". | 30 Dec 2026 |
| F23. Nearest first over many crowds | Over 60 invented crowds it had the shortest average wait again. | worked out here, for one lift; no number may be given | `tests/lift/essay.test.ts`, "is not a matter of a bad average: over 60 days of each kind nearest first has the shortest average wait". Each "day" there is 20 minutes, which is why the essay says "crowds". It holds for each of six kinds: morning, lunch and evening, with 2 and with 4 people a minute. | 30 Dec 2026 |
| F24. A stop in seconds and floors | 25 seconds without a stop and 69 with four, so 11 a stop, in which the lift could ride five and a half floors. Eight people lose 88 seconds between them. | worked out here, at 1.5 m/s and 3 m a floor | `tests/lift/essay.test.ts`, "has four stops cost 44 seconds, and twice the speed give back 2 of them", "has a stop of 11 seconds: 2 to open, 3 open, 3 to close and 3 to slow down and start again" and "has eight people lose 88 seconds between them, a minute and a half". | 30 Dec 2026 |
| F25. Twice the speed | It saves 8 seconds without stops and 2 with the four that the figure starts with, because over two floors the lift never gets up to full speed. | worked out here; set to 3 metres a second it tops out at 2 | `tests/lift/essay.test.ts`, "gives back this many seconds at twice the speed, wherever the stops are", "has four stops cost 44 seconds, and twice the speed give back 2 of them" and "never gets up to 3 metres a second over two floors, and does on the whole trip". | 30 Dec 2026 |
| F26. The closest lift | Lift 3, one floor away, takes 45 seconds, and lift 1, five floors away, takes 15. In this model a closer lift only loses when it has a stop to make first. | worked out here, over all 1,264 states of a lift | `tests/lift/essay.test.ts`, "has the closest of three lifts come last, 30 seconds after the soonest" and "never has a closer lift lose unless it had a stop to make first". | 30 Dec 2026 |
| F27. The queue of 24 | At 60 seconds 15 people are on the ground floor and no lift is there yet. With buttons eight people in one lift want seven floors, and with floors said first no lift leaves the ground with more than three. The average wait goes from 29 to 33 seconds and the average trip from 75 to 63. Nine wait longer and get there sooner, and six get there later. At lunch the gain is 7 seconds instead of 12. | worked out here, for one invented queue; no percentage may be given | `tests/lift/essay.test.ts`, "starts with 15 of the 17 who begin on the ground waiting there at 60 seconds, and no lift there", "sends eight people off with seven floors to visit, and never more than three once they have said them", "has these sums, and the ride is what is left of the trip when both are rounded", "has 9 of 24 wait longer and get there sooner, and 6 get there later; at lunch 3 and 7" and "makes the trip 12 seconds shorter after a wait 4 seconds longer, and 7 shorter at lunch, where the wait falls too". | 30 Dec 2026 |
| F28. The building when it is full | With three lifts in the morning the average wait stays under 25 seconds up to 10 people a minute. At 14 it is 108 seconds, with 40 people still waiting after 20 minutes, and a fourth lift brings the wait down to 19. | worked out here | `tests/lift/essay.test.ts`, "keeps the wait low and then lets it jump", "leaves more people waiting than the lifts hold when it is swamped, never fewer than nine" and "is saved by a fourth lift when it is full, and by sending idle lifts down when it is quiet". | 30 Dec 2026 |
| F29. Where an empty lift waits | With 2 people a minute in the morning a fourth lift takes the wait from 12 seconds to 11, and sending three empty ones to the ground takes it to 4. In the evening the fifth floor gives 11 seconds against 15 at 2 a minute, and 74 against 57 at 16. | worked out here | `tests/lift/essay.test.ts`, "keeps the wait low and then lets it jump", "has these other curves", "is saved by a fourth lift when it is full, and by sending idle lifts down when it is quiet" and "has the middle of the building as the better place to wait on a quiet evening, and not on a busy one". | 30 Dec 2026 |

On F19, the claim is only that being passed costs you nothing "here". It holds for the sixth, seventh and eighth floors, and F20 gives a floor where it does not.

On F4, eight of ten places is the model's own limit. It is not offered as what any lift does.

### Where the brief was corrected

- **The same second either way.** It is true from the sixth floor up and false for the fourth and fifth, so figure 1 offers only the seventh, and the essay gives the fourth as the case where it fails.
- **A stop costs about five floors.** In this model it is five and a half, and only at 1.5 metres a second.
- **The average looks fine.** Only the average of everybody else does. With Zoya in it, it is 32 seconds against 13 (`tests/lift/essay.test.ts`, "shows in the average too, unless she is left out of it").
- **The closest lift often isn't the soonest.** How often depends on how the settings are drawn, so the essay says only when it can happen.
- **Grouping saves stops in the morning.** In this queue the doors open 23 times instead of 25, and 24 times either way at lunch. The essay speaks of the shorter trip instead.
- **Disk drives borrowed the idea.** The book says that the rule is called after the lift, and nothing about who took it from whom.
- **Otis patented the rule in the 1920s.** It applied then. Both patents were granted later (F5).

### Still open

- Resolved by softening: no maker was found that publishes the rules of what it sells today, and that is all the essay says. Nobody can show that none does.
- Resolved: IS 14665 is quoted although it is withdrawn, because it is the clearest open Indian text. The essay gives its year and says that it is withdrawn.
- Cut: any percentage for what saying your floor first saves, how many lifts India has, and how common one-button lifts are. No source fit to cite was found.
- Cut: whether IS 17900 is compulsory, and the day IS 14665 was withdrawn. Only trade websites speak of either, and on the first they disagree.
- Cut: Port's building in Australia and the first modern system of about 1990. Both are in Barney's paper and were left out for length.
- Left for the owner: nothing here has been timed on a real lift. A stopwatch in any lift would show how close 11 seconds a stop is.
- Left for the owner: the committee's list and KONE's glossary are pages that change. Open them again at the next update.

[iso2006]: https://law.resource.org/pub/us/cfr/ibr/inc/iec/iec.18004.2006.pdf
[iso2024]: https://www.vde-verlag.de/iec-normen/preview-pdf/info_isoiec18004%7Bed4.0%7Den.pdf
[denso-version]: https://www.qrcode.com/en/about/version.html
[denso-capacity]: https://www.qrcode.com/en/about/versionPage/versionPage1_10.html
[denso-ec]: https://www.qrcode.com/en/about/error_correction.html
[denso-area]: https://www.qrcode.com/en/howto/code.html
[denso-faq]: https://www.qrcode.com/en/faq.html
[denso-history]: https://www.qrcode.com/en/history/
[nayuki]: https://raw.githubusercontent.com/nayuki/QR-Code-generator/master/typescript-javascript/qrcodegen.ts
[thonky-table]: https://www.thonky.com/qr-code-tutorial/error-correction-table
[thonky-coding]: https://www.thonky.com/qr-code-tutorial/error-correction-coding
[thonky-format]: https://www.thonky.com/qr-code-tutorial/format-version-tables
[thonky-mask]: https://www.thonky.com/qr-code-tutorial/data-masking
[thonky-final]: https://www.thonky.com/qr-code-tutorial/structure-final-message
[zxing-version]: https://raw.githubusercontent.com/zxing/zxing/master/core/src/main/java/com/google/zxing/qrcode/decoder/Version.java
[zxing-format]: https://raw.githubusercontent.com/zxing/zxing/master/core/src/main/java/com/google/zxing/qrcode/decoder/FormatInformation.java
[zxing-mask]: https://raw.githubusercontent.com/zxing/zxing/master/core/src/main/java/com/google/zxing/qrcode/encoder/MaskUtil.java
[zxing-tests]: https://raw.githubusercontent.com/zxing/zxing/master/core/src/test/java/com/google/zxing/qrcode/encoder/EncoderTestCase.java
[wikiversity]: https://en.wikiversity.org/wiki/Reed%E2%80%93Solomon_codes_for_coders
[uqr]: https://github.com/unjs/uqr
[paulmillr-qr]: https://github.com/paulmillr/qr

[npci-circulars]: https://www.npci.org.in/circulars/upi
[upi-cc]: https://www.npci.org.in/uploads/UPI_Consolidated_Circular_f9c023a0ef.pdf
[upi-spec]: https://web.archive.org/web/20160411175127/http://npci.org.in/documents/Payme_ntInterface-API%20Technology_Specifications-v1_2_march_16.pdf
[upi-pg]: https://www.yashada.org/yashada_2019/pdfs/e_library_cit/edpri_UPI_Procedural_Guidelines.pdf
[upi-pg16]: https://web.archive.org/web/20200413132629/https://www.npci.org.in/sites/default/files/UPI-PG-RBI_Final.pdf
[upi-cl]: https://razorpay.com/docs/build/browser/assets/images/upi-common-library-spec-android-17.pdf
[upi-link]: https://web.archive.org/web/20200921110005/https://www.npci.org.in/sites/default/files/UPI%20Linking%20Specs_ver%201.6.pdf
[rbi-tat]: https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=11693&Mode=0
[upi-stats]: https://www.npci.org.in/product/upi/product-statistics
[upi-roles]: https://www.npci.org.in/product/upi/roles-responsibilities
[upi-faq]: https://www.npci.org.in/faqs/upi
[upi-booklet]: https://web.archive.org/web/20241007101808/https://www.npci.org.in/PDF/npci/upi/Product-Booklet.pdf
[upi-settle]: https://web.archive.org/web/20221208221051/https://www.npci.org.in/PDF/npci/others/UPI-Settlement-Process.pdf
[upi-oc17]: https://web.archive.org/web/20250810073617/https://www.npci.org.in/PDF/npci/upi/circular/2017/Circular-17-Debit-Reversals-and-Deemed-Approval_0.pdf
[upi-oc18]: https://web.archive.org/web/20250925165349/https://www.npci.org.in/PDF/npci/upi/circular/2017/Circular18_BankCompliances_to_enbaleUPIMerchantecosystem_0.pdf
[upi-oc39a]: https://web.archive.org/web/20250919115348/https://www.npci.org.in/PDF/npci/upi/circular/2025/UPI-OC-No.-39-A-FY-2025-26-Handling-of-Deemed-Approval-Deemed-Acceptance-or-DA-status-in-UPI-for-P2M-transaction-where-Acquiring-PSP-and-Merchant-Bank-are-the-same.pdf
[upi-oc45]: https://web.archive.org/web/20250806100333/https://www.npci.org.in/PDF/npci/upi/circular/2018/UPI%20OC%2045%20-%20Solutions%20to%20reduce%20deemed%20approved%20transaction.pdf
[upi-oc79]: https://web.archive.org/web/20250805103651/https://www.npci.org.in/PDF/npci/imps/circular/2017/IMPS-I-OC-79-I-FY-16-17-I-Implementation-of-deemed-approved-process-in-UPI-&-Segregation-of-UPI-and-IMPS-settlements.pdf
[upi-oc101a]: https://web.archive.org/web/20250429075608/https://www.npci.org.in/PDF/npci/upi/circular/2025/UPI-OC-No-101-A-FY-2025-26-Strengthening-beneficiary-name-verification-and-display-during-UPI-transactions.pdf
[upi-oc104]: https://web.archive.org/web/20241006080521/https://www.npci.org.in/PDF/npci/upi/circular/2021/UPI-OC-104-Revising-the-number-of-Check-TXNs-in-UPI.pdf
[upi-oc106]: https://web.archive.org/web/20241006073846/https://www.npci.org.in/PDF/npci/upi/circular/2021/oc-106-udir-auto-reversal-facility-for-deemed-approved-cases-marked-as-ret-by-beneficiary.pdf
[upi-oc185b]: https://web.archive.org/web/20250909040533/https://www.npci.org.in/PDF/npci/upi/circular/2025/UPI-OCNo185B-FY2025-26-Addendum-to-OC185A-Implementation-of-higher-per-transaction-limit-for-specific-categories-in-UPI.pdf
[upi-oc197]: https://web.archive.org/web/20240714022114/https://www.npci.org.in/PDF/npci/upi/circular/2024/UPI-OC-No-197-FY-24-25-Implementation-of-10-settlement-cycles-&-revised-business-day-cutover.pdf
[upi-oc214]: https://web.archive.org/web/20250915195259/https://www.npci.org.in/PDF/npci/upi/circular/2025/UPI-OC-No-214-FY-2025-26-Reduction-in-response-time-of-UPI-Transaction.pdf

[gps-accuracy]: https://www.gps.gov/gps-accuracy
[gps-accuracy-old]: https://archive.gps.gov/systems/gps/performance/accuracy/
[gps-mooc]: https://web.stanford.edu/group/scpnt/pnt/PNT15/2015_Presentation_Files/I15-vanDiggelen-GPS_MOOC-Smartphones.pdf
[gps-space]: https://www.gps.gov/space-segment
[gps-faq]: https://www.gps.gov/faq
[nasa-earth]: https://nssdc.gsfc.nasa.gov/planetary/factsheet/earthfact.html
[navcen-faq]: https://www.navcen.uscg.gov/gps-frequently-asked-questions
[navcen-advisory]: https://www.navcen.uscg.gov/sites/default/files/gps/opsadvisory/current_opsadvisory.oa1
[is-gps]: https://www.navcen.uscg.gov/sites/default/files/pdf/gps/IS-GPS-200N.pdf
[glonass]: https://glonass-iac.ru/en/sostavOG/
[galileo]: https://www.gsc-europa.eu/system-service-status/constellation-information
[beidou]: https://www.csno-tarc.cn/status/constellation?lang=en
[qzss]: https://sys.qzss.go.jp/dod/en/constellation.html
[isro-nvs03]: https://www.isro.gov.in/Update_on_GSLV_F18_NVS_03.html
[isro-1f]: https://www.isro.gov.in/IRNSS-F_successfully.html
[isro-faq]: https://www.isro.gov.in/FAQ_Navigation.html
[pib-navic]: https://www.pib.gov.in/PressReleasePage.aspx?PRID=2291079&reg=48&lang=1
[pib-phones]: https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2227029&reg=3&lang=2
[iphone17]: https://www.apple.com/in/iphone-17/specs/
[iphone18]: https://www.apple.com/in/iphone-18-pro/specs/
[pixel10]: https://store.google.com/in/product/pixel_10_specs?hl=en-IN
[pixel-hw]: https://support.google.com/pixelphone/answer/7158570
[ashby-aapt]: https://www.aapt.org/doorway/tgru/articles/ashbyarticle.pdf
[ashby-pt]: https://physicstoday.aip.org/features/relativity-and-the-global-positioning-system
[misra]: https://www.gpsworld.com/inside-the-box-gps-and-relativity/
[nist-c]: https://physics.nist.gov/cgi-bin/cuu/Value?c
[bipm-metre]: https://www.bipm.org/en/si-base-units/metre
[navipedia]: https://gssc.esa.int/navipedia/index.php/GPS_Navigation_Message
[etsi-38305]: https://www.etsi.org/deliver/etsi_ts/138300_138399/138305/17.00.00_60/ts_138305v170000p.pdf
[etsi-36171]: https://www.etsi.org/deliver/etsi_ts/136100_136199/136171/18.00.00_60/ts_136171v180000p.pdf
[google-location]: https://support.google.com/android/answer/3467281
[google-maps]: https://support.google.com/maps/answer/2839911
[apple-location]: https://www.apple.com/legal/privacy/data/en/location-services/
[android-location]: https://developer.android.com/reference/android/location/Location
[groves]: https://discovery.ucl.ac.uk/id/eprint/1524033/2/Groves_INC2016%20Groves%20et%20al%20EDITED.pdf
[langley]: http://gauss.gge.unb.ca/papers.pdf/gpsworld.may99.pdf

[blood-india]: https://pmc.ncbi.nlm.nih.gov/articles/PMC4140055/
[blood-delhi]: https://pmc.ncbi.nlm.nih.gov/articles/PMC10563568/
[gsr166]: https://cdsco.gov.in/opencms/resources/UploadCDSCOWeb/2018/UploadBloodBank/Guidelines_for_blood_bank-merged-with-GSR-166E-dated-11.03.2020.pdf
[nbtc-2024]: https://dghs.mohfw.gov.in/uploads/assets/LObdj4B2n7cnlXdHGOqgsP47FOkbuWeyLU3Vt6u0.pdf
[nbtc-2017]: https://web.archive.org/web/20260219051416/https://naco.gov.in/sites/default/files/Letter%20reg.%20%20guidelines%20for%20blood%20donor%20selection%20%26%20referral%20-2017.pdf
[fda-mh]: https://cdnbbsr.s3waas.gov.in/s3e14d02262d6510598edccb6180462efd/uploads/2026/08/202608271011311791.pdf
[dghs-2022]: https://clinicalestablishments.mohfw.gov.in/sites/default/files/2022-07/1491_1.pdf
[uk-handbook]: https://www.infectedbloodinquiry.org.uk/sites/default/files/2023-06-28%20Oral%20Evidence%20Docs%20-%20Rows%20not%20downloaded%20copy/2023-06-28%20Oral%20Evidence%20Docs%20-%20Rows%20not%20downloaded%20copy/RLIT0000812%20-%20Handbook%20of%20Transfusion%20Medicine%20-%2001%20Jan%202013.pdf
[who-handbook]: https://iris.who.int/server/api/core/bitstreams/6bc292eb-88b2-4dd8-84f3-9cee8afe9eca/content
[nhsbt-types]: https://www.blood.co.uk/why-give-blood/blood-types/
[nhsbt-iron]: https://www.blood.co.uk/news-and-campaigns/the-donor-magazine-summer-2018/why-waiting-16-weeks-is-better-for-women
[hx-article]: https://www.haemologix.in/learn/blood-donation-gap-90-120-days
[hx]: https://github.com/Aftab48/Haemologix/tree/8a29de388513794cd9b0cc25e12dba7e2e678d00
[hx-donor]: https://github.com/Aftab48/Haemologix/blob/8a29de388513794cd9b0cc25e12dba7e2e678d00/lib/agents/donorAgent.ts#L159
[hx-distance]: https://github.com/Aftab48/Haemologix/blob/8a29de388513794cd9b0cc25e12dba7e2e678d00/lib/agents/donorAgent.ts#L115
[hx-dedupe]: https://github.com/Aftab48/Haemologix/blob/8a29de388513794cd9b0cc25e12dba7e2e678d00/lib/agents/donorAgent.ts#L535
[hx-scoring]: https://github.com/Aftab48/Haemologix/blob/8a29de388513794cd9b0cc25e12dba7e2e678d00/lib/agents/donorScoring.ts#L10
[hx-hospital]: https://github.com/Aftab48/Haemologix/blob/8a29de388513794cd9b0cc25e12dba7e2e678d00/lib/agents/hospitalAgent.ts#L135
[hx-notify]: https://github.com/Aftab48/Haemologix/blob/8a29de388513794cd9b0cc25e12dba7e2e678d00/lib/ml/policy/donorNotifyPolicy.ts#L99
[hx-ladder]: https://github.com/Aftab48/Haemologix/blob/8a29de388513794cd9b0cc25e12dba7e2e678d00/lib/ml/policy/escalationLadder.ts
[hx-policy]: https://github.com/Aftab48/Haemologix/blob/8a29de388513794cd9b0cc25e12dba7e2e678d00/lib/ml/policy/escalationPolicy.ts#L32
[hx-coordinator]: https://github.com/Aftab48/Haemologix/blob/8a29de388513794cd9b0cc25e12dba7e2e678d00/lib/agents/coordinatorAgent.ts#L455
[hx-form]: https://github.com/Aftab48/Haemologix/blob/8a29de388513794cd9b0cc25e12dba7e2e678d00/app/hospital/%5B...id%5D/page.tsx#L306

[pager]: https://github.com/Aftab48/Pager/tree/47d6f341346f406304a558d6bee39b742c254c71
[pager-readme]: https://github.com/Aftab48/Pager/blob/47d6f341346f406304a558d6bee39b742c254c71/README.md
[pager-decide]: https://github.com/Aftab48/Pager/blob/47d6f341346f406304a558d6bee39b742c254c71/server/decide.ts
[pager-server]: https://github.com/Aftab48/Pager/blob/47d6f341346f406304a558d6bee39b742c254c71/server/pager.ts#L142
[pager-missed]: https://github.com/Aftab48/Pager/blob/47d6f341346f406304a558d6bee39b742c254c71/server/pager.ts#L695
[pager-relay]: https://github.com/Aftab48/Pager/blob/47d6f341346f406304a558d6bee39b742c254c71/server/pager.ts#L660
[pager-phone]: https://github.com/Aftab48/Pager/blob/47d6f341346f406304a558d6bee39b742c254c71/server/phone.ts
[pager-agent]: https://github.com/Aftab48/Pager/blob/47d6f341346f406304a558d6bee39b742c254c71/server/agent.ts
[pager-call]: https://github.com/Aftab48/Pager/blob/47d6f341346f406304a558d6bee39b742c254c71/android/app/src/main/java/app/pager/CallService.kt
[pager-push]: https://github.com/Aftab48/Pager/blob/47d6f341346f406304a558d6bee39b742c254c71/android/app/src/main/java/app/pager/PushService.kt
[pager-checks]: https://github.com/Aftab48/Pager/blob/47d6f341346f406304a558d6bee39b742c254c71/android/app/src/main/java/app/pager/Checks.kt
[pager-settings]: https://github.com/Aftab48/Pager/blob/47d6f341346f406304a558d6bee39b742c254c71/android/app/src/main/java/app/pager/SettingsActivity.kt
[fcm-priority]: https://firebase.google.com/docs/cloud-messaging/android-message-priority
[fcm-lifespan]: https://firebase.google.com/docs/cloud-messaging/customize-messages/setting-message-lifespan
[fcm-v2]: https://firebase.google.com/docs/cloud-messaging/send/v2-api
[power-limits]: https://developer.android.com/topic/performance/power/power-details
[doze]: https://developer.android.com/training/monitoring-device-state/doze-standby
[doze-aosp]: https://source.android.com/docs/core/power/platform_mgmt
[doze-config]: https://android.googlesource.com/platform/frameworks/base/+/refs/heads/android17-release/core/res/res/values/config_device_idle.xml
[doze-code]: https://android.googlesource.com/platform/frameworks/base/+/refs/heads/android17-release/apex/jobscheduler/service/java/com/android/server/DeviceIdleController.java
[fsi]: https://source.android.com/docs/core/permissions/fsi-limits
[set-fsi]: <https://developer.android.com/reference/android/app/Notification.Builder#setFullScreenIntent(android.app.PendingIntent,%20boolean)>
[android14]: https://developer.android.com/about/versions/14/behavior-changes-14
[services]: https://developer.android.com/develop/background-work/services
[anr]: https://developer.android.com/topic/performance/issues/anr
[telecom]: https://developer.android.com/develop/connectivity/telecom/voip-app/telecom
[fgs-trouble]: https://developer.android.com/develop/background-work/services/fgs/troubleshooting
[fgs-bg]: https://developer.android.com/develop/background-work/services/fgs/restrictions-bg-start
[am-constants]: https://android.googlesource.com/platform/frameworks/base/+/refs/heads/android17-release/services/core/java/com/android/server/am/ActivityManagerConstants.java
[notifications]: https://developer.android.com/develop/ui/compose/notifications
[notif-manager]: https://developer.android.com/reference/android/app/NotificationManager
[notif-policy]: https://developer.android.com/reference/android/app/NotificationManager.Policy
[audio-manager]: https://developer.android.com/reference/android/media/AudioManager
[zen-config]: https://android.googlesource.com/platform/frameworks/base/+/refs/heads/android17-release/core/java/android/service/notification/ZenModeConfig.java
[google-dnd]: https://support.google.com/android/answer/9069335
[cdd17]: https://source.android.com/docs/compatibility/17/android-17-cdd
[app-mgmt]: https://source.android.com/docs/core/power/app_mgmt
[buckets]: https://developer.android.com/topic/performance/appstandby
[uses-sdk]: https://developer.android.com/guide/topics/manifest/uses-sdk-element
[android17]: https://developer.android.com/blog/posts/android-17-is-here
[android17-all]: https://developer.android.com/about/versions/17/behavior-changes-all
[android17-target]: https://developer.android.com/about/versions/17/behavior-changes-17
[bg-audio]: https://developer.android.com/about/versions/17/changes/bg-audio
[power-pie]: https://developer.android.com/about/versions/pie/power
[pixel-saver]: https://support.google.com/pixelphone/answer/6187458

[pib-reforms]: https://www.pib.gov.in/PressReleasePage.aspx?PRID=2244597
[nis-apr26]: https://newindiasamachar.pib.gov.in/WriteReadData/flipbook/2026/Apr/2nd/English/files/basic-html/page7.html
[pib-vbs]: https://www.pib.gov.in/PressReleasePage.aspx?PRID=2238430
[pib-charts]: https://www.pib.gov.in/PressReleasePage.aspx?PRID=1566500
[pib-rac]: https://www.pib.gov.in/newsite/PrintRelease.aspx?relid=155650
[pib-transfer]: https://www.pib.gov.in/newsite/PrintRelease.aspx?relid=151255
[pib-queues]: https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/aug/doc202686945401.pdf
[cris-quota]: https://www.indianrail.gov.in/enquiry/StaticPages/StaticEnquiry.jsp?StaticPage=quota_Code.html&locale=en
[cris-tatkal]: https://www.indianrail.gov.in/enquiry/StaticPages/StaticEnquiry.jsp?StaticPage=tatkal_Scheme.html&locale=en
[cris-pnr]: https://www.indianrail.gov.in/enquiry/PNR/PnrEnquiry.html
[cris-trains]: https://www.indianrail.gov.in/enquiry/TBIS/TrainBetweenImportantStations.html
[ls-666]: https://sansad.in/getFile/lsapps/loksabhaquestions/annex/185/AU666_PLFFfc.pdf?source=lsapps
[ls-1576]: https://sansad.in/getFile/lsapps/loksabhaquestions/annex/183/AU1576_ZalrlW.pdf?source=lsapps
[ls-2957]: https://sansad.in/getFile/lsapps/loksabhaquestions/annex/186/AU2957_hOInf2.pdf?source=lsapps
[rs-750]: https://sansad.in/getFile/annex/271/AU750_bKy9Ny.pdf?source=pqars
[scr-rules]: https://scr.indianrailways.gov.in/scr-view/HQ/Head%20Quarter/1406196638569-Rules%20regarding%20Reservation.pdf
[irctc-refund]: https://contents.irctc.co.in/en/RefundCancellationRules.pdf
[ar-2425]: https://rb.indianrailways.gov.in/public/cms/pdf/reports/Indian_Railways_Annual_Statistical_Statements,_2024-25_%28Bilingual%29/Indian_Railways_Annual_Report_&_Accounts,_2024-25_%28English%29/2026/06/1782386716259INDIAN_RAILWAYS_ANNUAL_REPORT__ACCOUNTS,_2024-25_%28ENGLISH%29_%281%29.pdf

[lift-is14665]: https://law.resource.org/pub/in/bis/S05/is.14665.2.1-2.2000.pdf
[lift-bis-list]: https://www.services.bis.gov.in/php/BIS_2.0/bisconnect/pow_new/Pow/download_pow_pdf_dept_commtt/65/259/
[lift-bis-door]: https://www.bis.gov.in/som_january_2026/?lang=en
[lift-barney]: https://liftescalatorlibrary.org/paper_indexing/papers/00000073.pdf
[lift-peters-sim]: https://liftescalatorlibrary.org/paper_indexing/papers/00000049.pdf
[lift-scott]: https://liftescalatorlibrary.org/paper_indexing/papers/00000054.pdf
[lift-ostep]: https://pages.cs.wisc.edu/~remzi/OSTEP/file-disks.pdf
[lift-kone]: https://www.kone.com.au/tools-downloads/glossary/
[lift-otis]: https://patents.google.com/patent/US4363381A/en
[lift-zurich]: https://download.peters-research.com/library/Beyond_the_Up_Peak.pdf
[lift-ada]: https://www.access-board.gov/ada/guides/chapter-4-elevators-and-platform-lifts/
[lift-dispatch]: https://download.peters-research.com/library/Elevator_Dispatching.pdf
[lift-destination]: https://download.peters-research.com/library/Understanding_the_Benefits_and_Limitations_of_Destination_Dispatch.pdf
[lift-merl]: https://merl.com/publications/docs/TR2004-044.pdf
[lift-court]: https://hallapproved.com/us/cases/ca2/1938/6976946
[lift-1694823]: https://patents.google.com/patent/US1694823A/en
[lift-1904647]: https://patents.google.com/patent/US1904647A/en
[lift-friedli]: https://patents.google.com/patent/US4991694A/en

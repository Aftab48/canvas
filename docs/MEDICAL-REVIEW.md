# Medical review of essay 4

This page is for the person who checks the medicine in "How a blood request finds a donor", at https://canvas.aftabalam.tech/blood-donor. The essay is a draft until that check is done. It carries the line "Draft, awaiting medical review", nothing on the site links to it, and it asks search engines to stay away.

It explains to a general reader in India how a hospital's request is matched to donors. It gives no advice about treatment, and a fixed line under its title says: "This explains how matching works. Blood banks test every unit and decide eligibility at each donation."

Please read the essay once and use its seven figures, then go through the list. The most important items come first. For each one, "correct", "change to…" or "cut" is all that's needed.

Nobody with medical training has read any of this yet. The sources are the ones that a careful layperson could open and check, and the two handbooks are old: the UK one is the fifth edition, from 2013.

## The list

1. **Emergencies, and the wrong letter** (section "Matching the blood group"). "In an emergency a hospital may have to set the sign aside and give O positive red cells to somebody with a minus. It doesn't do that with the letters, because red cells with the wrong letter can kill." An earlier draft had this wrong, so please look here first.
   Sources: Indian national standards 2022, 8.12.1 and 8.19.8.2; UK handbook, pp. 7, 8 and 10.
2. **A D negative patient meeting D positive cells** (figure 3, third outcome). The verdict is "No attack yet, but usually avoided". The caption is "D is new to this patient, who has no antibody to it yet but will usually make one, which could attack D positive cells next time." The essay says the same underneath. It doesn't mention pregnancy as another way to meet D. Should it?
   Sources: WHO handbook, p. 47; UK handbook, p. 9.
3. **How bad a mismatch is** (section "What happens in a mismatch"). "Inside a body that destroys the donor's cells, and it can be fatal." The UK handbook says "often fatal"; the WHO one says that at least 10% of such reactions are severe or fatal. Is "can be" the right strength?
   Sources: UK handbook, p. 8; WHO handbook, p. 46.
4. **The plasma grid** (figure 2, with the switch on plasma). "AB plasma can go to anyone, and an O patient can take plasma from anyone. The plus or minus stopped mattering." The grid leaves out the tested plasma of another letter that the UK handbook's table 2.2 allows as a later choice.
   Sources: WHO handbook, p. 46; UK handbook, p. 22.
5. **Why plasma turns round.** "Plasma ignores the sign because it has no red cells in it to carry D. The letters turn round because with plasma it's the donor's antibodies that have to suit the patient's cells."
   Sources: as for item 4.
6. **AB patients** (figure 3's caption for them). "The patient's own cells carry both A and B, so their plasma has no antibodies to either, and nothing here locks on to the donor's cells."
   Source: WHO handbook, p. 45.
7. **Where the antibodies come from.** "Your plasma carries antibodies against whichever of A and B your own cells lack. They've been there since early infancy, transfusion or no transfusion."
   Source: UK handbook, pp. 7 and 8.
8. **Haemologix's limits beside India's** (section "The rules about who can be asked"). "It asks for 50 kg, where India's rules accept 45 for a donation of 350 ml… It also asks men for 13.0 grams of haemoglobin per decilitre, where the national floor is 12.5 for everyone." Is it right to show readers the stricter numbers?
   Sources: Gazette notification G.S.R. 166(E), pp. 19 and 20; Haemologix's public code.
9. **The opening scene.** "A hospital needs two units of O negative today", when every unit has to be tested before use. Is that a realistic message?
   Source: CDSCO's copy of the blood bank rules, PDF page 33.
10. **Why donors wait.** "The UK's blood service puts its own wait down to iron: the body needs time to rebuild it after a donation, and women generally need longer." No Indian document that we opened gives a reason for the 120 days.
    Source: NHS Blood and Transplant.
11. **The word "Compatible"** as figure 3's good verdict. Antibody screening and cross-matching come up only at the end of the essay, under "What was left out".
12. **The definitions** that open when a reader taps a dotted word:
    - Unit: "the blood from one donation; India's rules describe donations of 350 ml and 450 ml" (Gazette, p. 19).
    - Plasma: "the liquid part of blood, without the cells" (UK handbook, p. 157).
    - Marker: "molecules on the surface of a red cell that an antibody can fit; doctors call them antigens" (p. 7).
    - Antibody: "proteins in plasma, each kind shaped to lock on to one particular marker" (pp. 7, 8 and 157).
    - D: "the marker behind the plus or minus in a blood group, also called RhD" (p. 9).
    - Haemoglobin: "the protein in red cells that carries oxygen" (NHS Blood and Transplant).
13. **The check on the day.** "On the day the blood centre also checks things like blood pressure, recent illness and medicines, and under India's rules a first-time donor can't be older than 60."
    Source: Gazette, pp. 19 to 22.

The links to every source are at the foot of the essay. [FACTS.md](FACTS.md) has a row for each medical claim, with the page that supports it.

## When the review is done

Make the changes, then set `status` to `published` in `content/blood-donor/meta.ts`. That one word takes the draft line away, puts the essay on the contents page and into the feed and the sitemap, and lets search engines in. The tests follow it. Add the reviewer's name and the date to the essay's row in FACTS.md, if they agree to be named.

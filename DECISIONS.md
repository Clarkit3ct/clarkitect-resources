# the-clarkitect.com · the rebuild · DECISIONS

Written before the first line of HTML, as the design gate asks (builders-hub, 10/19).
S185, 2026-10-20. The site grows out of this repo (clarkitect-resources, already on Vercel) so
`/calendar/`, `/future-self.html`, `/vision-board.html`, `/audios/` and `/clarkfam/` keep their
URLs; the GoHighLevel page at the-clarkitect.com is replaced when the DNS moves (8/28 plan).

## References studied

In-house (approved by Roger):
1. sable-farms.com/invest: the drawn plan that builds on scroll, building marks as seals, the title block.
2. The Sketch Lab (sable-farms.com/review/sketch-lab): Roger's own ink drawing itself; "I love the marks and the sketches are incredible" (9/26).
3. The Builders Hub (builder.clarkcreative.group): plates, a title block, numbered sheets, and the quality check that found where that language tips into the AI default.

Outside (from the swipe file, 10/20):
4. Kellerstöckl: a drawing set as a website. Index · Detail · Editorial is the whole nav; drawings are the content; pure HTML.
5. Sutéra: one object in the middle, annotated with leader lines and a title block. A whole practice explained as a single specimen. "Not a studio, just me."
6. kin (By-Kin): numbered sections and one loader as the only ornament; transitions that never announce themselves. The jury's model of restraint.
Left behind: Storey Architecture's pencil-and-ruler desk textures (we have the real ink, we don't need props); the current GHL site's dark ground, white Khand everywhere, three equal columns and the mono "the vault".

## The decisions

1. **The hero is Roger's own drawing, drawing itself.** The traced hero drawing (sketch-lab, real ink lifted off the scan) draws in under one line. It is the page's one motion. Nothing else animates on load; section reveals are a fade only, and off under reduced motion.
2. **The site is a drawing set.** Every page opens with a title block (sheet name, number, issue date, drawn by). The nav is the sheet index: A-00 Home · A-01 The Practice · A-02 The Tools · A-03 The Words · A-04 About. Mono caps live in the title block and the sheet keys only; never as a caption under a heading, never below 11px (RULES §13). Numbers mark real sequences (the sheet index, the ten philosophies) and nothing else.
3. **Built work leads, labeled honestly.** Elk House and the Sieja compound open The Practice with Roger's own site photographs; renders and sketches are captioned as renders and sketches; CLB Architects is credited and Roger's role is stated as contributor. The Midjourney cabin concept is not used.
4. **The tokens stay.** Khand for display (uppercase, as on the tools pages), Inter for body, JetBrains Mono for keys; paper `#f6f4f0`, ink `#161616`, one accent, bronze `#CA8B63`, which means an action and nothing else. The existing tools pages still belong to the family without a change.
5. **One column of reading, then a plate.** Sections alternate a measure of text (under 72 characters) with a full-width plate (photo or drawing). No card grids of equal tiles; no hairline boxes inside boxes. Three doors on the home page are three plates, not three cards.
6. **Static, light, on the floor.** Plain HTML/CSS/JS, no framework. Each page under 300 KB before photos; photos as files, sized, lazy below the first screen; 16px body; 44px targets; visible focus; a clean console; checked at 390, 768 and 1440 before Roger sees it.
7. **No invented proof.** No testimonials, counts or logos that don't exist. The Blueprint newsletter links to Substack as it is; the booking link is the existing GoHighLevel calendar until Roger moves it.

## What's deferred to Roger
- The DNS switch (the-clarkitect.com from `sites.ludicrous.cloud` to Vercel), and what from the GHL page must survive beyond what's here.
- Which Elk House photos he wants in the end (seven on the shortlist; four used).
- Whether /work/ also lists the CCG systems work, or stays architecture.

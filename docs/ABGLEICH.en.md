# Several computers, the same data

<picture><source media="(prefers-reduced-motion: reduce)" srcset="../bilder/ruhig/datenfluss-en.jpg"><img src="../bilder/datenfluss-en.webp" alt="Animation in six steps: a Windows PC at home, a laptop on the road. Dots of data travel through fibre, cell tower and satellite to the database in Frankfurt, the referee. Offline, the laptop writes into a notebook and hands it over line by line later." width="100%"></picture>

Kontor runs on the office PC and on a laptop on the road. Sometimes one of them is offline, sometimes one is switched off for days. Both should still work with the same data, no invoice number may appear twice and nothing may get lost. This is how it works.

## The rules
1. **There is one truth:** the database on the server. It is the referee.
2. **Only the server hands out numbers,** at the moment an invoice is finalised. Offline there are only drafts, and they have no number yet.
3. **Taking the draft and assigning the number is a single step.** The same draft can never become an invoice on two computers.
4. **Before finalising, cancelling and sending,** Kontor checks what the server says now.
5. **Nothing disappears silently.** Whatever does not fit is kept and shown.

## What happens offline
Every computer keeps a copy of the data on its disk. Without a network, Kontor carries on with that copy and writes every change into a notebook: what was changed, when, and which state the change is based on.

## What happens when the network is back
First the notebook is handed over, entry by entry, only one computer at a time. Then the computer fetches a fresh copy.

| What the other computer did in the meantime | What Kontor does |
|---|---|
| nothing | applies the change |
| changed a different field of the same customer | merges both |
| changed the same field | asks which one is right |
| changed the same draft | keeps both versions |
| already finalised or deleted the draft | keeps the version from the road as a draft of its own |
| used the same new customer number | two customers stay two, one gets a different number |

If the connection drops half way, the rest stays in the notebook. Every entry has its own ID, which the server remembers. Nothing arrives twice, even if only the reply got lost. Kontor always compares contents, never the clocks.

## What it cannot do
- The other computer cannot know what a switched-off laptop has in its notebook. It sees that only once the laptop has been online again.
- Finalising, cancelling, sending, payments and company data need the internet.

## How it was tested
With real PostgreSQL: 60 drafts, two connections at the same time, 60 different numbers without a gap. Two running programs on Linux with a cut line, a hard crash and a conflict. All data invented. Not tested yet: everyday use on a real Mac and real Windows.

The code is in `src/main/daten/offline.js`, the tests are in `tests/offline.test.mjs`.

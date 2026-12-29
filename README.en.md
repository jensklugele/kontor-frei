<div align="center">

<picture><source media="(prefers-reduced-motion: reduce)" srcset="bilder/ruhig/banner-en.svg"><img src="bilder/banner-en.svg" alt="Kontor. The invoicing app that comes along." width="100%"></picture>

# Kontor

**The invoicing app that comes along.**

Invoice dictated before the engine is off.<br><sub>Free · open source (Apache-2.0) · Windows, macOS, Linux · your data stays with you · made for Germany, user interface in German</sub>

</div>

<p align="center"><a href="README.md">Deutsch</a> · <b>English</b></p>

<p align="center"><a href="https://github.com/jensklugele/jensklugele/blob/main/README.en.md">Home</a> · <b>Kontor</b> · <a href="https://github.com/jensklugele/postkontor/blob/main/README.en.md">Postkontor</a> · <a href="https://github.com/jensklugele/uebergabe-app/blob/main/README.en.md">Übergabekontor</a> · <a href="https://github.com/jensklugele/hausmeister-hero/blob/main/README.en.md">Hausmeister Hero</a></p>

---

## The story behind it

I am a caretaker in Leipzig, Germany, not a programmer. I used to write my invoices at my desk in the evening, when I should have been off work. Paper notes lay around in the van for weeks. So I described what my invoicing app had to be like, and Claude by Anthropic wrote the code. I am the creative department, the AI is the programming department.

Today I write every invoice of my business with Kontor. More than 70 real invoices have been locked and sent. The best part: I say what I did while I am still in the van, and by the time I get home the draft is waiting. Check, lock, send. Done.

By the way, "Kontor" is an old German word for a merchant's office. Think wooden desks, ink and very tidy ledgers.

<picture><source media="(prefers-reduced-motion: reduce)" srcset="bilder/ruhig/dos-kontor-en.svg"><img src="bilder/dos-kontor-en.svg" alt="Green DOS screen: invoice dictated in the van, draft ready, paper notes not found" width="100%"></picture>

This repository is the **free edition**: the complete source code, but without my company and customer data. Kontor starts empty, or with made-up sample data to play with.

<p align="center"><img src="bilder/das-kann-kontor.png" alt="Welcome screen: what Kontor can do" width="80%"></p>

## Kontor in just over a minute

From a spoken sentence to the finished invoice, recorded in the running program with made-up data.

<picture><source media="(prefers-reduced-motion: reduce)" srcset="bilder/ruhig/kontor-demo-en.jpg"><img src="bilder/kontor-demo-en.webp" alt="Kontor demo: dictate, check, lock, done. Then the screensaver starts." width="100%"></picture>

## What Kontor can do

| | |
|---|---|
| **Invoices by voice** | Dictate on the road, and seconds later the draft is in Kontor (needs your own server). |
| **E-invoicing included** | ZUGFeRD/Factur-X and XRechnung according to EN 16931, plus a GiroCode for payment. Covers the German e-invoicing rules in force since 2025, at no extra charge. |
| **Built for GoBD** | GoBD is the German rulebook for digital bookkeeping. Locked means locked: a gapless log, corrections only by cancellation invoice. The rules live in the database itself. |
| **Your data stays with you** | On your own computer or on your own server. No subscription, no mandatory cloud. |
| **Works offline** | Local copy of your data, write drafts without a connection, sync when you are back online. Invoice numbers are only assigned online, never twice. |
| **Everything at a glance** | Expected payments, reminders with the legal background explained, bank statement matching, reports, time tracking. |
| **Net or gross, never mixed up** | One switch at the top: net is green, gross is yellow. The other field is calculated for you and locked. And in gross view Kontor tells you how much the tax office takes. |
| **Customer accounts with a 3D map** | One account per building: client, property manager, contract, income, invoices and open points. The map ships with the program and needs no internet. Leipzig and Taucha are included. [In detail](docs/KUNDENKONTO.en.md) |
| **File archive** | Ready-made packages per month and year, documents in number order, cancellation and replacement invoice as a traceable chain. |
| **For the tax adviser** | Monthly and yearly packages, DATEV export, year-end closing with a lock on the cut-off date. |
| **Jensi helps** | The purple orb at the bottom right explains every step and gives guided tours (F1). |

## New: account protection

Fraudsters like to swap just one line on an invoice: the account number. Since 3.2.69 Kontor pushes back. Every new invoice tells the customer that the bank details never simply change by email.
Kontor itself raises the alarm if a different number suddenly appears in the company data. And for reminders it records how the letter was sent, in case someone says "never got it".

<p align="center"><img src="bilder/kontoschutz-waechter.jpg" alt="Prompt in Kontor: the invoice shows a different account number than before" width="520"></p>

The idea was sparked by André. **[The full story](docs/KONTOSCHUTZ.md)** (in German)

## New: customer accounts

Every building now has its own account: customer, property manager, contract, services, income and all invoices in one place.
Buildings come from your contacts and yearly invoices, and you read in the contracts as a folder. The map shows where everything
is: click a point, the map flies there, the building lights up, and one more click opens the account. The map ships with the
program and needs no internet.

<p align="center"><img src="bilder/kundenkonto-3d.jpg" alt="3D map in the customer account: the selected building is brightly lit, next to it a panel with price and a button to the account" width="100%"></p>

<p align="center"><img src="bilder/kundenkonto-haus.jpg" alt="Account of a building with income, services, contract, map and customer" width="100%"><br><sub>The account of a building. All pictures show made-up sample data, map © OpenStreetMap contributors</sub></p>

**[Customer accounts explained in detail, with every view, step by step](docs/KUNDENKONTO.en.md)**

## New: the screensaver that puts a spell on your bookkeeping

Other invoicing programs show you a black screen during your break. Or their logo, bouncing from edge to edge. Congratulations.

Kontor sends a snake made of light. Whatever it touches starts to glow. Frost turns into water, water into a vine, and a butterfly hatches
from the blossom. Numbers dance out of line, the clock runs backwards, and a black hole helps itself to the buttons.
Then everything is allowed back to its place. Move the mouse and you are back at your invoice.

<p align="center"><picture><source media="(prefers-reduced-motion: reduce)" srcset="bilder/ruhig/bildschirmschoner.jpg"><img src="bilder/bildschirmschoner.webp" alt="Kontor screensaver: a snake of light crosses the home screen, a black hole swallows buttons, followed by a big bang" width="100%"></picture><br><sub>Real recording from Kontor 3.2.49 at its wildest setting, everything switched on, at double speed. Names and amounts are made up.</sub></p>

Those are the real buttons and the real letters of the page flying around. Not a video somebody put on top.
Everything has its own switch: bees, a star whale, a space probe, checked formulas, atoms of all 118 elements, a big bang.
And your amounts stay blurred the whole time, in case somebody is looking over your shoulder.

```
C:\KONTOR> SAVER /BEWITCHED
Snake ........... awake
Black hole ...... hungry
Third-party code  0 bytes
Invoices ........ unharmed
C:\KONTOR> _
```

### How it is made

| Technique | What for |
|---|---|
| **Canvas 2D** | snake, sparks, animals, atoms and formulas, every frame computed live |
| **CSS Custom Highlight API** | colours single letters without changing one character of the page |
| **Web Animations API** | lets real buttons and cards fly and brings them home again |
| **SVG filters with `backdrop-filter`** | water drops that bend the picture behind them like a lens |
| **WebGL2 with GLSL** | the light and the large black hole of the interface, computed on the graphics card |

No animation library, no image files. If the computer gets slow, Kontor drops the decorations first. If your system is set to "reduce motion",
it leaves you alone. The full brief (in German) is in [`docs/BILDSCHIRMSCHONER.md`](docs/BILDSCHIRMSCHONER.md).

**To all copycats:** go ahead, the code is lying around right here. Apache-2.0, you are allowed to. Just keep the name "JK Soft · Jens Kutzscher" in it,
or the snake gets cross. And in case you wonder who comes up with something like this: a caretaker from Leipzig. After work.

Switch it on under **Einstellungen** (settings), **Erscheinungsbild** (appearance), **Horizont**, then **Bildschirmschoner** (screensaver). It is off by default.

## New since 3.2.49

The home screen has been measured from scratch: same heights, same gaps, all edges line up. The button at the top now says in plain words what applies:
"Rechnung in Netto aktiviert" (invoice in net). Money that actually comes in is always shown as gross, and labelled that way. The mouse wheel scrolls the middle no matter where
the pointer is. The year clock counts down in large digits what is left of the year. And if the VAT return falls on a weekend or a public holiday
(Saxony), Kontor names the next working day.
Since 3.2.50, open receivables are also listed per year, so the old year can cleanly run down to zero.

Since 3.2.51, Kontor asks you to confirm the customer before turning a note or dictation into a draft. If the match is unclear, it does not guess, it lets you choose.

Since 3.2.52, invoices with a discount can be finalised, and the e-invoice is correct as well. If you are a small business and set VAT to 0 %, Kontor adds the required note on § 19 UStG to the invoice and the e-invoice automatically.

Since 3.2.53, an annual invoice for the new year also appears in the DATEV export of that year, reminders for instalment invoices only claim the instalments that are due, and dictation understands more ways of saying hours, minutes and quantities. Most of these bugs were found in a [review by Ille](https://github.com/jensklugele/kontor-frei/issues/1). Thank you!

## New: the Kontor witch

Want to show someone your invoicing program without showing who your customers are and what is on their invoices? There is now a witch living in it. Click the K in the top left corner and she arrives on her broom. The wind turns, the water rises, the fire dances, and three devils count the money again. After that everything is made up: the customers are called Drachenzahn Immobilien AG (Dragon Tooth Real Estate) or Mr Balduin Moosbart, and one hour of caretaking with owl supervision costs 1,850 euros.

<picture><source media="(prefers-reduced-motion: reduce)" srcset="bilder/ruhig/kontorhexe-en.jpg"><img src="bilder/kontorhexe-en.webp" alt="A witch flies on her broom in front of a full moon. Storm, water, fire and three devils follow, then a whirl. When the spell is lifted everything burns red." width="480"></picture>

![The Kontor home page under the spell: the witch in the top left corner and invented amounts in the millions](bilder/verhext.webp)

**What is behind it:** the previous version only enlarged euro amounts on the screen. Customer names and addresses stayed real, and you notice that when somebody is already looking. Now the bewitched Kontor runs on a second database of its own, in memory only and with invented data only. Everything that would normally talk to your data, your mail or your files goes through a single door ([kern/bruecke.js](src/renderer/kern/bruecke.js)), and that door stays shut. So you can click around and write invoices as you like, nothing leaves the program. If the spell ever fails, Kontor stays empty instead of showing real figures.

Click the witch once more and the broom catches fire. Then everything is back to normal.

```
C:\KONTOR> HEX.COM /ON
Heating cauldron .............. OK
Real customers ................ NOT TOUCHED
Owls on duty .................. 13
```

## New: several computers, the same data

<picture><source media="(prefers-reduced-motion: reduce)" srcset="bilder/ruhig/datenfluss-en.jpg"><img src="bilder/datenfluss-en.webp" alt="Animation in six steps: a Windows PC at home, a laptop on the road. Dots of data travel through fibre, cell tower and satellite to the database in Frankfurt, the referee. Offline, the laptop writes into a notebook and hands it over line by line later." width="100%"></picture>

The PC stays at home, the laptop travels: in the car, at the airport, on holiday. And of course there is no network exactly when you need it.
Kontor carries on anyway. It uses the copy on its own disk and writes every change into a notebook. Once the network is back, everything is synchronised.
The database is the referee. Only the database hands out invoice numbers, and only one computer at a time gets its turn. If two of them changed the same thing, Kontor does not guess, it asks.

Inside Kontor, a click on "Supabase", "IONOS" or "Lokal" shows exactly that one connection: green with a tick, or red and crossed out, with a test button. Under "Lokal" you can also choose the folder or an external drive. "Demo ansehen" then plays this animation, since 3.2.62 with a flying carpet and a jellyfish in the sky. All the rules, and an honest list of what does not work, are in
[Several computers, the same data](docs/ABGLEICH.en.md).

```
C:\KONTOR> ping internet
Request timed out.
C:\KONTOR> keep working
OK
```

Also new in 3.2.55: Kontor picks up the bank statement from your downloads folder and leaves out bookings that were already in an earlier statement.

Since 3.2.63 it carries on by itself: Kontor books every payment that clearly belongs to an invoice, including part payments, monthly instalments and one transfer covering several invoices. If only the amount matches, it asks. Everything is logged and can be undone. Bars now show on which days money is due: the taller the bar, the more is due. Since 3.2.64 colour tells you where an invoice stands: green is paid, yellow is open, red is overdue, purple is still a draft. Since 3.2.65 work notes have colours too: yellow still has to go on an invoice, red already has a draft, purple is just a memo.

<img src="bilder/zahlungseingaenge.jpg" alt="Card with expected payments, invented amounts: a large total, below it 14 days as bars, each with its amount above and the weekday and date below. The interface is in German">

```
C:\KONTOR> book statement.csv
4 payments booked. 2 questions. 0 folders of bank statements in the cupboard.
```

Since 3.2.56, the animation is also available as a screensaver: in eleven short chapters, the "Datenreise" (data journey) follows a small data packet from the office through the fibre, past a satellite and on to the referee in Frankfurt.

## What it looks like

**New: the "Horizont" look.** Black and purple, dark glass, one consistent set of panels. On startup a small black hole
pulls the Kontor mark in and fades away. It only returns when you click "back up data": it grows out of the button, and the
word "saved" appears only once your data really is. Menu, right panel and top row with the home button stay in place, only the middle scrolls. While you work,
everything stays calm. Each area has its own fixed color and
lights up while you are in it. When Kontor talks to the server, the status display lights up calmly. The search bar at the top finds customers, invoices and properties, and an exact customer number always comes first.

<p align="center"><img src="bilder/horizont-start.jpg" alt="Kontor with the Horizont look, home screen" width="100%"></p>

<table>
<tr>
<td width="50%"><img src="bilder/horizont-rechnungen.jpg" alt="Invoice list in Horizont"><br><sub>Invoices: the monthly overview on the right stays on every page</sub></td>
<td width="50%"><img src="bilder/horizont-auswertung.jpg" alt="Reports in Horizont"><br><sub>Reports</sub></td>
</tr>
</table>

Switch it on under **Einstellungen** (settings), first card **Erscheinungsbild** (appearance), then **Horizont**. The default stays "Klassisch", as in the pictures below.

<p align="center"><img src="bilder/kontor-aktuell.jpg" alt="Kontor 3.2 home screen, dark view" width="100%"></p>

<p align="center"><img src="bilder/kontor-musik.jpg" alt="Kontor with its media window playing music from YouTube" width="100%"><br><sub>Relaxed music from YouTube while you write invoices. The amounts are blurred.</sub></p>

<p align="center"><img src="bilder/kontor-startseite.jpg" alt="Home screen" width="90%"></p>

<table>
<tr>
<td width="50%"><img src="bilder/cockpit.png" alt="Home screen with clock, working hours and tasks"><br><sub>Home: open receivables, working hours, things to do</sub></td>
<td width="50%"><img src="bilder/dunkel-start.png" alt="Dark view"><br><sub>Dark view with expected payments</sub></td>
</tr>
<tr>
<td><img src="bilder/editor-netto-brutto.png" alt="Invoice editor"><br><sub>Writing an invoice: net and gross in different colours, rates with one click</sub></td>
<td><img src="bilder/rechnungen-liste.png" alt="Invoice list"><br><sub>All invoices with search and status</sub></td>
</tr>
<tr>
<td><img src="bilder/auswertung.png" alt="Reports"><br><sub>Reports: revenue, best customers, types of work</sub></td>
<td><img src="bilder/mahnungen.png" alt="Payment reminders"><br><sub>Payment reminders with the legal background explained</sub></td>
</tr>
</table>

<p align="center"><img src="bilder/kontor-tag.jpg" alt="Kontor in everyday use" width="90%"></p>

<sub>All names and amounts in the pictures are made up.</sub>

## Try it

You need [Node.js](https://nodejs.org) 20 or newer.

```
git clone https://github.com/jensklugele/kontor-frei
cd kontor-frei
npm install
npm start
```

On first start you create a login and a company profile. If you just want to look around, pick the sample data ("Beispieldaten"). Build a Windows installer with `npm run installer:win`. There is a detailed user guide in German: [`docs/WEITERGABE-ANLEITUNG.md`](docs/WEITERGABE-ANLEITUNG.md).

## Join in

Kontor is meant to live on and get better, with the help of others. Every idea is welcome: report bugs under **Issues**, send improvements as a **pull request**. These would be especially exciting:

- translations, starting with an English user interface
- templates for more trades (electrical, plumbing, landscaping)
- a bank connection via FinTS/HBCI instead of statement files
- polish for the Mac and code signing

How the program is built inside is described in [`docs/AUFBAU.md`](docs/AUFBAU.md), with a diagram and in plain German.

## Structure

    src/main/        main process: windows, menus, security, updates, vault, lock
      daten/         ONE data interface, below it lokal.js (PGlite) and server.js (your own server)
      mail/          sending mail via SMTP in local mode
    src/preload/     bridge between interface and main process, named functions only
    src/renderer/    user interface
      kern/          start, navigation, Jensi, media, calculator, demo mode, sample data
      bereiche/      one folder per menu item (invoices, contacts, products, reports …)
      styles/        farben.css (all colours in one place), grundlagen.css, rahmen.css
    src/shared/      shared parts, including the attribution
    db/migrations/   numbered database changes, see db/migrations/LIESMICH.md
    docs/            guides, agreements, open points (German)
    tests/           automated tests (node --test)
    build/           program icons and installer settings

## Commands

    npm install          fetch the tools (once)
    npm start            build the interface and start the program
    npm test             run all tests
    npm run paket:win    build the Windows program folder

## Updates

The installed base program never changes on its own. News arrives as a signed package (`.kontorupdate`, Ed25519) and is fully checked before it is applied, both the signature and every single file. If you run several computers, put an update on your own server; the computers find it at startup and install it after one click. Create your own signing key with `node tools/update-bauen.cjs`. It never belongs in this repository.

## Data source

Two modes, switchable under Sicherung → Datenquelle (backup → data source):

- **Local, on this computer.** PGlite in the program's data folder, works without internet.
- **With your own server.** PostgreSQL 15 or newer, so several computers see the same invoices.

Step by step, in German: [`docs/ANLEITUNG-SERVER-EINBINDEN.md`](docs/ANLEITUNG-SERVER-EINBINDEN.md).

## House rules for this repository

- No keys, tokens, credentials or customer data. The update key stays outside.
- The attribution "JK Soft · Jens Kutzscher" stays in the program, NOTICE and installer.
- Before you change something, pull the latest version, and push yours afterwards.

## License

Apache-2.0, see [LICENSE](LICENSE) and [NOTICE](NOTICE). Kontor is not for sale. You may use it and develop it further as long as its origin remains visible.

## The Kontor universe

| | |
|---|---|
| [**Home**](https://github.com/jensklugele/jensklugele/blob/main/README.en.md) | Who is behind this and how it all fits together |
| [**Postkontor**](https://github.com/jensklugele/postkontor/blob/main/README.en.md) | E-mail with an AI on your own computer |
| [**Übergabekontor**](https://github.com/jensklugele/uebergabe-app/blob/main/README.en.md) | Handing over flats and rooms, with photos and signatures |
| [**Hausmeister Hero**](https://github.com/jensklugele/hausmeister-hero/blob/main/README.en.md) | The game for after hours |

<p align="center"><sub>JK Soft · Jens Kutzscher · Leipzig, Germany<br>Ideas from the trades, code from the AI, data in your own hands.</sub></p>

# Customer accounts: every building with its contract, its income and its place on the map

🇩🇪 [Deutsch](KUNDENKONTO.md) · 🇬🇧 English

If you look after many buildings, you know the problem: the contract is in a folder, the invoice is on the computer, the
property manager's number is in your phone and the rest is in your head. The customer account ("Kundenkonto") puts it all
in one place. Every building has its own account, and the map shows you where it stands.

```
C:\KONTOR> FIND CONTRACT LINDENALLEE
1 file found. Glove compartment was not searched.
```

It has been part of Kontor since version 3.2.41. The program itself is in German, so button names are given in German here.
All pictures show made-up sample data. The buildings are invented and their points on the map were picked at random.

<p align="center"><img src="../bilder/kundenkonto.jpg" alt="Customer accounts, overview: five key figures at the top, below them the map of Leipzig with four buildings" width="100%"></p>

**On this page:** [How buildings get in](#how-buildings-get-in) · [Reading in contracts](#reading-in-contracts-step-by-step) · [The map](#the-map) · [The views](#the-views) · [What links to what](#what-links-to-what) · [How good is the contract?](#how-good-is-the-contract) · [What Kontor does not do](#what-kontor-does-not-do)

## How buildings get in

You do not enter anything twice. Kontor uses what is already there:

1. **From your contacts.** Every building listed with a customer gets an account. Customer, property manager, phone and e-mail come along.
2. **From the yearly invoices.** They supply the services and the price per month and per year. Cancelled invoices do not count. A draft only counts as long as there is no final invoice for the same building.
3. **From your own entries.** Contact person, contract details, position on the map and special notes are entered in the building's account under **Angaben bearbeiten** (edit details).

Kontor recognizes "Musterstr. 5", "Musterstraße 5" and "Musterstrasse 5 (Hof)" as the same building. All its invoices
therefore end up in one account, including the one-off ones.

## Reading in contracts, step by step

1. Scan paper contracts first. Ideally each building has its own subfolder.
2. Open **Kundenkonto** in Kontor and select **Verträge** (contracts) at the top.
3. Click **Vertragsordner wählen** (choose contract folder). For just a few files, use **Einzelne Dateien** (single files).
4. Kontor checks every file and first only shows you what it found. It spots duplicates by their content, even under a different name. Templates and drafts are not ticked.
5. If the selection is right, click **Angehakte ablegen** (store ticked files). Nothing is saved before that, and your originals stay where they are.
6. New files then appear under **Noch nicht ausgewertet** (not yet evaluated). Pick the building on the right. Kontor suggests the type, such as contract or list of services, from the file name.
7. Finally open the building, click **Angaben bearbeiten** and enter the key facts from the contract: start, term, notice period, price, winter service.

<p align="center"><img src="../bilder/kundenkonto-einlesen.jpg" alt="Reading in contracts: list of files found with check marks, the template is not ticked" width="100%"><br><sub>Look first, then store</sub></p>

<p align="center"><img src="../bilder/kundenkonto-zuordnen.jpg" alt="Assigning files to a building: menus for type and building" width="100%"><br><sub>Every file gets its building</sub></p>

You can also start from the building: its account has a button **Datei dazulegen** (add file), which assigns the file right away.
PDF, Word, JPG, PNG and text files are allowed, up to 25 MB each. Kontor shows PDFs, pictures and text directly, and only the
plain text of newer Word files (.docx).

**For many contracts at once** there is **Auswertung einspielen** (import evaluation). This is a prepared JSON file that already holds the
contract details. Kontor does not create it itself. Anything you edited by hand stays unchanged.

## The map

<p align="center"><img src="../bilder/kundenkonto-3d.jpg" alt="3D map: the selected building is brightly lit among the others, next to it a small panel with price and button" width="100%"></p>

Every building with a position is a point on the map. Click it and the map flies there, the building lights up, and a small
panel shows property manager, price per month and rank. **Konto öffnen** (open account) takes you straight on.

- **Alle** shows all buildings again, **3D** switches between tilted and top view, **Hell/Dunkel** changes between light and dark.
- **The map ships with the program and needs no internet.** So it tells nobody which buildings you look after.
- **Setting a position:** open the building, click **Lage setzen** below the small map, click the right building on the map, confirm. Kontor does not guess positions.
- **In Apple Karten öffnen** (open in Apple Maps) is the only way out. Only this click opens the browser and passes the address to Apple.
- If the computer cannot do 3D graphics, Kontor draws the same data as a flat map.

The area of Leipzig including Taucha is included. Buildings outside it still have a full account, just without a point on the
map. If you can program, the tool for your own area is in [`tools/karte-bauen.mjs`](../tools/karte-bauen.mjs).

Map data: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), Open Database License (ODbL) 1.0.

## The views

### Objekte (buildings)

<p align="center"><img src="../bilder/kundenkonto-liste.jpg" alt="List of buildings with rank, contract rating, bar and price per month" width="100%"></p>

Five figures at the top: buildings with a yearly invoice, income per month and per year, evaluated contracts, and buildings with
open points. Choose the year on the right. In the list, the bar shows how a building compares with the strongest one. You can
search by street, customer, customer number and property manager, and sort by income, street, manager or revenue per hour.

**Bitte ansehen** (please check) appears when something does not add up: the price in the contract differs from the yearly
invoice, there is a contract but no invoice, or you made a note yourself. Kontor does not flag an increase of up to 5% that
the contract allows.

### The account of a building

<p align="center"><img src="../bilder/kundenkonto-haus.jpg" alt="Account of a building: income, services, contract, small map and customer" width="100%"></p>

Everything about one building: income, rank, services with prices, contract details, map, customer, files and invoices. Enter
the hours per month and Kontor works out the revenue per hour. For contracts with a fixed end it also shows the last day on
which you can give notice. If something is not known, the account says so. Kontor makes nothing up.

### Verwaltungen (property managers)

<p align="center"><img src="../bilder/kundenkonto-verwaltungen.jpg" alt="Property managers with contact person, phone, e-mail and their buildings" width="100%"></p>

One panel per property manager with contact person, phone, e-mail, income and all buildings that belong to it.

### Verträge (contracts)

All stored files in one place, with type, building and size.

## What links to what

| A click on | takes you to |
|---|---|
| point on the map | small panel, and from there the building's account |
| row in the list | the building's account |
| building shown with a manager | the building's account |
| customer number in the account | the customer in your contacts |
| invoice in the account | the invoice itself |
| file in the account | the contract or list of services |
| the figures "Vertrag ausgewertet" or "Bitte ansehen" | the list, already filtered |

## How good is the contract?

<p align="center"><img src="../bilder/kundenkonto-bewertung.jpg" alt="Rating with five features: signatures, winter service, price adjustment, notice period, materials" width="70%"></p>

Kontor looks at five features: signatures, winter service, price adjustment, notice period and materials. The rule is open and
printed below the rating: no weak point is a good contract, one is decent, from two on you should improve it. If three or more
details are missing, there is no verdict. This helps you sort things out, it is not legal advice.

## What Kontor does not do

- **It does not read the contract by itself.** The file is stored, you enter the key facts or import them as an evaluation.
- **It does not know your profit.** Kontor shows income and, if you like, revenue per hour, but no costs.
- **With a server and no internet, you can only look.** If your database is on a server, saving in the customer account works again once you are online. If everything is on your own computer, this does not matter.
- **The backup only holds a list of the contract files.** All details about the buildings are fully backed up. The files themselves are read in once more after a restore. So keep your contract folder safe.

The data is stored where your invoices are: on your computer or on your own server.

## Try it yourself

Start Kontor for the first time, choose **Erst mal ausprobieren** (just try it) and then open **Kundenkonto**. Four made-up
buildings are waiting. How to start Kontor is described on the [front page of this project](../README.en.md).

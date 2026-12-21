# Managitor (showcase)

Managitor is a web application for small and mid-sized tyre, battery and car service companies. Staff use it for customer requests, appointments, quotes, orders, stock across branches, daily sales and workshop jobs. I design and develop it.

**In use in Turkey.** The first version runs the daily work of Merkez Servis, an authorised Fiat service in İzmir. The new version, which this repository is taken from, is being set up for Eren Otomotiv, a tyre and battery dealer in İzmir. I also built [both companies' websites](https://github.com/onurbayer00/business-websites).

**[Open the demo](https://onurbayer00.github.io/managitor-showcase/)**: nothing to install. Pick one of four people on the first screen; everything you change stays in your browser.

This repository is a reduced version for my portfolio. The company, people, prices and phone numbers in it are invented.

![Dashboard with today's sales, appointments, open orders and branch totals](docs/dashboard.png)

The interface and the domain words in the code are Turkish, because the users are Turkish businesses. The [glossary](#glossary) below translates them.

## Run it

```sh
npm install
npm run dev     # http://localhost:5173
npm test
```

There is no backend to set up. Without a Supabase project the app runs on generated demo data that stays in your browser. Each of the four people on the first screen has a different role.

## How it works

**One codebase, one database per company.** The address decides which company opens (`company.example.com`). Each company has its own Supabase project, so records of two companies are never in the same table. A build contains only the companies named in `FIRMALAR`; the names of the others do not appear in the bundle ([vite.config.js](vite.config.js)).

**Modules are switched on per company.** A company file lists its packages, and the menu, the pages and the dashboard follow from that list and the user's role ([src/moduller/index.js](src/moduller/index.js)).

**Rules are enforced in the database.** The interface hides what a role may not do, and PostgreSQL row-level security refuses it as well ([supabase/migrations](supabase/migrations)). Some examples:

- Stock and sales tables cannot be written directly. A function locks the row, checks the quantity and records the movement, so stock never drops below zero and every change has a history.
- Purchase prices and profit are visible only to managers and accounting.
- Two people booking the last free slot at the same moment are handled one after the other with an advisory lock.
- An account can be opened only for an e-mail address the manager has invited. Any other sign-up is rejected by a trigger.
- Visitors of the company website can call only a few functions, such as leaving a request or booking a slot. They have no access to the tables.

**The demo follows the same rules.** `src/lib/veri.js` offers one data interface with two implementations, Supabase and an in-browser store. The demo store repeats the checks of the SQL functions, so a mistake shows up there too.

**Excel files are read and written without a library.** `.xlsx` files are ZIP archives with XML inside; [src/lib/excel.js](src/lib/excel.js) uses the browser's own decompression.

## Screens

| Stock by branch | Appointments |
|---|---|
| ![Tyre stock listed for four branches](docs/stock.png) | ![Day view with time slots](docs/appointments.png) |
| **Workshop jobs** | **Quotes** |
| ![Workshop job list](docs/workshop.png) | ![Quote list](docs/quotes.png) |

<p>
  <img src="docs/mobile.png" width="260" alt="Dashboard on a phone">
  <img src="docs/booking.png" width="260" alt="Public booking page on a phone">
</p>

## Stack

React 19, Vite, Tailwind CSS 4, Supabase (PostgreSQL, Auth, Storage), Vitest. Charts, icons, routing and the Excel reader are written for this project.

## What is not here

The product also has accounting, data import from Excel and other modules. They are left out, together with all customer configuration.

## Glossary

| In the code | English |
|---|---|
| `talepler` | customer requests |
| `randevular` | appointments |
| `teklifler` | quotes |
| `siparisler` | orders |
| `stok`, `satis` | stock, sales |
| `musteriler`, `sadakat` | customers, loyalty |
| `aranacaklar` | people to call back |
| `servis` | workshop jobs |
| `aku` | battery tests |
| `lastik-oteli` | seasonal tyre storage |
| `ayarlar` | settings |
| `yonetici`, `tezgah`, `atolye`, `muhasebe` | manager, counter, workshop, accounting (roles) |

## Licence

Copyright © 2026 Onur Bayer. All rights reserved. The source is published so that it can be read and tried out; it may not be used in other products.

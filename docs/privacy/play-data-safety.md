# Google Play Data safety answers (Android app)

Answers to paste into Play Console > App content > Data safety, derived from
[data-map.md](data-map.md) and the app's code as of Phase 5. Draft for human review; not legal advice.
Re-check this file whenever the app adds an SDK, a permission or a new kind of data.

Source for the categories and definitions: Google Play Console Help, "Provide information for
Google Play's Data safety section" (answer 10787469), read on 2026-12-05.

## Overview questions

| Question                                                              | Answer                                                                      |
| --------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Does your app collect or share any of the required user data?         | Yes                                                                         |
| Is all of the user data collected by your app encrypted in transit?   | Yes (HTTPS only; the debug build's plain HTTP points at the emulator host)  |
| Do you provide a way for users to request that their data is deleted? | Yes, in the app (Conta > Excluir minha conta) and at `<site>/excluir-conta` |
| Account creation                                                      | Username and password (on the website); OAuth (Google, in the app too)      |
| Delete account URL                                                    | `<PUBLIC_BASE_URL>/excluir-conta`                                           |

## Data collected

"Collected" means sent off the device. Nothing is **shared**: the only recipients are service
providers acting for us (Cloudflare, Resend, the server host), which Play exempts.
No data is used for advertising, marketing, analytics or profiling.

| Category                 | Data type                    | Collected | Required or optional | Purposes                                                      | What it is                                                                                     |
| ------------------------ | ---------------------------- | --------- | -------------------- | ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Personal info            | Name                         | Yes       | Required             | App functionality, Account management                         | Account name, shown to friends                                                                 |
| Personal info            | Email address                | Yes       | Required             | App functionality, Account management                         | Sign-in and account e-mails (verification, reset, price alerts)                                |
| Personal info            | User IDs                     | Yes       | Required             | App functionality, Account management                         | Internal account id; session id inside the access token                                        |
| Financial info           | Other financial info         | Yes       | Optional             | App functionality                                             | Pool contributions the user declares (amount, message); no payment data passes through the app |
| App activity             | Other user-generated content | Yes       | Optional             | App functionality                                             | Lists, items, product and store links, reports, feedback (sent through the website form)       |
| App activity             | Other actions                | Yes       | Optional             | App functionality                                             | Reservations, friend invites accepted, friend requests, friendships                            |
| App info and performance | Diagnostics                  | Yes       | Required             | App functionality, Fraud prevention, security, and compliance | Server request logs (path, status; no IP or user agent since ADR-0034), kept ≤ 7 days          |

Not collected by the app: location, phone number, address, contacts, photos or files, messages,
calendar, health, web browsing history, installed apps, crash logs (no crash SDK), device or
advertising ids.

Pix details (key, beneficiary name, city) are entered only on the website. The app displays a
friend's Pix details on their pool, which is data about another user received from our server, not
collected from the app's user.

## Judgement calls to confirm

- **Google sign-in** (ADR-0043): the person picks an account in Google's own chooser and we receive the
  name, e-mail and Google account id, already declared above (Name, Email address, User IDs). We send
  Google nothing about what happens in the app [Provável: covers our code; Google's library is theirs].

- **Diagnostics** [Provável]: since ADR-0034 our logs keep no IP or user agent, but every request
  still carries the IP to Cloudflare, our service provider. Declaring Diagnostics stays the
  cautious answer. We never derive location from the IP, so "Approximate location" is not
  declared.
- **Required vs optional**: name, e-mail and ids are required to use the app; everything else
  exists only if the user creates it.
- **Ephemeral processing**: the product name typed while adding an item goes to the server to look for
  suggestions and is not stored or logged (ADR-0041, ADR-0042). Declare "App activity > In-app search
  history" as collected, processed ephemerally, optional, for App functionality [Provável].

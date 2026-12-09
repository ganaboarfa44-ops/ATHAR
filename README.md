# ATHAR – Volunteer & Community Initiatives Platform

ATHAR is a web platform designed to connect volunteers with community initiatives and make it easier for people to discover opportunities to contribute to their communities.

ATHAR is a graduation project developed as part of the Digital Egypt Pioneers Initiative (DEPI). It is a single-page React application with serverless API routes for the Groq chatbot, account authentication, initiative registrations, and the protected admin dashboard. Volunteer accounts, registrations, and saved chatbot replies are stored in PostgreSQL.

> **Prototype data.** ATHAR is a prototype. The initiatives (titles, descriptions, dates and capacities) and the "ATHAR at a glance" statistics are demo data written for this project: they are not real organisations, real volunteering opportunities or real platform figures. The interface does not label them as samples, so please read them as demo content. See [Data and Storage](#data-and-storage).

## Features

### Home
- Hero section with calls to action, "ATHAR at a glance" statistics (demo figures), featured initiatives and a closing call to action.
- Featured initiatives with a **category filter**: "All" shows the four featured initiatives; choosing Education, Environment, Health or Community Support shows every initiative in that category, and "View all initiatives" then opens Explore with that category already selected.
- Each initiative card shows a local illustration for its category (no external images).

### About Us (`/about`)
- Explains why ATHAR was created and highlights how the platform helps people discover initiatives, connect with organizers, track impact and celebrate achievements, followed by a team carousel.

### Explore Initiatives (`/initiatives`)
- Search by title, description, category or governorate, in English or Arabic (Arabic letter variants and diacritics are normalised, so "اسيوط" also finds "أسيوط").
- Filter by category (Education, Environment, Health, Community Support) and by governorate (all 27 Egyptian governorates).
- Filters are kept in the URL, so filtered results can be shared, refreshed and reached with the browser's Back button.
- Results count, "clear filters", and an empty state when nothing matches.
- Upcoming initiatives are listed first (soonest first), then ended ones, then any without an announced date.

### Initiative details (`/initiatives/:id`)
- Description, category, governorate, date, duration, volunteers needed and spots left.
- A join panel (see below), related initiatives from the same category, and a "not found" state for unknown initiatives.

### Accounts
- **Register** (`/register`): full name (at least 2 characters), email, password (at least 8 characters) and confirmation, with inline validation and duplicate-email detection (case- and space-insensitive). Accounts are saved in PostgreSQL and passwords are stored as scrypt hashes.
- A welcome email is queued after successful registration. Gmail delivery failures are logged but do not undo or delay account creation.
- **Log in** (`/login`) and **log out**. Logging out ends the session only; accounts and registrations stay saved.
- **Account** (`/account`): logged-in volunteers can update their full name and email address.
- After logging in or registering, visitors return to the page they came from (for example the initiative they wanted to join).
- Server-managed `HttpOnly` sessions survive page refresh and stay in sync across open tabs. Account data is available across browsers and devices using the same deployment.

### Joining and cancelling
- Visitors are asked to log in or register before joining; nothing is joined automatically.
- Logged-in volunteers join from the initiative's details page and can cancel with a confirmation dialog, either there or from My Initiatives.
- **Capacity:** each initiative has a number of volunteer spots (`volunteersNeeded`). Spots left = spots − volunteers who joined. A full initiative shows **Full** and cannot be joined; cancelling frees a spot immediately.
- Registrations are stored in PostgreSQL and shared across browsers and devices for the same account. A confirmation email is queued only after the registration transaction commits.
- Joins saved by older versions only in a browser's Local Storage are not migrated automatically.
- **Dates:** an initiative can be joined until the end of its date (the volunteer's local date). From the next day it shows **Ended** and cannot be joined. An initiative without a valid date shows **Not open yet** and cannot be joined until its date is announced.
- These rules are enforced when joining (not only by disabling the button), so an out-of-date page cannot overbook or join an ended initiative.
- Cancelling is always possible; the confirmation explains when re-joining will not be possible (for example after an initiative has ended).
- A **Joined** badge marks the initiatives the logged-in volunteer has joined on Home, Explore and related-initiative cards.

### My Initiatives (`/my-initiatives`)
- Protected page (visitors are sent to Log in and brought back afterwards).
- Lists the initiatives the volunteer joined, sorted by date, with the date they joined and a cancel action, or an empty state with a link to Explore.

### English and Arabic
- Full English and Arabic interface with right-to-left layout for Arabic, Arabic plural forms and Arabic-Indic digits.
- The chosen language is remembered (`athar.language` in Local Storage) and applied before the page renders, so there is no layout flash.

### ATHAR assistant
- A floating bilingual chat assistant answers questions about ATHAR, joining, and the sample initiatives using Groq.
- Active saved answers are checked first; direct matches are returned without a Groq request. Other questions receive saved answers as additional Groq context.
- The Groq key is used only by the server-side `/api/chat` endpoint; never add it to frontend code or a `VITE_` variable.
- For local development, create `.env.local` from `.env.example` and set the server-side variables there. Vite serves the API routes locally.

### Admin dashboard (`/admin`)
- Password-protected dashboard to create, edit, enable/disable, and delete bilingual saved chatbot replies and keywords.
- Every admin API request verifies a signed, expiring `HttpOnly`, `SameSite=Strict` session cookie; admin data is never authorized from frontend state.
- PostgreSQL stores the saved replies. The server initializes the table on first use; no admin or database credentials are included in frontend bundles.
- Configure `DATABASE_URL`, `ADMIN_USERNAME`, `ADMIN_PASSWORD` (at least 16 characters), `ADMIN_SESSION_SECRET` (at least 32 random bytes), and `GROQ_API_KEY` as server environment variables. The session secret signs separate admin and volunteer session tokens. Copy `.env.example` to `.env.local` for local work; on Vercel set the same values in Project Settings → Environment Variables, then redeploy.
- Use a Supabase PostgreSQL connection string with TLS. URL-encode reserved characters in the database password (for example `#` as `%23`). Never commit `.env.local`.
- TLS certificate verification is enabled by default and always required in production. For local development only, set `DATABASE_SSL_REJECT_UNAUTHORIZED=false` if your database certificate cannot be verified; this weakens protection against interception and should not be used in production.
- If Vercel logs `SELF_SIGNED_CERT_IN_CHAIN`, download the database root certificate from Supabase **Database Settings → SSL Configuration**, set `DATABASE_SSL_CA` to its PEM contents in Vercel's Production environment, and redeploy. Certificate verification remains enabled.

### Transactional email (Gmail SMTP)

- Set `SMTP_USER` to the Gmail address used to send email and `SMTP_PASS` to a Google App Password. Do not use the normal Gmail account password. Google requires 2-Step Verification before creating an App Password.
- For local development, set these values in the ignored `.env` or `.env.local` file. `.env.example` contains placeholders only.
- On Vercel, add `SMTP_USER` and `SMTP_PASS` in Project Settings → Environment Variables for the required environments, then redeploy. Emails are scheduled in the background; SMTP failures are logged and do not fail account registration or initiative joining.

### Donations (Paymob test mode)

- Set `PAYMOB_API_KEY`, `PAYMOB_INTEGRATION_ID`, and `PAYMOB_IFRAME_ID` to the test-mode values from your Paymob account. Also set `PAYMOB_HMAC_SECRET`; the donation result page uses it to verify Paymob's signed callback instead of trusting a user-editable `success=true` query parameter.
- Configure the Paymob integration's redirection URL to `http://localhost:5173/donation-result` for local testing. For a deployment, use `https://YOUR_DOMAIN/donation-result`.
- Keep these variables server-side (never use a `VITE_` prefix). On Vercel, add them in Project Settings → Environment Variables for the intended environment, then redeploy.
- The `/donate` page uses Paymob's test checkout. Successful test payments are verified on the server; no real charge is made while the Paymob test integration is used.

### Quality
- Responsive layout for mobile, tablet and desktop.
- Accessibility: skip link, keyboard-friendly navigation and dialogs, visible focus, labelled form fields with announced errors, and status messages for screen readers.
- An error boundary shows a friendly, translated "Something went wrong" screen with a retry action instead of a blank page.
- A 404 page for unknown addresses.

## Technology Stack

- React 19 and Vite 8 (JavaScript, ES modules)
- PostgreSQL (Supabase) via the `pg` Node.js client for volunteer accounts, initiative registrations, and saved chatbot replies
- Nodemailer with Gmail SMTP for transactional welcome and participation-confirmation emails
- CSS (no UI framework) and inline SVG icons
- Local Storage for language/theme preferences and cross-tab session refresh signals; no account, password, or registration data is stored in the browser
- A small custom client-side router (History API)
- ESLint
- Browser tests that drive headless Chrome through the DevTools Protocol, and unit tests with Node's built-in test runner (no extra test packages)

## Getting Started

### Prerequisites

- **Node.js 22 or newer** (the test tools use Node's built-in `fetch`, `WebSocket` and test runner)
- npm
- Git
- Google Chrome or Microsoft Edge (only needed for the browser tests)

### Installation

1. Clone the repository:

   ```bash
   git clone https://github.com/ganaboarfa44-ops/ATHAR.git
   ```

2. Navigate to the project directory:

   ```bash
   cd ATHAR
   ```

3. Install dependencies:

   ```bash
   npm install
   ```

4. Start the development server:

   ```bash
   npm run dev
   ```

5. Open the local URL shown in the terminal, usually http://localhost:5173/

## npm Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Build the production app into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Run ESLint |
| `npm test` | Build the app, run the unit tests, then run every browser test suite |
| `npm run test:unit` | Run the unit tests only (`tests/unit/`) |
| `npm run test:e2e` | Run the browser test suites against the existing `dist/` (no rebuild) |
| `npm run test:harness` | Test the browser-test runner itself (startup retries and cleanup) |

### Running the tests

```bash
npm test
```

This builds the app, runs the unit tests and then the browser suites in headless Chrome or Edge. It exits with an error if any check fails.

- **Unit tests** (`tests/unit/`, Node's built-in test runner): account API (register, log in, session, profile), registrations API (capacity, dates, duplicates, cancelling), admin sessions, chatbot saved-answer matching and the chat endpoint, database TLS settings, email content, Paymob checkout and signature verification, availability and rolling-date rules, and validation. Databases, Groq, Gmail and Paymob are replaced by test doubles; no network access is needed.
- **Browser tests** (`tests/e2e/`): Home (category filter, illustrations, no demo notices, mobile layout of the statistics and hero), Explore, Initiative Details, About navigation, accounts, joining, cancelling, My Initiatives, capacity and date rules, Joined badges and the error boundary, in English and Arabic, on desktop, tablet and mobile widths.
- The browser tests run the real API handlers from `api/` for accounts, sessions and registrations, but against an in-memory test database (`tests/e2e/testApi.js`) instead of PostgreSQL, so no `.env` values are needed. Emails are recorded instead of sent. Other API routes (chat, admin, Paymob) answer `503` during browser tests, so the chatbot, admin dashboard and donations are covered by unit tests only and should be checked manually on a deployment.

The tests for the browser-test runner itself are separate: `npm run test:harness`.

Useful variations:

```bash
npm run test:e2e -- capacity          # only suites whose file name contains "capacity"
npm run test:e2e -- --screenshots     # also save screenshots to tests/e2e/screenshots/
```

Notes:

- If Chrome is not found automatically, set `CHROME_PATH` to a Chrome or Edge executable.
- `npm run test:harness` needs Chrome as well; on Windows one interruption test is skipped because Windows cannot send a catchable `SIGTERM` to another process.
- The browser tests fix the browser's date to 30 November 2026, so results do not depend on the day they run.
- The production build is served on port 4173 (or the next free port). Suites that need test pages from `tests/e2e/fixtures/` get a temporary Vite dev server on port 4180 (or the next free port). Your own `npm run dev` is not affected.
- Pressing Ctrl+C during a run stops the test servers and the browsers that run started, and deletes their temporary profiles.

## Project Structure

```
ATHAR/
├── index.html               # Page shell, fonts, early language/RTL setup
├── vercel.json              # Vercel SPA routing fallback
├── vite.config.js
├── eslint.config.js
├── package.json
├── api/                     # Chat, account, registration and admin routes; transactional email
├── public/                  # Static files (site icon)
├── src/
│   ├── main.jsx             # Entry point
│   ├── App.jsx              # Providers, routes, layout, error boundaries
│   ├── App.css, index.css   # Styles and design tokens
│   ├── assets/              # Images (hero and category illustrations)
│   ├── auth/                # Session and registration state (AuthProvider, useAuth)
│   ├── components/          # Navbar, Footer, cards, join panel, dialogs, forms, error boundary…
│   ├── data/                # Sample initiatives, governorates, navigation paths
│   ├── hooks/               # usePageTitle, useFocusAfterRender
│   ├── i18n/                # English/Arabic translations and language provider
│   ├── notice/              # Toast notifications
│   ├── pages/               # Home, About, Explore, Initiative Details, Donations, Admin, Login, Register, Account, My Initiatives, Not Found
│   ├── router/              # Client-side router and Link
│   ├── services/            # Account and registration API clients; local preferences
│   └── utils/               # Availability/date rules, search, validation, safe redirects
└── tests/
    ├── unit/                # Node unit tests
    ├── e2e/                 # Browser test runner, harness, suites and fixtures
    └── harness/             # Tests for the browser-test runner
```

## Data and Storage

Selected language/theme and recent chat display history are stored in the browser's Local Storage under these keys:

| Key | Contents |
| --- | --- |
| `athar.language` | The chosen language (`en` or `ar`) |
| `athar.theme` | The chosen theme (`light` or `dark`) |
| `athar.chatbot.messages` | Recent assistant conversation shown in this browser |

Volunteer accounts are stored in PostgreSQL table `athar_users`; passwords use server-side scrypt hashes and login sessions use signed `HttpOnly` cookies. Initiative joins are stored in `athar_initiative_registrations`, with capacity checks performed in a database transaction. These tables are initialized automatically. Saved admin-managed chatbot replies are stored in `athar_chatbot_responses`; database access and session signing use server-only environment variables.

Language and theme preferences remain browser-local. If browser storage is unavailable, the app keeps working in memory for the current visit.

### Sample initiatives and dates

The twelve initiatives in `src/data/initiatives.js` and the statistics on the Home page are demo data for this prototype (see the note at the top). They are not labelled as samples in the interface. So that the demo never goes out of date, their dates are calculated from the day the app is opened instead of being fixed:

- one initiative ended 10 days ago (to show the **Ended** state),
- one takes place today (still open all day),
- the others are 12 to 96 days ahead,
- "Ramadan Food Boxes" is on the next 6 Ramadan in the Umm al-Qura calendar (or 75 days ahead in a browser without that calendar).

As a result, the dates shown move forward from one day to the next.

## Deployment (Vercel)

The app is a Vite single-page application with Vercel serverless functions under `api/`. `vercel.json` rewrites frontend routes to `index.html`, so addresses such as `/initiatives/nile-cleanup` work when opened directly or refreshed; API routes are served by their functions.

To deploy:

1. Push the code to GitHub.
2. In Vercel, choose **Add New → Project** and import the repository.
3. Keep the detected settings: framework **Vite**, build command `npm run build`, output directory `dist`.
4. Deploy. Vercel builds the production branch (usually `main`) and gives you a URL.
5. Check a deep link: open `/initiatives/nile-cleanup` directly and refresh the page.

Any other static host works too, as long as unknown paths fall back to `index.html`.

## Known Limitations

- **Dates follow the device.** "Today" is the date on the volunteer's device, in its time zone, so a wrong device clock or time zone changes which initiatives are ended. A page left open past midnight updates its status on the next action or reload.
- **Demo content.** Initiatives and statistics are prototype data, not real opportunities or figures, and the interface does not mark them as such.
- **Sample dates move with today** (see above), so an initiative someone joined shows a later date on a later day.
- **The Ramadan date uses the Umm al-Qura calendar**, which can differ by a day from the start of Ramadan announced in Egypt.
- **Fonts** are loaded from Google Fonts; without internet access the system fonts are used instead.

## Team

Developed by a six-member team as part of the Digital Egypt Pioneers Initiative (DEPI).

## Repository

[ATHAR – GitHub Repository](https://github.com/ganaboarfa44-ops/ATHAR)

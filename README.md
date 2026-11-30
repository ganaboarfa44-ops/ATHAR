ATHAR – Volunteer & Community Initiatives Platform

ATHAR is a web platform designed to connect volunteers with community initiatives and make it easier for people to discover opportunities to contribute to their communities.

The platform aims to encourage social participation by providing a simple and accessible experience for exploring initiatives, joining volunteer activities, and tracking volunteer contributions.

Project Overview

ATHAR is a frontend graduation project developed as part of the Digital Egypt Pioneers Initiative (DEPI).

The platform focuses on creating a user-friendly space where volunteers can discover meaningful opportunities and engage with community activities across different governorates in Egypt.

Main Objectives

- Make volunteering opportunities easier to discover.
- Connect volunteers with community initiatives.
- Encourage active participation in social activities.
- Provide an organized experience for exploring and joining initiatives.
- Highlight volunteer contributions and achievements.

Planned Features

The project is being developed with the following features:

- Home Page: Introduces ATHAR and highlights featured initiatives.
- Explore Initiatives: Displays available initiatives with search and filtering options.
- Initiative Details: Shows initiative information and volunteering opportunities.
- Volunteer Dashboard: Provides an overview of volunteer activities and contributions.
- Achievements: Highlights volunteer milestones and achievements.

Note: Features are being implemented progressively during project development.

Technology Stack

- React
- Vite
- JavaScript (ES6+)
- HTML5
- CSS3
- Local Storage
- Git & GitHub

Getting Started

Follow these steps to run the project locally.

Prerequisites

Make sure you have installed:

- Node.js
- npm
- Git

Installation

1. Clone the repository:
   
   git clone https://github.com/ganaboarfa44-ops/ATHAR.git

2. Navigate to the project directory:
   
   cd athar-platform

3. Install dependencies:
   
   npm install

4. Start the development server:
   
   npm run dev

5. Open the local URL displayed in your terminal, usually:
   
   http://localhost:5173/

Running the Tests

The browser tests drive a real headless Chrome (or Edge) over the DevTools Protocol, so no extra packages are needed. They require Node.js 22 or newer and Google Chrome installed (or set CHROME_PATH to the browser executable).

   npm test

This builds the app, serves dist/ locally and runs every suite (Home, Explore, Initiative Details, accounts, joining and My Initiatives, and the error boundary's "Something went wrong" screen, in English and Arabic, on desktop and mobile widths). It exits with an error if any check fails. The error boundary's component tests use a small test page in tests/e2e/fixtures/, served by a temporary Vite dev server that the runner starts and stops itself.

Useful variations:

   npm run test:e2e                 run the suites against the existing dist/ (no rebuild)
   npm run test:e2e -- auth         run only suites whose file name contains "auth"
   npm run test:e2e -- --screenshots   also save screenshots to tests/e2e/screenshots/
   npm run test:harness             test the test runner itself (startup retries, cleanup on failure/Ctrl+C)

Pressing Ctrl+C during a run stops the test server and the browsers that run started, and deletes their temporary profiles. Other Chrome windows and "npm run dev" are not affected.

Project Structure

athar-platform/
├── public/
├── src/
│   ├── assets/
│   ├── App.jsx
│   ├── App.css
│   ├── index.css
│   └── main.jsx
├── index.html
├── package.json
└── README.md

The project structure may evolve as development continues.

Team

Developed by a six-member team as part of the Digital Egypt Pioneers Initiative (DEPI).

Project Status

In Progress

ATHAR is currently under development. New features, improvements, and interface updates are being added throughout the project.

Repository

"ATHAR – GitHub Repository" (https://github.com/ganaboarfa44-ops/ATHAR)
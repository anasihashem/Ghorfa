# Ghorfa: how to run
1. Install Node.js (LTS version) from nodejs.org.
2. Open a terminal in this folder and run:  npm install
3. Run:  npm start
4. Open http://localhost:3000  (do not open the HTML files by double-clicking)

## Test accounts (password for all: 12345678)
admin@ghorfa.test · owner@ghorfa.test · owner2@ghorfa.test · student@ghorfa.test

## How the code works (explain this to your instructor)
Page (HTML) -> js/api.js sends a request -> server.js checks it -> database.js reads/writes SQLite -> JSON comes back -> the page shows it.

| File | Job |
|---|---|
| server.js | All the routes (URLs). Example: GET /api/listings returns rooms |
| database.js | Creates the tables, test data and password hashing |
| js/api.js | Connects your existing pages to the server |
| pages/dashboard.html + js/dashboard.js | Student, owner and admin screens |

Reading one route: `app.post("/api/favorites/:id", only("student"), ...)` means "when a logged-in student
sends a POST to this URL, run this code". The `?` in SQL is filled in safely, which stops SQL injection.

Demo: log in as owner and add a room; log in as admin and approve it; log in as student, search, save it and chat.

## Not included
Automatic password emails (the admin resets passwords instead), email checks, notifications, HTTPS (needed only when hosted online),
and the exact look of the dashboard designs. Logins reset when the server restarts.

Test data lives only in database.js. To reset it, stop the server, delete ghorfa.db and start again.

# AI Interview Practice Tool - Full Stack Project

This is a proper backend-based BCA final-year project.

## Features

- Node.js + Express backend
- SQLite database
- Login and register system
- Admin account
- Server-side question bank
- Random question API
- Smart answer checking
- Saved progress in database
- Bookmarks
- Known questions
- Personal notes
- AI-style dark glass UI
- Timer and text-to-speech question reading
- Admin can add new interview questions

## Setup

1. Install Node.js from https://nodejs.org/
2. Open this folder in terminal
3. Run:

```bash
npm install
npm start
```

4. Open browser:

```text
http://localhost:3000
```

## Admin Login

Email:

```text
admin@example.com
```

Password:

```text
admin123
```

## Student Login

Create a new account from the Register tab.

## Project Explanation for Viva

My project is an AI-style Interview Question Practice Tool. It is a full-stack web application built using Node.js, Express, SQLite, HTML, CSS, and JavaScript. Students can register, login, select subjects, practice random interview questions, check answers, save notes, bookmark questions, and track their progress. Admin can add new questions to the database. The system stores all data on the backend database, so it is better than a simple localStorage project.

## Database Tables

- users
- questions
- progress

## Technologies

- Frontend: HTML, CSS, JavaScript
- Backend: Node.js, Express.js
- Database: SQLite
- Authentication: Express Session + bcrypt password hashing

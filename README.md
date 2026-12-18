# Gather — Dynamic Social Networking App

A mini social networking application inspired by modern community platforms. Built with **MySQL, Node.js, Express, HTML, CSS and JavaScript**.

## Features

- Account registration, sign in and sign out (passwords hashed with bcrypt).
- Personalised feed containing your posts and posts from people you follow.
- Publish posts and like/unlike them.
- Add and view comments.
- Search community members and follow/unfollow them.
- User profiles with post, follower and following counts.
- Notifications for likes, comments and new followers.
- Community engagement insights using a MySQL view.
- Responsive layout for desktop and mobile.

## Technologies

- MySQL 8.0
- Node.js + Express
- mysql2, express-session, bcryptjs, dotenv
- HTML, CSS and vanilla JavaScript

## Database schema

Core tables: `Users`, `Post`, `Follow`, `PostLike`.

Dynamic feature tables: `Comment`, `Notification`.

## Project structure

```text
social-networking-app-sql/
├── database/
│   ├── 01_create_database.sql
│   ├── 02_create_tables.sql
│   ├── 03_insert_sample_data.sql
│   ├── 04_core_queries.sql
│   ├── 05_view_and_bonus.sql
│   ├── 06_cascade_test.sql
│   └── 07_dynamic_features.sql
├── public/
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── .env.example
├── package.json
├── server.js
└── README.md
```

## Setup

### 1. Create the database

In MySQL Workbench, execute SQL files in order **01 to 07**. If files 01–06 have already been executed, execute only `07_dynamic_features.sql` to add the new profile, comments and notifications features.

### 2. Configure environment

In the project root, copy `.env.example` to `.env` and set your local MySQL details. Example for a local MySQL root account with no password:

```env
PORT=3000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=social_network_db
SESSION_SECRET=replace-this-with-a-long-random-secret
```

Never commit `.env` or share your database password.

### 3. Install and run

Use a terminal in the project root:

```bash
npm install
npm start
```

Open **http://localhost:3000**. The database health endpoint is **http://localhost:3000/api/health**.

### 4. Create your account

Use **Create account** on the sign-in screen. The sample accounts inserted by the SQL seed script do not have passwords; register a new account with your own username, email and password. Then use Explore to find and follow the sample community accounts.

## SQL concepts demonstrated

Primary and foreign keys, unique and check constraints, composite keys, joins, LEFT JOIN, aggregate functions, GROUP BY, HAVING, subqueries, NOT EXISTS, NOT IN, views, RANK() window function, cascading deletes, and relational design for comments and notifications.

## Notes

This is an educational local demo. It uses Express's in-memory session store, which is suitable for local coursework demonstrations but not production deployment. For a deployed application, use a persistent session store, HTTPS, rate limiting, stronger operational secrets and additional privacy/access-control review.

## Author

- **Harsha TC (1SI24AD064)**
- **Teja Raaj E (1SI24AD065)**
- **Dharmika V Tumakuru (1SI24AD066)**
- **Sushma D (1SI24AD067)**

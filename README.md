# Foodiecious

Foodiecious is a canteen pre-order management system with a Node/Express backend and a React frontend.

## Project folders

- [`be/`](./be) — Express, MongoDB/SQLite, authentication and order-management API
- [`fe/`](./fe) — React/Vite interface for students and admins

## Run locally

For local development, start MongoDB. Production can use SQLite by setting `DATABASE_TYPE=sqlite`.

### Backend

```bash
cd be
npm install
npm run seed-mock-data
npm start
```

The backend runs at `http://localhost:5000`.

### Frontend

```bash
cd fe
npm install
cp .env.example .env
npm run dev
```

The frontend runs at the Vite URL shown in the terminal, normally `http://localhost:5173`.

The backend API documentation, mock data and Postman collection are inside [`be/`](./be).

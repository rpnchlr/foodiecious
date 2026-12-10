# Foodiecious Backend

Foodiecious is a canteen pre-order management system built for a backend development practical. This folder contains the REST API only; a React frontend can consume these endpoints later.

## Stack

- Node.js and Express.js
- MongoDB with Mongoose for local development
- SQLite with better-sqlite3 for production
- JWT authentication
- bcrypt password hashing
- dotenv and cors

## Setup

1. Make sure Node.js and npm are installed. For local mode, make sure MongoDB is running.
2. Install dependencies:

   ```bash
   npm install
   ```

3. Copy `.env.example` to `.env` and set a real `JWT_SECRET`.
4. Start the API:

   ```bash
   npm run dev
   # or
   npm start
   ```

The default server URL is `http://localhost:5000`. The health check is available at `GET /api/health`.

The backend supports both databases through `DATABASE_TYPE`. Local development defaults to MongoDB. Set `DATABASE_TYPE=sqlite` in production to use the SQLite file configured by `SQLITE_DB_PATH`.

### Environment variables

| Variable | Description | Example |
| --- | --- | --- |
| `PORT` | Port for the API | `5000` |
| `DATABASE_TYPE` | `mongodb` locally or `sqlite` in production | `mongodb` |
| `MONGO_URI` | MongoDB connection string | `mongodb://127.0.0.1:27017/foodiecious` |
| `SQLITE_DB_PATH` | SQLite database file when using SQLite | `./data/foodiecious.db` |
| `JWT_SECRET` | Secret used to sign tokens | a long random value |
| `JWT_EXPIRES_IN` | Token lifetime | `7d` |
| `CLIENT_URL` | Allowed frontend origin | `http://localhost:5173` |

## User roles

The public registration endpoint always creates a `student`. The request body cannot select `admin`.

After registering a user, promote that account from the project directory when an admin account is needed:

```bash
npm run make-admin -- admin@example.com
```

The user must already exist. The user should log in again after promotion so the new token contains the admin role.

## API overview

Send JSON bodies with `Content-Type: application/json`. Protected endpoints use:

```text
Authorization: Bearer <token>
```

### Authentication

- `POST /api/auth/register` — body: `{ "name", "email", "password" }`; creates a student and returns a token.
- `POST /api/auth/login` — body: `{ "email", "password" }`; returns a token and user.
- `GET /api/auth/me` — returns the authenticated user.

### Foods

- `GET /api/foods` — public menu list.
- `GET /api/foods/:id` — public single food item.
- `POST /api/foods` — admin only. Body: `{ "name", "description", "price", "category", "image", "isAvailable" }`.
- `PUT /api/foods/:id` — admin only; accepts any fields to update.
- `DELETE /api/foods/:id` — admin only.

### Users

- `GET /api/users` — admin-only list of all users. Passwords are never returned.

### Orders

- `POST /api/orders` — student only. Body:

  ```json
  {
    "items": [
      { "food": "FOOD_ID", "quantity": 2 }
    ]
  }
  ```

  `foodId` can be used instead of `food`. The server reads the current food name and price from the active database, rejects unavailable items, and calculates `totalAmount` itself.

- `GET /api/orders/my` — student’s own orders.
- `GET /api/orders` — admin-only list of all orders.
- `GET /api/orders/:id` — owner or admin.
- `PATCH /api/orders/:id/status` — admin only. Body: `{ "status": "preparing" }`.
- `PATCH /api/orders/:id/cancel` — the order owner or an admin.

Allowed statuses are `pending`, `accepted`, `preparing`, `ready`, `completed` and `cancelled`.

## Error responses

Errors use JSON and include a `message`. Common status codes are:

- `400` invalid input, ID or order status
- `401` missing, invalid or expired token; invalid login credentials
- `403` authenticated user lacks permission
- `404` route, food item or order not found
- `409` duplicate email
- `503` database unavailable
- `500` unexpected server error (without internal details)

## Testing

`Foodiecious.postman_collection.json` contains requests for the health check, authentication, food CRUD and order flows. Import it into Postman and set `baseUrl` to `http://localhost:5000`.

The endpoint table is also available in [`api-endpoints.md`](./api-endpoints.md), and sample users, foods and orders are in [`mock-data.json`](./mock-data.json).

To apply the mock data to the database configured in `.env`, run:

```bash
npm run seed-mock-data
```

For a SQLite deployment on an ephemeral filesystem, set Render's start command to `npm run start:seed`. This seeds the demo records before every service start and then launches the API. It restores the sample data after a redeploy, but user-created data is not durable without persistent storage.

Suggested order for a full manual run:

1. Register a student and an admin candidate.
2. Run `npm run make-admin -- admin@example.com`, then log in again as the admin.
3. Create a food item as admin and save its ID as `foodId` in Postman.
4. Place an order as the student and save its ID as `orderId`.
5. Verify that the student cannot create/update/delete foods, list all orders, or view another student’s order.
6. Update the order status as admin and check the student’s own order list.

## Project structure

```text
config/       MongoDB/SQLite connection and schema setup
controllers/  Request and response logic
middleware/   Logger, auth, validation and error handling
models/       User, Food and Order schemas
routes/       REST endpoint definitions
scripts/      Small admin-account setup command
app.js        Express app and middleware registration
server.js     Database connection and server startup
```

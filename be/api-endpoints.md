# Foodiecious API Endpoints

Base URL:

```text
http://localhost:5000
```

| API endpoint | Input values | Req |
|---|---|---|
| `GET /api/health` | None | Public |
| `POST /api/auth/register` | `{ "name": "Rahul", "email": "rahul@example.com", "password": "password123" }` | Public |
| `POST /api/auth/login` | `{ "email": "rahul@example.com", "password": "password123" }` | Public |
| `GET /api/auth/me` | Header: `Authorization: Bearer <token>` | Login required |
| `GET /api/users` | None | Admin token required |
| `GET /api/foods` | None | Public |
| `GET /api/foods/:id` | Food ID in URL | Public |
| `POST /api/foods` | `{ "name": "Veg Sandwich", "description": "Fresh sandwich", "price": 60, "category": "Snacks", "image": "", "isAvailable": true }` | Admin token required |
| `PUT /api/foods/:id` | `{ "price": 65, "isAvailable": true }` | Admin token required |
| `DELETE /api/foods/:id` | Food ID in URL | Admin token required |
| `POST /api/orders` | `{ "items": [{ "food": "<food_id>", "quantity": 2 }] }` | Student token required |
| `GET /api/orders/my` | None | Student token required |
| `GET /api/orders` | None | Admin token required |
| `GET /api/orders/:id` | Order ID in URL | Order owner or admin |
| `PATCH /api/orders/:id/status` | `{ "status": "preparing" }` | Admin token required |
| `PATCH /api/orders/:id/cancel` | Order ID in URL | Order owner or admin |

## Authorization header

For protected endpoints, send:

```text
Authorization: Bearer YOUR_JWT_TOKEN
```

For `POST`, `PUT`, and `PATCH` requests, also send:

```text
Content-Type: application/json
```

## Allowed order statuses

```text
pending
accepted
preparing
ready
completed
cancelled
```

## Mock testing credentials

The complete mock data is available in [`mock-data.json`](./mock-data.json). The admin account must be created through registration first, then promoted with:

```bash
npm run make-admin -- admin@example.com
```

After promotion, log in again to receive an admin token.

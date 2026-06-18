# Kürzer 3000

A small URL shortener built with React, Express, and PostgreSQL.

## Docker setup

The Compose stack runs three independent containers:

- `frontend`: React through the Bun-powered Vite development server
- `backend`: the compiled Node.js and Express API
- `db`: PostgreSQL with a persistent named volume

Nginx is intentionally not used. This setup is intended for local development
and demonstration rather than production hosting.

### Start the stack

Docker and Docker Compose are the only prerequisites.

```bash
cp .env.example .env
docker compose up --build
```

Open:

- Frontend: <http://localhost:5173>
- Backend health: <http://localhost:3000/health>
- PostgreSQL: `localhost:5432`

The backend waits for PostgreSQL, applies pending SQL migrations, and then
starts Express. The frontend waits for the backend health check.

### Stop the stack

```bash
docker compose down
```

PostgreSQL data remains in the `postgres_data` volume. To remove all local
application data:

```bash
docker compose down --volumes
```

## Environment configuration

Copy `.env.example` to `.env` before changing defaults. If a frontend or
backend host port changes, update the related browser-facing URL as well:

- `BACKEND_PORT` and `PUBLIC_BASE_URL`
- `FRONTEND_PORT` and `FRONTEND_ORIGIN`
- `VITE_API_BASE_URL` must be reachable by the browser, so it uses
  `localhost`, not Docker's internal `backend` hostname

Only `DATABASE_URL` uses the Docker service hostname `db`; Compose constructs
it from the PostgreSQL settings.

## Run without Docker

Start PostgreSQL and create the databases referenced by the backend
environment file. Then run:

```bash
cd backend
cp .env.example .env
npm install
npm run dev
```

In another terminal:

```bash
cd frontend
cp .env.example .env
bun install
bun run dev
```

## Checks

```bash
cd backend
npm run lint
npm run typecheck
npm test
npm run build

cd ../frontend
bun run lint
bun run typecheck
bun run test
bun run build
```

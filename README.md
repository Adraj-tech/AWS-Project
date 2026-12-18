# StationSaathi

Every wedding guest picked up, even when the train runs late.

> Status: in development. Frontend and backend code are written and the backend
> logic is tested with 25 unit tests. Deployment to AWS is being set up.

## Problem
During wedding season, one family member has to get dozens of guests from the
station with a few cars. Fog delays trains, families join or cancel late, and
drivers can end up going for the same guests.

## Features
| Feature | Where | Status |
|---|---|---|
| Add cars and guests (elderly, wheelchair, train, arrival) | `cars`, `guests` handlers | Code written |
| Pickup plan: wheelchair and elderly first, families together | `core/solver.mjs`, `planner` | Code written, unit tested |
| One driver per pickup (no double claims) | `db/claims.mjs`, `claim` | Code written, unit tested |
| Connection status (safe, risk, missed) for guests with two trains | `core/planner.mjs` | Code written, unit tested |
| Alert only when the status changes, sent by email | `core/alert.mjs`, `delay` | Code written, unit tested |
| Re-plan without touching already claimed pickups | `planner` | Code written |

## Hard parts
1. **Patchy train updates:** a delay is added to the arrival time, and the time
   to change platforms is a minimum to maximum range (longer for elderly and
   wheelchair guests). A connection is `safe` only if even the worst case works.
2. **Seating under constraints:** hard rules (seats, wheelchair space, family
   together, keep-apart pairs) are never broken. Elderly guests get heater cars first.
3. **Accurate seats:** a DynamoDB transaction updates the pickup and the car's free
   seats together, with a version check, so two drivers cannot claim the same pickup.

## Limitations
- Train delays are entered by hosts and drivers. There is no live train API.
- Data in the demo is sample data.
- The API accepts a second train (`train2`, `departure2`), but the guest form does
  not have those fields yet.
- There is no login yet. Driver screens use a link with the car id.

## Architecture
| Part | AWS service |
|---|---|
| React frontend | Amplify Hosting |
| HTTP API | API Gateway |
| Planner, claims, delays | Lambda |
| Weddings, cars, guests, pickups | DynamoDB (single table) |
| Re-check old updates | EventBridge Scheduler |
| Email alerts | SNS |

## API
| Route | Purpose |
|---|---|
| `GET /health` | Health check |
| `GET /state?weddingId=` | Cars, guests and pickups |
| `POST /cars` | Add a car |
| `POST /guests` | Add guests |
| `POST /planner` | Build the pickup plan |
| `POST /claim` | Driver claims a pickup |
| `POST /delay` | Add delay minutes to a guest's train |

## Project structure
```
frontend/              React + Vite + TypeScript
backend/src/handlers/  Lambda functions
backend/src/core/      Solver, connection status, alerts
backend/src/db/        DynamoDB access and claim transaction
backend/tests/         Unit tests
template.yaml          AWS resources (SAM)
```

## Requirements
Node.js 24, Git, AWS CLI (2.32 or later), AWS SAM CLI, an AWS account.

## Run the frontend
```bash
cd frontend
npm install
npm run dev
```
With `VITE_API_URL` empty in `frontend/.env`, the app runs in demo mode and keeps
data in the browser only.

## Deploy the backend
```bash
aws login
sam build
sam deploy --parameter-overrides AlertEmail=you@example.com
```
Copy the `ApiUrl` output, confirm the SNS subscription email, then put the URL
into `frontend/.env` as `VITE_API_URL` (no trailing slash).

## Deploy the frontend
1. In Amplify, create an app from this GitHub repo, branch `main`.
2. Select monorepo and set the app root to `frontend`.
3. Add the environment variable `VITE_API_URL`.
4. Redeploy the backend with `AllowedOrigin=<Amplify URL>` added to the overrides.

## Test
```bash
cd backend
npm install
npm test
```

## Clean up
```bash
sam delete
```

## AI tools and credits
- Claude: planning, starter code, interface and documentation
- React, Vite, TypeScript, AWS SAM and the AWS SDK for JavaScript
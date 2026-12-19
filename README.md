# StationSaathi

Every wedding guest picked up, even when the train runs late.

**Live app:** 
https://aws-project-3hrr4j.amplify.app   <!-- replace with your Amplify URL -->

> Status: deployed on AWS (Amplify + API Gateway + Lambda + DynamoDB).
> Backend logic is covered by 25 unit tests.

## Problem
During wedding season, one family member has to get dozens of guests from the
station with a few cars. Fog delays trains, families join or cancel late, and
drivers can end up going for the same guests.

## Features
| Feature | Where |
|---|---|
| Add cars and guests (elderly, wheelchair, train, arrival) | `cars`, `guests` handlers |
| Pickup plan: wheelchair and elderly first, families together | `core/solver.mjs`, `planner` |
| One driver per pickup (no double claims) | `db/claims.mjs`, `claim` |
| Connection status (safe, risk, missed) for guests with two trains | `core/planner.mjs` |
| Alert only when the status changes, sent by email | `core/alert.mjs`, `delay` |
| Re-plan without touching already claimed pickups | `planner` |
| Multiple weddings, each with its own wedding ID | `weddings` handler |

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
- The API accepts a second train (`train2`, `departure2`), but the guest form does
  not have those fields yet.
- There is no login. Anyone who has the app URL and a wedding ID can see and edit
  that wedding. Driver screens use a link with the car id.
- Meant for a small, trusted group (one family), not for public use.

## Architecture
| Part | AWS service |
|---|---|
| React frontend | Amplify Hosting |
| HTTP API | API Gateway (HTTP API) |
| Planner, claims, delays | Lambda (Node.js 24) |
| Weddings, cars, guests, pickups | DynamoDB (single table, on-demand) |
| Re-check old updates (every 15 min) | EventBridge Scheduler |
| Email alerts | SNS |

## API
| Route | Purpose |
|---|---|
| `GET /health` | Health check |
| `GET /state?weddingId=` | Cars, guests and pickups |
| `GET /weddings` | List weddings |
| `DELETE /weddings` | Remove a wedding |
| `POST /cars`, `DELETE /cars` | Add / remove a car |
| `POST /guests`, `DELETE /guests` | Add / remove guests |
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
amplify.yml            Amplify build settings
```

## Requirements
Node.js 24, Git, AWS CLI (2.32 or later), AWS SAM CLI, an AWS account.

## Run locally (demo mode)
```bash
cd frontend
npm install
npm run dev
```
Open http://localhost:5173. With `VITE_API_URL` empty in `frontend/.env`, the app
runs in demo mode and keeps data in the browser only.

## Test
```bash
cd backend
npm install
npm test
```

## Deploy to AWS (works in any AWS account)

### 1. Set up credentials
Use an IAM user or SSO login for the account you want to deploy to.
```bash
aws configure          # access key, secret key, region (for example ap-south-1)
aws sts get-caller-identity   # confirms which account you are in
```
Never commit access keys. This repo ignores `.env`, `.aws/` and `samconfig.toml`.

### 2. Deploy the backend
```bash
sam build
sam deploy --guided --parameter-overrides AlertEmail=you@example.com
```
- Accept the defaults, and say yes to saving the settings to `samconfig.toml`.
- Copy the `ApiUrl` from the outputs. Every account and region gets a different URL.
- Open the confirmation email from AWS SNS and click **Confirm subscription**,
  otherwise delay alerts will not arrive.
- Check it works: open `<ApiUrl>/health` in a browser.

### 3. Deploy the frontend (Amplify)
1. AWS Console -> Amplify (same region as the backend) -> **Create new app** ->
   **Host web app** -> GitHub -> pick this repo and branch `main`.
2. Tick **My app is a monorepo** and set the app root to `frontend`.
3. Under environment variables add `VITE_API_URL` = the `ApiUrl` from step 2
   (no trailing slash).
4. Save and deploy (3 to 5 minutes). Copy the app URL, for example
   `https://main.xxxxxx.amplifyapp.com`.

No GitHub access? Run `npm run build` inside `frontend/` (with `VITE_API_URL` set),
then in Amplify choose **Deploy without Git** and upload the `dist` folder as a zip.

### 4. Allow the frontend to call the backend (CORS)
Redeploy the backend with the Amplify URL (no trailing slash, no path):
```bash
sam deploy --parameter-overrides AllowedOrigin="https://main.xxxxxx.amplifyapp.com" AlertEmail="you@example.com"
```
Always pass `AlertEmail` again, otherwise the email subscription is removed.

### 5. Test on a phone
- Open the Amplify URL. The header must not say "Demo mode".
- Add a car, then open the app on a laptop: the same data should show.
- Driver link format: `https://main.xxxxxx.amplifyapp.com/#driver/CAR_ID`

## Troubleshooting
| Problem | Fix |
|---|---|
| Header shows "Demo mode" on the live site | `VITE_API_URL` was missing at build time. Add it in Amplify and redeploy. |
| "Failed to fetch" / CORS error in the browser console | `AllowedOrigin` does not match the Amplify URL exactly. Redo step 4. |
| Amplify build fails on `nvm install 24` | Remove that line from `amplify.yml`, or set the build image's Node version to 24. |
| `sam deploy` says the runtime is not supported | Update SAM CLI, or check that the region supports `nodejs24.x`. |
| No alert emails | Confirm the SNS subscription email, and check the spam folder. |
| Wrong data / old API in the app | The URL in `VITE_API_URL` belongs to a different account. Use the new `ApiUrl`. |

## Clean up (stops all charges)
```bash
sam delete
```
Then delete the app in the Amplify console. If you used temporary access keys,
deactivate or delete them in IAM.

## AI tools and credits
- Claude: planning, starter code, interface and documentation
- React, Vite, TypeScript, AWS SAM and the AWS SDK for JavaScript
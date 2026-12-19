# StationSaathi

Every wedding guest picked up, even when the train runs late.

**Live app:** https://aws-project-3hrr4j.amplify.app   <!-- replace with your Amplify URL -->

> Status: deployed on AWS (Amplify + API Gateway + Lambda + DynamoDB + Cognito + Bedrock).
> Backend logic is covered by 41 unit tests.

## Problem
During wedding season, one family member has to get dozens of guests from the
station with a few cars. Fog delays trains, families join or cancel late, and
drivers can end up going for the same guests.

## Features
| Feature | Where |
|---|---|
| Host login (sign up, email code, sign in) | `frontend/src/api/auth.ts`, Cognito |
| Only the wedding's owner can change it (others get 403) | `db/owner.mjs` |
| Add cars and guests (elderly, wheelchair, train, arrival, second train) | `cars`, `guests` handlers |
| Pickup plan: wheelchair and elderly first, families together | `core/solver.mjs`, `planner` |
| One driver per pickup (no double claims) | `db/claims.mjs`, `claim` |
| Connection status (safe, risk, missed) for guests with two trains | `core/planner.mjs` |
| Alert only when the status changes, sent by email | `core/alert.mjs`, `delay` |
| Alert when a delay is older than 30 minutes and nobody updated it | `core/stale.mjs`, `stale` |
| AI helper: paste a WhatsApp message, get a guest draft | `core/aiparse.mjs`, `parse` |
| AI helper: paste a railway SMS, get train delays | `core/aiparse.mjs`, `parse` |
| Re-plan without touching already claimed pickups | `planner` |
| Multiple weddings per host, each with its own wedding ID | `weddings` handler |

## Hard parts
1. **Patchy train updates:** a delay is added to the arrival time, and the time
   to change platforms is a minimum to maximum range (longer for elderly and
   wheelchair guests). A connection is `safe` only if even the worst case works.
   A delay that nobody refreshed for 30 minutes triggers a "check again" email.
2. **Seating under constraints:** hard rules (seats, wheelchair space, family
   together, keep-apart pairs) are never broken. Elderly guests get heater cars first.
3. **Accurate seats:** a DynamoDB transaction updates the pickup and the car's free
   seats together, with a version check, so two drivers cannot claim the same pickup.
4. **AI that cannot break the plan:** the model only turns text into a draft.
   Its answer is treated as untrusted and re-checked in code (time format, 1 to 12
   people, delay 0 to 600 minutes). The host reviews every draft before it is saved.
   Seating, claims and connection status never use AI.

## Limitations
- Train delays are entered by hosts and drivers, or pasted from an SMS. There is no live train API.
- Host actions (cars, guests, plan, delete) need login. Driver screens use a link
  with the car id and need no login, so `/state`, `/claim` and `/delay` are open to
  anyone who has the wedding ID or the link.
- A wedding created before login existed is adopted by the first host who logs in and opens it.
- The AI helper needs a Bedrock model with access enabled in your region. Without
  it the rest of the app still works.
- The 15-minute stale check uses a table Scan. That is fine for a small table; a
  big deployment would index `delayAt`.
- Meant for a small, trusted group (one family), not for public use.

## Architecture
| Part | AWS service |
|---|---|
| React frontend | Amplify Hosting |
| HTTP API with request limit (burst 50, rate 25) | API Gateway (HTTP API) |
| Host login, JWT check on host routes | Cognito User Pool |
| Planner, claims, delays, AI parse | Lambda (Node.js 24) |
| Text to guest or delay draft | Amazon Bedrock (Converse API) |
| Weddings, cars, guests, pickups | DynamoDB (single table, on-demand, index `ByOwner`) |
| Re-check old delays (every 15 min) | EventBridge Scheduler |
| Email alerts | SNS |

## API
| Route | Login | Purpose |
|---|---|---|
| `GET /health` | no | Health check |
| `GET /state?weddingId=` | no | Cars, guests and pickups |
| `GET /weddings` | yes | This host's weddings |
| `DELETE /weddings` | yes (owner) | Remove a wedding |
| `POST /cars`, `DELETE /cars` | yes (owner) | Add / remove a car |
| `POST /guests`, `DELETE /guests` | yes (owner) | Add / remove guests |
| `POST /planner` | yes (owner) | Build the pickup plan |
| `POST /parse` | yes | AI draft from pasted text (`kind`: `guests` or `delay`) |
| `POST /claim` | no | Driver claims a pickup |
| `POST /delay` | no | Add delay minutes to a guest's train |

## Project structure
```
frontend/              React + Vite + TypeScript
backend/src/handlers/  Lambda functions
backend/src/core/      Solver, connection status, alerts, AI parsing, stale check
backend/src/db/        DynamoDB access, owner check, claim transaction
backend/tests/         Unit tests (41)
docs/JUDGE-QA.md       Questions a judge may ask, with answers
template.yaml          AWS resources (SAM)
amplify.yml            Amplify build settings
```

## Requirements
Node.js 24, Git, AWS CLI (2.32 or later), AWS SAM CLI, an AWS account.
For the AI helper: Amazon Bedrock model access in your region.

## Run locally (demo mode)
```bash
cd frontend
npm install
npm run dev
```
Open http://localhost:5173. With `VITE_API_URL` empty, the app runs in demo mode
and keeps data in the browser only (no login, no AI helper).

## Test
```bash
cd backend
npm install
npm test        # 41 tests should pass
cd ../frontend
npm install
npm run build   # must finish with no errors
```

## Deploy to AWS (works in any AWS account)

### 1. Set up credentials
```bash
aws configure                 # access key, secret key, region (for example ap-south-1)
aws sts get-caller-identity   # confirms which account you are in
```
Never commit access keys. This repo ignores `.env`, `.aws/` and `samconfig.toml`.

### 2. Turn on the AI model (optional)
Bedrock console -> Model access -> enable a text model in your region. Note its
model ID or inference profile ID. Leave `ModelId` empty to switch the AI helper off.

### 3. Deploy the backend
```bash
sam build
sam deploy --guided --parameter-overrides AlertEmail=you@example.com ModelId=YOUR_MODEL_ID
```
- Accept the defaults, and say yes to saving the settings to `samconfig.toml`.
- Copy these Outputs: `ApiUrl`, `UserPoolClientId`, `CognitoRegion`.
- Open the confirmation email from AWS SNS and click **Confirm subscription**,
  otherwise delay alerts will not arrive.
- Check it works: open `<ApiUrl>/health` in a browser.

### 4. Deploy the frontend (Amplify)
1. AWS Console -> Amplify (same region as the backend) -> **Create new app** ->
   **Host web app** -> GitHub -> pick this repo and branch `main`.
2. Tick **My app is a monorepo** and set the app root to `frontend`.
3. Under environment variables add:
   - `VITE_API_URL` = `ApiUrl` (no trailing slash)
   - `VITE_COGNITO_CLIENT_ID` = `UserPoolClientId`
   - `VITE_COGNITO_REGION` = `CognitoRegion`
4. Save and deploy (3 to 5 minutes). Copy the app URL, for example
   `https://main.xxxxxx.amplifyapp.com`.

Do `git push` only after the backend is deployed. A new frontend talking to the
old backend will fail.

### 5. Allow the frontend to call the backend (CORS)
Redeploy the backend with the Amplify URL (no trailing slash, no path):
```bash
sam deploy --parameter-overrides AllowedOrigin="https://main.xxxxxx.amplifyapp.com" AlertEmail="you@example.com" ModelId="YOUR_MODEL_ID"
```
Always pass `AlertEmail` and `ModelId` again, otherwise the email subscription is
removed and the AI helper turns off.

### 6. Test on a phone
- Open the Amplify URL. The header must not say "Demo mode".
- Sign up, enter the email code, sign in.
- Add a car, then open the app on a laptop: the same data should show.
- Driver link format: `https://main.xxxxxx.amplifyapp.com/#driver/CAR_ID`

## Troubleshooting
| Problem | Fix |
|---|---|
| Header shows "Demo mode" on the live site | `VITE_API_URL` was missing at build time. Add it in Amplify and redeploy. |
| Login screen never appears | `VITE_COGNITO_CLIENT_ID` or `VITE_COGNITO_REGION` is missing. Add both and redeploy. |
| 401 on host actions | Sign in again. The login token may have expired. |
| 403 "belongs to another host" | That wedding ID was created by a different login. Use a new wedding ID. |
| AI helper says 503 | `ModelId` is empty. Redeploy with `ModelId=...`. |
| AI helper says 502 | Bedrock model access is not enabled in this region, or the model ID is wrong. |
| "Failed to fetch" / CORS error in the browser console | `AllowedOrigin` does not match the Amplify URL exactly. Redo step 5. |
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
- Amazon Bedrock: reads pasted messages into drafts at run time
- React, Vite, TypeScript, AWS SAM and the AWS SDK for JavaScript
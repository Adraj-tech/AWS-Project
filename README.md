# StationSaathi

Every wedding guest picked up, even when the train runs late.

> Status: in development. Only the project skeleton and `/health` API work so far.

## Problem
During wedding season, one family member has to get dozens of guests from the
station with a few cars. Fog delays trains, families join or cancel late, and
drivers can end up going for the same guests.

## What it will do
- [ ] Add cars, drivers, guests and train legs
- [ ] Build a pickup plan (wheelchair and elderly guests first, families together)
- [ ] Keep certain guests in separate cars
- [ ] Let exactly one driver claim each pickup
- [ ] Re-plan with minimal changes when a guest joins, cancels or changes station
- [ ] Mark connections as safe, at risk or missed when a train is late
- [ ] Email the host when that status changes

## Hard parts
1. **Patchy train updates:** old updates are treated as a delay range, and
   platform change time is a minimum to maximum range.
2. **Seating under constraints:** hard rules are never broken, soft preferences
   are scored, and moving an assigned guest is penalised.
3. **Accurate seats:** DynamoDB transactions and version checks stop double claims.

Train delays are entered by hosts and drivers. There is no live train API.

## Architecture
| Part | AWS service |
|---|---|
| React frontend | Amplify Hosting |
| REST endpoints | API Gateway (HTTP API) |
| Planner, claims, delays | Lambda |
| Weddings, cars, guests, pickups | DynamoDB |
| Re-check old updates | EventBridge Scheduler |
| Host alerts | SNS |

## Project structure
```
frontend/              React + Vite + TypeScript
backend/src/handlers/  Lambda functions
backend/src/core/      Planner and alert logic
backend/src/db/        DynamoDB access
backend/tests/         Tests
template.yaml          AWS resources (SAM)
seed.json              Sample data
```

## Requirements
Node.js 24, Git, AWS CLI, AWS SAM CLI, an AWS account.

## Setup
```bash
git clone https://github.com/Adraj-tech/AWS-Project.git
cd AWS-Project
aws configure          # region: ap-south-1
```

## Deploy the backend
```bash
sam build
sam deploy --parameter-overrides AlertEmail=you@example.com
```
Copy the `ApiUrl` output and confirm the SNS subscription email.

## Run the frontend
```bash
cd frontend
cp .env.example .env   # paste ApiUrl into VITE_API_URL
npm install
npm run dev
```
The page should show `API: connected`.

## Deploy the frontend
1. In Amplify, create an app from this GitHub repo, branch `main`.
2. Select monorepo and set the app root to `frontend`.
3. Add the environment variable `VITE_API_URL`.
4. Redeploy the backend, adding `AllowedOrigin=<Amplify URL>` to the overrides.

## Test
```bash
cd backend
npm test
```

## Clean up
```bash
sam delete
```

## AI tools and credits
- Claude: project planning, starter code and documentation
- React, Vite, TypeScript and AWS SAM
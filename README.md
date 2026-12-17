# Lene Kaun Jayega?
Wedding guest pickup planner. Status: prototype, features not built yet.

## Need
Node.js 24, Git, AWS CLI, AWS SAM CLI. Run `aws configure` once.

## Deploy backend
    sam build
    sam deploy --parameter-overrides AlertEmail=you@example.com
Copy the `ApiUrl` output. Confirm the SNS email you receive.

## Run frontend
    cd frontend
    cp .env.example .env      # if .env is missing; paste ApiUrl
    npm install
    npm run dev

## Deploy frontend (Amplify console)
1. New app > GitHub > this repo > branch main.
2. Mark it as a monorepo, app root `frontend`.
3. Add environment variable `VITE_API_URL` = ApiUrl, then deploy.
4. Redeploy backend with `AllowedOrigin=<Amplify URL>` added to the overrides.

## Test
    cd backend && npm test

## Remove everything
    sam delete

## Credits
AI tools used: Claude

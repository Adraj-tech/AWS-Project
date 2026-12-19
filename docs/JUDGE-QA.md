# Judge Q&A

Short answers to questions a judge is likely to ask. Every answer matches the code in this repo.

## The idea

**What problem does it solve?**
One family member has to move many wedding guests from the station with a few
cars. Trains are late in fog, and drivers may go for the same guest. StationSaathi
gives one live plan, shows who is late, and stops double pickups.

**Who is it for?**
A host (the family organiser) and the drivers. Hosts log in. Drivers open a link
for their car and need no account.

## AI

**Where is AI used, and where is it not?**
AI only turns messy text into a draft: a WhatsApp message into guests, a railway
SMS into train delays. Seating, claims, connection status and alerts are plain
rules in code. We did this on purpose so the plan is predictable and testable.

**Can the AI put wrong data in the plan?**
It cannot save anything by itself. The host sees an editable draft and presses Add.
The model's answer is also re-checked in code (`core/aiparse.mjs`): arrival must be
`HH:MM`, people 1 to 12, delay 0 to 600 minutes, train number digits only, at most
50 guests and 20 delays. Extra fields the model invents are dropped.

**What about prompt injection in a pasted message?**
The prompt tells the model the message is data. Even if it is fooled, the output
goes through the same strict checks, and a person approves the draft. The model has
no tools and cannot call other routes.

**What if the AI is down or not set up?**
The route returns 503 (no model set) or 502 (Bedrock error) with a plain message,
and the host adds details by hand. Nothing else depends on AI.

**Why Bedrock?**
It stays inside the same AWS account and IAM, with no extra API key to store.
`temperature` is 0 so the same text gives the same draft.

## Rules and logic

**How is the pickup plan made?**
`core/solver.mjs` sorts guests by priority (wheelchair, then elderly), then gives
each group one car that fits. Hard rules are never broken: seats, wheelchair space,
family together, keep-apart pairs. Elderly guests prefer heater cars. If nothing
fits, the guest is listed as unassigned with a reason.

**How do you decide a connection is safe?**
`core/planner.mjs`: delay is added to the first train's arrival. Changing platforms
takes a range of minutes (longer for elderly and wheelchair guests).
- `safe`: even the worst case fits before the next train leaves.
- `risk`: only the best case fits.
- `missed`: even the best case does not fit.

**How do you avoid alert spam?**
An email goes out only when a guest's status changes (`core/alert.mjs`), not on
every delay entry.

**What if a delay is entered and then forgotten?**
`core/stale.mjs`: a delay older than 30 minutes that nobody refreshed is flagged.
A Lambda runs every 15 minutes, sends one email, and marks the leg so it does not
repeat. Adding a new delay clears the mark.

**How do you stop two drivers claiming the same pickup?**
`db/claims.mjs` uses a DynamoDB transaction. It updates the pickup and the car's
free seats together and checks a version number. If someone else claimed first,
the second request fails with a conflict instead of double booking.

**What happens to claimed pickups when the plan is rebuilt?**
They are left alone. Only open pickups are deleted and planned again.

## Security

**Who can change a wedding?**
Only its owner. Host routes use a Cognito JWT authorizer, and `db/owner.mjs` then
checks the wedding's `ownerSub` against the logged-in user. Another host gets 403,
no login gets 401. Passwords are handled only by Cognito.

**What about weddings made before login existed?**
The first host who logs in and opens such a wedding becomes its owner (one
conditional write, so two people cannot both win).

**What is still open?**
`GET /state`, `POST /claim` and `POST /delay` need no login, so drivers can work
from a link. Anyone with the wedding ID can read it. This suits one trusted family
and is listed under Limitations.

**How do you control cost and abuse?**
API Gateway throttles every route (burst 50, rate 25 per second), AI input is cut
at 3000 characters, and DynamoDB is on-demand, so an idle app costs almost nothing.

**Are secrets in the repo?**
No. The three `VITE_` values are public by design (client ID and region). AWS keys
and `samconfig.toml` are git-ignored.

## Architecture

**Why serverless?**
Wedding traffic is tiny and spiky. Lambda, DynamoDB on-demand and Amplify cost
almost nothing when idle and need no servers to patch.

**Why one DynamoDB table?**
All data belongs to one wedding, so it shares a partition key (`WEDDING#id`) and
one Query reads everything. The index `ByOwner` lists a host's weddings without a Scan.

**What is the weak point at scale?**
The stale check scans the table every 15 minutes. For a large deployment, index
`delayAt`. The wedding list reads each wedding separately, which is fine for a
handful per host.

## Testing

**How is it tested?**
41 unit tests (`npm test` in `backend`) cover the solver, connection status,
alerts, claims, AI output checking, the owner check and stale detection. The AI
and DynamoDB are replaced with fakes in tests, so they run offline.

**What is not tested automatically?**
The React screens and the real Bedrock and Cognito calls. These were checked by hand
on the deployed app.

## Honest limits

- No live railway API. Delays come from people or from a pasted SMS.
- The AI helper depends on Bedrock model access in your region.
- Built for one family, not for public use.
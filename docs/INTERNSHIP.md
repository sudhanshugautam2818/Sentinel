# Internship project talking points

## Project summary

Sentinel is a full-stack, non-ML operations tracker for unit personnel, duty rosters, leave requests, and equipment. The UI is a React/Vite app; an Express JSON API applies the access rules and stores records in SQLite.

## What to explain

- **Clear role boundaries:** commanders, JCOs, and soldiers receive distinct permissions, with ownership checks for soldier data and elevated approval/audit access for commanders.
- **Operational workflows:** duty assignments check person/date/shift conflicts; leave requests move through a commander decision; equipment issue/return tracks availability and prevents double issue.
- **Accountability:** mutating requests record actor, action, entity, and time in an append-only audit log.
- **Practical architecture:** a small Node API and SQLite database support the domain, while the static React client can deploy independently to Cloudflare Pages.
- **Security fundamentals:** JWT bearer authentication, server-side RBAC, bcrypt password hashing, secret management, and fictional-only seed data.
- **Quality and delivery:** Node's built-in test runner, an API smoke script, and separate web/API deployment steps give repeatable checks without conflating frontend hosting with backend persistence.

## Demo sequence

1. Sign in as a soldier and show personal data and leave request visibility.
2. Sign in as a JCO and show roster/equipment management, including a duty conflict or already-issued item check.
3. Sign in as a commander and show leave decisions, dashboard counts, and audit history.
4. Explain that the UI improves navigation, but API authorization is the security boundary.

Use the documented sample accounts only in a disposable local environment. Describe only functionality verified in the current checkout or deployment.

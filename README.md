
# 🛡️ Sentinel – Unit Management System

A full-stack web application designed to streamline personnel management, duty scheduling, leave management, and equipment tracking through a centralized dashboard.

## 📌 Project Overview

Sentinel simplifies unit administration by providing a digital platform for managing personnel, duty assignments, leave requests, and equipment records.

The system supports three user roles: Commander, JCO, and Soldier, with role-based permissions.

## ✨ Key Features

- Unit management dashboard
- Weekly duty roster and shift scheduling
- Leave request management
- Equipment tracking
- Role-Based Access Control (RBAC)
- JWT-based authentication
- Password hashing using bcrypt
- Audit logging
- REST API integration
- SQLite database management

## 📸 Screenshots

These authentic screenshots show Sentinel’s redesigned Royal Blue & Tangerine interface. All displayed personnel names, service details, roster assignments, leave data, equipment identifiers, and audit events—including the commander profile—are fictional demo data created for this portfolio project, not live operational records. The login fields are blank.

<table>
  <tr>
    <td width="50%"><strong>Login</strong><br><img src="docs/screenshots/01-login.png" alt="Sentinel login page with empty credential fields" width="100%"></td>
    <td width="50%"><strong>Commander dashboard</strong><br><img src="docs/screenshots/02-commander-dashboard.png" alt="Fictional demo commander dashboard with empty duty and leave panels and 12 available equipment items" width="100%"></td>
  </tr>
  <tr>
    <td width="50%"><strong>Duty roster</strong><br><img src="docs/screenshots/03-duty-roster.png" alt="Weekly roster with a fictional demo guard assignment" width="100%"></td>
    <td width="50%"><strong>Leave management</strong><br><img src="docs/screenshots/04-leave-management.png" alt="Fictional demo leave management page with no requests recorded" width="100%"></td>
  </tr>
  <tr>
    <td width="50%"><strong>Equipment management</strong><br><img src="docs/screenshots/05-equipment-management.png" alt="Fictional demo equipment inventory with 12 available items" width="100%"></td>
    <td width="50%"><strong>Audit log</strong><br><img src="docs/screenshots/06-audit-log.png" alt="Audit log showing one fictional demo duty event" width="100%"></td>
  </tr>
</table>

## 🛠️ Technology Stack

| Category | Technologies |
|----------|-------------|
| Frontend | React.js, Vite, HTML, CSS, JavaScript |
| Backend | Node.js, Express.js |
| Database | SQLite |
| Authentication | JWT |
| Password Security | bcryptjs |
| API | REST API |
| Version Control | Git, GitHub |
| Development Tool | VS Code |

## 🏗️ System Architecture

```mermaid
flowchart LR
    A[Commander] --> D[React + Vite]
    B[JCO] --> D
    C[Soldier] --> D
    D -->|REST API / JWT| E[Node.js + Express]
    E --> F[(SQLite Database)]
```

## 👥 User Roles

| Role | Responsibilities |
|------|------------------|
| Commander | Leave decisions and audit log access |
| JCO | Duty roster and equipment management |
| Soldier | Access to personal records |

## 📂 Project Structure

```text
Sentinel/
├── docs/
├── scripts/
├── server/
├── web/
├── .gitignore
├── package.json
├── README.md
└── wrangler.toml
```

## 🚀 Installation and Setup

### Prerequisites

- Node.js 22 or newer
- npm
- Git

### Install Dependencies

```bash
cd server
npm install
cd ../web
npm install
cd ..
```

### Configure the API

Copy `.env.example` to `server/.env` and set `JWT_SECRET` to a unique random value of at least 32 characters. The API scripts load that file with Node's built-in env-file support. Keep the file private; `.env*` files are ignored by Git. Production secrets belong in the API host's secret manager, not in Vite variables or committed files. Node 22.12+ and Node 24 are supported.

### Initialize Demo Database

```bash
npm run seed
```

### Start the Application

```bash
npm run dev
```

### Local URLs

- Frontend: http://localhost:5180
- Backend: http://localhost:4100

## 🔐 Demo Accounts

| Role | Service Number |
|------|----------------|
| Commander | 1001 |
| JCO | 2001 |
| Soldier | 3001–3008 |

Demo password: `pass1234`

These credentials and all seed records are fictional and strictly for disposable local development databases. The seed command refuses to run with `NODE_ENV=production`. Do not use these credentials in a deployed environment.

Production also rejects the legacy `pass1234` password. To create the first commander on a blank, explicitly configured production database, use the one-time interactive command `npm run provision:admin -- <fictional-service-number> "<fictional-name>"`; the password is entered twice without terminal echo. For the isolated Render portfolio demo, use the explicit `APP_MODE=portfolio-demo` seed flow documented in [Render deployment](docs/RENDER.md), with its own database and `DEMO_PASSWORD`.

For a deployed frontend, set `VITE_API_ORIGIN` at build time to the API's HTTPS origin. That value is public. Configure `CORS_ORIGINS` on the API to the exact frontend origins.

## 🧪 Testing

Run the backend test suite and frontend production build:

```bash
npm test
npm run build --prefix web
```

Run API smoke tests after starting the API:

```bash
npm run smoke
```

Required smoke-test credentials and optional API origin:

- SMOKE_SERVICE_NO
- SMOKE_PASSWORD
- API_ORIGIN

## 🔒 Security Guidelines

- Enforce role-based permissions on the server.
- Use Bearer JWT authentication.
- Store passwords as salted bcrypt hashes.
- Keep JWT signing secrets outside source control.
- Use HTTPS for deployed traffic.
- Maintain append-only audit logs.
- Restrict audit log access to commanders.
- Protect database files and sensitive information.
- Use fictional personnel records only.
- Never reuse local demo credentials in production.
- Use an independent `JWT_SECRET` (at least 32 characters) and explicit `CORS_ORIGINS` in production.
- Set a non-seed commander password before accepting public traffic; provision accounts through a trusted administrative process.
- Treat this SQLite prototype as a single-instance deployment. Use durable storage and backups; a managed database is preferable for multi-instance hosting.

## 📚 Documentation

- [API and Role Contract](docs/CONTRACT.md)
- [Deployment Instructions](docs/DEPLOY.md)
- [Render Setup and SQLite Limitations](docs/RENDER.md)
- [Internship Project Notes](docs/INTERNSHIP.md)

## 🔮 Future Improvements

- Advanced reporting and analytics
- Email and notification integration
- Mobile-friendly enhancements
- Exportable reports
- Production deployment

## 🤝 Contributors and Credits

Original contributors are credited in the Git commit history.

## 📄 Project Purpose

An educational full-stack project demonstrating personnel administration, database management, authentication, API development, and role-based access control.

This project is intended for educational and demonstration purposes using fictional data.

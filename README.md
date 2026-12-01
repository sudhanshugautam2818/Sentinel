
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

These credentials are strictly for disposable local development databases.

## 🧪 Testing

Run the backend test suite:

```bash
npm test
```

Run API smoke tests after starting the API:

```bash
npm run smoke
```

Optional smoke-test configuration:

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

## 📚 Documentation

- [API and Role Contract](docs/CONTRACT.md)
- [Deployment Instructions](docs/DEPLOY.md)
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

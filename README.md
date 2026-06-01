# WhatsApp Follow-up Automation Platform

Production-ready platform for uploading customer follow-up records (Excel/CSV), sending WhatsApp template messages via Meta WhatsApp Business Cloud API, tracking delivery status via webhooks, and managing dashboards and reports.

## Tech Stack

| Layer | Technologies |
|-------|-------------|
| Backend | Python 3.12, FastAPI, SQLAlchemy Async, Alembic, APScheduler |
| Frontend | React 18, Vite, TypeScript, Material UI |
| Database | PostgreSQL 16, AsyncPG |
| Deployment | Docker, Docker Compose, Nginx |

## Features

- **Authentication & RBAC** — Admin, Manager, Executive roles
- **Customer Upload** — Excel/CSV validation with row-level error reporting
- **Customer Management** — CRUD with soft delete
- **WhatsApp Integration** — Meta Cloud API template messages
- **Automated Scheduler** — APScheduler sends due follow-ups every N minutes
- **Webhook Processing** — Status updates (sent/delivered/read) and inbound replies
- **Conversation History** — Per-customer message thread
- **Dashboard & Analytics** — KPIs and 7-day message chart
- **Reports** — Excel, CSV, PDF export
- **Notifications** — In-app notification center
- **Settings & Audit** — App settings and audit log (admin)

## Project Structure

```
├── backend/
│   ├── app/
│   │   ├── api/v1/          # REST endpoints
│   │   ├── core/            # Security, deps, logging
│   │   ├── models/          # SQLAlchemy models
│   │   ├── schemas/         # Pydantic schemas
│   │   ├── services/        # Business logic
│   │   └── scheduler/       # APScheduler jobs
│   ├── alembic/             # Migrations
│   ├── tests/
│   └── scripts/seed_admin.py
├── frontend/
│   └── src/                 # React pages & components
├── nginx/
├── docker-compose.yml
└── samples/customers_sample.csv
```

## Quick Start (Docker)

1. **Configure environment**

```bash
cp backend/.env.example backend/.env
# Edit backend/.env with your Meta WhatsApp credentials
```

2. **Start all services**

```bash
docker compose up --build
```

3. **Access the app**

| Service | URL |
|---------|-----|
| App (via Nginx) | http://localhost |
| API Docs | http://localhost:8000/api/docs |
| Frontend only | http://localhost:3000 |

4. **Default admin login**

- Email: `admin@healthaxis.com`
- Password: `Admin@123456`

Change this password immediately in production.

## Local Development

### Backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env

# Start PostgreSQL (or use Docker for db only)
docker compose up db -d

alembic upgrade head
python -m scripts.seed_admin
uvicorn app.main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173

### Tests

```bash
cd backend
pytest -v
```

## Meta WhatsApp Setup

1. Create a [Meta Developer](https://developers.facebook.com/) app with WhatsApp product.
2. Add a phone number and create message templates (e.g. `follow_up_reminder`).
3. Set webhook URL: `https://your-domain.com/api/v1/webhooks/whatsapp`
4. Verify token must match `WHATSAPP_VERIFY_TOKEN` in `.env`.
5. Subscribe to: `messages`, `message_template_status_update`.

### Environment Variables

```env
WHATSAPP_PHONE_NUMBER_ID=your_phone_number_id
WHATSAPP_ACCESS_TOKEN=your_permanent_token
WHATSAPP_VERIFY_TOKEN=your_custom_verify_token
WHATSAPP_BUSINESS_ACCOUNT_ID=your_business_account_id
```

## Upload Format

Required columns: `name`, `phone`  
Optional: `email`, `policy_number`, `follow_up_date`, `template_name`, `notes`

See `samples/customers_sample.csv`.

## API Overview

| Endpoint | Description |
|----------|-------------|
| `POST /api/v1/auth/login` | Login |
| `GET /api/v1/auth/me` | Current user |
| `GET/POST /api/v1/customers` | List/create customers |
| `POST /api/v1/customers/upload` | Bulk upload |
| `GET /api/v1/dashboard/stats` | Dashboard KPIs |
| `GET /api/v1/reports/customers/{excel\|csv\|pdf}` | Export reports |
| `GET/POST /api/v1/webhooks/whatsapp` | Meta webhook |
| `GET /api/v1/notifications` | Notifications |
| `GET /api/v1/audit` | Audit logs (admin) |

Full API documentation: `/api/docs`

## Scheduler

The APScheduler job runs every `FOLLOWUP_INTERVAL_MINUTES` (default: 5) and processes customers where:

- `status = pending`
- `follow_up_date <= today`
- Not soft-deleted

Batch size is controlled by `FOLLOWUP_BATCH_SIZE`.

## Security Notes

- Change `SECRET_KEY` and default admin password in production
- Use HTTPS behind Nginx with TLS certificates
- Restrict webhook endpoint to Meta IP ranges in production
- Store tokens in secrets manager, not in git

## License

Proprietary — Healthaxis

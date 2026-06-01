from fastapi import APIRouter

from app.api.v1 import audit, auth, conversations, customers, dashboard, notifications, reports, settings, webhooks

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(customers.router)
api_router.include_router(webhooks.router)
api_router.include_router(dashboard.router)
api_router.include_router(reports.router)
api_router.include_router(notifications.router)
api_router.include_router(conversations.router)
api_router.include_router(settings.router)
api_router.include_router(audit.router)

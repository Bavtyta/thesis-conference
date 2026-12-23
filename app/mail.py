import os
import smtplib
import ssl
from datetime import datetime, timezone
from email.message import EmailMessage

from sqlalchemy.orm import Session

from app.models import Notification


def deliver(db: Session, notification: Notification) -> None:
    """Deliver a persisted notification and record the result."""
    try:
        message = EmailMessage()
        message["From"] = os.getenv("SMTP_FROM", "conference@example.org")
        message["To"] = notification.recipient_email
        message["Subject"] = notification.subject
        message.set_content(notification.message)
        security = os.getenv("SMTP_SECURITY", "none").lower()
        if security not in {"none", "starttls", "ssl"}:
            raise ValueError("Недопустимый режим SMTP_SECURITY")
        context = ssl.create_default_context() if security != "none" else None
        client = smtplib.SMTP_SSL if security == "ssl" else smtplib.SMTP
        options = {"context": context} if security == "ssl" else {}
        with client(
            os.getenv("SMTP_HOST", "localhost"),
            int(os.getenv("SMTP_PORT", "1025")),
            timeout=10,
            **options,
        ) as smtp:
            if security == "starttls":
                smtp.starttls(context=context)
            if username := os.getenv("SMTP_USER"):
                smtp.login(username, os.getenv("SMTP_PASSWORD", ""))
            smtp.send_message(message)
    except (OSError, smtplib.SMTPException, ValueError) as exc:
        notification.delivery_status = "failed"
        notification.error_message = str(exc)
    else:
        notification.delivery_status = "sent"
        notification.sent_at = datetime.now(timezone.utc)
        notification.error_message = None
    db.commit()


def notify_author(db: Session, user_id: int, email: str, subject: str, message: str):
    notification = Notification(
        user_id=user_id, recipient_email=email, subject=subject, message=message,
        delivery_status="pending",
    )
    db.add(notification)
    db.commit()
    deliver(db, notification)

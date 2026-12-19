import os
import smtplib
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
        with smtplib.SMTP(
            os.getenv("SMTP_HOST", "localhost"),
            int(os.getenv("SMTP_PORT", "1025")),
            timeout=10,
        ) as smtp:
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

import unittest
from types import SimpleNamespace
from unittest.mock import Mock, patch

from fastapi import HTTPException

from app.mail import deliver
from app.submission_workflow import transition


class WorkflowTests(unittest.TestCase):
    def test_revision_can_be_resubmitted(self):
        db = Mock()
        abstract = SimpleNamespace(id=1, status="revision", submitted_at="original")
        transition(db, abstract, "submitted", 2, "Уточнена методика")
        self.assertEqual(abstract.status, "submitted")
        self.assertEqual(abstract.submitted_at, "original")
        db.add.assert_called_once()

    def test_final_state_cannot_be_changed(self):
        abstract = SimpleNamespace(id=1, status="accepted")
        with self.assertRaises(HTTPException) as error:
            transition(Mock(), abstract, "revision", 2)
        self.assertEqual(error.exception.status_code, 409)
        self.assertEqual(abstract.status, "accepted")

    @patch("app.mail.smtplib.SMTP")
    def test_delivery_failure_is_recorded(self, smtp):
        smtp.side_effect = OSError("SMTP unavailable")
        notification = SimpleNamespace(
            recipient_email="author@example.org", subject="Решение", message="Принято",
            delivery_status="pending", error_message=None, sent_at=None,
        )
        db = Mock()
        deliver(db, notification)
        self.assertEqual(notification.delivery_status, "failed")
        self.assertIn("SMTP unavailable", notification.error_message)
        db.commit.assert_called_once()

    @patch("app.mail.smtplib.SMTP")
    def test_delivery_success_is_recorded(self, smtp):
        notification = SimpleNamespace(
            recipient_email="author@example.org", subject="Решение", message="Принято",
            delivery_status="pending", error_message=None, sent_at=None,
        )
        deliver(Mock(), notification)
        self.assertEqual(notification.delivery_status, "sent")
        self.assertIsNotNone(notification.sent_at)


if __name__ == "__main__":
    unittest.main()

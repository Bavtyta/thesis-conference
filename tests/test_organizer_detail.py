import unittest
from datetime import datetime, timezone
from types import SimpleNamespace
from unittest.mock import Mock

from app.routers.decisions import detail


class OrganizerDetailTests(unittest.TestCase):
    def test_explicit_contact_and_account_email_fallback(self):
        now = datetime.now(timezone.utc)
        db = Mock()
        db.scalars.return_value.all.return_value = []
        abstract = SimpleNamespace(
            id=1, uploader_id=2, section_id=None, section=None,
            title="Тезисы", status="submitted", created_at=now,
            updated_at=now, submitted_at=now, versions=[],
            uploader=SimpleNamespace(full_name="Автор", email="owner@example.org"),
        )
        for contact, expected in [
            ("contact@example.org", "contact@example.org"),
            (None, "owner@example.org"),
        ]:
            with self.subTest(contact=contact):
                abstract.contact_email = contact
                self.assertEqual(detail(db, abstract).contact_email, expected)

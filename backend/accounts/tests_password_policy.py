from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.test import SimpleTestCase

from .password_policy import PasswordPolicyValidator


class PasswordPolicyTests(SimpleTestCase):
    def test_reports_each_missing_requirement(self):
        user = User(username='Seabird', email='old-box@example.invalid')
        examples = {
            'short-A1!': 'password_length',
            'A1!' + 'x' * 126: 'password_length',
            'maple-lane-97!': 'password_case',
            'MAPLE-LANE-97!': 'password_case',
            'Maple-Lantern!': 'password_digit',
            'MapleLantern97': 'password_symbol',
            'MapleLantern97！': 'password_symbol',
            'MapleLantern９!': 'password_digit',
            'SeAbIrD-Tree-97!': 'password_contains_identifier',
            'OLD-BOX-Tree-97!': 'password_contains_identifier',
        }
        for password, error_code in examples.items():
            with self.subTest(rule=error_code):
                with self.assertRaises(ValidationError) as raised:
                    validate_password(password, user=user)
                self.assertIn(error_code, [error.code for error in raised.exception.error_list])

    def test_accepts_boundary_lengths_and_short_identifiers(self):
        user = User(username='Ana', email='ana@example.invalid')
        validator = PasswordPolicyValidator()
        validator.validate('Ana-Birch3!x', user=user)
        validator.validate('A1!' + 'x' * 125, user=user)

    def test_common_password_blocklist_remains_active(self):
        with self.assertRaises(ValidationError) as raised:
            validate_password('password123')
        self.assertIn('password_too_common', [error.code for error in raised.exception.error_list])

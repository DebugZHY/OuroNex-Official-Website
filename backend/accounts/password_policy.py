"""Password creation rules shared by all Django account entry points."""

import re
import string

from django.core.exceptions import ValidationError

MIN_LENGTH = 12
MAX_LENGTH = 128
LOWERCASE = re.compile(r'[a-z]')
UPPERCASE = re.compile(r'[A-Z]')
DIGIT = re.compile(r'[0-9]')
SYMBOL = re.compile(f'[{re.escape(string.punctuation)}]')

LENGTH_ERROR = 'Use 12 to 128 characters.'
DIGIT_ERROR = 'At least one digit (0–9).'
CASE_ERROR = 'At least one uppercase (A–Z) and one lowercase letter (a–z).'
SYMBOL_ERROR = 'At least one ASCII symbol, e.g. !, @, # or %.'
IDENTIFIER_ERROR = 'Exclude your username and email prefix (before @) if 4+ characters, ignoring case.'


class PasswordPolicyValidator:
    def validate(self, password, user=None):
        if not MIN_LENGTH <= len(password) <= MAX_LENGTH:
            raise ValidationError(LENGTH_ERROR, code='password_length')

        errors = []
        if not (UPPERCASE.search(password) and LOWERCASE.search(password)):
            errors.append(ValidationError(CASE_ERROR, code='password_case'))
        if not DIGIT.search(password):
            errors.append(ValidationError(DIGIT_ERROR, code='password_digit'))
        if not SYMBOL.search(password):
            errors.append(ValidationError(SYMBOL_ERROR, code='password_symbol'))
        if user is not None:
            folded = password.casefold()
            identifiers = (user.get_username() or '', (user.email or '').partition('@')[0])
            if any(len(value) >= 4 and value.casefold() in folded for value in identifiers):
                errors.append(ValidationError(IDENTIFIER_ERROR, code='password_contains_identifier'))
        if errors:
            raise ValidationError(errors)

    def get_help_text(self):
        return ' '.join((LENGTH_ERROR, CASE_ERROR, DIGIT_ERROR, SYMBOL_ERROR, IDENTIFIER_ERROR))

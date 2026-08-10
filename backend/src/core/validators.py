def validate_password(password: str) -> list[str]:
    """
    Validates a password against strict requirements.
    Returns a list of error messages. Empty list if valid.
    """
    errors = []
    if len(password) < 8:
        errors.append("At least 8 characters")
    if not any(c in "!@#$%" for c in password):
        errors.append("Contains one of ! @ # $ %")
    if not password.isascii():
        errors.append("No accented characters")
    if password != password.strip():
        errors.append("No leading/trailing spaces")
    return errors

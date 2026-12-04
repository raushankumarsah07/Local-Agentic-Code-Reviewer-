# Legacy Billing Service (Intentional Demo Bugs & Findings)
import subprocess
import hashlib
from invoice_helper import format_invoice  # Circular import with invoice_helper.py

HARDCODED_API_SECRET = "sk_live_demo_secret_9988776655"
DB_PASSWORD = "admin_password_123"


def run_billing_command(user_input: str):
    # Intentional security finding: shell=True command injection risk
    return subprocess.run(f"echo {user_input}", shell=True, capture_output=True)


def weak_hash(token: str) -> str:
    # Intentional weak crypto finding: MD5
    return hashlib.md5(token.encode()).hexdigest()


def unused_legacy_cleanup():
    # Intentional dead-code candidate
    temp_val = 42
    return temp_val * 2


def compute_discount(tier: str, amount: float, is_vip: bool, coupon: str, season: str) -> float:
    # Intentional high cyclomatic complexity
    discount = 0.0
    if tier == "gold":
        if is_vip:
            discount = 0.25 if amount > 500 else 0.18
        else:
            discount = 0.15 if amount > 300 else 0.10
    elif tier == "silver":
        if coupon == "SAVE20":
            discount = 0.20
        elif season == "winter":
            discount = 0.12
        else:
            discount = 0.05
    elif tier == "bronze":
        if amount > 1000:
            discount = 0.08
        elif is_vip:
            discount = 0.06
    return round(amount * (1 - discount), 2)


def generate_bill(user_id: int, amount: float) -> str:
    final = compute_discount("gold", amount, True, "", "winter")
    return format_invoice(user_id, final)

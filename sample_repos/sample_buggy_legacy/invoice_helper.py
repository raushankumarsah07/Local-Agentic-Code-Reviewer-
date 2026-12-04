# Intentional circular dependency with billing_engine.py
from billing_engine import weak_hash


def format_invoice(user_id: int, total: float) -> str:
    sig = weak_hash(f"{user_id}:{total}")
    return f"INV-{user_id} | Total: ${total:.2f} | Sig: {sig[:8]}"

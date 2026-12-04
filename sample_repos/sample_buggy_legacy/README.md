# Legacy Billing Service (Demo Buggy Repo)

This sample repository intentionally contains:
- Circular dependency (`billing_engine.py` <-> `invoice_helper.py`)
- Security vulnerabilities (hardcoded secret, `subprocess(..., shell=True)`, MD5)
- High cyclomatic complexity in `compute_discount`
- Dead code (`unused_legacy_cleanup`)
- Syntax error in `broken_module.py` to demonstrate tolerant AST error reporting

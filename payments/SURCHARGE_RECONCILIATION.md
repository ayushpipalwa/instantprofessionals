# Verified CCAvenue surcharge reconciliation

Invoice principal and the provider total can differ when CCAvenue adds its own fee. Verification uses the independently fetched status API, never browser or callback fee values. An excess is accepted only when `order_gross_amt` equals the immutable principal, discount is zero, all flat/percentage-value/tax fields exist and their integer-paise sum explains the entire difference. No tolerance or inferred fee rate is used.

Paid status still requires `Shipped` and full capture of the provider total. The invoice receives only its principal. Callbacks retain order/currency/nonce/reference checks and require their amount to match the verified principal or verified total. Incomplete capture, unexplained amounts, wrong invoice/currency/reference and missing fee evidence fail closed.

`flushReceipts({quoteId})` supports operator reconciliation of one existing quote without posting other invoices. Posting retains the authenticated bridge, existing receipt-reference idempotency and audit path. It never creates or captures a payment.

Validation includes SQLite/HTTP regressions, native PostgreSQL concurrent repeated callbacks, exact principal-only receipt creation, malformed or incomplete fee/capture data and scoped automatic bridge delivery. The source patch preserves newer repository recovery behavior. The scoped production image overlays only core.mjs, postgres.mjs and native-links.mjs on the exact prior live image; no frontend, schema, credentials, HR, PDF or client/task changes are included.

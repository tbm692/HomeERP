# HomeERP Error Codes

Every API error response includes a stable `code` field so clients and docs
can trace failures without parsing the human-readable `message`.

## Error response shape

```json
{
  "error": "ERR_AUTH_REQUIRED",
  "code": "ERR_AUTH_REQUIRED",
  "message": "Valid authentication required",
  "requestId": "req-42"
}
```

| HTTP | Code | Meaning |
|------|------|---------|
| 400 | `ERR_VALIDATION` | Request body/query failed Zod validation (`details[]` included) |
| 401 | `ERR_AUTH_REQUIRED` | No valid cookie or `X-API-Key` |
| 403 | `ERR_FORBIDDEN` | Authenticated but missing required scope (message names the scope) |
| 404 | `ERR_NOT_FOUND` | Resource does not exist |
| 409 | `ERR_CONFLICT` | Unique constraint or state conflict |
| 429 | `ERR_RATE_LIMITED` | Too many requests (see `Retry-After`) |
| 500 | `ERR_INTERNAL` | Unexpected server error — check logs with `requestId` |
| 503 | `ERR_UNAVAILABLE` | Service not ready (e.g. DB down on `/v1/ready`) |

## Tracing

- `requestId` matches the `audit_log.request_id` row in the database.
- In the web UI, errors surface as `CODE: message` (see `web/src/lib/api.ts`).

## Auth errors specifically

| Situation | Code | HTTP |
|-----------|------|------|
| Missing/invalid credentials | `ERR_AUTH_REQUIRED` | 401 |
| Valid login, wrong password | `ERR_AUTH_REQUIRED` | 401 |
| API key without needed scope | `ERR_FORBIDDEN` | 403 |
| Expired session cookie | `ERR_AUTH_REQUIRED` | 401 (client calls `/v1/auth/refresh`) |

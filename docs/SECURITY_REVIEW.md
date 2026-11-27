# Chirp security review

**Review date:** 2026-11-21  
**Scope:** Application source, API integration tests, production dependency audit.  
**Reviewer:** Implementation review by the project agent. No independent Claude reviewer was available in this workspace.

## Findings

| Severity | Finding | Status |
|---|---|---|
| Critical | None identified in this review. | — |
| High | None identified in this review. The dependency audit reports zero known vulnerabilities for the installed dependency tree. | — |
| Medium | Follow/unfollow updates the relationship and two denormalized counters in separate writes. A process failure or concurrent operations can leave counts inconsistent. | Documented limitation; use transactions on a replica set or derive counts for strict consistency. |
| Medium | A user has one active refresh-token hash, so signing in on another device replaces the first device's session. | Documented MVP session model. |
| Low | Cookie-based session endpoints rely on `SameSite=Strict` and exact-origin credentialed CORS rather than a separate CSRF token. Client and API should remain same-site. | Configuration requirement documented. |
| Informational | Socket notifications and file uploads are not implemented. | Optional real-time and non-MVP uploads are omitted. |

## Controls reviewed

- Registration validates a strong password and ignores/rejects role assignment; passwords are bcrypt-hashed.
- Access tokens validate signature, issuer, audience, and expiry. Refresh tokens are HttpOnly cookies, stored as hashes, rotated, and revoked on logout or detected reuse.
- Admin route authorization is enforced in Express. Ownership is included in post/reply update and delete queries. Admin moderation and account-status actions write audit records.
- Zod rejects unexpected request fields; MongoDB filters are constructed from allowlisted values. Search input is escaped before regex aggregation.
- CORS is restricted to `CLIENT_URL`; Helmet, JSON size limits, rate limits, centralized errors, strict schemas, and safe React text rendering are configured.
- Unique and query indexes are verified by the API integration test against MongoDB.
- `npm audit` completed with zero known vulnerabilities at review time.

## Verification performed

- Backend unit and API integration tests: 4 passed.
- Frontend production build: passed.
- MongoDB-backed smoke flow exercised registration, login, create/feed, duplicate-like idempotence, trending, profile, refresh/logout, admin denial, role mass-assignment rejection, and post ownership enforcement.
- Browser preview manually exercised registration and post creation.

This review is a capstone implementation check, not a penetration test or a guarantee that no vulnerability exists. Repeat dependency and security checks before any public deployment.

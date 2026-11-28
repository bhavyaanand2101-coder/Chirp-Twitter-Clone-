# Chirp — Ultimate Twitter/X-Style Social Networking Platform
https://chrip-ce1f8.web.app/login

Chirp is a production-grade, full-featured Twitter/X-style social networking platform built for campus communities and modern social media interactions. It provides real-time conversations, rich post composing (polls, media galleries, quotes, threads), direct messaging with message editing and deletion, campus communities, live Audio Spaces, creator verification, two-factor authentication (2FA), personal data export, moderation appeals, and robust administrative control.

---

## 🌟 Feature Overview

### 1. Authentication & Account Security
- **Multi-Device Sessions:** Active session tracking (`UserSession`) with IP, user-agent, and remote device revocation.
- **JWT Architecture:** Short-lived access tokens (15m) + secure refresh token rotation with reuse detection.
- **Two-Factor Authentication (2FA):** TOTP-based 2FA setup and verification.
- **Email Verification & Password Recovery:** Crypto-random tokens stored as SHA-256 hashes with 1-hour expiration.
- **Personal Data Export:** GDPR-compliant JSON archive download (`/api/v1/auth/export-data`).
- **Account Lifecycle:** Temporary account deactivation and permanent account deletion with password verification.

### 2. Advanced Post / Tweet System
- **Rich Composing:** 280-character posts with server-side validation and Unicode hashtag/mention extraction.
- **Connected Threads:** Multi-post connected threads with parent post relationships (`parentPost`).
- **Interactive Polls:** Single-vote enforcement with atomic counter increments and real-time percentage progress.
- **Reposts & Quotes:** Dedicated retweets and quote posts embedding the original chirp.
- **Media Galleries:** Multi-image and video upload with magic byte signature verification (JPEG, PNG, GIF, WebP, MP4).
- **Bookmarks & Folders:** Private saved posts organized into custom folders (`BookmarkFolder`).
- **Pinning:** Pin chirps to profile.

### 3. Social Graph & Discovery
- **Follow Graph:** Atomic follower/following counters with unique compound indexes.
- **Private Accounts:** Protected profile mode with follow request approval/rejection workflows.
- **Follower Management:** Mutual followers discovery and follower removal (`DELETE /users/followers/:id`).
- **Safety Controls:** Account blocking and muting with automatic timeline and direct message filtration.
- **Dual Home Feeds:** "For You" (deterministic relevance algorithm) and "Following" (chronological).
- **24-Hour Trending Engine:** Real-time trending hashtag pipeline powered by MongoDB aggregation.
- **Advanced Search:** Category search (`Top`, `Latest`, `People`, `Media`, `Hashtags`, `Communities`) and query operators (`from:user`, `min_likes:N`).

### 4. Direct Messaging (DMs)
- **Real-Time Chat:** Socket.IO powered 1-on-1 and Group messaging.
- **Message Management:** Edit sent messages (`PATCH /messages/:id`) with edit status indicator, and delete messages (`DELETE /messages/:id`).
- **Interactive Messaging:** Typing indicators, read receipts, and emoji message reactions.
- **Search:** Search message history across conversations.

### 5. Campus Communities & Live Audio Spaces
- **Communities:** Public and private campus circles with custom rules, role hierarchies (Admin, Moderator, Member), join request queues, and scoped feeds.
- **Live Audio Spaces:** WebRTC signaling via Socket.IO with host, speaker, and listener roles, hand-raising queues, and speaker management.

### 6. Creator Tools & Verification
- **Verification Program:** Verification application and review modal with blue checkmark badges.
- **Creator Analytics:** Impressions, total engagements, and engagement rate metrics.

### 7. Moderation, Appeals & Admin Control Center
- **Admin Dashboard (`/admin`):** Live platform metrics, user suspension/reactivation, and report triage.
- **Moderation Appeals Queue:** Users can appeal moderation decisions or content takedowns; administrators can review, approve (with automatic restoration), or reject appeals.
- **Audit Trails:** Immutable `AdminAuditLog` recording admin ID, action type, target ID, metadata, and timestamp.

---

## 🛠 Tech Stack

- **Backend:** Node.js, Express.js (v4), Mongoose (v8), Socket.IO (v4), Zod, bcryptjs, Helmet, Express Rate Limit, Multer
- **Database:** MongoDB
- **Frontend:** React 18, Vite, React Router DOM (v7), Socket.IO Client, Lucide React, Modern CSS Design System
- **Testing:** Jest, Supertest, MongoDB Memory Server

---

## 🚀 Quick Start

### 1. Prerequisites
- Node.js (v18+)
- MongoDB running locally on `mongodb://127.0.0.1:27017` (or MongoDB Atlas connection string)

### 2. Environment Setup
Backend environment is configured in `backend/.env`:
```env
PORT=5500
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/chirp
JWT_ACCESS_SECRET=your_32_char_access_secret_key
JWT_REFRESH_SECRET=your_32_char_refresh_secret_key
ACCESS_TOKEN_EXPIRES_IN=15m
REFRESH_TOKEN_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
```

Frontend environment is configured in `frontend/.env`:
```env
VITE_API_URL=http://localhost:5500/api/v1
```

### 3. Install Dependencies
```bash
# In the root repository
npm install
```

### 4. Run Development Servers
```bash
npm run dev
```
- Backend runs at: `http://localhost:5500`
- Frontend runs at: `http://localhost:5173` (or `http://localhost:5174`)

### 5. Run Automated Tests
```bash
npm test
```
Runs 18 automated integration and unit tests across 3 test suites (`platform.test.js`, `api.test.js`, `core.test.js`).

### 6. Build for Production
```bash
npm run build
```
Generates optimized static assets in `frontend/dist/`.

---

## 📚 Project Documentation

- [FINAL_VERIFICATION_REPORT.md](file:///Users/bhavya/Desktop/%20/Sem_3/Web_Dev_3/WEB_DEV_3/Capstone/FINAL_VERIFICATION_REPORT.md) — Master Section 35 Acceptance Criteria verification and test logs
- [SECURITY_AUDIT.md](file:///Users/bhavya/Desktop/%20/Sem_3/Web_Dev_3/WEB_DEV_3/Capstone/SECURITY_AUDIT.md) — Comprehensive OWASP Top 10 security audit and token lifecycle analysis
- [API_CONTRACT.md](file:///Users/bhavya/Desktop/%20/Sem_3/Web_Dev_3/WEB_DEV_3/Capstone/API_CONTRACT.md) — Complete REST API contract and endpoint specifications
- [DATABASE_SCHEMA.md](file:///Users/bhavya/Desktop/%20/Sem_3/Web_Dev_3/WEB_DEV_3/Capstone/DATABASE_SCHEMA.md) — MongoDB collections, Mongoose schemas, and indexing strategy
- [DEPLOYMENT_GUIDE.md](file:///Users/bhavya/Desktop/%20/Sem_3/Web_Dev_3/WEB_DEV_3/Capstone/DEPLOYMENT_GUIDE.md) — PM2 cluster setup, Nginx reverse proxy, and Docker configuration
- [TESTING_GUIDE.md](file:///Users/bhavya/Desktop/%20/Sem_3/Web_Dev_3/WEB_DEV_3/Capstone/TESTING_GUIDE.md) — Automated test suite details and manual QA scenarios
- [CHIRP_FEATURE_AUDIT.md](file:///Users/bhavya/Desktop/%20/Sem_3/Web_Dev_3/WEB_DEV_3/Capstone/CHIRP_FEATURE_AUDIT.md) — Feature status classification matrix
- [CHIRP_IMPLEMENTATION_PLAN.md](file:///Users/bhavya/Desktop/%20/Sem_3/Web_Dev_3/WEB_DEV_3/Capstone/CHIRP_IMPLEMENTATION_PLAN.md) — Development roadmap and architectural decisions
- [CHIRP_SECURITY_THREAT_MODEL.md](file:///Users/bhavya/Desktop/%20/Sem_3/Web_Dev_3/WEB_DEV_3/Capstone/CHIRP_SECURITY_THREAT_MODEL.md) — STRIDE and defense-in-depth threat analysis

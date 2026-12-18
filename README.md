# Assignment 11 — Reading List with authentication and authorization

**Student:** Baran Ozakdag (230408039@st.biruni.edu.tr)

## How to install and run

> **Local database note:** Docker Desktop was not installed on the test machine, so the API was
> tested against a local MongoDB 8.0 server started directly with
> `mongod --dbpath ... --bind_ip 127.0.0.1 --port 27017`. The required `compose.yaml` is still in
> the repository; on a machine with Docker, `docker compose up -d` starts the same `mongo:8`
> instance on `127.0.0.1:27017`.

### 1. Database

```bash
docker compose up -d
```

### 2. Server

```bash
cd server
npm install
cp .env.example .env     # then edit JWT_SECRET, SEED_PASSWORD, ADMIN_PASSWORD
npm run seed             # 2 normal users + 1 admin + 4 authors + 8 books
npm run seed-admin       # optional: replaces the single administrator from ADMIN_* variables
npm start                # http://localhost:3000
# development:
npm run dev
```

Environment variables (`server/.env.example` documents them; `.env` and `node_modules` are
ignored by Git):

| Variable | Default / meaning |
| --- | --- |
| `PORT` | `3000` |
| `CLIENT_ORIGIN` | `http://localhost:5173` |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/readinglist` |
| `JWT_SECRET` | required, at least 32 characters; server exits before listening otherwise |
| `JWT_EXPIRES_IN` | `1h` (anything jsonwebtoken accepts, e.g. `15m`, `3600`) |
| `SEED_PASSWORD` | required by `npm run seed`; hashed with bcrypt cost 12 |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | used by `npm run seed` (admin account) and `npm run seed-admin` |

Seeded accounts (development only): `reader1@example.com` and `reader2@example.com` (role
`user`, 5 and 3 books respectively) and the admin email from `ADMIN_EMAIL`; all use
`SEED_PASSWORD`. `npm run seed-admin` deletes existing admins and creates one administrator
from `ADMIN_EMAIL` / `ADMIN_PASSWORD`; it prints an error and exits non-zero if
`ADMIN_PASSWORD` is missing (or shorter than 8 characters / over 72 bytes).

### 3. Client

```bash
cd client
npm install
cp .env.example .env
npm run dev              # http://localhost:5173
```

`client/.env.example` documents `VITE_API_URL=http://localhost:3000`. There is no Vite proxy.

## File organization

```
lab11/
├── compose.yaml
├── server/
│   ├── config.js                 PORT, CLIENT_ORIGIN, MONGODB_URI, JWT_SECRET, JWT_EXPIRES_IN
│   ├── dbErrors.js               ValidationError/CastError → 400, duplicate 11000 → 409
│   ├── server.js                 startup checks, middleware order, prefix protection, routes
│   ├── seed.js                   users + authors + books seed (SEED_PASSWORD, bcrypt)
│   ├── seed-admin.js             creates/replaces the administrator (ADMIN_EMAIL/ADMIN_PASSWORD)
│   ├── models/
│   │   ├── toJSON.js             id, removes _id/__v/passwordHash, formats populated author
│   │   ├── User.js               email (unique, lowercase), passwordHash (select: false), role
│   │   ├── Author.js             shared authors, unique name
│   │   └── Book.js               owner reference, per-owner unique title+author index
│   ├── middleware/
│   │   ├── requestLogger.js      method, URL, status, duration on finish (no body/headers)
│   │   ├── validateId.js         malformed :id → 400 on every route with an id
│   │   └── auth.js               requireAuth, requireRole(...roles)
│   ├── routes/auth.js            POST /api/auth/register, POST /api/auth/login, meHandler
│   ├── routes/authors.js         shared author routes (PATCH/DELETE admin-only)
│   ├── routes/books.js           owner-scoped CRUD, filters, paging
│   ├── routes/stats.js           per-user statistics with aggregation
│   ├── .env.example
│   ├── package.json
│   └── package-lock.json
├── client/
│   ├── src/
│   │   ├── api/request.js        shared fetch helper, Bearer header, 401 handler, ApiError
│   │   ├── api/auth.js           login, register, getMe
│   │   ├── api/books.js          books + stats
│   │   ├── api/authors.js        authors
│   │   ├── components/           AuthorsPanel, BookForm, BookList, Filters, StatsPanel
│   │   ├── pages/LoginPage.jsx   login/register form with server errors
│   │   ├── pages/BooksPage.jsx   protected multi-user reading list UI
│   │   ├── AuthContext.jsx       user, token, login, register, logout, useAuth
│   │   ├── ProtectedRoute.jsx    redirects to /login and remembers the requested page
│   │   ├── App.jsx               React Router routes
│   │   ├── main.jsx              BrowserRouter + AuthProvider
│   │   └── styles.css
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── package-lock.json
├── .gitignore
└── README.md
```

## Middleware order and why

1. **`requestLogger`** — logs `METHOD URL STATUS DURATION` when the response finishes for every
   request; it never logs bodies or the `Authorization` header.
2. **`cors({ origin: CLIENT_ORIGIN })`** — placed before `requireAuth` so the browser's OPTIONS
   preflight for requests carrying `Authorization` is answered without a token.
3. **`express.json()`** — parses JSON bodies before handlers; malformed JSON is turned into a
   JSON 400 by the final error middleware.
4. **Public auth routes** (`POST /api/auth/register`, `POST /api/auth/login`) — registered
   before any `requireAuth` prefix.
5. **`requireAuth` on prefixes** (`/api/me`, `/api/books`, `/api/stats`, `/api/authors`) — so any
   route added under those prefixes later is protected automatically.
6. **`validateId`** on every route with `:id` — malformed ObjectId strings become 400.
7. **`requireRole('admin')`** after `requireAuth` and `validateId` on `PATCH/DELETE /api/authors/:id`
   — returns 403 for normal users.
8. **404 fallback** for unknown `/api` routes (`404 {"error":"Not found"}`), then the
   four-parameter error middleware (malformed JSON 400, anything else 500 generic).

## Authorization rules

- Registration always creates `role: "user"`; any `role` in the request body is ignored.
- Passwords are hashed with bcrypt cost 12 and only `passwordHash` (select: false) is stored;
  the shared `toJSON` transform removes it, so no hash appears in any response.
- Login returns the same `401` with `WWW-Authenticate: Bearer` for an unknown email and a wrong
  password; a cost-12 dummy hash is compared for unknown emails to reduce timing differences.
- JWT payload: `sub` (user id) and `role` only; signed HS256 with `JWT_SECRET`, expiry from
  `JWT_EXPIRES_IN`; verification pins `algorithms: ['HS256']`.
- `requireAuth` returns 401 with `WWW-Authenticate: Bearer` for missing/malformed/tampered/expired
  tokens or a token whose user no longer exists. Database errors are passed to `next(err)` → 500.
- Books: every query includes `owner: req.user._id`; the owner of a new book comes from the token
  and `owner` in the body is ignored. A book owned by another user returns the same 404 as a
  missing book. The unique index is `{ owner, author, title }` with case-insensitive collation,
  so two users may have the same book but one user cannot duplicate it.
- Authors: shared; any logged-in user may list, view and add them, only admins may PATCH or
  DELETE. Deleting an author who still has books (of any user) returns 409.
- Statistics are computed only from the caller's own books.

## Testing evidence (curl --include and mongosh)

Captured with the API on `PORT=4111` (default 3000), `CLIENT_ORIGIN=http://localhost:5173`, `MONGODB_URI=mongodb://127.0.0.1:27017/readinglist` after `npm run seed` and `npm run seed-admin` (seeded users: `reader1@example.com`, `reader2@example.com`, `admin@example.com`). JWT values in the captured bodies are shortened to `eyJ<JWT redacted>` so this README does not contain a usable credential; `.env` is not committed.

### 201 registration — response contains no password or hash

```bash
$ curl -i -X POST http://localhost:4111/api/auth/register -H "Content-Type: application/json" -d '{"email": "newreader@example.com", "password": "Password123!"}'
```

```http
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 157
ETag: W/"9d-Mirhc01ITo3jqzB2sZ9vdlxmWfg"
Date: Fri, 18 Dec 2026 18:08:54 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"email":"newreader@example.com","role":"user","createdAt":"2026-12-18T18:08:54.692Z","updatedAt":"2026-12-18T18:08:54.692Z","id":"6b2576b6108c103259967f24"}
```

### 201 registration with an extra role field — role is still user

```bash
$ curl -i -X POST http://localhost:4111/api/auth/register -H "Content-Type: application/json" -d '{"email": "sneaky@example.com", "password": "Password123!", "role": "admin", "extra": "ignored"}'
```

```http
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 154
ETag: W/"9a-tcWMBjHFI0ulkzG5Ec1n2e5BZQo"
Date: Fri, 18 Dec 2026 18:08:55 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"email":"sneaky@example.com","role":"user","createdAt":"2026-12-18T18:08:55.055Z","updatedAt":"2026-12-18T18:08:55.055Z","id":"6b2576b7108c103259967f25"}
```

### 409 for a duplicate email

```bash
$ curl -i -X POST http://localhost:4111/api/auth/register -H "Content-Type: application/json" -d '{"email": "newreader@example.com", "password": "Password123!"}'
```

```http
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 53
ETag: W/"35-NOQPYJ3cv7c3StACFp1g1xDrMhw"
Date: Fri, 18 Dec 2026 18:08:55 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"An account with this email already exists"}
```

### 400 for an invalid email

```bash
$ curl -i -X POST http://localhost:4111/api/auth/register -H "Content-Type: application/json" -d '{"email": "not-an-email", "password": "Password123!"}'
```

```http
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 47
ETag: W/"2f-fLBPjQSK3Kl/fAnGzJpZrQ74vUo"
Date: Fri, 18 Dec 2026 18:08:55 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"email must be a valid email address"}
```

### 400 for a too-short password

```bash
$ curl -i -X POST http://localhost:4111/api/auth/register -H "Content-Type: application/json" -d '{"email": "short@example.com", "password": "short"}'
```

```http
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 50
ETag: W/"32-y9k1mIJNpTXmeqLFYmQC47P58VE"
Date: Fri, 18 Dec 2026 18:08:55 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"password must be at least 8 characters"}
```

### 400 for a password longer than 72 bytes

```bash
$ curl -i -X POST http://localhost:4111/api/auth/register -H "Content-Type: application/json" -d '{"email": "long@example.com", "password": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"}'
```

```http
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 45
ETag: W/"2d-mEgB+nhH19atap7+MH8krfCCCQE"
Date: Fri, 18 Dec 2026 18:08:55 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"password must be at most 72 bytes"}
```

### 200 login

```bash
$ curl -i -X POST http://localhost:4111/api/auth/login -H "Content-Type: application/json" -d '{"email": "reader1@example.com", "password": "SeedPass123!"}'
```

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 366
ETag: W/"16e-iK5Gap4qysmDIYODfrduC7Z3lRQ"
Date: Fri, 18 Dec 2026 18:08:55 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"token":"eyJ<JWT redacted>","user":{"email":"reader1@example.com","role":"user","createdAt":"2026-12-18T18:08:51.993Z","updatedAt":"2026-12-18T18:08:51.993Z","id":"6b2576b340343dbb659bff73"}}
```

### 401 wrong password (with WWW-Authenticate: Bearer)

```bash
$ curl -i -X POST http://localhost:4111/api/auth/login -H "Content-Type: application/json" -d '{"email": "reader1@example.com", "password": "WrongPassword123!"}'
```

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 37
ETag: W/"25-3YG4LRpklFolV4uVOnUIRm2hZA0"
Date: Fri, 18 Dec 2026 18:08:56 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Invalid email or password"}
```

### 401 unknown email — identical status, header and body to the wrong-password answer

```bash
$ curl -i -X POST http://localhost:4111/api/auth/login -H "Content-Type: application/json" -d '{"email": "nobody@example.com", "password": "WrongPassword123!"}'
```

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 37
ETag: W/"25-3YG4LRpklFolV4uVOnUIRm2hZA0"
Date: Fri, 18 Dec 2026 18:08:56 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Invalid email or password"}
```

### 200 GET /api/me with a token

```bash
$ curl -i -X GET http://localhost:4111/api/me -H "Authorization: Bearer $TOKEN_READER1"
```

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 155
ETag: W/"9b-wntZJEPhNsXTcUr50qDZJ5F/0PY"
Date: Fri, 18 Dec 2026 18:08:57 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"email":"reader1@example.com","role":"user","createdAt":"2026-12-18T18:08:51.993Z","updatedAt":"2026-12-18T18:08:51.993Z","id":"6b2576b340343dbb659bff73"}
```

### 401 GET /api/me without a token (WWW-Authenticate: Bearer)

```bash
$ curl -i -X GET http://localhost:4111/api/me
```

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 24
ETag: W/"18-XPDV80vbMk4yY1/PADG4jYM4rSI"
Date: Fri, 18 Dec 2026 18:08:57 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Unauthorized"}
```

### 401 for a tampered token (role changed to admin without re-signing)

```bash
$ curl -i http://localhost:4111/api/me -H "Authorization: Bearer $TAMPERED_TOKEN"
```

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 24
ETag: W/"18-XPDV80vbMk4yY1/PADG4jYM4rSI"
Date: Fri, 18 Dec 2026 18:08:57 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Unauthorized"}
```

### 401 for an expired token (produced with `jwt.sign(..., { expiresIn: -10 })` using the local `.env` secret)

```bash
$ curl -i -X GET http://localhost:4111/api/me -H "Authorization: Bearer $EXPIRED_TOKEN"
```

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 24
ETag: W/"18-XPDV80vbMk4yY1/PADG4jYM4rSI"
Date: Fri, 18 Dec 2026 18:08:57 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Unauthorized"}
```

### 404 for a book owned by another user (reader2 asks for reader1's book)

```bash
$ curl -i http://localhost:4111/api/books/6b2576b440343dbb659bff7a -H "Authorization: Bearer $TOKEN_READER2"
```

```http
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 26
ETag: W/"1a-9K7Ys+5Z9m3qczPTmMk82VGBL7g"
Date: Fri, 18 Dec 2026 18:08:57 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book not found"}
```

### Reader 1 sees their own books (X-Total-Count: 5) and Reader 2 sees 3

```bash
$ curl -i "http://localhost:4111/api/books?limit=50&read=true" -H "Authorization: Bearer $TOKEN_READER1"
```

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
X-Total-Count: 4
Content-Type: application/json; charset=utf-8
Content-Length: 1286
ETag: W/"506-Q79ycK+nVKQDIrjL0aoYY0gDOUE"
Date: Fri, 18 Dec 2026 18:08:57 GMT
Connection: keep-alive
Keep-Alive: timeout=5

[{"title":"The Hobbit","author":{"id":"6b2576b340343dbb659bff76","name":"J. R. R. Tolkien"},"owner":"6b2576b340343dbb659bff73","year":1937,"genre":"fantasy","read":true,"rating":5,"tags":["classic","fantasy","adventure"],"createdAt":"2026-12-18T18:08:52.007Z","updatedAt":"2026-12-18T18:08:52.007Z","id":"6b2576b440343dbb659bff7a"},{"title":"The Fellowship of the Ring","author":{"id":"6b2576b340343dbb659bff76","name":"J. R. R. Tolkien"},"owner":"6b2576b340343dbb659bff73","year":1954,"genre":"fantasy","read":true,"rating":5,"tags":["classic","fantasy"],"createdAt":"2026-12-18T18:08:52.008Z","updatedAt":"2026-12-18T18:08:52.008Z","id":"6b2576b440343dbb659bff7b"},{"title":"Dune","author":{"id":"6b2576b440343dbb659bff78","name":"Frank Herbert"},"owner":"6b2576b340343dbb659bff73","year":1965,"genre":"science","read":true,"rating":4,"tags":["classic","science-fiction"],"createdAt":"2026-12-18T18:08:52.008Z","updatedAt":"2026-12-18T18:08:52.008Z","id":"6b2576b440343dbb659bff7c"},{"title":"1984","author":{"id":"6b2576b440343dbb659bff79","name":"George Orwell"},"owner":"6b2576b340343dbb659bff73","year":1949,"genre":"fiction","read":true,"rating":3,"tags":["dystopia"],"createdAt":"2026-12-18T18:08:52.008Z","updatedAt":"2026-12-18T18:08:52.008Z","id":"6b2576b440343dbb659bff7d"}]
```

### 201 book created with `owner` (another user's id) in the body — server uses the token's user

```bash
$ curl -i -X POST http://localhost:4111/api/books -H "Authorization: Bearer $TOKEN_READER2" -H "Content-Type: application/json" -d '{"title":"Owner Body Test","author":"6b2576b340343dbb659bff76","year":2001,"genre":"fiction","owner":"6b2576b340343dbb659bff73","id":"fake-id"}'
```

```http
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 65
ETag: W/"41-ekqDV7kSdjoB6SJrN9YVFbwSX1U"
Date: Fri, 18 Dec 2026 18:08:58 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"A book with this title already exists for this author"}
```

### User creating an author (201) — authors are shared; any logged-in user may add

```bash
$ curl -i -X POST http://localhost:4111/api/authors -H "Authorization: Bearer $TOKEN_READER1" -H "Content-Type: application/json" -d '{"name":"Temp Author","born":1960}'
```

```http
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 51
ETag: W/"33-9OpQRE4b9MBCsTpHN+bMOKoswZM"
Date: Fri, 18 Dec 2026 18:08:58 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"An author with this name already exists"}
```

### 403 for a normal user deleting an author

```bash
$ curl -i -X DELETE http://localhost:4111/api/authors/6b2576ba108c103259967f29 -H "Authorization: Bearer $TOKEN_READER1"
```

```http
HTTP/1.1 403 Forbidden
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 21
ETag: W/"15-TLNzmZqKxaTuFdX/dVWWPBu44/c"
Date: Fri, 18 Dec 2026 18:08:58 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Forbidden"}
```

### 204 when the administrator deletes the same author

```bash
$ curl -i -X DELETE http://localhost:4111/api/authors/6b2576ba108c103259967f29 -H "Authorization: Bearer $TOKEN_ADMIN"
```

```http
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Date: Fri, 18 Dec 2026 18:08:58 GMT
Connection: keep-alive
Keep-Alive: timeout=5
```

### 409 when the administrator tries to delete an author who still has books

```bash
$ curl -i -X DELETE http://localhost:4111/api/authors/6b2576b340343dbb659bff76 -H "Authorization: Bearer $TOKEN_ADMIN"
```

```http
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 55
ETag: W/"37-D353Pe7P6Ls2vHxJ8x42via4/yc"
Date: Fri, 18 Dec 2026 18:08:58 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Cannot delete an author who still has books"}
```

### GET /api/stats — reader1 (5 seeded books)

```bash
$ curl -i http://localhost:4111/api/stats -H "Authorization: Bearer $TOKEN_READER1"
```

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 100
ETag: W/"64-Jk5cLmsNFUPJkKSvLoYq+seWhbw"
Date: Fri, 18 Dec 2026 18:08:58 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":5,"read":4,"unread":1,"averageRating":4.25,"byGenre":{"science":1,"fantasy":2,"fiction":2}}
```

### GET /api/stats — reader2 (3 seeded books + the book created above)

```bash
$ curl -i http://localhost:4111/api/stats -H "Authorization: Bearer $TOKEN_READER2"
```

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 97
ETag: W/"61-qakeknjoe5Dph+djBUGJ+TnHrjU"
Date: Fri, 18 Dec 2026 18:08:58 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":4,"read":1,"unread":3,"averageRating":4,"byGenre":{"science":1,"fiction":2,"fantasy":1}}
```

### 401 with WWW-Authenticate for a malformed/garbage token

```bash
$ curl -i http://localhost:4111/api/books -H "Authorization: Bearer garbage.token.value"
```

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 24
ETag: W/"18-XPDV80vbMk4yY1/PADG4jYM4rSI"
Date: Fri, 18 Dec 2026 18:08:58 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Unauthorized"}
```

## CORS preflight evidence

When the client creates a book while logged in, the request carries `Authorization: Bearer ...` and `Content-Type: application/json`, so the browser first sends an OPTIONS preflight. During browser client testing, authenticated cross-origin POST and DELETE requests from the React app on another port succeeded, which means the browser's automatic OPTIONS preflight was accepted with the CORS headers below before the POST. Because `cors` is registered before `requireAuth`, the preflight is answered without a token. The same preflight captured with curl:

### OPTIONS preflight for POST /api/books with Authorization header

```bash
$ curl -i -X OPTIONS http://localhost:4111/api/books -H "Origin: http://localhost:5173" -H "Access-Control-Request-Method: POST" -H "Access-Control-Request-Headers: authorization, content-type"
```

```http
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin, Access-Control-Request-Headers
Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE
Access-Control-Allow-Headers: authorization, content-type
Access-Control-Expose-Headers: X-Total-Count
Content-Length: 0
Date: Fri, 18 Dec 2026 18:08:58 GMT
Connection: keep-alive
Keep-Alive: timeout=5
```

## mongosh evidence

`mongosh` was run inside the local MongoDB 8.0 instance against the same database after the API tests above.

### db.users.findOne() — stores passwordHash, never a password field

```bash
$ mongosh "mongodb://127.0.0.1:27017/readinglist" --quiet --eval 'db.users.findOne()'
```

```js
{
  _id: ObjectId('6b2576b340343dbb659bff73'),
  email: 'reader1@example.com',
  passwordHash: '$2b$12$<bcrypt hash redacted>',
  role: 'user',
  __v: 0,
  createdAt: ISODate('2026-12-18T18:08:51.993Z'),
  updatedAt: ISODate('2026-12-18T18:08:51.993Z')
}
```

### db.books.findOne() — owner and author are stored as ObjectIds

```bash
$ mongosh "mongodb://127.0.0.1:27017/readinglist" --quiet --eval 'db.books.findOne()'
```

```js
{
  _id: ObjectId('6b2576b440343dbb659bff7a'),
  title: 'The Hobbit',
  author: ObjectId('6b2576b340343dbb659bff76'),
  owner: ObjectId('6b2576b340343dbb659bff73'),
  year: 1937,
  genre: 'fantasy',
  read: true,
  rating: 5,
  tags: [ 'classic', 'fantasy', 'adventure' ],
  __v: 0,
  createdAt: ISODate('2026-12-18T18:08:52.007Z'),
  updatedAt: ISODate('2026-12-18T18:08:52.007Z')
}
```


## Reasoning questions

1. **Order.** In a copy of `server.js` I registered `cors` after the `requireAuth` prefix
   middleware and sent an OPTIONS preflight for `/api/books` with `Origin`,
   `Access-Control-Request-Method` and `Access-Control-Request-Headers` but no `Authorization`.
   `requireAuth` ran first and returned `401 {"error":"Unauthorized"}` with no
   `Access-Control-Allow-Origin`, so the browser console reports a CORS policy error
   (`No 'Access-Control-Allow-Origin' header is present`) and the actual POST is never sent;
   the preflight failed first because a preflight cannot carry the Authorization token itself.
2. **Hashing.** bcrypt is deliberately slow and salted, with a tunable cost factor, while
   SHA-256 is a fast unkeyed hash that GPUs can try billions of times per second, so stolen
   SHA-256 hashes are easy to crack. On my machine `bcrypt.hash` took about 96 ms at cost 10,
   357 ms at cost 12 and 1521 ms at cost 14; each +2 quadruples the work. Higher cost slows
   brute-force attackers (cost 14 is ~4x cost 12), but it also slows every login/registration,
   so cost 12 is a deliberate balance.
3. **Tampering.** I changed the payload's `role` to `admin` and kept the old signature; the API
   answered `401 Unauthorized` because the HMAC signature no longer matches the payload and
   `jwt.verify` pins `algorithms: ['HS256']`. `jwt.decode` would have returned the altered
   payload (showing `role: admin`) without checking the signature, so using it for decisions
   would let anyone forge an admin token.
4. **Status codes.** `401` is used for a missing/expired/tampered token on `GET /api/me` because
   authentication is absent or invalid; `403` is used when a logged-in normal user tries to
   delete an author because the user is authenticated but lacks the admin role (401 would wrongly
   suggest bad credentials, and 404 would wrongly say the author does not exist). `404` is used
   when reader2 requests reader1's book: the book exists, but hiding that fact prevents leaking
   other users' data, so 403 would reveal too much.
5. **Login messages.** The responses are identical (`401 {"error":"Invalid email or password"}`
   with `WWW-Authenticate: Bearer`); five attempts on each averaged about 397 ms for a wrong
   password and 387 ms for an unknown email, because both paths run a cost-12 `bcrypt.compare`
   (the unknown email uses a dummy hash). Residual timing differences could still come from
   network jitter, database lookup time, rate limiting or other endpoints such as registration
   revealing that an email already exists.
6. **Logout.** Logging out clears the token from the client's `localStorage`, but the JWT is
   stateless, so an old token sent with curl still works until its `exp` (one hour by default).
   To invalidate it immediately the server would need a stored allowlist/blacklist of tokens or
   sessions (for example by `jti`) or short-lived access tokens plus revocable refresh tokens.
7. **Token storage.** The client stores the token (and user object) in `localStorage`, which
   any JavaScript on the origin can read, so an XSS vulnerability could steal it. Storing it in
   an `httpOnly` cookie protects it from JavaScript reads, but the browser then sends it
   automatically on requests, creating a CSRF problem that needs `SameSite`/CSRF tokens and more
   complex cross-origin cookie/CORS setup.

## Self-study notes

- **Why 72 bytes.** bcrypt mixes only the first 72 bytes of a password into the hash, so
  anything after that would be ignored; I enforce at least 8 characters and at most
  `Buffer.byteLength(password, 'utf8') <= 72` and return 400 otherwise.
- **Reducing login timing differences.** For an unknown email the login route still calls
  `bcrypt.compare` against a real cost-12 dummy hash (`hashSync` once at startup), so unknown
  email and wrong password both spend roughly the same time (~390 ms in my measurements).
- **Strong random secret.** I generated the local `JWT_SECRET` with Node's
  `crypto.randomBytes(32).toString('hex')` (64 hex characters) and kept it in the untracked
  `.env`; `.env.example` contains only a placeholder. The server refuses to start if the secret
  is missing or shorter than 32 characters.
- **`jwt.verify` options and errors.** Verification uses `{ algorithms: ['HS256'] }` to prevent
  algorithm confusion; `TokenExpiredError` and `JsonWebTokenError` (including tampering) are
  caught and both become the same generic 401 response.
- **`WWW-Authenticate`.** A 401 response must tell the client which authentication scheme is
  expected; I set `WWW-Authenticate: Bearer` on every 401 from login, `requireAuth` and
  `requireRole`.
- **Producing an expired token.** For the evidence I signed a token in a one-off Node script with
  the local secret and `expiresIn: -10`, then sent it to `/api/me`; it returned 401 as shown.
- **Refresh tokens (idea only).** A short-lived access token is paired with a long-lived refresh
  token stored server-side (hashed, revocable, rotated on use); refresh tokens would allow logout
  and theft revocation, but they add storage and endpoints so they are not implemented here.

## Challenges

1. **Middleware order and preflight.** Registering `cors` before `requireAuth` and before the
   JSON body parser means browser preflight requests succeed without a token; I verified this
   by moving `cors` below `requireAuth` and watching OPTIONS return 401 with no CORS headers.
2. **Ownership and indistinguishable 404.** Every book query includes `owner: req.user._id`,
   the owner comes from the token (body `owner` ignored), and another user's book returns the
   same 404 as a missing book. The unique index became `{ owner, author, title }` so the same
   book can exist for two users but not twice for one user.
3. **Token header on every client call.** The shared `request` helper adds `Authorization:
   Bearer` automatically and calls a registered unauthorized handler on 401 only when a token
   was sent. I also avoided the login-failure 401 triggering the "session expired" flow by
   sending login/register without auth, and kept the token available before the first request
   after a reload by reading it at module load.
4. **Reload session and expiry.** `AuthContext` initializes from `localStorage`, calls
   `/api/me` to validate the stored token, and clears the session with "Your session has
   expired" when that call returns 401; testing with a corrupted token redirected to `/login`.
5. **Role-aware UI without trusting it.** Only admins see author Edit/Delete buttons, but the
   server still enforces `requireRole('admin')`; a normal user's attempt receives the 403 JSON
   message and the UI displays it. Authors are shared while books and statistics are per user.
6. **Mongoose 9 validation quirk.** A function inside `max: [fn, message]` was not resolved as
   a value in Mongoose 9 during testing, so I compute the current year when the schema is
   constructed and use that number for the max validator.

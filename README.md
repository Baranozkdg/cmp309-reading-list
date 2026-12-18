# Assignment 9 — Reading List (Express API + React client)

**Student:** Baran Ozakdag (230408039@st.biruni.edu.tr)

## How to install and run

### Server

```bash
cd server
npm install
npm start          # http://localhost:3000
# development with auto-restart:
npm run dev
```

Environment variables (optional, defaults shown):

- `PORT=3000`
- `CLIENT_ORIGIN=http://localhost:5173`

### Client

```bash
cd client
npm install
cp .env.example .env
npm run dev        # http://localhost:5173
```

`client/.env.example` documents `VITE_API_URL=http://localhost:3000`. No Vite proxy is used;
the browser calls the API directly on port 3000 and the server replies with CORS headers for the
single origin in `CLIENT_ORIGIN`.

## File organization

```
assignment9/
├── server/
│   ├── server.js       Express 5 app, routes, 404 fallback, error middleware
│   ├── booksStore.js   Async in-memory store with immutable updates and seed data
│   ├── validate.js     Hand-written validation for bodies, ids and query parameters
│   ├── package.json
│   └── package-lock.json
├── client/
│   ├── src/
│   │   ├── api/books.js        All fetch calls and the shared request helper
│   │   ├── components/         Filters, BookForm, BookList, StatsPanel
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── package-lock.json
├── .gitignore
└── README.md
```

## API summary

The server seeds six books across fantasy, science and fiction, with four read books and three
ratings. Data lives in memory and returns to the seed on restart. All store functions are async
and replace arrays/objects instead of mutating them.

| Method and path | Behaviour |
| --- | --- |
| `GET /api/books` | List with `genre`, `read`, `q`, `sort`, `order`, `limit`, `page` |
| `GET /api/books/:id` | One book; non-positive-integer id is 400, missing valid id is 404 |
| `POST /api/books` | Create; 201 + `Location`; duplicate title+author (case-insensitive) is 409 |
| `PUT /api/books/:id` | Replace with a complete body |
| `PATCH /api/books/:id` | Merge sent fields and validate the merged book as a whole |
| `DELETE /api/books/:id` | Delete; 204 with no body |
| `GET /api/stats` | Computed from current data on every request |
| `GET /api/crash` | Deliberately throws in an async handler to prove the 500 error middleware |

Unknown `/api` routes return `404 {"error":"Not found"}`. Malformed JSON returns
`400 {"error":"Malformed JSON body"}`. The four-parameter error middleware logs the error and
responds `500 {"error":"Something went wrong"}`.

## Testing evidence (curl --include)

Captured with the API on `PORT=4109` (default 3000) and `CLIENT_ORIGIN=http://localhost:5173` against a freshly started server (initial seed of six books).

### GET /api/stats — before any change

```bash
$ curl -i -X GET http://localhost:4109/api/stats
```

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 97
ETag: W/"61-x/fq7o/WXldz9Kl7RhOjZRQrX4M"
Date: Fri, 18 Dec 2026 18:08:44 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":6,"read":4,"unread":2,"averageRating":4,"byGenre":{"fantasy":3,"science":1,"fiction":2}}
```

### 200 list with a combination of query parameters

```bash
$ curl -i -X GET http://localhost:4109/api/books?genre=fantasy&read=true&sort=rating&order=desc
```

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 250
ETag: W/"fa-uRHGIIJnuHAE251sI4+NJgYWAwA"
Date: Fri, 18 Dec 2026 18:08:44 GMT
Connection: keep-alive
Keep-Alive: timeout=5

[{"id":1,"title":"The Hobbit","author":"J. R. R. Tolkien","year":1937,"genre":"fantasy","read":true,"rating":5},{"id":2,"title":"Harry Potter and the Philosopher's Stone","author":"J. K. Rowling","year":1997,"genre":"fantasy","read":true,"rating":4}]
```

### 200 for one book

```bash
$ curl -i -X GET http://localhost:4109/api/books/1
```

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 110
ETag: W/"6e-ifc3caofajoorIYMPwafSn0+dKo"
Date: Fri, 18 Dec 2026 18:08:45 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"id":1,"title":"The Hobbit","author":"J. R. R. Tolkien","year":1937,"genre":"fantasy","read":true,"rating":5}
```

### 400 for an invalid body (year below 1000)

```bash
$ curl -i -X POST http://localhost:4109/api/books -H "Content-Type: application/json" -d '{"title": "Bad Year", "author": "Someone", "year": 900, "genre": "fiction"}'
```

```http
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 57
ETag: W/"39-2hxkQVGUygT77eAZY8u2BQSh9Ts"
Date: Fri, 18 Dec 2026 18:08:45 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"year must be an integer between 1000 and 2026"}
```

### 400 for an invalid rating rule (rating without read)

```bash
$ curl -i -X POST http://localhost:4109/api/books -H "Content-Type: application/json" -d '{"title": "Bad Rating", "author": "Someone", "year": 2000, "genre": "fiction", "read": false, "rating": 5}'
```

```http
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 52
ETag: W/"34-EkD05VxVszGrIq87djsyCpaUirg"
Date: Fri, 18 Dec 2026 18:08:45 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"rating is allowed only when read is true"}
```

### 201 for a new book (Location header)

```bash
$ curl -i -X POST http://localhost:4109/api/books -H "Content-Type: application/json" -d '{"title": "Dune Messiah", "author": "Frank Herbert", "year": 1969, "genre": "science", "read": true, "rating": 4}'
```

```http
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Location: /api/books/7
Content-Type: application/json; charset=utf-8
Content-Length: 109
ETag: W/"6d-pQK0Mu+0p1h4EGf/EX7FsEXtHVs"
Date: Fri, 18 Dec 2026 18:08:45 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"id":7,"title":"Dune Messiah","author":"Frank Herbert","year":1969,"genre":"science","read":true,"rating":4}
```

### GET /api/stats — after the change (total increased)

```bash
$ curl -i -X GET http://localhost:4109/api/stats
```

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 97
ETag: W/"61-JI0GYr6mTaFCsFVmcwJZdibopqw"
Date: Fri, 18 Dec 2026 18:08:45 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":7,"read":5,"unread":2,"averageRating":4,"byGenre":{"fantasy":3,"science":2,"fiction":2}}
```

### 409 for a duplicate book (case-insensitive title + author)

```bash
$ curl -i -X POST http://localhost:4109/api/books -H "Content-Type: application/json" -d '{"title": "dune messiah", "author": "frank herbert", "year": 1969, "genre": "science"}'
```

```http
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 64
ETag: W/"40-Y8ZVtnRDFrTFCmvse+K/kdGoMVg"
Date: Fri, 18 Dec 2026 18:08:45 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"A book with the same title and author already exists"}
```

### 400 for a repeated query parameter

```bash
$ curl -i -X GET http://localhost:4109/api/books?genre=fiction&genre=history
```

```http
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 58
ETag: W/"3a-6mT0mDMdSpAfOdjXJoHaV9ooo4w"
Date: Fri, 18 Dec 2026 18:08:45 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Query parameter \"genre\" must not be repeated"}
```

### 400 for a non-positive id

```bash
$ curl -i -X GET http://localhost:4109/api/books/0
```

```http
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 46
ETag: W/"2e-X01JmUi9OuiXDDYmkWeU/7FdGQc"
Date: Fri, 18 Dec 2026 18:08:45 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book id must be a positive integer"}
```

### 404 for a missing book

```bash
$ curl -i -X GET http://localhost:4109/api/books/999
```

```http
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 26
ETag: W/"1a-9K7Ys+5Z9m3qczPTmMk82VGBL7g"
Date: Fri, 18 Dec 2026 18:08:45 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book not found"}
```

### PUT — replaces the entire book (optional fields reset to defaults)

```bash
$ curl -i -X PUT http://localhost:4109/api/books/7 -H "Content-Type: application/json" -d '{"title": "Children of Dune", "author": "Frank Herbert", "year": 1976, "genre": "science"}'
```

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 117
ETag: W/"75-/Cx59YZOBW3H1dqPvJEr0nhyxDw"
Date: Fri, 18 Dec 2026 18:08:45 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"id":7,"title":"Children of Dune","author":"Frank Herbert","year":1976,"genre":"science","read":false,"rating":null}
```

### PATCH on the same book — changes only the sent fields

```bash
$ curl -i -X PATCH http://localhost:4109/api/books/7 -H "Content-Type: application/json" -d '{"read": true, "rating": 5}'
```

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 113
ETag: W/"71-heOCgnrP2kHLuOn9SZnOuxcukEY"
Date: Fri, 18 Dec 2026 18:08:45 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"id":7,"title":"Children of Dune","author":"Frank Herbert","year":1976,"genre":"science","read":true,"rating":5}
```

### 204 for DELETE (no body)

```bash
$ curl -i -X DELETE http://localhost:4109/api/books/7
```

```http
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Date: Fri, 18 Dec 2026 18:08:45 GMT
Connection: keep-alive
Keep-Alive: timeout=5
```

### 404 when the same DELETE is repeated

```bash
$ curl -i -X DELETE http://localhost:4109/api/books/7
```

```http
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 26
ETag: W/"1a-9K7Ys+5Z9m3qczPTmMk82VGBL7g"
Date: Fri, 18 Dec 2026 18:08:45 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book not found"}
```

### 404 fallback for an unknown /api route

```bash
$ curl -i -X GET http://localhost:4109/api/does-not-exist
```

```http
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 21
ETag: W/"15-bm7tJgu8FHlq5QU+Y6gDxOGPfRc"
Date: Fri, 18 Dec 2026 18:08:45 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Not found"}
```

### 400 JSON (not HTML) for malformed JSON

```bash
$ curl -i -X POST http://localhost:4109/api/books -H "Content-Type: application/json" -d '{bad json'
```

```http
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 31
ETag: W/"1f-mmbNKNr5+JE5unTdzNmIUtedyt8"
Date: Fri, 18 Dec 2026 18:08:45 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Malformed JSON body"}
```

### 500 generic JSON from the deliberate /api/crash route

```bash
$ curl -i -X GET http://localhost:4109/api/crash
```

```http
HTTP/1.1 500 Internal Server Error
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 32
ETag: W/"20-cI8B1wZuBEyTE5ClDvphKZx7wd0"
Date: Fri, 18 Dec 2026 18:08:45 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Something went wrong"}
```


## CORS preflight evidence

The browser sends an OPTIONS preflight automatically before a JSON POST such as adding a book. During client testing the Network tab showed this OPTIONS request succeeding with 204 before the POST. The same preflight captured with curl is below.

### OPTIONS preflight for POST /api/books

```bash
$ curl -i -X OPTIONS http://localhost:4109/api/books -H "Origin: http://localhost:5173" -H "Access-Control-Request-Method: POST" -H "Access-Control-Request-Headers: content-type"
```

```http
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin, Access-Control-Request-Headers
Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE
Access-Control-Allow-Headers: content-type
Content-Length: 0
Date: Fri, 18 Dec 2026 18:08:45 GMT
Connection: keep-alive
Keep-Alive: timeout=5
```


## Reasoning questions

1. **Parameters.** The book's `id` identifies one specific resource, so it belongs in the path
   (`/api/books/3`); `genre`, `sort`, `order`, `limit` and `page` only modify how the collection
   is listed or paged, so they are query parameters. If `id` were in the query string
   (`/api/books?id=3`), it would look like a filter on the collection, the `Location` header
   would be less natural, and it would collide conceptually with other query filters.
2. **Body parsing.** I moved `express.json()` below the routes in a copy of the server.
   `req.body` was `undefined` inside `POST /api/books`, so my validation returned `400
   {"error":"Request body must be a JSON object"}` instead of creating a book. Without the
   parser before the routes, a valid JSON request body is never turned into `req.body`.
3. **One response.** Removing the `return` after the early 404 in `GET /api/books/:id` made the
   client still receive the `404 {"error":"Book not found"}`, but the handler continued and
   called `res.json(book)` a second time. The server logged `ERR_HTTP_HEADERS_SENT: Cannot set
   headers after they are sent to the client`; once a response is sent, later calls cannot
   change it and are programming errors.
4. **PUT and PATCH.** PATCH is better for small changes such as toggling `read` or setting a
   rating on an existing book, because only those fields have to be sent. PUT is better when a
   client replaces the whole resource, for example an edit form that submits every field and
   intentionally resets omitted optional fields to their defaults.
5. **CORS.** When I ran the client on a different port than `CLIENT_ORIGIN`, the browser console
   showed `Access to fetch at 'http://localhost:4109/api/stats' from origin
   'http://localhost:5174' has been blocked by CORS policy: The 'Access-Control-Allow-Origin'
   header has a value 'http://localhost:5173' that is not equal to the supplied origin.` The
   server still logged and answered the request because CORS is enforced by the browser; `curl`
   ignores CORS headers and keeps working.
6. **Validation.** Client-side checks improve the experience but can be bypassed with DevTools,
   `curl` or an old client, so the server must validate again for data integrity. The server also
   checks rules the client cannot know reliably, such as case-insensitive duplicates and the
   rating rule on a merged PATCH.
7. **State.** Restarting the server brought the list back to the original six seed books and
   discarded every created, edited or deleted book. The data lived only in the Node process's
   memory (re-created from `SEED_BOOKS` at startup); keeping changes would require persistent
   storage such as a database.

## Self-study notes

- **Safe query strings with `URLSearchParams`.** In `client/src/api/books.js` I add every
  non-empty filter to a `URLSearchParams` object and call `.toString()`, which encodes spaces,
  accent characters and special symbols safely (for example `q=the hobbit` becomes
  `q=the+hobbit`).
- **Sorting strings with `localeCompare`.** Title and author sorting use
  `String(...).localeCompare(String(...), 'en', { sensitivity: 'base' })`, with the numeric id as
  a tie-breaker so equal titles keep a deterministic order. `rating` is compared numerically
  and `null` ratings are always placed last.
- **Vite environment variables.** I read `import.meta.env.VITE_API_URL` in `request` code and
  documented it in `.env.example`. Vite only exposes variables whose names start with `VITE_`,
  which prevents accidental exposure of unrelated environment variables to the browser bundle.
- **Empty 204 responses.** Express 5 accepts `res.status(204).end()` to finish a request with no
  body. The client request helper checks `response.status === 204` and returns `null` before
  calling `response.text()`/`JSON.parse`.
- **Cancelling fetch.** Pending list requests receive an `AbortController.signal`; the effect
  cleanup calls `controller.abort()`. The rejected fetch has `error.name === 'AbortError'`, which
  the catch block ignores, so an older slow response can never overwrite a newer filter result.

## Challenges

1. **Validation on PATCH.** A PATCH must merge the sent fields with the existing book and
   validate the result as a full book, otherwise updating `read` to `false` while a rating
   exists would slip through. I kept `validate.js` returning a complete normalized book from
   `validatePatchBook`, and ignored unknown fields and any `id` in the body.
2. **Immutable in-memory store.** Every store function returns copies and replaces the module
   `books` array with a new array instead of pushing/splicing/sorting it in place.
3. **Stale responses and CORS together.** Filters fire fast successive requests; using
   `AbortController` in the list effect avoided flicker from late responses, while the server's
   exact `CLIENT_ORIGIN` CORS configuration let the separate Vite origin talk to the API without
   a proxy.
4. **Errors as JSON.** Express can answer with HTML for malformed JSON by default; adding the
   four-parameter error middleware mapped `entity.parse.failed` to `400 {"error":"Malformed JSON
   body"}` and unexpected failures (including the deliberate `/api/crash` route) to generic 500
   JSON.
5. **Pagination and sorting edge cases.** Repeated query parameters arrive as arrays, so the
   validator checks `Array.isArray` for every known parameter, and rating sorting treats `null`
   specially without mutating the stored array.

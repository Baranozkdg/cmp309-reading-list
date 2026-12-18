# Assignment 10 — Reading List with MongoDB and Mongoose

**Student:** Baran Ozakdag (230408039@st.biruni.edu.tr)

## How to install and run

> **Local database note:** Docker Desktop is not installed on the machine where this submission
> was tested. The repository still contains the required `compose.yaml` (image `mongo:8`, port
> published only to `127.0.0.1:27017`, named volume). For local testing I started the same
> MongoDB 8.0 server directly with `mongod --dbpath ... --bind_ip 127.0.0.1 --port 27017` and
> used the default `MONGODB_URI`. On a machine with Docker, `docker compose up -d` is all that is
> needed.

### 1. Database

```bash
docker compose up -d          # starts MongoDB 8 on 127.0.0.1:27017
```

### 2. Server

```bash
cd server
npm install
cp .env.example .env          # edit values if needed; .env is git-ignored
npm run seed                  # empties collections and inserts 4 authors + 8 books
npm start                     # http://localhost:3000
# development:
npm run dev
```

Environment variables in `server/.env` (documented in `server/.env.example`):

| Variable | Default |
| --- | --- |
| `PORT` | `3000` |
| `CLIENT_ORIGIN` | `http://localhost:5173` |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/readinglist` |

The scripts use `node --env-file=.env`. The server connects to MongoDB and runs
`Author.init()` / `Book.init()` before it starts listening; on connection failure it prints a
clear error and exits with a non-zero code. `MONGODB_URI` is not committed: only the example
file with placeholders is in Git.

### 3. Client

```bash
cd client
npm install
cp .env.example .env
npm run dev                   # http://localhost:5173
```

`client/.env.example` documents `VITE_API_URL=http://localhost:3000`. No Vite proxy is used;
the server sends CORS headers for the exact `CLIENT_ORIGIN`.

## File organization

```
lab10/
├── compose.yaml               MongoDB 8 service, 127.0.0.1:27017:27017, named volume
├── server/
│   ├── models/
│   │   ├── toJSON.js          Shared transform: id, no _id/__v
│   │   ├── Author.js          Author schema, validators and unique name index
│   │   └── Book.js            Book schema, rating/tags validators, unique title+author index
│   ├── middleware/validateId.js
│   ├── routes/authors.js      Author CRUD + referential check
│   ├── routes/books.js        Book CRUD, queries and paging
│   ├── routes/stats.js        Statistics via aggregation
│   ├── dbErrors.js            One error-translation helper used by every route
│   ├── seed.js                Repeatable seed, disconnects when done
│   ├── server.js              Connect → init indexes → middleware → routes → fallbacks
│   ├── .env.example
│   ├── package.json
│   └── package-lock.json
├── client/
│   ├── src/
│   │   ├── api/request.js     Shared fetch helper, ApiError, query builder
│   │   ├── api/books.js       Book + stats calls, returns X-Total-Count
│   │   ├── api/authors.js     Author calls
│   │   ├── components/        AuthorsPanel, Filters, BookForm, BookList, StatsPanel
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── styles.css
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── package-lock.json
├── .gitignore                 node_modules, dist, .env and .env.local
└── README.md
```

The old `booksStore.js` and `validate.js` from Assignment 9 were removed in a commit of their
own. Validation now lives in the Mongoose schemas (types, required, min/max, minlength/maxlength,
enum, defaults, rating custom validators, tags max-5 validator) and in the route checks for id
format, author existence and deleting an author with books.

## API summary

| Method and path | Behaviour |
| --- | --- |
| `GET /api/authors` | All authors sorted by name |
| `GET /api/authors/:id` | One author; malformed id 400, missing 404 |
| `POST /api/authors` | Create; 201 + `Location`; duplicate name 409 |
| `PATCH /api/authors/:id` | Change only sent fields; 200 |
| `DELETE /api/authors/:id` | 204, or 409 while any book still references the author |
| `GET /api/books` | Filter/sort/page; `X-Total-Count` header has pre-paging total |
| `GET /api/books/:id` | One book with populated author `{ id, name }` |
| `POST /api/books` | Create; 201 + `Location`; duplicate 409; bad author 400 |
| `PUT /api/books/:id` | Complete replace; omitted optional fields return to defaults |
| `PATCH /api/books/:id` | Merge sent fields, validate whole book, save |
| `DELETE /api/books/:id` | 204 with no body; missing 404 |
| `GET /api/stats` | Computed from the database on every request |

Query parameters for `GET /api/books`: `genre`, `read`, `author` (author id), `tag`, `q`
(case-insensitive title search with the input escaped before building the regex), `sort`
(`title`, `year`, `rating`, `createdAt`; default `createdAt`), `order` (`asc` default, `desc`),
`limit` (1–50, default 10) and `page` (default 1). Invalid or repeated parameters are 400.

**Books without a rating when sorting by rating:** MongoDB sorts `null` below every number. So
in ascending order unrated books appear **first**, and in descending order they appear **last**.
I kept the database's native sort instead of adding custom handling; this is why the spec for
Assignment 10 asks us to document where they appear rather than forcing them last.

Error responses always have `{ "error": "message" }`; validation failures add
`"details": [...]` (one message per failing field). `dbErrors.js` translates `ValidationError`
and `CastError` to 400 and duplicate key `11000` to 409; anything else goes to the 500 handler.

## Testing evidence (curl --include)

Captured with the API on `PORT=4110` (default 3000), `CLIENT_ORIGIN=http://localhost:5173`, `MONGODB_URI=mongodb://127.0.0.1:27017/readinglist` after `npm run seed` (4 authors, 8 books).

### GET /api/stats — before the changes

```bash
$ curl -i -X GET http://localhost:4110/api/stats
```

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 99
ETag: W/"63-K39LvhivnIxP8GPg/iDElHidxPM"
Date: Fri, 18 Dec 2026 18:08:47 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":8,"read":5,"unread":3,"averageRating":4.2,"byGenre":{"fantasy":3,"fiction":3,"science":2}}
```

### 200 list with a combination of query parameters and X-Total-Count

```bash
$ curl -i -X GET http://localhost:4110/api/books?genre=fantasy&read=true&sort=title&order=asc&limit=2&page=1
```

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
X-Total-Count: 3
Content-Type: application/json; charset=utf-8
Content-Length: 614
ETag: W/"266-bKoRSXYg/8mXpsmlDJG0KFNUZT4"
Date: Fri, 18 Dec 2026 18:08:47 GMT
Connection: keep-alive
Keep-Alive: timeout=5

[{"title":"Harry Potter and the Philosopher's Stone","author":{"id":"6b2576aefd1e6bbfaa439d51","name":"J. K. Rowling"},"year":1997,"genre":"fantasy","read":true,"rating":4,"tags":["magic","young-adult"],"createdAt":"2026-12-18T18:08:46.257Z","updatedAt":"2026-12-18T18:08:46.257Z","id":"6b2576aefd1e6bbfaa439d56"},{"title":"The Fellowship of the Ring","author":{"id":"6b2576aefd1e6bbfaa439d50","name":"J. R. R. Tolkien"},"year":1954,"genre":"fantasy","read":true,"rating":5,"tags":["classic","fantasy"],"createdAt":"2026-12-18T18:08:46.257Z","updatedAt":"2026-12-18T18:08:46.257Z","id":"6b2576aefd1e6bbfaa439d55"}]
```

### 200 for one book with the populated author

```bash
$ curl -i -X GET http://localhost:4110/api/books/6b2576aefd1e6bbfaa439d54
```

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 295
ETag: W/"127-KyB+aDP/wxbxIibd3z+MZl/yc9Q"
Date: Fri, 18 Dec 2026 18:08:47 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"title":"The Hobbit","author":{"id":"6b2576aefd1e6bbfaa439d50","name":"J. R. R. Tolkien"},"year":1937,"genre":"fantasy","read":true,"rating":5,"tags":["classic","fantasy","adventure"],"createdAt":"2026-12-18T18:08:46.256Z","updatedAt":"2026-12-18T18:08:46.256Z","id":"6b2576aefd1e6bbfaa439d54"}
```

### GET /api/authors — sorted by name

```bash
$ curl -i -X GET http://localhost:4110/api/authors
```

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 592
ETag: W/"250-nixKipTk5uLbCUf7QgOCNEx3ALI"
Date: Fri, 18 Dec 2026 18:08:47 GMT
Connection: keep-alive
Keep-Alive: timeout=5

[{"name":"Frank Herbert","born":1920,"createdAt":"2026-12-18T18:08:46.244Z","updatedAt":"2026-12-18T18:08:46.244Z","id":"6b2576aefd1e6bbfaa439d52"},{"name":"George Orwell","born":1903,"createdAt":"2026-12-18T18:08:46.244Z","updatedAt":"2026-12-18T18:08:46.244Z","id":"6b2576aefd1e6bbfaa439d53"},{"name":"J. K. Rowling","born":1965,"createdAt":"2026-12-18T18:08:46.244Z","updatedAt":"2026-12-18T18:08:46.244Z","id":"6b2576aefd1e6bbfaa439d51"},{"name":"J. R. R. Tolkien","born":1892,"createdAt":"2026-12-18T18:08:46.243Z","updatedAt":"2026-12-18T18:08:46.243Z","id":"6b2576aefd1e6bbfaa439d50"}]
```

### 400 for a malformed id

```bash
$ curl -i -X GET http://localhost:4110/api/books/not-an-object-id
```

```http
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 22
ETag: W/"16-HvxzzVYLEXteKjq0hMYNikFu544"
Date: Fri, 18 Dec 2026 18:08:47 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Invalid id"}
```

### 404 for a well-formed id that does not exist

```bash
$ curl -i -X GET http://localhost:4110/api/books/000000000000000000000000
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
Date: Fri, 18 Dec 2026 18:08:47 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book not found"}
```

### 400 for a repeated query parameter

```bash
$ curl -i -X GET http://localhost:4110/api/books?genre=fiction&genre=history
```

```http
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 58
ETag: W/"3a-6mT0mDMdSpAfOdjXJoHaV9ooo4w"
Date: Fri, 18 Dec 2026 18:08:47 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Query parameter \"genre\" must not be repeated"}
```

### 400 for an invalid body (year in the future) with details

```bash
$ curl -i -X POST http://localhost:4110/api/books -H "Content-Type: application/json" -d '{"title": "Future Book", "author": "6b2576aefd1e6bbfaa439d52", "year": 3000, "genre": "science"}'
```

```http
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 90
ETag: W/"5a-b6FgRqfxHwDYmzG3JcA4NawwKWg"
Date: Fri, 18 Dec 2026 18:08:47 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Validation failed","details":["year must be between 1000 and the current year"]}
```

### 400 for a rating sent for a book that is not read

```bash
$ curl -i -X POST http://localhost:4110/api/books -H "Content-Type: application/json" -d '{"title": "Unread Rated", "author": "6b2576aefd1e6bbfaa439d52", "year": 2000, "genre": "fiction", "read": false, "rating": 4}'
```

```http
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 84
ETag: W/"54-dmkuE/jrwkkwh58WNLgzObdOStE"
Date: Fri, 18 Dec 2026 18:08:47 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Validation failed","details":["rating is allowed only when read is true"]}
```

### 400 for a book whose author id does not exist

```bash
$ curl -i -X POST http://localhost:4110/api/books -H "Content-Type: application/json" -d '{"title": "Ghost Author Book", "author": "000000000000000000000000", "year": 2000, "genre": "fiction"}'
```

```http
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 33
ETag: W/"21-jqjIm7gflH5qz/cWGbdYXRXiACw"
Date: Fri, 18 Dec 2026 18:08:47 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Author does not exist"}
```

### 201 for a new book (Location header)

```bash
$ curl -i -X POST http://localhost:4110/api/books -H "Content-Type: application/json" -d '{"title": "Dune Messiah", "author": "6b2576aefd1e6bbfaa439d52", "year": 1969, "genre": "science", "read": true, "rating": 4, "tags": ["Classic", "Sequel"]}'
```

```http
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Location: /api/books/6b2576b04aaebdcda33f8846
Content-Type: application/json; charset=utf-8
Content-Length: 281
ETag: W/"119-YQ4/Y2xvJPXGeeVHeOAOnBTALKQ"
Date: Fri, 18 Dec 2026 18:08:48 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"title":"Dune Messiah","author":{"id":"6b2576aefd1e6bbfaa439d52","name":"Frank Herbert"},"year":1969,"genre":"science","read":true,"rating":4,"tags":["classic","sequel"],"createdAt":"2026-12-18T18:08:48.008Z","updatedAt":"2026-12-18T18:08:48.008Z","id":"6b2576b04aaebdcda33f8846"}
```

### 409 for a duplicate book (case-insensitive title)

```bash
$ curl -i -X POST http://localhost:4110/api/books -H "Content-Type: application/json" -d '{"title": "dune messiah", "author": "6b2576aefd1e6bbfaa439d52", "year": 1969, "genre": "science"}'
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
Date: Fri, 18 Dec 2026 18:08:48 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"A book with this title already exists for this author"}
```

### PUT — complete replacement; omitted optional fields return to defaults

```bash
$ curl -i -X PUT http://localhost:4110/api/books/6b2576b04aaebdcda33f8846 -H "Content-Type: application/json" -d '{"title": "Dune Messiah", "author": "6b2576aefd1e6bbfaa439d52", "year": 1969, "genre": "science"}'
```

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 267
ETag: W/"10b-Vm/lKr92A350+YJ9w1HNMPHl1ZQ"
Date: Fri, 18 Dec 2026 18:08:48 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"title":"Dune Messiah","author":{"id":"6b2576aefd1e6bbfaa439d52","name":"Frank Herbert"},"year":1969,"genre":"science","read":false,"rating":null,"tags":[],"createdAt":"2026-12-18T18:08:48.008Z","updatedAt":"2026-12-18T18:08:48.094Z","id":"6b2576b04aaebdcda33f8846"}
```

### PATCH on the same book — only sent fields change

```bash
$ curl -i -X PATCH http://localhost:4110/api/books/6b2576b04aaebdcda33f8846 -H "Content-Type: application/json" -d '{"read": true, "rating": 5}'
```

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 263
ETag: W/"107-6cKBC2HasRCSmhgHGZn/CkEZURQ"
Date: Fri, 18 Dec 2026 18:08:48 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"title":"Dune Messiah","author":{"id":"6b2576aefd1e6bbfaa439d52","name":"Frank Herbert"},"year":1969,"genre":"science","read":true,"rating":5,"tags":[],"createdAt":"2026-12-18T18:08:48.008Z","updatedAt":"2026-12-18T18:08:48.126Z","id":"6b2576b04aaebdcda33f8846"}
```

### 400 for rating on a PATCH when read is set to false

```bash
$ curl -i -X PATCH http://localhost:4110/api/books/6b2576b04aaebdcda33f8846 -H "Content-Type: application/json" -d '{"read": false}'
```

```http
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 84
ETag: W/"54-dmkuE/jrwkkwh58WNLgzObdOStE"
Date: Fri, 18 Dec 2026 18:08:48 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Validation failed","details":["rating is allowed only when read is true"]}
```

### 409 when deleting an author who still has books

```bash
$ curl -i -X DELETE http://localhost:4110/api/authors/6b2576aefd1e6bbfaa439d50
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
Date: Fri, 18 Dec 2026 18:08:48 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Cannot delete an author who still has books"}
```

### 201 for creating a new author

```bash
$ curl -i -X POST http://localhost:4110/api/authors -H "Content-Type: application/json" -d '{"name": "Ursula K. Le Guin", "born": 1929}'
```

```http
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Location: /api/authors/6b2576b04aaebdcda33f8848
Content-Type: application/json; charset=utf-8
Content-Length: 150
ETag: W/"96-hXc7HUoAE5wFout4H8yH9/5n3L8"
Date: Fri, 18 Dec 2026 18:08:48 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"name":"Ursula K. Le Guin","born":1929,"createdAt":"2026-12-18T18:08:48.204Z","updatedAt":"2026-12-18T18:08:48.204Z","id":"6b2576b04aaebdcda33f8848"}
```

### PATCH an author

```bash
$ curl -i -X PATCH http://localhost:4110/api/authors/6b2576b04aaebdcda33f8848 -H "Content-Type: application/json" -d '{"born": 1930}'
```

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 150
ETag: W/"96-ZlhGPLyq+cBEh+MDwfaiScHJZPg"
Date: Fri, 18 Dec 2026 18:08:48 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"name":"Ursula K. Le Guin","born":1930,"createdAt":"2026-12-18T18:08:48.204Z","updatedAt":"2026-12-18T18:08:48.242Z","id":"6b2576b04aaebdcda33f8848"}
```

### DELETE an unused author (204 no body)

```bash
$ curl -i -X DELETE http://localhost:4110/api/authors/6b2576b04aaebdcda33f8848
```

```http
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Date: Fri, 18 Dec 2026 18:08:48 GMT
Connection: keep-alive
Keep-Alive: timeout=5
```

### DELETE the new book (204 no body)

```bash
$ curl -i -X DELETE http://localhost:4110/api/books/6b2576b04aaebdcda33f8846
```

```http
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Date: Fri, 18 Dec 2026 18:08:48 GMT
Connection: keep-alive
Keep-Alive: timeout=5
```

### 404 when the same DELETE is repeated

```bash
$ curl -i -X DELETE http://localhost:4110/api/books/6b2576b04aaebdcda33f8846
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
Date: Fri, 18 Dec 2026 18:08:48 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book not found"}
```

### GET /api/stats — after the changes

```bash
$ curl -i -X GET http://localhost:4110/api/stats
```

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 99
ETag: W/"63-K39LvhivnIxP8GPg/iDElHidxPM"
Date: Fri, 18 Dec 2026 18:08:48 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":8,"read":5,"unread":3,"averageRating":4.2,"byGenre":{"fantasy":3,"fiction":3,"science":2}}
```

### 404 fallback for an unknown /api route

```bash
$ curl -i -X GET http://localhost:4110/api/does-not-exist
```

```http
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 21
ETag: W/"15-bm7tJgu8FHlq5QU+Y6gDxOGPfRc"
Date: Fri, 18 Dec 2026 18:08:48 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Not found"}
```

### 400 JSON for malformed JSON

```bash
$ curl -i -X POST http://localhost:4110/api/books -H "Content-Type: application/json" -d '{bad json'
```

```http
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 31
ETag: W/"1f-mmbNKNr5+JE5unTdzNmIUtedyt8"
Date: Fri, 18 Dec 2026 18:08:48 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Malformed JSON body"}
```


## mongosh evidence

`mongosh` was run against the local MongoDB 8.0 server (`MONGODB_URI` from the untracked `.env`) after the API tests above.

### db.books.findOne() — author is stored as an ObjectId reference

```bash
$ mongosh "mongodb://127.0.0.1:27017/readinglist" --quiet --eval 'db.books.findOne()'
```

```js
{
  _id: ObjectId('6b2576aefd1e6bbfaa439d54'),
  title: 'The Hobbit',
  author: ObjectId('6b2576aefd1e6bbfaa439d50'),
  year: 1937,
  genre: 'fantasy',
  read: true,
  rating: 5,
  tags: [ 'classic', 'fantasy', 'adventure' ],
  __v: 0,
  createdAt: ISODate('2026-12-18T18:08:46.256Z'),
  updatedAt: ISODate('2026-12-18T18:08:46.256Z')
}
```

### db.authors.findOne() — author collection document

```bash
$ mongosh "mongodb://127.0.0.1:27017/readinglist" --quiet --eval 'db.authors.findOne()'
```

```js
{
  _id: ObjectId('6b2576aefd1e6bbfaa439d50'),
  name: 'J. R. R. Tolkien',
  born: 1892,
  __v: 0,
  createdAt: ISODate('2026-12-18T18:08:46.243Z'),
  updatedAt: ISODate('2026-12-18T18:08:46.243Z')
}
```

### db.books.getIndexes() — unique (author, title) index with case-insensitive collation

```bash
$ mongosh "mongodb://127.0.0.1:27017/readinglist" --quiet --eval 'db.books.getIndexes()'
```

```js
[
  { v: 2, key: { _id: 1 }, name: '_id_' },
  {
    v: 2,
    key: { author: 1, title: 1 },
    name: 'author_1_title_1',
    unique: true,
    collation: {
      locale: 'en',
      caseLevel: false,
      caseFirst: 'off',
      strength: 2,
      numericOrdering: false,
      alternate: 'non-ignorable',
      maxVariable: 'punct',
      normalization: false,
      backwards: false,
      version: '57.1'
    }
  }
]
```


## Reasoning questions

1. **Persistence.** Docker Desktop is not installed on my test machine, so I tested persistence
   with the same MongoDB 8.0 server started directly: restarting the API server kept every
   document, and restarting `mongod` with the same `--dbpath` also kept them. In `compose.yaml`
   the service mounts the named volume `mongo-data:/data/db`, so `docker compose down` (without
   `-v`) removes the container but keeps the volume and its data, while `docker compose down -v`
   deletes the named volume, so the next `up -d` starts with an empty database.
2. **`unique`.** My scratch script tried to create a second "the hobbit" for the same author and
   received `MongoServerError` with code `11000` and keyPattern `{"author":1,"title":1}`.
   `unique` is an index property enforced by MongoDB at write time, not a Mongoose schema
   validator, so Mongoose's `ValidationError` path never sees it and the check is race-safe.
   My `handleDbError` helper detects `error.code === 11000` and answers `409` with a message
   chosen from the duplicated key.
3. **Update validators.** With `findByIdAndUpdate(id, { year: 3000 })` and no options, the
   scratch script saw the invalid future year actually saved; adding `{ runValidators: true }`
   raised `ValidationError: year must be between 1000 and the current year`. `find → change →
   save()` is required because `save()` validates the whole document, including the rating
   validator that depends on the document's `read` value and defaults on replacement.
4. **Not found vs invalid.** A malformed id such as `not-an-object-id` fails
   `mongoose.isObjectIdOrHexString` in `validateId` and returns `400 {"error":"Invalid id"}`.
   A well-formed 24-hex id that matches nothing passes `validateId`, the query returns `null`,
   and the route answers `404 {"error":"Book not found"}`. Mongoose would throw a `CastError`
   for a malformed id in `findById`, which my helper also translates to 400, but `validateId`
   catches it earlier.
5. **Embedding vs referencing.** Tags are a small (maximum 5), bounded list that belongs only to
   one book and is always read with it, so embedding avoids a second collection and joins. An
   author is a separate entity shared by several books with its own CRUD routes and uniqueness
   rule, so a reference plus `populate` avoids duplicating author data. If tags became a shared,
   curated taxonomy with their own metadata and rename rules, I would switch tags to references.
6. **Integrity and `populate`.** After I deleted a temporary author directly while a book still
   referenced it, `Book.findById(...).populate('author')` returned `author: null` (no exception),
   which shows the integrity check on delete is our responsibility. For ten books `populate`
   does not send ten queries: Mongoose sends the `books.find(...)` query and then one
   `authors.find({ _id: { $in: [...] } })` query (two queries total, as shown by
   `mongoose.set('debug', true)` in the scratch run).
7. **Secrets and configuration.** `server/.env` contains `MONGODB_URI` and is ignored by
   `.gitignore`; the committed `server/.env.example` only has placeholder/default values
   (`mongodb://127.0.0.1:27017/readinglist`). A classmate copies the example to `.env` and edits
   the URI (or sets the environment variable), and a hosted database only changes that value,
   with no code edit and no password in Git.

## Self-study notes

- **Case-insensitive title uniqueness.** I added a compound unique index on `{ author: 1,
  title: 1 }` with the collation `{ locale: 'en', strength: 2 }` in the schema; `Model.init()`
  builds it before the server listens. The duplicate test with lowercase `"the hobbit"` returned
  409 from the same index, and `db.books.getIndexes()` shows the collation on the index.
- **Statistics with aggregation.** `/api/stats` uses a `$match` plus `$group` with `$avg` for
  the average rating and a `$group` by `$genre` for the counts, run in parallel with
  `countDocuments` using `Promise.all`; it avoids loading every book into Node.
- **`isValidObjectId` vs `isObjectIdOrHexString`.** `mongoose.isValidObjectId` accepts other
  values as well (for example any 12-byte string or number), which would let malformed ids
  reach a query; I used `mongoose.isObjectIdOrHexString` in `validateId` and for the `author`
  filter so only real 24-hex ObjectId strings are accepted.
- **Observing `populate` queries.** Setting `mongoose.set('debug', true)` printed the
  `books.find(...)` query followed by one `authors.find({ _id: { $in: [...] } })` query,
  confirming the batched two-query behaviour of `populate`.
- **`lean()` and `toJSON`.** `lean()` returns plain objects without Mongoose document
  hydration, so the schema `toJSON` transform would not run and `_id`, `__v` and raw populated
  fields could leak to the client. I keep hydrated documents so the shared transform exposes
  `id` and the compact populated author `{ id, name }`.
- **Reading MongoDB logs.** `docker compose logs` would show the container's MongoDB output; on
  this machine I inspected the equivalent local `mongod.log` and server logs while debugging
  duplicate-key and validation errors.

## Challenges

1. **Local MongoDB without Docker.** Docker Desktop was unavailable, so I ran the official
   MongoDB 8.0 `mongod` binary locally on `127.0.0.1:27017` for testing while still shipping the
   required `compose.yaml`. The server code only depends on `MONGODB_URI`, so switching to
   Docker or Atlas changes configuration, not code.
2. **Preserving the API contract.** Moving from an in-memory store to MongoDB had to keep the
   same routes, status codes, error shape and `{ id, ... }` JSON format. Extracting one shared
   `toJSON` transform removed `_id`/`__v` and turned the populated author into `{ id, name }`
   for both resources.
3. **Validation on updates.** `PATCH` and `PUT` use `find → change → save()` and `validate()`
   so the rating-requires-read rule still works when only `read` or only `rating` is sent, and
   `PUT` resets omitted optional fields to defaults.
4. **Current year in schema validators.** The maximum year must follow the current year; I
   computed it when the schema loads and used it in `min`/`max` messages. Invalid values come
   back as Mongoose `ValidationError` and are translated into 400 with `details`.
5. **Pagination header in the browser.** The client reads `X-Total-Count`, which browsers hide
   on cross-origin responses unless the server exposes it; adding `exposedHeaders:
   ['X-Total-Count']` to the `cors` configuration made the paging controls work. I also return
   to the previous page when the last book on a page is deleted.

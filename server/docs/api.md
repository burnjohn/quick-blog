# REST API reference

Every route the server exposes today, read from `src/routes/*.js` and the controllers they call. Base URL in local development is `http://localhost:5001`.

## Conventions

| Topic | Behaviour | Source |
|-------|-----------|--------|
| Mounting | `/` goes to `appRoutes`, `/api/admin/analytics` to `analyticsRoutes` (mounted before `/api/admin`), `/api/admin` to `adminRoutes`, `/api/blog` to `blogRoutes` | `server.js`, `src/app.js` |
| Body format | JSON (`express.json`, 10 MB limit). `POST /api/blog/add` is the only `multipart/form-data` route | `server.js` |
| Auth | `Authorization: Bearer <jwt>`. A raw token without the `Bearer ` prefix is also accepted | `src/middleware/auth.js` |
| Global rate limit | 100 requests per minute per IP on everything under `/api` (`server.js` only; the test app has none) | `src/middleware/rateLimiter.js` (`apiLimiter`) |
| Success envelope | `{ "success": true, ... }`. Payload keys sit at the top level, not under `data` | controllers |
| Error envelope | `{ "success": false, "message": "..." }`. Validators add `errors: string[]`. In `NODE_ENV=development` the error handler adds `stack` | `src/middleware/errorHandler.js` |
| Image URLs | Every `image` field in a response is absolute (`SERVER_URL` or `protocol://host` + stored path) | `src/utils/imageUrl.js` |
| IDs | MongoDB ObjectIds as 24-char hex strings. A malformed id fails with a 500 (CastError), not a 400 | see [Known gaps](#known-gaps) |

Most write operations use `POST` with the id in the JSON body (`{ "id": "..." }`) instead of `PUT`/`DELETE` with the id in the path.

### Common error responses

| Status | When | Body |
|--------|------|------|
| 400 | Validator rejected input | `{ success: false, message: "Validation failed", errors: [...] }` (blog and comment validators). The view and analytics validators answer with a single `message` and no `errors` |
| 401 | Missing, invalid or expired token on a protected route | `message`: `No token provided`, `Invalid token` or `Token expired` |
| 403 | Valid token but the wrong role (`/api/admin/analytics*` only) | `message`: `Forbidden: insufficient permissions` |
| 404 | Unknown route | `message`: `Route not found: <METHOD> <url>` |
| 404 | Blog id is well formed but no document exists | `message`: `Blog not found` |
| 429 | Rate limiter tripped | `message` from the limiter (see [auth-and-security.md](./auth-and-security.md#rate-limiting)); `RateLimit-*` headers are set |
| 500 | Any thrown error: CastError, Multer error, Gemini error, CORS rejection | `message` is `err.message` |

## Health

### `GET /`

| | |
|-|-|
| Auth | none |
| Rate limit | none (not under `/api`) |
| Controller | `appController.healthCheck` |

Response 200:

```json
{ "success": true, "message": "API is Working", "version": "1.0.0", "timestamp": "2026-11-20T22:51:34.255Z" }
```

## Public blog

### `GET /api/blog/all`

Lists published posts (`isPublished: true`).

| | |
|-|-|
| Auth | none |
| Rate limit | `apiLimiter` only |
| Validator | none |
| Query | none. There is no pagination, filtering or explicit sort |
| Controller | `blogController.getAllBlogs` |

Response 200:

```json
{
  "success": true,
  "count": 34,
  "blogs": [
    {
      "_id": "...", "title": "...", "subTitle": "...", "description": "<p>HTML…</p>",
      "category": "Lifestyle", "author": "<userId>", "authorName": "Michael Brown",
      "image": "http://localhost:5001/uploads/seed/photos/<slug>.jpg",
      "isPublished": true, "views": 42, "createdAt": "...", "updatedAt": "...", "__v": 0
    }
  ]
}
```

`description` is the full HTML body. Clients that render cards build their own excerpt.

### `GET /api/blog/:blogId`

Returns one post by id and counts a view.

| | |
|-|-|
| Auth | none required; `optionalAuth` reads a token if one is sent |
| Params | `blogId`: ObjectId |
| Controller | `blogController.getBlogById` |

- View counting: WHEN the request has no valid token AND the post is published, `views` is incremented by 1 atomically and the response carries the new value. A valid token (any role, i.e. a panel user) or an unpublished post leaves `views` unchanged. An invalid or expired token is treated as no token (still 200).
- 200 `{ success: true, blog: { ...same shape as above } }`
- 404 `{ success: false, message: "Blog not found" }`
- 500 when `blogId` is not a valid ObjectId (CastError)

This route does not check `isPublished`, so drafts can be read by anyone who knows the id. See [Known gaps](#known-gaps).

### `POST /api/blog/view`

Records one anonymous view of a published post. The client calls it once when an article page opens.

| | |
|-|-|
| Auth | none |
| Rate limit | `viewLimiter`: 30 per minute per IP, plus `apiLimiter` |
| Validator | `validateViewInput` (`src/validators/viewValidator.js`) |
| Body | `{ "blogId": "<ObjectId>" }` |
| Controller | `viewController.recordView` |

At most one view is stored per visitor, post and UTC day. The visitor is an HMAC of IP, user agent and day, so no raw IP or user agent is stored (see [auth-and-security.md](./auth-and-security.md#visitor-hashing-post-views)). A repeat call the same day still answers 200 and stores nothing. A failed write is logged and also answers 200.

- 200 `{ success: true, message: "View recorded" }`
- 400 `{ success: false, message: "A valid blogId is required" }` when `blogId` is missing, not a string or not a 24-character ObjectId
- 404 `{ success: false, message: "Blog not found" }` when the post does not exist or is not published. Nothing is stored
- 429 `Too many view requests. Please slow down.`

## Comments

### `POST /api/blog/add-comment`

Submits a comment. It is stored with `isApproved: false` and stays hidden until an admin approves it.

| | |
|-|-|
| Auth | none |
| Rate limit | `commentLimiter`: 5 per minute per IP, plus `apiLimiter` |
| Validator | `validateComment` (`src/validators/blogValidator.js`) |
| Controller | `blogController.addComment` |

Body:

| Field | Type | Rule |
|-------|------|------|
| `blog` | ObjectId string | required |
| `name` | string | required, at least 2 characters after trim |
| `content` | string | required, at least 5 characters after trim |

Only these three fields are read, so a client cannot set `isApproved`.

- 201 `{ success: true, message: "Comment added for review" }`
- 400 `{ success: false, message: "Validation failed", errors: ["Blog ID is required", "Name must be at least 2 characters", "Content must be at least 5 characters"] }`
- 429 `Too many comments submitted. Please wait a moment.`
- 500 if `blog` is not a valid ObjectId, or if `name`/`content` is not a string (`.trim()` throws)

The controller does not check that the blog exists or is published.

### `POST /api/blog/comments`

Returns approved comments for one post, newest first. It uses `POST` with a JSON body even though it only reads.

| | |
|-|-|
| Auth | none |
| Validator | none |
| Body | `{ "blogId": "<ObjectId>" }` |
| Controller | `blogController.getBlogComments` |

Response 200:

```json
{ "success": true, "count": 3, "comments": [ { "_id": "...", "blog": "<blogId>", "name": "Emma L.", "content": "...", "isApproved": true, "createdAt": "...", "updatedAt": "...", "__v": 0 } ] }
```

## Admin

All `/api/admin/*` routes except `/login` sit behind `auth` (`adminRouter.use(auth)` in `src/routes/adminRoutes.js`). No route checks `role`, so any active user can call them, including the seeded `author` account. The analytics routes below are the exception.

### `POST /api/admin/login`

| | |
|-|-|
| Auth | none |
| Rate limit | `loginLimiter`: 5 attempts per 15 minutes per IP, plus `apiLimiter` |
| Validator | none |
| Body | `{ "email": "admin@quickblog.com", "password": "admin123" }` |
| Controller | `adminController.adminLogin` |

Looks up `{ email, isActive: true }`, compares the password with bcrypt and signs a 7-day JWT.

- 200 `{ success: true, token: "<jwt>", user: { name, email, role } }`
- 401 `{ success: false, message: "Invalid Credentials" }` for an unknown email, wrong password or inactive user
- 429 `Too many login attempts. Please try again after 15 minutes.`

### `GET /api/admin/dashboard`

| | |
|-|-|
| Auth | JWT |
| Controller | `adminController.getDashboard` |

Response 200:

```json
{
  "success": true,
  "dashboardData": {
    "blogs": 42, "comments": 230, "drafts": 8,
    "blogsThisMonth": 6, "publishedThisMonth": 5,
    "recentBlogs": [ { "...blog fields": "", "image": "<absolute url>", "commentsCount": 4 } ],
    "recentComments": [ { "_id": "...", "blog": "<blogId>", "name": "...", "content": "...", "isApproved": false, "createdAt": "..." } ]
  }
}
```

- `recentBlogs`: the 6 newest posts of any status. `commentsCount` counts all comments, approved or not (one `countDocuments` per post).
- `recentComments`: the 6 newest comments. `blog` is not populated.
- "This month" starts on the 1st at 00:00 in the server's local time zone.

### `GET /api/admin/blogs`

All posts, drafts included, sorted by `createdAt` desc. Response `{ success, count, blogs }`. Images are absolute URLs.

### `GET /api/admin/comments`

All comments sorted by `createdAt` desc, with `blog` populated as the full post document (image made absolute). Response `{ success, count, comments }`. If the post was deleted, `blog` is `null`.

### `POST /api/admin/approve-comment`, `POST /api/admin/unapprove-comment`, `POST /api/admin/delete-comment`

| | |
|-|-|
| Auth | JWT |
| Body | `{ "id": "<commentId>" }` |
| Controllers | `approveCommentById`, `unapproveCommentById`, `deleteCommentById` |

Responses: 200 `{ success: true, message: "Comment approved successfully" | "Comment unapproved successfully" | "Comment deleted successfully" }`. The response is 200 even when no comment matches the id. A malformed id returns 500.

When a comment matches, each of these also writes an `ActivityLog` entry (`comment.approve`, `comment.unapprove`, `comment.delete`). `POST /api/admin/login` (`login`) and `POST /api/blog/add`, `/delete`, `/publish`, `/unpublish` (`blog.create`, `blog.delete`, `blog.publish`, `blog.unpublish`) log the same way. A failed log write never fails the request.

## Analytics (admin only)

Both routes sit behind `auth` and `requireRole('admin')` (`src/routes/analyticsRoutes.js`). The router is mounted at `/api/admin/analytics` before `adminRouter`, so these paths never reach the admin router's blanket `auth`. Months and days are UTC.

Common errors: 401 for a missing, invalid or expired token; 403 `{ success: false, message: "Forbidden: insufficient permissions" }` for a valid token whose `role` is not `admin` (for example the seeded author). The role is read from the JWT, not the database.

### `GET /api/admin/analytics`

| | |
|-|-|
| Auth | JWT, role `admin` |
| Validator | `validateAnalyticsQuery` (`src/validators/analyticsValidator.js`) |
| Query | `month`: `YYYY-MM`, optional. Default is the current UTC month. Allowed values are the current UTC month and the 11 before it |
| Controller | `analyticsController.getAnalytics` |

- 400 `month must be in YYYY-MM format` when `month` is not a string matching `YYYY-MM` (month `01` to `12`)
- 400 `month must be within the current month and the 11 before it` when the format is valid but the month is outside that window
- 200, flat envelope (example numbers are illustrative):

```json
{
  "success": true,
  "message": "Success",
  "month": "2026-11",
  "range": { "start": "2026-11-01T00:00:00.000Z", "end": "2026-12-01T00:00:00.000Z" },
  "totals":   { "views": 812, "postsWritten": 3, "postsPublished": 3, "comments": 14, "commentsApproved": 9 },
  "previous": { "month": "2026-10", "views": 640, "postsWritten": 4, "postsPublished": 4, "comments": 11, "commentsApproved": 8 },
  "viewsByDay": [ { "day": "2026-11-01", "views": 27 } ],
  "viewsByCategory": [ { "category": "Technology", "views": 310 } ],
  "topPosts": [ { "_id": "...", "title": "...", "category": "Technology", "authorName": "Sarah Chen", "views": 58, "comments": 2 } ],
  "forecast": {
    "months": ["2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10"],
    "nextMonth": "2026-11",
    "categories": [
      { "category": "Technology", "posts": [1, 1, 0, 2, 1, 2], "views": [12, 20, 25, 40, 66, 90],
        "forecastPosts": 2.1, "forecastViews": 101.4, "trend": "rising",
        "reason": "Posts went from 0.7 to 1.7 per month and views rose 250% over the last 6 months." }
    ]
  },
  "users": [
    { "_id": "...", "name": "Admin", "email": "admin@quickblog.com", "role": "admin",
      "logins": 9, "postsCreated": 1, "postsPublished": 1, "moderationActions": 4, "lastActiveAt": "2026-11-20T09:12:00.000Z" }
  ]
}
```

Field rules:

- `totals` and `previous`: `views` counts `PostView` rows whose `day` falls in the month. `postsWritten` counts posts with `createdAt` in the month, and `postsPublished` those of them that are currently `isPublished` (there is no `publishedAt`, so this is an approximation). `comments` and `commentsApproved` are by comment `createdAt`.
- `viewsByDay`: one entry per day of the month, zero-filled.
- `viewsByCategory`: views descending, ties by category name.
- `topPosts`: at most 10, by views descending. `comments` counts comments created in the month on that post. A post deleted since its views were recorded shows `title: "Deleted post"`, the category stored on the view and an empty `authorName`.
- `forecast.months` are the 6 full months before the selected month; `nextMonth` equals the selected month. Every known category (all post categories plus any seen in views) gets an entry, sorted by name. `forecastPosts` and `forecastViews` come from a least-squares line over the 6 points, rounded to 1 decimal and never below 0. `views` holds `null` for months before view tracking started (the month of the first stored view of any post); the views line and slope use only fully tracked months, so the partial month in which tracking started has a number in `views` but does not shape the trend. With fewer than 3 fully tracked months `forecastViews` is `null` and the trend is scored on posts alone. `trend` is `rising` or `falling` when the average relative slope of posts and views passes +10% or -10% of the series mean, otherwise `stable`. It is `insufficient` when fewer than 3 of the 6 months have posts or views. `reason` is a sentence built from the numbers (no AI).
- `users`: every account, even with no activity, sorted by name. Counts are for the month. `moderationActions` is comment approve plus unapprove plus delete. `lastActiveAt` is the newest log entry ever, or `null`.

### `GET /api/admin/analytics/activity`

Merged feed of `ActivityLog` entries and reader comments (approved or not), newest first.

| | |
|-|-|
| Auth | JWT, role `admin` |
| Validator | `validateActivityQuery` |
| Query | `page` (integer >= 1, default 1), `limit` (integer 1 to 50, default 20), `actor` (a user id or `reader`), `action` (`login`, `blog.create`, `blog.publish`, `blog.unpublish`, `blog.delete`, `comment.approve`, `comment.unapprove`, `comment.delete`, or `comment.create` for reader comments) |
| Controller | `analyticsController.getActivity` |

- 400 `page must be an integer >= 1 and limit an integer between 1 and 50`
- 400 `actor must be a user id or "reader" and action a known action`
- 200:

```json
{
  "success": true, "message": "Success", "page": 1, "limit": 20, "total": 137,
  "items": [
    { "_id": "...", "kind": "activity", "action": "blog.publish", "actorId": "<userId>", "actorName": "Sarah Chen", "actorRole": "author",
      "target": { "kind": "blog", "id": "...", "label": "Post title" }, "createdAt": "..." },
    { "_id": "...", "kind": "comment", "action": "comment.create", "actorId": null, "actorName": "Emma L.", "actorRole": "reader",
      "target": { "kind": "blog", "id": "...", "label": "Post title" }, "isApproved": false, "createdAt": "..." }
  ]
}
```

Empty `actor` or `action` values are ignored. `actor=reader` returns only comments; a user id as `actor`, or any `action` other than `comment.create`, returns only log entries; incompatible combinations return an empty page. For comment moderation entries `target.kind` is `comment`, `target.id` the comment and `target.label` the title of its post. Each source contributes its newest `page * limit` rows before the merge, so deep pages cost more. A reader comment whose post was deleted has `target.label: ""`.

## Blog management (authenticated)

These routes live under `/api/blog` after `blogRouter.use(auth)` in `src/routes/blogRoutes.js`. The API has no update or edit endpoint for a post's content; only publish state can change.

### `POST /api/blog/add`

Creates a post with a cover image.

| | |
|-|-|
| Auth | JWT |
| Content type | `multipart/form-data` |
| Middleware | `upload.single('image')` (Multer), then `validateBlogInput` |
| Controller | `blogController.addBlog` |

Form fields:

| Field | Type | Rule |
|-------|------|------|
| `image` | file | required. JPEG, PNG, GIF or WebP, up to 5 MB |
| `blog` | JSON string | `{ title, subTitle?, description, category, isPublished? }` |

Validator rules (on the parsed `blog`): `title` at least 3 characters, `description` at least 10 characters, `category` present, file present. `author` and `authorName` come from the JWT (`req.user.userId`, `req.user.name`), never from the body. `category` is free text at the model level.

- 201 `{ success: true, message: "Blog added successfully", blog: { ... } }`
- 400 `{ success: false, message: "Validation failed", errors: [...] }`
- 500 for an invalid file type (`Invalid file type. Only JPEG, PNG, GIF, and WebP are allowed.`), a file over 5 MB (`File too large`), or a `blog` field that is not valid JSON

File storage is covered in [uploads-and-images.md](./uploads-and-images.md).

### `POST /api/blog/delete`

Body `{ "id": "<blogId>" }`. Deletes the image file if it lives in `uploads/blogs/`, then the post, then all of its comments.

- 200 `{ success: true, message: "Blog deleted successfully" }`
- 404 `Blog not found`

### `POST /api/blog/publish`, `POST /api/blog/unpublish`

Body `{ "id": "<blogId>" }`. Sets `isPublished` to `true` or `false`.

- 200 `{ success: true, message: "Blog published successfully" | "Blog unpublished successfully" }`
- 404 `Blog not found`

## AI generation

### `POST /api/blog/generate`

| | |
|-|-|
| Auth | JWT |
| Rate limit | `generateLimiter`: 3 per minute per IP, plus `apiLimiter` |
| Body | `{ "prompt": "Ten tips for remote teams" }` |
| Controller | `blogController.generateContent` calling `src/configs/gemini.js` |

Sends `prompt + " Generate a blog content for this topic in simple text format"` to Gemini model `gemini-2.0-flash` through `@google/genai`, with the key from `GEMINI_API_KEY`.

- 200 `{ success: true, content: "<model text>" }`. The prompt asks for "simple text" but models often return Markdown; the server does not post-process it.
- 400 `{ success: false, message: "Prompt is required" }` when `prompt` is missing or blank
- 429 `Too many generation requests. Please wait a moment.`
- 500 for upstream Gemini errors (bad or missing key, quota) and for a non-string `prompt`

## Uploads and static files

### `GET /uploads/<path>`

`express.static` over `server/uploads/`. It is mounted outside `/api`, so no rate limit applies. It serves `uploads/blogs/*` (admin uploads) and `uploads/seed/*` (seed covers). See [uploads-and-images.md](./uploads-and-images.md).

## Route summary

| Method | Path | Auth | Extra limiter | Validator |
|--------|------|------|---------------|-----------|
| GET | `/` | – | – | – |
| GET | `/api/blog/all` | – | – | – |
| GET | `/api/blog/:blogId` | – | – | – |
| POST | `/api/blog/add-comment` | – | `commentLimiter` | `validateComment` |
| POST | `/api/blog/comments` | – | – | – |
| POST | `/api/blog/view` | – | `viewLimiter` | `validateViewInput` |
| POST | `/api/blog/add` | JWT | – | Multer + `validateBlogInput` |
| POST | `/api/blog/delete` | JWT | – | – |
| POST | `/api/blog/publish` | JWT | – | – |
| POST | `/api/blog/unpublish` | JWT | – | – |
| POST | `/api/blog/generate` | JWT | `generateLimiter` | inline `prompt` check |
| POST | `/api/admin/login` | – | `loginLimiter` | – |
| GET | `/api/admin/dashboard` | JWT | – | – |
| GET | `/api/admin/blogs` | JWT | – | – |
| GET | `/api/admin/comments` | JWT | – | – |
| POST | `/api/admin/approve-comment` | JWT | – | – |
| POST | `/api/admin/unapprove-comment` | JWT | – | – |
| POST | `/api/admin/delete-comment` | JWT | – | – |
| GET | `/api/admin/analytics` | JWT + role `admin` | – | `validateAnalyticsQuery` |
| GET | `/api/admin/analytics/activity` | JWT + role `admin` | – | `validateActivityQuery` |
| GET | `/uploads/*` | – | none (outside `/api`) | – |

`apiLimiter` covers every `/api` row.

## Known gaps

- **Malformed ids return 500.** Mongoose `CastError` is not mapped to 400 or 404, and in development the response includes the stack trace (`errorHandler.js`). `tests/errorHandler.test.js` asserts the 500.
- **Drafts are publicly readable.** `GET /api/blog/:blogId` does not filter on `isPublished`.
- **Role checks only on analytics.** `requireRole('admin')` guards `/api/admin/analytics*`. Every other protected route still ignores `role`, so an `author` can moderate comments and delete any post.
- **No input validation** on `/api/admin/login`, `/api/blog/comments`, `/delete`, `/publish`, `/unpublish` or the comment moderation routes. Non-string or missing ids fall through to Mongoose.
- **Comments are not checked against their post.** `add-comment` accepts any well-formed ObjectId, including deleted or unpublished posts.
- **Moderation routes always return success,** even when nothing matched.
- **Multer errors surface as 500** instead of 400 or 413. A file Multer has already written stays on disk when `validateBlogInput` then rejects the request.
- **`/api/blog/all` has no pagination or sort** and returns full HTML bodies.
- **Reads via POST.** `/api/blog/comments` is a read, but it uses `POST`.

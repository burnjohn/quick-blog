# Data model

Mongoose 8 models in `src/models/`. All five use `{ timestamps: true }`, so every document has `createdAt` and `updatedAt`. Collection names are Mongoose defaults: `users`, `blogs`, `comments`, `postviews`, `activitylogs`.

## Relations

```
User 1 ──< Blog        Blog.author → User._id   (Blog.authorName is a denormalized copy of User.name)
Blog 1 ──< Comment     Comment.blog → Blog._id
Blog 1 ──< PostView    PostView.blog → Blog._id   (PostView.category is a copy of Blog.category)
User 1 ──< ActivityLog ActivityLog.actor → User._id   (actorName / actorRole are copies)
```

- `authorName` is copied from the JWT when a post is created (`blogController.addBlog`) and never updated afterwards.
- Cascade on delete is done by hand in `blogController.deleteBlogById`. It deletes the post's comments. `PostView` rows and `ActivityLog` targets are kept on purpose, so analytics history survives a deleted post (the top-posts list then shows `Deleted post`).
- No controller calls `populate('author')`. `adminController.getAllComments` populates `blog`.

## User (`src/models/User.js`)

| Field | Type | Required | Default | Notes |
|-------|------|----------|---------|-------|
| `name` | String | yes | – | `trim` |
| `email` | String | yes | – | `unique`, `lowercase`, `trim` |
| `password` | String | yes | – | `minlength: 6`. Hashed with bcrypt (10 salt rounds) in a `pre('save')` hook |
| `role` | String | no | `'author'` | enum `['admin', 'author']` |
| `bio` | String | no | `''` | |
| `avatar` | String | no | `''` | not used by any route |
| `isActive` | Boolean | no | `true` | login requires `isActive: true` |

Methods:

- `comparePassword(candidate)`: `bcrypt.compare` against the stored hash.
- `toJSON()`: removes `password` from serialized output.

The hash runs only on `save()` or `create()`. `findOneAndUpdate` / `updateOne` with a new password would store it in plain text. No route currently updates users.

Indexes declared in the schema: unique `email` (from `unique: true`).

## Blog (`src/models/Blog.js`)

| Field | Type | Required | Default | Notes |
|-------|------|----------|---------|-------|
| `title` | String | yes | – | validator requires at least 3 characters on create |
| `subTitle` | String | no | – | |
| `description` | String | yes | – | HTML body (seed content and the admin editor produce HTML) |
| `category` | String | yes | – | free text in the schema. The seed and the client category filters assume `Technology`, `Startup`, `Lifestyle`, `Finance` |
| `author` | ObjectId → `User` | yes | – | set from `req.user.userId` |
| `authorName` | String | yes | – | denormalized |
| `image` | String | yes | – | stored as a relative path (`/uploads/blogs/...` or `/uploads/seed/...`). Made absolute at response time |
| `isPublished` | Boolean | no | `false` | |
| `views` | Number | no | `0` | min 0. Incremented atomically (`$inc`) by `GET /api/blog/:blogId` for anonymous reads of published posts. Documents created before the field read `0` through Mongoose (`.lean()` queries return it missing) |

Indexes declared in the schema: none. See [Database-level indexes and validators](#database-level-indexes-and-validators).

## Comment (`src/models/Comment.js`)

| Field | Type | Required | Default | Notes |
|-------|------|----------|---------|-------|
| `blog` | ObjectId → `Blog` | yes | – | |
| `name` | String | yes | – | commenter display name, free text |
| `content` | String | yes | – | plain text |
| `isApproved` | Boolean | no | `false` | only approved comments are public |

Indexes declared in the schema: none.

## PostView (`src/models/PostView.js`)

One row per unique view of a published post: one visitor, one post, one UTC day. Written by `POST /api/blog/view`, read only by the analytics aggregations.

| Field | Type | Required | Default | Notes |
|-------|------|----------|---------|-------|
| `blog` | ObjectId → `Blog` | yes | – | |
| `category` | String | yes | – | copy of the post's category at view time, so category charts survive a deleted post |
| `visitorHash` | String | yes | – | HMAC-SHA256 hex of IP + user agent + day. Never a raw IP or user agent. See [auth-and-security.md](./auth-and-security.md#visitor-hashing-post-views) |
| `day` | String | yes | – | UTC day `YYYY-MM-DD`, must match `/^\d{4}-\d{2}-\d{2}$/`. Monthly queries range over this string |

Indexes declared in the schema: unique `{ blog: 1, visitorHash: 1, day: 1 }` (the de-duplication guard) and `{ day: 1 }` (monthly analytics range over `day`).

Not the same number as `Blog.views`, which counts every open by a reader without a valid token and has no dates. `PostView` counts a visitor once per post and day, and also counts signed-in panel users.

## ActivityLog (`src/models/ActivityLog.js`)

Audit trail of admin-area actions. Written by `logActivity` (`src/helpers/activityLog.js`), which never throws.

| Field | Type | Required | Default | Notes |
|-------|------|----------|---------|-------|
| `actor` | ObjectId → `User` | yes | – | |
| `actorName` | String | yes | – | denormalized, like `Blog.authorName` |
| `actorRole` | String | yes | – | role at the time of the action |
| `action` | String | yes | – | enum `login`, `blog.create`, `blog.publish`, `blog.unpublish`, `blog.delete`, `comment.approve`, `comment.unapprove`, `comment.delete` |
| `target.kind` | String | no | – | enum `blog`, `comment` |
| `target.id` | ObjectId | no | – | not a reference: the target may be deleted |
| `target.label` | String | no | – | post title; for `comment` targets the title of the post the comment is on (empty if that post is gone) |

Indexes declared in the schema: `{ createdAt: -1 }` and `{ actor: 1, createdAt: -1 }`.

## Database-level indexes and validators

Indexes and collection validators come from two places outside Mongoose. They overlap, and they disagree in places.

### `init-scripts/init-db.sh` (runs once, on a fresh Docker volume)

Creates `users`, `blogs` and `comments` with `$jsonSchema` validators that mirror the required fields above (`users.role` is limited to `admin`/`author`). It also creates these indexes:

| Collection | Index |
|------------|-------|
| users | `{ email: 1 }` unique, `{ role: 1 }` |
| blogs | text `{ title, description }`, `{ category: 1 }`, `{ author: 1 }`, `{ createdAt: -1 }`, `{ author: 1, createdAt: -1 }` |
| comments | `{ blog: 1 }`, `{ createdAt: -1 }`, `{ blog: 1, createdAt: -1 }` |

The tests run against `mongodb-memory-server`, which has none of these validators or indexes.

`PostView` and `ActivityLog` are not in `init-db.sh`: it creates no `postviews` or `activitylogs` collection, validator or index. Their indexes come from the Mongoose schemas through autoIndex, which builds them when the models first connect. Nothing else (migration or script) creates them.

### `migrations/` (migrate-mongo)

Config: `migrations/migrate-mongo-config.cjs`. It uses `MONGODB_URI` (with a local default), `moduleSystem: 'esm'` and changelog collection `changelog`. Commands are listed in [../README.md](../README.md#scripts).

| File | Up | Down |
|------|----|------|
| `20241014000001-add-blog-indexes.js` | named indexes on `blogs`: text title+description, category, createdAt, author+createdAt | drops those indexes |
| `20241014000002-add-comment-indexes.js` | indexes on `comments.blogId` and `createdAt`, plus `blogId`+`createdAt` | drops them |
| `20241014000003-add-users-collection.js` | unique email, role, isActive indexes on `users` | drops them |

`npm run migrate:status` currently reports all three as `PENDING` against the local database.

## Known gaps

- **Migrations cannot load.** Every migration imports `../utils/dbLogger.js`, which resolves to `server/utils/dbLogger.js`. The file lives at `server/src/utils/dbLogger.js`, so `migrate:up` fails with `ERR_MODULE_NOT_FOUND`. Checked by importing a migration file directly.
- **The comment migration indexes the wrong field.** It indexes `blogId`, but the schema field is `blog`.
- **Init script and migration 1 would likely conflict.** Both create the same key patterns on `blogs`, the init script with default names and the migration with custom names. MongoDB rejects an identical key pattern under a different name, so migration 1 would probably fail on a database built by `init-db.sh`. Not run, because the migrations cannot load (see above).
- **No schema-level indexes on Blog or Comment.** Databases not created through Docker (for example a hosted MongoDB) get no indexes on `comments.blog` or `blogs.createdAt` unless someone creates them by hand.
- **`category` is unconstrained in the schema.** Any string is stored, while the seed and the client filters know only the four seeded categories.
- **Analytics history starts at deploy.** `PostView` and `ActivityLog` have no data before the feature shipped (the seed adds synthetic rows for demos only), and nothing prunes old rows.
- **`authorName` goes stale** if a user is renamed.

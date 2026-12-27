# Spec: Admin analytics
**Spec ID:** SPEC-ANLT-1   **Status:** Pending — ships with jarvis/T-11
**Code:** `client/src/pages/admin/Analytics/Analytics.jsx`, `client/src/components/admin/analytics/**` (`helpers.js`, `chartTheme.js` and one folder per component), `client/src/components/admin/shared/Sidebar/{navItems.js,SidebarNav.jsx}`, `client/src/hooks/api/queries/{useAdminAnalytics,useAdminActivity}/*`, `client/src/hooks/api/mutations/useRecordView/useRecordView.js`, `client/src/utils/tokenRole.js`, `client/src/context/AppContext/AppContext.jsx` (`role`), `client/src/api/{adminApi,blogApi}.js`, `client/src/constants/{apiEndpoints,messages,routes}.js`, `client/src/App.jsx`, `server/src/routes/{analyticsRoutes,blogRoutes}.js`, `server/src/controllers/{analyticsController,viewController,adminController,blogController}.js`, `server/src/middleware/{requireRole,rateLimiter}.js`, `server/src/validators/{analyticsValidator,viewValidator}.js`, `server/src/models/{PostView,ActivityLog}.js`, `server/src/helpers/{activityLog,visitorHash}.js`, `server/src/configs/trustProxy.js`, `server/src/helpers/analytics/*`, `server/fixtures/analytics.js`, `server/scripts/seed.js`

## Summary
The main admin gets a page, `/admin/analytics`, that shows what happened on the site in a chosen month: unique views of published posts, posts written and published, comments, where topics are heading (a simple, explainable per-category forecast) and what each account did (an action log plus reader comments). Views and admin actions were not recorded before this feature, so it adds both the recording and the display. Access is limited to users whose role is `admin`, enforced on the server by a new `requireRole` middleware.

## Scope / Out of scope
**In scope:**
- Recording one anonymous view per visitor, post and UTC day when a published article page opens (`POST /api/blog/view`).
- Recording an activity entry for successful login, post create/publish/unpublish/delete and comment approve/unapprove/delete.
- `GET /api/admin/analytics` and `GET /api/admin/analytics/activity`, both admin only.
- The `/admin/analytics` page and its `Analytics` sidebar item (admin only).
- Synthetic views and activity in `npm run seed` for demos.

**Out of scope:**
- Role restrictions on any other page or endpoint (AC-AUTH-12 still holds for them).
- Tracking of card impressions on the front page, reading time, scroll depth or traffic sources.
- AI forecasts and external analytics services.
- Pruning or rotating old views and log entries.
- Everything under [Future ideas](#future-ideas-not-requirements).

## User-visible behavior
- **Sidebar and drawer:** a fifth link `Analytics` after `Comments`, shown only while the signed-in role is `admin`.
- **Header:** eyebrow `Insights`, title `Analytics`, and (for admins) a month picker: `←` (`Previous month`), the month as `November 2026`, `→` (`Next month`). It steps through the current UTC month and the 11 before it.
- **Sections** (numbered kickers, top to bottom):
  1. `Month` / `<Month Year>`: four stat cards `Views`, `Posts written`, `Published`, `Comments`, each with a note such as `+12 vs Oct`, `−3 vs Oct` or `= vs Oct`. The Comments note adds ` · <n> approved`.
  2. `Readers` / `Daily views`: a bar chart of unique views per day (UTC); the busiest day is yellow and labelled with its value.
  3. `Topics` / `Views by category`: horizontal bars with the value at the end of each bar.
  4. `Ranking` / `Top posts`: a table `#`, `Title` (links to the article), `Category`, `Author`, `Views`, `Comments`.
  5. `Outlook` / `Topic forecast`: one card per category with a trend badge (`Rising ↑`, `Falling ↓`, `Stable →` or `Not enough data`), the forecast for the selected month (`Posts`, `Views`), the plain-language reason and a sparkline of the 6 monthly view counts plus the forecast point (no forecast point for `Not enough data`, or while fewer than 3 of the 6 months are fully tracked). The rising category with the highest `Views` forecast (`Posts` while views have no forecast) is highlighted in signal yellow. Footnote: `Linear trend over the last 6 full months. A hint, not a guarantee.`
  6. `Team` / `People`: a table `Name`, `Role`, `Logins`, `Created`, `Published`, `Moderation`, `Last active`.
  7. `Log` / `Activity feed`: newest-first events such as `Sarah Johnson [author] published <post title>` with the time, `User` and `Action` filters, and `← Previous` / `Page 1 of 3` / `Next →` paging (10 per page).
- **Author who opens the URL:** a `Restricted` card titled `Analytics is for the main admin` with the text `Your account does not have access to site-wide analytics. Ask an admin if you need the numbers.` No data is requested or shown.
- **Failure:** a card `Could not load analytics` with the message and a `Try again` button.

## Acceptance criteria

### Server: view tracking
| ID | Requirement |
|----|-------------|
| AC-ANLT-01 | WHEN `POST /api/blog/view` is called with `{ blogId }` of a published post THE SYSTEM SHALL respond `200 { success:true, message:'View recorded' }`, without authentication. |
| AC-ANLT-02 | THE SYSTEM SHALL store at most one view per visitor, post and UTC calendar day. A repeat request on the same day SHALL still respond `200` and store nothing. |
| AC-ANLT-03 | IF `blogId` is missing, is not a string or is not a 24-character ObjectId THEN THE SYSTEM SHALL respond `400 { success:false, message:'A valid blogId is required' }`. |
| AC-ANLT-04 | IF the post does not exist or is not published THEN THE SYSTEM SHALL respond `404 { success:false, message:'Blog not found' }` and store nothing. |
| AC-ANLT-05 | THE SYSTEM SHALL identify the visitor only by a hash: `HMAC-SHA256` over `<ip>\|<user-agent>\|<UTC day>`, keyed with `ANALYTICS_SALT`, or with `JWT_SECRET` when `ANALYTICS_SALT` is empty. No raw IP address or user-agent string SHALL be stored. |
| AC-ANLT-06 | WHEN one IP sends more than 30 requests to `POST /api/blog/view` within a minute THE SYSTEM SHALL respond `429` with `Too many view requests. Please slow down.` |
| AC-ANLT-07 | IF writing the view fails THEN THE SYSTEM SHALL log the error and still respond `200`. |
| AC-ANLT-52 | THE SYSTEM SHALL ignore `X-Forwarded-For` unless `TRUST_PROXY` is set. WHERE `TRUST_PROXY` is a number of proxies or a list of trusted proxy addresses THE SYSTEM SHALL take the client IP for AC-ANLT-05, AC-ANLT-06 and every other rate limit from `X-Forwarded-For` as added by those proxies. IF `TRUST_PROXY` is `true` or another invalid value THEN the server SHALL fail to start. |

### Server: activity log
| ID | Requirement |
|----|-------------|
| AC-ANLT-08 | WHEN a login succeeds, or a post is created, published, unpublished or deleted, or a comment is approved, unapproved or deleted THE SYSTEM SHALL write one `ActivityLog` entry with `actor`, `actorName`, `actorRole`, `action` (`login`, `blog.create`, `blog.publish`, `blog.unpublish`, `blog.delete`, `comment.approve`, `comment.unapprove` or `comment.delete`), an optional `target { kind, id, label }` and `createdAt`. `label` SHALL be the post title, for comment actions the title of the post the comment is on. |
| AC-ANLT-09 | THE SYSTEM SHALL NOT write an entry for a failed login or for a comment action whose comment does not exist. |
| AC-ANLT-10 | IF writing an entry fails THEN THE SYSTEM SHALL log the error and the original request SHALL still succeed. |

### Server: access and validation
| ID | Requirement |
|----|-------------|
| AC-ANLT-11 | THE SYSTEM SHALL protect `GET /api/admin/analytics` and `GET /api/admin/analytics/activity` with `auth` and `requireRole('admin')`. Without a token they SHALL respond `401`. |
| AC-ANLT-12 | IF the token's `role` claim is not `admin` THEN THE SYSTEM SHALL respond `403 { success:false, message:'Forbidden: insufficient permissions' }`. |
| AC-ANLT-13 | WHEN `month` is missing or empty THE SYSTEM SHALL use the current UTC month. |
| AC-ANLT-14 | IF `month` is not a string in `YYYY-MM` form (month `01` to `12`) THEN THE SYSTEM SHALL respond `400` with `month must be in YYYY-MM format`. IF it is well formed but is not the current UTC month or one of the 11 before it THEN THE SYSTEM SHALL respond `400` with `month must be within the current month and the 11 before it`. |
| AC-ANLT-15 | IF `page` is not an integer >= 1, or `limit` is not an integer from 1 to 50, THEN THE SYSTEM SHALL respond `400` with `page must be an integer >= 1 and limit an integer between 1 and 50`. Defaults are `page=1`, `limit=20`. |
| AC-ANLT-16 | IF `actor` is not a 24-character user id or `reader`, or `action` is not one of the eight log actions or `comment.create`, THEN THE SYSTEM SHALL respond `400` with `actor must be a user id or "reader" and action a known action`. Empty values are ignored. |

### Server: monthly analytics
| ID | Requirement |
|----|-------------|
| AC-ANLT-17 | WHEN an admin calls `GET /api/admin/analytics?month=YYYY-MM` THE SYSTEM SHALL respond `200` with `month`, `range { start, end }` (UTC, `end` exclusive), `totals { views, postsWritten, postsPublished, comments, commentsApproved }` and `previous { month, ...the same five figures }` for the month before. |
| AC-ANLT-18 | THE SYSTEM SHALL count `views` as stored views whose UTC `day` falls in the month, `postsWritten` as posts with `createdAt` in the month, `postsPublished` as those of them that are currently `isPublished`, `comments` as comments with `createdAt` in the month and `commentsApproved` as those currently approved. |
| AC-ANLT-19 | THE response SHALL include `viewsByDay` (one `{ day, views }` entry for every day of the month, zero-filled) and `viewsByCategory` (`{ category, views }`, most views first). |
| AC-ANLT-20 | THE response SHALL include `topPosts`: at most 10 posts by views in the month, most first, each `{ _id, title, category, authorName, views, comments }` where `comments` counts comments created in the month on that post. |
| AC-ANLT-21 | THE response SHALL include `forecast { months, nextMonth, categories }`. `months` SHALL be the 6 full months before the selected month and `nextMonth` the selected month. Each category SHALL carry `posts` (6 numbers), `views` (6 entries: a number, or `null` for a month before view tracking started, which is the month of the first stored view of any post), `forecastPosts` and `forecastViews` (from a least-squares line over the 6 months of posts and over the fully tracked months of views, rounded to 1 decimal, never below 0), `trend` and `reason`. A month is fully tracked WHEN the first stored view is not later than its first day, so the partial month in which tracking started keeps its number but is not used in the line. `forecastViews` SHALL be `null` WHEN fewer than 3 of the 6 months are fully tracked. |
| AC-ANLT-22 | THE SYSTEM SHALL set `trend` to `insufficient` WHEN fewer than 3 of the 6 months have posts or views for the category. Otherwise it SHALL be `rising` WHEN the mean relative slope of posts and views is above +10%, `falling` WHEN it is below -10%, and `stable` in between. THE views slope SHALL use only fully tracked months, and SHALL be left out of the mean WHEN there are fewer than 3 of them. |
| AC-ANLT-23 | THE `reason` SHALL be a sentence built from the numbers, without AI (for example `Posts went from 0.7 to 1.7 per month and views rose 250% over the last 6 months.`; with 3 to 5 fully tracked months `… per month over the last 6 months and views rose 20% over the 4 full months tracked.`; with fewer `… per month over the last 6 months. Views have not been tracked long enough to show a trend.`), or `Not enough history: only <n> of the last 6 months had activity.` for `insufficient`. |
| AC-ANLT-24 | THE response SHALL include `users`: every account, sorted by name, each `{ _id, name, email, role, logins, postsCreated, postsPublished, moderationActions, lastActiveAt }`. The counts are for the month, `moderationActions` is comment approve plus unapprove plus delete, and `lastActiveAt` is the newest log entry of all time or `null`. |
| AC-ANLT-25 | WHEN an admin calls `GET /api/admin/analytics/activity` THE SYSTEM SHALL respond `200 { page, limit, total, items }`: log entries and reader comments (approved or not) merged, newest first. Reader comments SHALL appear with `kind:'comment'`, `action:'comment.create'`, `actorId:null`, `actorRole:'reader'` and the post as `target`. |
| AC-ANLT-26 | THE feed SHALL filter by `actor` (a user id returns only that account's entries, `reader` only comments) and by `action` (`comment.create` returns only reader comments), and `total` SHALL count all matches. Incompatible filters SHALL return an empty page. |

### Data
| ID | Requirement |
|----|-------------|
| AC-ANLT-27 | THE `PostView` model SHALL require `blog`, `category` (copied from the post), `visitorHash` and `day` (`YYYY-MM-DD`), and SHALL have a unique index on `{ blog, visitorHash, day }` and an index on `day`, which the monthly queries range over. |
| AC-ANLT-28 | THE `ActivityLog` model SHALL require `actor`, `actorName`, `actorRole` and `action` (enum of the eight actions), and SHALL index `{ createdAt: -1 }` and `{ actor: 1, createdAt: -1 }`. |
| AC-ANLT-29 | WHEN `npm run seed` runs THE SYSTEM SHALL delete existing views and log entries, then insert synthetic ones for the period from the first day of the month six full months ago through now, for published posts only, deterministic for the same inputs. |
| AC-ANLT-30 | AFTER `npm run seed` THE analytics page for the current and the previous month SHALL show non-zero views, a forecast card for all four categories and activity entries for both seeded accounts. |

### UI: access and navigation
| ID | Requirement |
|----|-------------|
| AC-ANLT-31 | THE client SHALL read `role` from the stored JWT payload (no signature check) and expose it as `AppContext.role`, `null` when the token is missing or malformed. |
| AC-ANLT-32 | WHILE `role` is `admin` THE sidebar and the mobile drawer SHALL list `Analytics` → `/admin/analytics` after `Comments`. WHILE it is anything else THEY SHALL NOT. |
| AC-ANLT-33 | THE client SHALL load the Analytics page lazily, so the charting library is not part of the public bundle. |
| AC-ANLT-34 | WHEN a user whose role is not `admin` opens `/admin/analytics`, or the server answers `403`, THE page SHALL show the restricted card (copy under User-visible behavior), no month picker and no analytics data, and SHALL NOT call `GET /api/admin/analytics` for a non-admin role. |

### UI: page
| ID | Requirement |
|----|-------------|
| AC-ANLT-35 | WHEN an admin opens `/admin/analytics` THE page SHALL request the analytics for the current UTC month and render the seven sections in the order listed above. |
| AC-ANLT-36 | THE stat cards SHALL show `Views`, `Posts written`, `Published` and `Comments` with a note `<+n \| −n \| => vs <Mon>` against the previous month; the Comments note SHALL add ` · <n> approved`. |
| AC-ANLT-37 | WHEN the admin clicks `Previous month` or `Next month` THE page SHALL reload every month-dependent section for that month and write it to the URL as `?month=YYYY-MM`. `Previous month` SHALL be disabled on the oldest allowed month and `Next month` on the current UTC month. |
| AC-ANLT-53 | WHEN the month changes, also through a failed request and a retry, THE activity feed SHALL keep its `User` and `Action` filters and its page, and SHALL NOT reload: it covers all time. |
| AC-ANLT-54 | WHEN the month, a feed filter or the feed page changes while an earlier request is still running THE page SHALL ignore the earlier response or failure whenever it arrives. |
| AC-ANLT-38 | WHEN the URL has a `month` that is malformed or outside the allowed 12 months THE page SHALL ignore it and show the current UTC month. |
| AC-ANLT-39 | THE `Top posts` titles SHALL link to `/blog/<id>`. |
| AC-ANLT-40 | THE forecast SHALL show, for a category with trend `insufficient`, the badge `Not enough data`, no `Posts`/`Views` forecast numbers, and no forecast in the sparkline, its label or its text summary. WHEN only `forecastViews` is `null` THE card SHALL show `—` for `Views` and no forecast in the sparkline. Untracked months SHALL be a gap in the line and `not tracked` in the text summary. |
| AC-ANLT-41 | WHEN the admin changes the `User` filter (`All users`, each account, `Readers`) or the `Action` filter (`All actions`, `Logins`, `Stories created`, `Stories published`, `Stories unpublished`, `Stories deleted`, `Comments approved`, `Comments unapproved`, `Comments deleted`, `Reader comments`) THE feed SHALL return to page 1 and show only matching events. `Previous`/`Next` SHALL load the adjacent page of 10 and be disabled on the first and last page. |
| AC-ANLT-42 | WHILE data loads THE page SHALL show the `Loader`. IF the analytics request fails THEN it SHALL show `Could not load analytics`, the error message and a `Try again` button that refetches. IF the feed request fails THEN the feed SHALL show the error and its own `Try again` button. |
| AC-ANLT-43 | WHERE a section has no data THE page SHALL show an empty state: `No views this month` (hint `Views appear once readers open published stories`), `No category views`, `No viewed posts this month`, `No categories to forecast`, `No accounts found`, `No activity found` (hint `Try another user or action`). |
| AC-ANLT-44 | WHEN an article page of a published post is opened THE client SHALL send exactly one `POST /api/blog/view` for it, and SHALL ignore a failure silently. It SHALL send nothing for an unpublished post. |

### Accessibility & motion
| ID | Requirement |
|----|-------------|
| AC-ANLT-45 | THE charts SHALL use only design-system colour tokens (CSS variables), square bars with no radius, no gradients or blur, and SHALL print values directly (the busiest day, the end of each category bar, tooltips). |
| AC-ANLT-46 | WHEN the OS requests reduced motion THE charts SHALL render without animation. |
| AC-ANLT-47 | EACH chart SHALL be a `role="img"` with an `aria-label` and a visually hidden text summary of its numbers (for example `142 views in total. Busiest day: day 12 with 9 views.`). |
| AC-ANLT-48 | THE month picker SHALL be a `role="group"` labelled `Choose month` whose current month is an `aria-live="polite"` region; the failure card and feed errors SHALL use `role="alert"`; each section SHALL be labelled by its heading; the feed SHALL be an `ol` labelled `Activity events` with a `Feed pages` navigation. |
| AC-ANLT-49 | ALL buttons and selects on the page SHALL be at least 44 px tall. |

### Responsive
| ID | Requirement |
|----|-------------|
| AC-ANLT-50 | THE stat cards SHALL be one column below `sm`, two from `sm` and four from `xl`. THE forecast cards SHALL be one column below `md`, two from `md` and three from `xl`. |
| AC-ANLT-51 | IN `Top posts`, `Category` SHALL be hidden below `sm` and `Author` below `md`. IN `People`, `Role` SHALL be hidden below `sm` and `Created`, `Published` and `Moderation` below `md`. |

## Contracts

### `POST /api/blog/view`
Public. Rate limit `viewLimiter` (30/min/IP) plus `apiLimiter`.
```
Request  { "blogId": "<24-hex ObjectId>" }
200 { "success": true, "message": "View recorded" }
400 { "success": false, "message": "A valid blogId is required" }
404 { "success": false, "message": "Blog not found" }
429 { "success": false, "message": "Too many view requests. Please slow down." }
```

### `GET /api/admin/analytics?month=YYYY-MM`
JWT with role `admin`. `401` without a token, `403` for another role, `400` as in AC-ANLT-14.
```
200 {
  success, message, month, range: { start, end },
  totals:   { views, postsWritten, postsPublished, comments, commentsApproved },
  previous: { month, views, postsWritten, postsPublished, comments, commentsApproved },
  viewsByDay: [{ day, views }], viewsByCategory: [{ category, views }],
  topPosts: [{ _id, title, category, authorName, views, comments }],
  forecast: { months: [6 x 'YYYY-MM'], nextMonth, categories: [{ category, posts: [6], views: [6 x number|null],
              forecastPosts, forecastViews: number|null, trend: 'rising'|'falling'|'stable'|'insufficient', reason }] },
  users: [{ _id, name, email, role, logins, postsCreated, postsPublished, moderationActions, lastActiveAt }]
}
```

### `GET /api/admin/analytics/activity?page&limit&actor&action`
JWT with role `admin`. `401`, `403`, `400` as in AC-ANLT-15/16.
```
200 { success, message, page, limit, total,
      items: [{ _id, kind: 'activity'|'comment', action, actorId|null, actorName,
                actorRole: 'admin'|'author'|'reader', target: { kind, id, label }|null,
                isApproved (comments only), createdAt }] }
```
Full field notes: [server/docs/api.md](../../server/docs/api.md#analytics-admin-only).

## Edge cases
- **Months and days are UTC.** A view at 23:30 UTC on 30 Nov belongs to November even for a reader in a later time zone. The dashboard still uses the server's local time ([dashboard.md](dashboard.md)).
- **The forecast month is the selected month.** For a selected month `M`, the history is the 6 full months before `M` and the forecast is for `M` itself. For the current month this is the real "this month" forecast against which the partial `totals` can be compared.
- **Deleted posts.** Their views stay; `Top posts` shows the title `Deleted post` with the category stored on the view and an empty author, and the row's title still links to a page that will not be found. Reader comments on a deleted post show an empty target label.
- **History starts at deploy.** Months before the feature shipped have no views and no log entries (except demo seed data). For the forecast those months have no view count (`null`), not zero views, so they do not make a topic look like it is rising. The month tracking started in counts only when the first view is from its first day. A tracked month without views is a real `0`.
- **Accounts without activity** still appear in `People`, with zeros and `—` as last active.
- **Same visitor, different day** counts as a new view; the same visitor with another browser counts as another visitor.
- **Draft posts** are never counted: `POST /api/blog/view` answers `404` for them, and the client does not send the request.
- **Status of "Published".** There is no `publishedAt`, so `postsPublished` is the number of posts created in the month that are published now (see Known gaps).

- **Two view counts.** The article page and the admin blog list show `Blog.views` ([AC-ART-35/36](../public/article-page.md)): every open by a reader without a valid token, with no dates. Analytics counts unique visitors per post and UTC day, including signed-in admins and authors. The numbers are not meant to match.

## Known gaps
- **`TRUST_PROXY` must match the deployment.** Left empty behind a reverse proxy, every visitor shares the proxy's IP: views from readers with the same user agent collapse into one per post per day, and all readers share one rate-limit bucket.
- **The role comes from the JWT.** A role change or deactivation applies only after the user logs in again; an old token keeps its role for up to 7 days.
- **`postsPublished` is an approximation.** It uses `createdAt` and the current `isPublished`, so a draft published later counts in its creation month and an unpublished post disappears from the figure.
- **Other admin endpoints are still not role-checked** ([auth.md](auth.md) AC-AUTH-12): an author can still call them directly, only analytics is restricted.
- **The feed's page cost grows with depth.** Each source returns its newest `page * limit` rows before the merge.
- **The `People` table lists every account**, including deactivated ones.
- **The analytics `forecast` is a straight line.** It ignores seasonality and can predict small non-integer post counts.
- **The authorization check on the client is cosmetic.** The restricted card only mirrors the server's `403`; hiding the sidebar item is not a security measure.

## Future ideas (not requirements)
Proposed for the owner to choose from. None is implemented or promised by this spec, and none has an acceptance criterion.
1. **`publishedAt` field:** the exact publication date instead of `createdAt` (today "published in the month" is approximate).
2. **Best time to publish:** views by weekday and hour, as a hint for when to publish.
3. **Content gaps:** categories where views grow but posts are few, as a "write about X" suggestion.
4. **Stale draft reminders:** drafts older than N days, shown on the dashboard.
5. **Moderation speed:** average time from comment to approval, plus a queue of unreviewed comments.
6. **Author leaderboard:** views, comments and published posts per author.
7. **Real newsletter:** store subscribers (the form is a stub today) and track their growth.
8. **Search analytics:** what readers search for on the front page and what they do not find.
9. **Traffic sources and read depth:** referrer, scroll depth and time on page.
10. **Security:** failed login attempts in the log and alerts on suspicious activity.
11. **CSV export and a monthly report by email.**
12. **AI summary of the month** through the already connected Gemini (paid key).
13. **Full role separation:** close the admin area to authors where needed (today an author sees everything).

## Related specs
- [auth.md](auth.md): login, token and the `role` claim; AC-AUTH-12 (roles are not enforced elsewhere).
- [shell-and-navigation.md](shell-and-navigation.md): the `Analytics` route and sidebar item (AC-SHELL-01, AC-SHELL-06).
- [dashboard.md](dashboard.md): the stat cards and masthead style this page reuses.
- [../public/article-page.md](../public/article-page.md): the view request sent when an article opens (AC-ART-38).
- [comments-moderation.md](comments-moderation.md): the actions that are logged and the comments shown in the feed.
- [blog-list.md](blog-list.md): publish, unpublish and delete, which are logged.

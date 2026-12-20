# @repo/feedback

Feedback from the people using jsonresume.org, so we build what they want.

- **The week's question** (`questions.ts`): on a page, the latest started
  entry in `QUESTIONS` aimed at it (`where: ['/jobs', …]`, paths and below),
  else the latest general one. Agents get the general one. To ask something new, add an entry with a new id and
  a Monday `from`, and deploy. Answers are kept by id: never rename or reuse
  one.
- **The gate** (`/gate`, `Gate.tsx`): mounted at the root of every page, light
  (no Effect). It counts pages seen and, when a question is due, loads the card
  after 20 seconds on a visible page.
- **When it asks** (`remember.ts`, in this browser only): only someone signed
  in (the signed-in hint cookie; signed-out visitors answered 1 in 55 times),
  after 3 pages, at most every 14 days, each question once; ✕ means no
  question for 30 days.
  Never on resume pages (nothing of ours goes on them), signing in or up,
  /start, the editor, a Pathways conversation, email links or /registry.
  Walking into one of those puts an asked card away; it comes back once,
  after 20 seconds on a page past the task (its events carry `again`), and a
  tab asks at most once even with storage off (`Gate.tsx`).
- **Any time** (`/open`, `open.ts`): the Feedback link in the site footer and
  the dashboard sidebar calls `openFeedback()`, and a page opened at
  `#feedback` (a link in an email) opens it too. Asked for, it skips the rules
  above, and closing it keeps nothing quiet.
- **The card** (`/ui`, `ui/FeedbackCard.tsx`): three faces; picking one sends
  the answer at once, then an optional comment (up to 2,000 characters) can be
  added to it once, within the hour (`ui/CommentStep.tsx`). Signed in, people
  can tick "You can email me about this" (`reply_ok`; off unless ticked, and
  only kept on answers with an account): the team may reply by hand. Escape or
  ✕ closes it.
- **Inline questions** (`/inline`, `ui/Inline.tsx`): the card's faces and
  comment in a page's flow, with no ✕ and no rules about when: the page
  decides. The /start preview asks after an import, "Did we read your resume
  right?", as `start-import-rules` or `start-import-ai` by reader (rules-read
  imports were saved half as often, 12-20); a browser that answered isn't
  asked again. Same events (`area: start`) and store as the card.
- **Where answers go** (`store.ts`, `app.feedback`): the face, the comment, the
  path, the account when signed in, and `web` or `mcp`. PostHog gets only
  `feedback_card` counts (shown, answered, closed, commented, skipped, failed,
  and left: still unanswered when the page closed or a task put it away, with
  its seconds on screen; the face and the area of the site), never what
  people write.
- **Agents**: MCP `get_feedback_question` and `send_feedback`, only when the
  person asks to give feedback.

Read the answers read-only:

```sql
SELECT question, score, comment, path, source, reply_ok, created_at
FROM app.feedback ORDER BY created_at DESC;
```

To reply to someone who ticked the box, find their email by `user_id` in
`app.users` and write to them by hand. Never quote a comment anywhere public.

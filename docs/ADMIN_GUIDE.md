# Administrator guide

## Roles

| Role | Can do (default — editable in **Permissions**) |
|---|---|
| Super Admin | Everything, including admin users, permissions, settings, audit logs and data deletion |
| Engagement Admin | Candidates, imports, groups, activities, quizzes, games, missions, houses, seasons, rewards, learning, evaluations setup, moderation, communications, analytics, budgets, AI Studio |
| Event Host | Only activities they're assigned to: live control room, host console, attendance, participants, results upload, go live / complete |
| Evaluator | Only competitions they're assigned to: read submissions, score with the rubric, give feedback |

Per-person grant/deny overrides are set in **Admin users → Role & permissions**.

## Onboarding candidates

1. **Bulk upload** → download the template (or use your own sheet).
2. Upload `.xlsx` or `.csv`. Map columns if headers weren't recognised. Name and email are required.
3. Review: fix highlighted rows inline and re-validate, or continue — invalid rows are skipped and listed in the failure report.
4. Confirm. New candidates get a personal activation link (72 hours). Existing emails are updated, never duplicated.
5. Download the success/failure report. Track activation in **Candidates** (filter "Not activated" → bulk **Resend invitation**).

Only set an onboarding date when it's officially confirmed. Candidates never see speculative dates, and nothing they do in HexaVerse changes their status.

## Running activities

**Activities → New activity** walks through nine steps. Notes:

- **Audience** filters combine; leave empty for everyone. Invitation-only activities are visible only to listed emails.
- **Registration**: set an opening time and choose **Schedule** — registration opens automatically. Capacity with waitlist promotes people when someone cancels.
- **Teams**: candidates create a team and share a join code.
- **Results**: Live → Completed → **Publish results**. This ranks participants by score and issues XP, HexaCoins, badges and certificates exactly once.
- Save any activity as a **template**; use **Duplicate** for repeats or the **Repeat** option for a series.

### Live quizzes
Create questions in **Quiz Studio** (manually or via Excel), build a quiz, attach it to a Live quiz activity, assign a host. At start time the host opens **Open lobby / host console**, shares the code (also shown on the **Projector screen**), and controls start → reveal → leaderboard → next → end. Timers and scores are calculated on the server.

### Games
- Built-in games need no setup.
- Register external games in **Game Studio**: Mode 1 (new tab + manual result upload on the activity page), Mode 2 (allow-listed embed), Mode 3 (SDK — share the slug, API base and secret shown on the game page with the developer; see INTEGRATIONS.md).

### Competitions
Create a hackathon/designathon/pitch/coding activity with a rubric and evaluators. Evaluators score each submission (draft → submit). Then **Evaluations → Consolidate scores** (average of submitted evaluations), complete the activity and publish results. Feedback becomes visible to candidates after publication.

## Engagement & communications
- **Engagement analytics** shows segments (newly invited, not activated, recently activated, highly engaged, occasionally active, inactive). Click one to draft a targeted announcement.
- **Communications**: choose recreational or official (official needs its own permission and always reaches candidates), channels, audience and optional schedule. Track delivery, read receipts, failed emails (retry) and edit templates.

## Rewards
Create items in **Rewards**. Physical goodies and vouchers always need approval. Approve → Mark fulfilled, or Reject (coins are refunded automatically). Spend is tracked against Rewards/Goodies budgets.

## Moderation
Reports arrive in **Community moderation**. Remove content, restrict an author for 7 days, lock threads or dismiss. Contact details are hidden automatically in posts. Every action is audit-logged.

## Housekeeping
- **Audit logs**: every admin action, filterable.
- **Platform settings**: branding, levels, engagement thresholds, house normalisation, community rules, privacy notice, retention, sign-in policy, status labels.
- **Data requests**: candidates can download their data and request deletion from their profile; Super Admins anonymise from the candidate's page.

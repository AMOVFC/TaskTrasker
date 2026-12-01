# GA4 event tracking plan

The GA4 tag loads when `NEXT_PUBLIC_GA_MEASUREMENT_ID` is set. Everything goes through `apps/web/lib/analytics.ts`.
Task titles, descriptions and emails are **never** sent.

## How it is wired

- `components/google-analytics-page-tracker.tsx` sets up the `dataLayer`/`gtag` queue and sends `page_view`
  (with `page_location` + `page_title`) on every route change. Events are queued before gtag.js finishes
  loading, so the landing page view, which carries UTM/referrer attribution, is not lost.
- Declarative clicks: any element with `data-analytics-event="name"` sends that event. Its other
  `data-analytics-*` attributes become params (`data-analytics-cta` → `cta`). This also works in server components.
- `/auth/callback` adds `?auth=login|signup` to its redirect. The client turns that into `login` / `sign_up`
  and then removes the param.
- Opt-out: analytics are on by default. The "Product analytics" toggle in Settings (saved in localStorage under
  `tasktrasker-privacy-settings`) turns them off. `trackEvent` then sends nothing, `ga-disable-<ID>` blocks
  gtag.js hits, and Microsoft Clarity is not loaded. The choice applies right away, without a reload.

## Events

| Event | Where | Key params |
|---|---|---|
| `page_view` | every route | `page_location`, `page_title` |
| `cta_click` | home nav/body, plan footer | `cta` (view_demo, sign_in, open_my_list), `location` |
| `chrome_extension_click` | home banner | `location` |
| `launch_notify_start` | first focus in the notify form | `form_location` |
| `generate_lead` | launch-notify success | `lead_source`, `form_location` |
| `launch_notify_failed` | launch-notify error | `status_code` |
| `login_start` | Google sign-in buttons | `method`, `location` |
| `login` / `sign_up` | after OAuth callback | `method`, `is_new_user` |
| `login_failed` | `/login?error=` | `error_code` |
| `sign_out` | plan nav | `location` |
| `account_delete_click` / `account_data_deleted` | settings danger zone / after redirect | |
| `workspace_loaded` | plan + demo mount | `workspace_mode`, `task_count`, `subtask_count`, `due_date_count`, `blocker_count`, `task_count_bucket` |
| `task_create` | root + subtask | `task_level`, `depth`, `has_due_date`, `is_first_task`, `is_first_subtask` |
| `task_status_change` | status menu | `from_status`, `to_status` |
| `task_complete` | Done / Force complete | `forced`, `overdue`, `task_age_hours` |
| `task_complete_blocked` | completion refused | `blocked_by_dependency` |
| `task_move` | drag and drop | `reparented`, `to_root`, `tasks_affected` |
| `task_blocker_set` | blocker menu | `action` (added/changed/removed) |
| `task_due_date_set`, `task_title_edit` | edits | |
| `task_delete` | delete or auto-retention | `source` (manual/auto_retention), `status` |
| `task_action_failed` | any failed API write | `action`, `status_code` |
| `workspace_view_change` | view menu | `from_view`, `to_view` |
| `workspace_setting_change` | toggles | `setting`, `value` |

Every workspace event includes `workspace_mode` (`live` or `demo`). This separates demo exploration from real usage.
User properties (live only): `task_count_bucket`, `uses_subtasks`, `uses_blockers`. Config param: `app_version`.

## GA4 admin setup (one-time)

1. **Key events:** mark `sign_up`, `login`, `generate_lead` and `task_create` as key events.
2. **Custom dimensions (event scope):** `workspace_mode`, `cta`, `location`, `task_level`, `to_status`,
   `from_status`, `to_view`, `setting`, `action`, `source`, `error_code`, `app_version`.
   **Custom metrics:** `task_count`, `depth`, `task_age_hours`.
   **User-scoped:** `task_count_bucket`, `uses_subtasks`, `uses_blockers`.
3. **Funnel exploration (activation):** `page_view (/)` → `cta_click` → `login_start` → `sign_up`/`login` →
   `workspace_loaded (live)` → `task_create` → `task_complete`.
4. **Demo → sign-up:** segment users with `workspace_loaded` where `workspace_mode = demo`, then check whether they later
   trigger `login_start`.

# Serving: update past services without notifications

Issue #80. Past services stay editable, for keeping records and planning ahead, without emailing
anyone.

## Previous and Next

- Two arrow buttons in the header of the service page, both viewing and editing.
- They step through every service, past and future, ordered by start date and time. Services that
  start at the same instant are ordered by title, then id, so the order is stable.
- Stepping while editing stays in edit mode (`?edit=true`), and stepping while viewing stays in
  view. The chosen tab (Teams or Service Items) is kept.
- The button is disabled at the first and last service. Its accessible label gives the target's
  date and title.
- The service detail carries `previous` and `next` (`id`, `title`, `startsAt`), each possibly null.

## Past services are for Schedulers

- A service is past from the day after it happens (`isPastService`, unchanged).
- `canEdit` on a service is false for an editor when the service is past. So there is no Edit
  button, `?edit=true` is ignored, and the lineup shows that column read-only.
- The server refuses every change by a non-scheduler to a past service's teams, roles, people,
  order of service (items and their songs) and song list link: "Only a scheduler can change a past
  service."
- Details and delete already need a scheduler. Adding across the lineup does too.
- The song library and service item kinds are shared across services and keep their rules.

## No notifications

- Notify stays hidden, and sending and resending stay refused, for past services.
- Changing the start time of a past service keeps everyone's replies. The check is on the time the
  service had before the change: if it was already past, replies are kept. A future service moved
  to a new time still clears them.

## Unchanged

- Past services cannot be deleted.
- People can still answer for themselves through My Serving or their email link.

## Structure

One server helper finds the service behind the thing being changed (service, team, role,
assignment, order item or item song) and applies the past-service rule. Each mutating server
function calls it inside its transaction, so the rule is in one place. The editor middleware adds
whether the user is a scheduler to its context.

## Testing

Test first:

- The permission rule: editor and scheduler, on past, today's and future services.
- Each kind of change is refused for an editor on a past service and allowed for a scheduler.
- Replies survive a time change on a past service, and are still cleared on a future one.
- Previous and next: order, equal start times, first and last.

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
  button and `?edit=true` is ignored. The lineup is already for schedulers only.
- The server refuses every change by a non-scheduler to a past service's teams, roles, people,
  order of service (items and their songs) and song list link: "Only a scheduler can change a past
  service."
- Details and delete already need a scheduler. Adding across the lineup does too.
- The song library and service item kinds are shared across services and keep their rules.

## No notifications

- Notify stays hidden, and sending and resending stay refused, for past services.
- Changing a service's start time keeps everyone's replies when the new time is past, as there is
  nobody to ask again. When the new time is today or later, replies are cleared as now, including
  for a past service moved forward.

## No status on past services

- No notification status (not notified, waiting, accepted, declined) or decline reason is shown on a
  past service, to anyone, on the service page or in the lineup. Replies are still stored.

## Deleting and answering

- A scheduler may delete a past service, from the service page or the lineup. Its roster, order of
  service, notification records and calendar event are deleted with it. Editors cannot delete.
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
- Replies survive a move to a past time, and are cleared by a move to today or later.
- Previous and next: order, equal start times, first and last.

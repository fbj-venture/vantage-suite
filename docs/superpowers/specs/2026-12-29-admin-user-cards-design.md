# Admin: the user table as cards on mobile

Issue #81. Below the `sm` breakpoint each user is a card. Wider screens keep the table as it is.

## Card

- Name, with the actions menu at the top right; then email; then role, verification and
  Active or Inactive badges; then application badges; then "Created <date>".
- The Active checkbox of the table becomes an Active or Inactive badge.
- A user with no applications shows "No applications".
- Tapping a card opens the user, as clicking a row does.
- The actions menu keeps every action, and its messages appear beside it.

## Sorting

- On phones only, a "Sort by" dropdown of the seven sortable columns, and a button that switches
  between ascending and descending.
- It uses the table's own sort setting, so the order stays when the screen widens.

## User details page

On a phone, each field's label sits above its value, the header's buttons take a line of their own,
and no card is wider than the screen. Each card's edit button sits under its
description, at the right. None of this changes wider screens.

Active sessions show the newest five. If there are more, an ellipsis button shows the next five,
and so on until all are shown. This applies to all screen sizes.

The Sign-in and security card has a line under its description, and no Edit button, as its form is
not built. This applies to all
screen sizes.

## Unchanged

Search, the user count, New user, paging and rows per page.

## Structure

The existing table is restyled with CSS, as the songs table is, so there is one list of data and
one set of actions.

## Testing

Test first: the card-only wording and the sort control. The layout is checked by eye on a narrow
screen.

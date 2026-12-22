# "Select person" in Add user (issue #4)

## Add user dialog

- Opens on **Select person** (now the first and default tab).
- Name search lists people who are active, attendees and not children.
- Choosing one shows the Add manually form below, with name and email filled in and editable.
  Name is nickname (else first name) plus surname. Email is the person's default, or blank.
- A person who is already linked, or whose email belongs to an account, shows "Has account" and
  cannot be chosen.

## Link

- `auth.user_person`: one account per person and one person per account.
- Only Select person creates links. The server re-checks eligibility before creating the account.

## Automatic ban

- Trigger: a linked person changes from active and attendee to inactive or not an attendee.
  Only the change triggers it, so a later save does not undo an admin's reactivation.
- Ban with no expiry, delete the account's sessions, and record the reason
  ("Marked inactive in People" or "No longer an attendee in People").
- Person change and ban are one transaction.
- Admins are banned too, except the acting user's own account and the last active admin. Then the
  person still saves and the editor is told. An already banned account keeps its reason.
- Becoming active and attendee again changes nothing; an admin reactivates the account.
- The server writes the ban itself: People editors are not admins.
- The import script (`scripts/`, not in git) applies the same rule.

## Not included

Linking existing or manually added accounts. Those are never banned automatically.

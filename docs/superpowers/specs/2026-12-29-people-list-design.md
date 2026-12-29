# People list page

## Page

- It is at `/people/list`, showing each person's thumbnail, name (with a **Child** badge for
  children), main household, main phone and email, and whether they are active and an attendee.
- Everyone is in the list, children included.
- The whole row is clickable (and opens with Enter); the name is not a link of its own.
- A phone number opens the dialer, with a WhatsApp link beside it (for numbers with a country
  code), and an email address starts a new message. These do not open the person.
- Clicking someone opens their edit page for editors, and their details page for viewers. On
  phones, rows become cards.
- Active is shown in the success colour, and Inactive greyed out. Attendee is shown in the success
  colour, and Non-attendee in a warning colour (amber).
- Medical notes are never loaded.
- It has loading, empty and "no matches" states.

## Search and filters

- One search box. Every word must match the person's name, a household name (any of their
  households), or their phone or email.
- **Active:** Active, Inactive or All, starting on Active.
- **Attendance:** Attendees, Non-attendees or All, starting on Attendees.
- The search, filters, sort and page are kept in the address, so a view can be bookmarked and the
  back button works. Settings at their defaults are left out of the address.

## Name style

A **Name as** option on the filters line shows names as "Nickname Last" (the default), "First
"Nickname" Last" or "Last, First". The browser remembers the choice (local storage).

## Sorting and paging

- **Sort by** Surname (the default) or First name, either way round. By surname also groups
  by main household (surname, household, first name; no household last). By first name uses the
  surname to break ties. "First name" means whichever is shown first: the nickname in the "Nickname Last" style. A
  missing name sorts after the others. The choice is kept in the address.
- Pages use the saved rows-per-page setting.

## Export

An **Export** button sits to the right of the number of people. It is to export the table as
searched and filtered. For now it opens a dialog that warns against misusing the data, with its
own Export button disabled.

## Loading

- The table is built with TanStack Table.
- The server sends everyone once, to anyone with People viewer access or higher. The browser does
  all searching, filtering, sorting and paging. This replaces the "server function that returns the
  page of people" in the description above.

## Navigation

- No links in the People header. This replaces the top navigation link in the description above. Editors get a
  **View everyone** button on the People dashboard, to the right of **Add person**.

## Way back

A person's page is told where the user came from (dashboard, list or Admin) in its address, and
has a back link under the breadcrumbs to there, on both the details and edit pages. Going back to the list keeps its search, filters, sort and
page. Without anywhere known, it leads to the People dashboard.

## Done button

The edit page has a **Done** button (outline, with a tick), on the right of the person's name, back
to the person's details page. It keeps where the user came from, and asks first about unsaved changes.

## Inactive people

Setting someone inactive on the Personal tab also makes them a non-attendee: the Attendee switch turns
off and cannot be turned on while they are inactive, and the server applies the same rule on save.
Making them active again does not restore it.

## Household page

For editors, the household name on the list and on a person's details page links to
`/people/households/$householdId/edit`, where the name can be changed and each person in the
household is linked (to their edit page). A radio button beside each person sets the primary
contact, saved at once. The screen changes immediately and goes back only if the save fails. Back links lead household to person or list, and person to
household. Viewers see the name as text and are sent away from the page.

## Testing first

Searching, filtering, the address settings, sorting, what is loaded and the permission check.

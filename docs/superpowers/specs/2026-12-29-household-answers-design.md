## Design

**Opting in**

- My Serving has a switch, "Let adults in my household answer for me". Off by default; only you can change yours.
- "Household" means any household you share with them. Children cannot answer for adults.
- Stored in a new table, `serving.household_answers`: a row means that person has opted in.

**Answering**

- Once you opt in, the other adults see your upcoming roles on their My Serving, labelled with your name, and can accept or decline them.
- The existing rules apply: declining after accepting needs a reason, and a blocked-out date cannot be accepted.
- Your blockout dates stay yours to manage. Parents answering for children is unchanged.
- The server checks the opt-in on every answer.

**Who answered**

- Uses the existing audit columns: `updated_by` on the roster row.
- Every acceptance or decline made for someone else (household member, parent, or an editor's "Mark accepted") also adds a row to `serving.behalf_reply`. Rows are only added, and outlive the roster row and the service. People's own answers and automatic clearing are not recorded. There is no screen for it yet.
- When someone other than the person accepted or declined, their name follows the status in brackets: "accepted (Jane Smith)". This shows on My Serving and on the service roster.
- "The person themselves" means the name of the account linked to them. A person with no account always gets the bracket.

**Not included:** emailing household members about your roles.

/**
 * Who to name after a status: whoever last updated the answer, unless that was the person
 * themselves. `accountName` is the name of the account linked to the person, null without one.
 */
export const answeredBy = (reply: string | null, updatedBy: string, accountName: string | null) =>
  reply !== null && updatedBy !== accountName ? updatedBy : null

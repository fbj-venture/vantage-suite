/** The name stamped on a change: the user's, plus the admin's while they are impersonating. */
export const auditName = (userName: string, impersonatorName: string | null) =>
  impersonatorName ? `${userName} (via ${impersonatorName})` : userName

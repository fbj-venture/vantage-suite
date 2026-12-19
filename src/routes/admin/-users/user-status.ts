/**
 * "Inactive" is Better Auth's "banned". A user is inactive while the flag is set and any expiry
 * has not passed. This app only ever sets permanent bans, but Better Auth lifts an expired one
 * on its own, so an old row with an expiry in the past counts as active.
 */
export const isInactive = (user: { banned: boolean | null; banExpires: Date | null }) =>
  user.banned === true && (user.banExpires === null || user.banExpires.getTime() > Date.now())

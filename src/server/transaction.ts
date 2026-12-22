import type { db } from "#/db"

/**
 * A database transaction, as the callback of `db.transaction` receives it. It lives here, not in a
 * `.fn.ts` file: writing `typeof db` in a file with server functions can keep the `db` import in
 * the browser bundle, and the database code then fails there ("Buffer is not defined").
 */
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

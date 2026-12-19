import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "#/components/ui/dialog"
import { PermissionsForm } from "./permissions-form"
import type { PermissionAppKey } from "./schemas/permissions"

/**
 * Edit a user's app permissions. Controlled, so it can be opened from the users table's row menu
 * (the user page uses the same form inside its own Edit dialog).
 */
export function PermissionsDialog({
  user,
  open,
  onOpenChange,
}: {
  user: { id: string; name: string; permissions: Record<PermissionAppKey, readonly string[]> }
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>App permissions for {user.name}</DialogTitle>
          <DialogDescription>
            Choose the levels this user has in each application. Leave all boxes empty for no
            access.
          </DialogDescription>
        </DialogHeader>
        {/* Content unmounts when the dialog closes, so the form starts fresh each time. */}
        <PermissionsForm
          userId={user.id}
          current={user.permissions}
          onDone={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  )
}

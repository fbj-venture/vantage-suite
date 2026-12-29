import { DownloadIcon, TriangleAlertIcon } from "lucide-react"

import { Button } from "#/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "#/components/ui/dialog"

/** What someone is told before taking people's details out of the app. */
export function ExportWarning() {
  return (
    <div className="flex gap-3 rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-sm">
      <TriangleAlertIcon className="size-5 shrink-0 text-destructive" />
      <p>
        This export holds personal information about people, including children. Use it only for
        church work, keep it safe, do not pass it on, and delete it when you have finished with it.
        Misusing it can harm the people in it and may break data protection law (POPIA).
      </p>
    </div>
  )
}

/** The Export button and its dialog. A stub: nothing is exported yet. */
export function ExportDialog() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <DownloadIcon className="text-primary" />
          Export
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Export people</DialogTitle>
          <DialogDescription>Exporting is not available yet.</DialogDescription>
        </DialogHeader>
        <ExportWarning />
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button disabled>Export</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

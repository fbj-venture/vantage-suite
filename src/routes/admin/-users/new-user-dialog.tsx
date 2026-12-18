import { UserPlusIcon } from "lucide-react"
import { useState } from "react"

import { Button } from "#/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "#/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "#/components/ui/tabs"
import { NewUserForm } from "./new-user-form"

/**
 * "Add user" button and its dialog. Two ways in: pick an existing person (to come: a lookup of
 * active members) or type the details in by hand. It opens on "Add manually" because that is
 * the one that works today.
 */
export function NewUserDialog() {
  const [open, setOpen] = useState(false)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <UserPlusIcon />
          Add user
        </Button>
      </DialogTrigger>
      <DialogContent
        // Modal: Cancel, the close (X) button, the Escape key or a successful save dismiss it. A
        // stray click outside does not, because it would throw away a half-typed form.
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>Add user</DialogTitle>
          <DialogDescription>Create a new account for someone in the suite.</DialogDescription>
        </DialogHeader>
        <Tabs defaultValue="manual">
          <TabsList variant="line" className="w-full">
            <TabsTrigger value="select">Select person</TabsTrigger>
            <TabsTrigger value="manual">Add manually</TabsTrigger>
          </TabsList>
          <TabsContent value="select" className="pt-2">
            <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
              Choosing from the list of active members is not built yet.
            </p>
          </TabsContent>
          <TabsContent value="manual" className="pt-2">
            <NewUserForm onDone={() => setOpen(false)} />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}

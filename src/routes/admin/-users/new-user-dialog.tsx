import { UserPlusIcon } from "lucide-react"
import { useRef, useState } from "react"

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
import { SelectPerson } from "./select-person"

/**
 * "Add user" button and its dialog. Two ways in: pick an existing person from People (the
 * default, which links the account to them) or type the details in by hand.
 */
export function NewUserDialog() {
  const [open, setOpen] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <UserPlusIcon />
          Add user
        </Button>
      </DialogTrigger>
      <DialogContent
        // Taller than the screen on a phone or a short window, so it scrolls.
        className="max-h-[90dvh] overflow-y-auto"
        // Start in the person search, not on the first thing that can take focus.
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          searchRef.current?.focus()
        }}
        // Modal: Cancel, the close (X) button, the Escape key or a successful save dismiss it. A
        // stray click outside does not, because it would throw away a half-typed form.
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>Add user</DialogTitle>
          <DialogDescription>Create a new account for someone in the suite.</DialogDescription>
        </DialogHeader>
        <Tabs defaultValue="select">
          <TabsList variant="line" className="w-full">
            <TabsTrigger value="select">Select person</TabsTrigger>
            <TabsTrigger value="manual">Add manually</TabsTrigger>
          </TabsList>
          <TabsContent value="select" className="pt-2">
            <SelectPerson searchRef={searchRef} onDone={() => setOpen(false)} />
          </TabsContent>
          <TabsContent value="manual" className="pt-2">
            <NewUserForm onDone={() => setOpen(false)} />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}

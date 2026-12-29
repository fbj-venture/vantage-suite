import { useQuery } from "@tanstack/react-query"
import { getRouteApi, useBlocker } from "@tanstack/react-router"
import { CheckIcon, PencilIcon } from "lucide-react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"

import { AppBreadcrumb } from "#/components/app-breadcrumb"
import { Badge } from "#/components/ui/badge"
import { Button } from "#/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "#/components/ui/dialog"
import type { CameFrom } from "#/lib/came-from"
import { fullName } from "#/lib/person-format"
import { BackLink } from "./back-link"
import {
  canDeletePeopleData,
  canEditMedicalNotes,
  canEditPeople,
} from "#/permissions/people-permissions"
import { usePeopleAbility } from "#/permissions/use-people-ability"
import {
  EditControlsContext,
  SAVE_ORDER,
  TAB_TITLES,
  type EditControls,
  type SavableTab,
  type TabSaver,
} from "./person-edit-controls"
import { personDetailsQuery } from "./person-details.queries"
import { PersonEditTabs, type TabName } from "./person-edit-tabs"

const layout = getRouteApi("/people")

/**
 * The page for editing a person (the `/people/$personId/edit` route), with a tab for each part (see `PersonEditTabs`): Names, Dates,
 * Personal, Phones, Emails and Addresses each save on their own, and Household saves each change
 * at once.
 *
 * However the page is left (the Close button, and also the browser's back button or a link, or
 * closing the tab) it asks first when there are unsaved
 * changes: save them all, discard them, or keep editing. "Save all" saves every changed tab, and
 * if one cannot be saved (a mistake to fix, say) the page stays on that tab.
 *
 * The page is for someone who holds the editor action in People (the same CASL rule the server
 * applies): without it nothing is shown and `onClose` is called, which leaves the page. The server checks every change again, so this only decides what to offer: the medical notes box
 * shows for people who may read them, and saved contact details can be removed only with full
 * access.
 */
export function PersonEditPage({
  personId,
  cameFrom,
  onClose,
}: {
  personId: string
  cameFrom: CameFrom
  /** Leaves the page (back to the person's details), once any unsaved changes are settled. */
  onClose: () => void
}) {
  const user = layout.useLoaderData()
  const ability = usePeopleAbility(user.id)
  const mayEdit = canEditPeople(ability)
  // Nothing is shown, and nothing is loaded, unless the user may edit.
  useEffect(() => {
    if (!mayEdit) onClose()
  }, [mayEdit, onClose])

  const {
    data: person,
    isPending,
    isError,
  } = useQuery({ ...personDetailsQuery(personId), enabled: mayEdit })

  const [tab, setTab] = useState<TabName>("names")
  // Which tabs have changes that are not saved yet.
  const [dirty, setDirty] = useState<Record<string, boolean>>({})
  const changedTabs = SAVE_ORDER.filter((name) => dirty[name])
  const hasUnsaved = changedTabs.length > 0
  // Read by the navigation guard, which must see the latest answer, not the one from a render ago.
  const unsavedRef = useRef(false)
  unsavedRef.current = hasUnsaved

  const [asking, setAsking] = useState(false)
  const [savingAll, setSavingAll] = useState(false)

  // Leaving the page (back button, a link) with unsaved changes asks the same question. The prompt
  // below resolves it: "proceed" lets the navigation through, "reset" cancels it.
  const blocker = useBlocker({
    shouldBlockFn: () => unsavedRef.current,
    enableBeforeUnload: () => unsavedRef.current,
    withResolver: true,
  })
  const prompting = asking || blocker.status === "blocked"

  // How each tab saves itself, registered by the tabs.
  const savers = useRef(new Map<SavableTab, TabSaver>())
  const register = useCallback((name: SavableTab, saver: TabSaver) => {
    savers.current.set(name, saver)
    return () => {
      if (savers.current.get(name) === saver) savers.current.delete(name)
    }
  }, [])

  /** Leaves the page for good, dropping whatever was not saved. */
  const close = useCallback(() => {
    // The guard must not stop the navigation that closing makes.
    unsavedRef.current = false
    setDirty({})
    setAsking(false)
    setTab("names")
    onClose()
  }, [onClose])

  const requestClose = useCallback(() => {
    if (unsavedRef.current) setAsking(true)
    else close()
  }, [close])

  const controls = useMemo<EditControls>(
    () => ({ requestClose, register }),
    [requestClose, register],
  )

  /** Where the user was heading when they were asked: on to it, or just closing. */
  function leave() {
    if (blocker.status === "blocked") {
      unsavedRef.current = false
      setDirty({})
      blocker.proceed()
    } else close()
  }

  async function saveAll() {
    setSavingAll(true)
    try {
      for (const name of changedTabs) {
        const saved = (await savers.current.get(name)?.()) ?? false
        if (!saved) {
          // Stay on the tab that needs attention.
          setTab(name)
          setAsking(false)
          if (blocker.status === "blocked") blocker.reset()
          toast.error(`${TAB_TITLES[name]} could not be saved, so nothing was closed.`)
          return
        }
      }
      leave()
    } finally {
      setSavingAll(false)
    }
  }

  function keepEditing() {
    setAsking(false)
    if (blocker.status === "blocked") blocker.reset()
  }

  if (!mayEdit) return null

  return (
    <EditControlsContext.Provider value={controls}>
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
        <AppBreadcrumb
          parent="/people"
          current={person ? `Edit ${fullName(person)}` : "Edit person"}
        />
        {/* Unsaved changes are asked about first, as for any way out. */}
        <BackLink cameFrom={cameFrom} />
        <div className="flex items-center gap-3">
          <h1 className="flex min-w-0 items-center gap-2 font-display text-2xl font-bold">
            <PencilIcon className="size-6 shrink-0 text-primary" />
            {person ? `Edit ${fullName(person)}` : "Edit person"}
            {person && !person.isActive && <Badge variant="secondary">Inactive</Badge>}
          </h1>
          {/* Back to the details page; unsaved changes are asked about first. */}
          <Button variant="outline" className="ml-auto" onClick={requestClose}>
            <CheckIcon />
            Done
          </Button>
        </div>

        {isPending ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : isError ? (
          <p role="alert" className="text-sm text-destructive">
            The details could not be loaded.
          </p>
        ) : person === null ? (
          <p className="text-sm text-muted-foreground">This person could not be found.</p>
        ) : (
          <PersonEditTabs
            person={person}
            canEditMedicalNotes={canEditMedicalNotes(ability)}
            canDelete={canDeletePeopleData(ability)}
            tab={tab}
            onTabChange={setTab}
            onDirtyChange={(name, isDirty) =>
              setDirty((all) => (all[name] === isDirty ? all : { ...all, [name]: isDirty }))
            }
          />
        )}
      </div>

      <Dialog open={prompting} onOpenChange={(next) => !next && keepEditing()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Save your changes?</DialogTitle>
            <DialogDescription>
              You have changes that are not saved
              {changedTabs.length > 0 &&
                ` (${changedTabs.map((name) => TAB_TITLES[name]).join(", ")})`}
              . Would you like to save them all?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="sm:justify-between">
            <Button variant="outline" disabled={savingAll} onClick={keepEditing}>
              Keep editing
            </Button>
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button variant="destructive" disabled={savingAll} onClick={leave}>
                Discard changes
              </Button>
              <Button disabled={savingAll} onClick={() => void saveAll()}>
                {savingAll ? "Saving…" : "Save all"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </EditControlsContext.Provider>
  )
}

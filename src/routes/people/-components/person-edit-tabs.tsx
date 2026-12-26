import { useQueryClient } from "@tanstack/react-query"
import {
  CalendarDaysIcon,
  HomeIcon,
  IdCardIcon,
  MailIcon,
  MapPinIcon,
  PhoneIcon,
  UserRoundIcon,
  WrenchIcon,
} from "lucide-react"
import { useState } from "react"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "#/components/ui/tabs"
import type { PersonDetails } from "./person-details.fn"
import {
  PersonEditAddressesTab,
  PersonEditEmailsTab,
  PersonEditPhonesTab,
} from "./person-edit-contacts-tab"
import {
  DatesFields,
  NamesFields,
  PersonalFields,
  SectionShell,
  useDatesForm,
  useNamesForm,
  usePersonalForm,
  useTabMark,
} from "./person-edit-details-tab"
import { useRegisterSaver } from "./person-edit-controls"
import { PersonEditHouseholdTab } from "./person-edit-household-tab"
import { PersonSkills } from "./person-skills"

export type TabName =
  | "names"
  | "dates"
  | "personal"
  | "phones"
  | "emails"
  | "addresses"
  | "household"
  | "skills"

/** The tabs for the kinds of contact, in order. Each saves only its own kind. */
const CONTACT_TABS = [
  { name: "phones", title: "Phones", Icon: PhoneIcon, Tab: PersonEditPhonesTab },
  { name: "emails", title: "Emails", Icon: MailIcon, Tab: PersonEditEmailsTab },
  { name: "addresses", title: "Addresses", Icon: MapPinIcon, Tab: PersonEditAddressesTab },
] as const

/**
 * The look of every tab. The icons are in the app colour, and flip to the text colour on the
 * selected tab (which is filled with the app colour). On a phone there is no room for eight
 * labels, so the tabs show their icon only, plus the label of the selected tab (the other labels
 * stay in the page for screen readers); from `sm` up every tab shows its label.
 */
const TAB_ICONS =
  "[&_svg]:text-primary data-[state=active]:[&_svg]:text-primary-foreground data-[state=active]:[&_.tab-label]:not-sr-only"

/** A tab's label: visible on wide screens and on the selected tab, otherwise for screen readers only. */
const TabLabel = ({ children }: { children: string }) => (
  <span className="tab-label sr-only sm:not-sr-only">{children}</span>
)

/** Kept mounted (and just hidden) so changes made on a tab are still there when the user comes back to it. */
const KEEP = "pt-2 data-[state=inactive]:hidden"

/**
 * The tabs of the edit dialog. Names, Dates, Personal, Phones, Emails and Addresses each save and
 * undo only themselves; Household and Skills save each change at once. A tab with changes not yet saved shows a dot,
 * and one with a mistake a red one, so nothing is hidden on a tab that is not showing.
 * `onDirtyChange` tells the dialog which tabs have unsaved changes.
 */
export function PersonEditTabs({
  person,
  canEditMedicalNotes,
  canDelete,
  tab,
  onTabChange,
  onDirtyChange,
}: {
  person: PersonDetails
  canEditMedicalNotes: boolean
  canDelete: boolean
  /** The tab showing; the dialog owns it so it can switch to a tab that needs attention. */
  tab: TabName
  onTabChange: (tab: TabName) => void
  onDirtyChange: (tab: string, dirty: boolean) => void
}) {
  const queryClient = useQueryClient()
  // A contact tab that has just saved starts again from what is now stored: a new key remounts it.
  const [versions, setVersions] = useState({ phones: 0, emails: 0, addresses: 0 })
  const [unsaved, setUnsaved] = useState({ phones: false, emails: false, addresses: false })

  const reload = () => queryClient.invalidateQueries({ queryKey: ["people"] })
  const options = (name: string) => ({
    person,
    onSaved: reload,
    onDirtyChange: (dirty: boolean) => onDirtyChange(name, dirty),
  })
  const names = useNamesForm(options("names"))
  const dates = useDatesForm(options("dates"))
  const personal = usePersonalForm(options("personal"))

  // So "Save all" can save these. A form is saved when it is no longer changed afterwards (a
  // failed check or server error leaves it changed).
  const saveForm = (form: typeof names | typeof dates | typeof personal) => async () => {
    if (!form.store.state.isDirty) return true
    await form.handleSubmit()
    return !form.store.state.isDirty
  }
  useRegisterSaver("names", saveForm(names))
  useRegisterSaver("dates", saveForm(dates))
  useRegisterSaver("personal", saveForm(personal))

  const namesMark = useTabMark(names)
  const datesMark = useTabMark(dates)
  const personalMark = useTabMark(personal)

  return (
    <Tabs value={tab} onValueChange={(next) => onTabChange(next as TabName)}>
      <TabsList variant="folder">
        <TabsTrigger value="names" className={TAB_ICONS}>
          <IdCardIcon />
          <TabLabel>Names</TabLabel>
          {namesMark}
        </TabsTrigger>
        <TabsTrigger value="dates" className={TAB_ICONS}>
          <CalendarDaysIcon />
          <TabLabel>Dates</TabLabel>
          {datesMark}
        </TabsTrigger>
        <TabsTrigger value="personal" className={TAB_ICONS}>
          <UserRoundIcon />
          <TabLabel>Personal</TabLabel>
          {personalMark}
        </TabsTrigger>
        {CONTACT_TABS.map(({ name, title, Icon }) => (
          <TabsTrigger key={name} value={name} className={TAB_ICONS}>
            <Icon />
            <TabLabel>{title}</TabLabel>
            {unsaved[name] && (
              <span role="img" aria-label="unsaved changes">
                {" "}
                •
              </span>
            )}
          </TabsTrigger>
        ))}
        <TabsTrigger value="household" className={TAB_ICONS}>
          <HomeIcon />
          <TabLabel>Household</TabLabel>
        </TabsTrigger>
        <TabsTrigger value="skills" className={TAB_ICONS}>
          <WrenchIcon />
          <TabLabel>Skills</TabLabel>
        </TabsTrigger>
      </TabsList>

      <TabsContent value="names" forceMount className={KEEP}>
        <SectionShell form={names}>
          <NamesFields form={names} />
        </SectionShell>
      </TabsContent>
      <TabsContent value="dates" forceMount className={KEEP}>
        <SectionShell form={dates}>
          <DatesFields form={dates} />
        </SectionShell>
      </TabsContent>
      <TabsContent value="personal" forceMount className={KEEP}>
        <SectionShell form={personal}>
          <PersonalFields form={personal} canEditMedicalNotes={canEditMedicalNotes} />
        </SectionShell>
      </TabsContent>
      {CONTACT_TABS.map(({ name, Tab }) => (
        <TabsContent key={name} value={name} forceMount className={KEEP}>
          <Tab
            key={`${name}-${versions[name]}`}
            person={person}
            canDelete={canDelete}
            onSaved={async () => {
              await reload()
              setVersions((all) => ({ ...all, [name]: all[name] + 1 }))
            }}
            onDirtyChange={(dirty) => {
              setUnsaved((all) => (all[name] === dirty ? all : { ...all, [name]: dirty }))
              onDirtyChange(name, dirty)
            }}
          />
        </TabsContent>
      ))}
      <TabsContent value="household" className="pt-2">
        <PersonEditHouseholdTab person={person} onChanged={reload} />
      </TabsContent>
      <TabsContent value="skills" className="pt-2">
        <PersonSkills personId={person.id} editable="when-allowed" />
      </TabsContent>
    </Tabs>
  )
}

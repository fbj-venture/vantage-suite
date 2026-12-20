import { createContext, useContext, useEffect, useRef } from "react"

/** The names of the tabs that hold changes the user can leave unsaved, in the order they are saved. */
export const SAVE_ORDER = ["names", "dates", "personal", "phones", "emails", "addresses"] as const
export type SavableTab = (typeof SAVE_ORDER)[number]

export const TAB_TITLES: Record<SavableTab, string> = {
  names: "Names",
  dates: "Dates",
  personal: "Personal",
  phones: "Phones",
  emails: "Emails",
  addresses: "Addresses",
}

/** Saves one tab. True when its changes are stored (or it had none); false when they could not be. */
export type TabSaver = () => Promise<boolean>

/**
 * What the edit dialog gives its tabs: a way to ask for the dialog to close (which asks about
 * unsaved changes first), and a way for each tab to say how it saves itself, so the dialog can
 * save every changed tab at once when the user chooses "Save all".
 */
export type EditControls = {
  requestClose: () => void
  register: (tab: SavableTab, saver: TabSaver) => () => void
}

export const EditControlsContext = createContext<EditControls>({
  requestClose: () => {},
  register: () => () => {},
})

export const useEditControls = () => useContext(EditControlsContext)

/** Lets the dialog save this tab on request. The latest `save` is always the one called. */
export function useRegisterSaver(tab: SavableTab, save: TabSaver) {
  const { register } = useEditControls()
  const latest = useRef(save)
  latest.current = save
  useEffect(() => register(tab, () => latest.current()), [register, tab])
}

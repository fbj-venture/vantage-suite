// The person details dialog the dashboard cards open. Both the search results and the recent
// people list use this, so changing it here changes both. Currently the full dialog (everything
// about the person); to use the short one (the details in the person table), export it instead:
//   export { PersonDetailsDialog as PersonDialog } from "#/components/person-details-dialog"
export { PersonFullDetailsDialog as PersonDialog } from "../-components/person-details-dialog"

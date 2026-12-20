import { EllipsisVerticalIcon } from "lucide-react"

import { Button } from "#/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu"

/**
 * The ellipsis button at the top right of the dashboard: a menu with a tick for every card, to
 * show or hide it. The menu stays open while ticking so several cards can be changed at once.
 */
export function CardsMenu({
  cards,
  hidden,
  onToggle,
}: {
  cards: readonly { key: string; title: string }[]
  /** Keys of the cards that are hidden. */
  hidden: readonly string[]
  onToggle: (key: string, show: boolean) => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Choose the cards to show">
          <EllipsisVerticalIcon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Show cards</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {cards.map((card) => (
          <DropdownMenuCheckboxItem
            key={card.key}
            checked={!hidden.includes(card.key)}
            onCheckedChange={(show) => onToggle(card.key, show)}
            onSelect={(event) => event.preventDefault()}
          >
            {card.title}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

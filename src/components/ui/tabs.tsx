import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Tabs as TabsPrimitive } from "radix-ui"

function Tabs({
  className,
  orientation = "horizontal",
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      data-orientation={orientation}
      orientation={orientation}
      className={cn("group/tabs flex gap-2 data-[orientation=horizontal]:flex-col", className)}
      {...props}
    />
  )
}

const tabsListVariants = cva(
  "group/tabs-list inline-flex w-fit items-center justify-center rounded-lg p-[3px] text-muted-foreground flex-wrap group-data-[orientation=vertical]/tabs:h-fit group-data-[orientation=vertical]/tabs:flex-col data-[variant=line]:rounded-none",
  {
    variants: {
      variant: {
        default: "bg-muted group-data-[orientation=horizontal]/tabs:min-h-9",
        // No padding: each tab's underline sits on the tab's own bottom edge, so a second row of tabs never reaches the content below.
        line: "gap-x-1 gap-y-1 bg-transparent p-0",
        // Old-style tabs, standing on one line, the selected one a little taller and wider: each has a rounded outline open at the bottom and a line under it (drawn by the tab, so it also crosses the gap to the next tab and every row of wrapped tabs is joined up). The selected one is filled with the app colour.
        // The ::before indents the first tab and the ::after takes the rest of the row, so the line runs from one side to the other.
        folder:
          "w-full items-end justify-start gap-1 rounded-none bg-transparent p-0 before:-mr-1 before:h-px before:w-4 before:shrink-0 before:bg-(color:--tab-outline) after:-ml-1 after:h-px after:flex-1 after:bg-(color:--tab-outline)",
      },
    },
    defaultVariants: {
      variant: "line",
    },
  },
)

function TabsList({
  className,
  variant = "line",
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List> & VariantProps<typeof tabsListVariants>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-variant={variant}
      className={cn(tabsListVariants({ variant }), className)}
      {...props}
    />
  )
}

function TabsTrigger({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "relative inline-flex h-[calc(100%-1px)] flex-1 group-data-[variant=line]/tabs-list:h-auto group-data-[variant=line]/tabs-list:py-2 items-center justify-center gap-1.5 rounded-md border border-transparent px-2 py-1 text-sm font-medium whitespace-nowrap text-foreground/60 transition-all group-data-[orientation=vertical]/tabs:w-full group-data-[orientation=vertical]/tabs:justify-start hover:text-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-1 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 group-data-[variant=default]/tabs-list:data-[state=active]:shadow-sm group-data-[variant=line]/tabs-list:data-[state=active]:shadow-none dark:text-muted-foreground dark:hover:text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        "group-data-[variant=line]/tabs-list:bg-transparent group-data-[variant=line]/tabs-list:data-[state=active]:bg-transparent dark:group-data-[variant=line]/tabs-list:data-[state=active]:border-transparent dark:group-data-[variant=line]/tabs-list:data-[state=active]:bg-transparent",
        "data-[state=active]:bg-background data-[state=active]:text-foreground dark:data-[state=active]:border-input dark:data-[state=active]:bg-input/30 dark:data-[state=active]:text-foreground",
        "after:absolute after:bg-primary after:opacity-0 after:transition-opacity group-data-[orientation=horizontal]/tabs:after:inset-x-0 group-data-[orientation=horizontal]/tabs:after:bottom-0 group-data-[orientation=horizontal]/tabs:after:h-0.5 group-data-[orientation=vertical]/tabs:after:inset-y-0 group-data-[orientation=vertical]/tabs:after:-right-1 group-data-[orientation=vertical]/tabs:after:w-0.5 group-data-[variant=line]/tabs-list:data-[state=active]:after:opacity-100",
        // Old-style: the line curves up into the selected tab, and down off it, with a filled corner on each side.
        "group-data-[variant=folder]/tabs-list:before:absolute group-data-[variant=folder]/tabs-list:before:bottom-0 group-data-[variant=folder]/tabs-list:before:left-0 group-data-[variant=folder]/tabs-list:before:-right-1 group-data-[variant=folder]/tabs-list:before:h-px group-data-[variant=folder]/tabs-list:before:bg-(color:--tab-outline) group-data-[variant=folder]/tabs-list:last:before:right-0 group-data-[variant=folder]/tabs-list:data-[state=active]:before:right-full group-data-[variant=folder]/tabs-list:data-[state=active]:before:left-auto group-data-[variant=folder]/tabs-list:data-[state=active]:last:before:right-full group-data-[variant=folder]/tabs-list:data-[state=active]:before:size-2 group-data-[variant=folder]/tabs-list:data-[state=active]:before:bg-transparent group-data-[variant=folder]/tabs-list:data-[state=active]:before:bg-[radial-gradient(circle_at_top_left,transparent_7.5px,var(--primary)_8px)] group-data-[variant=folder]/tabs-list:data-[state=active]:after:left-full group-data-[variant=folder]/tabs-list:data-[state=active]:after:right-auto group-data-[variant=folder]/tabs-list:data-[state=active]:after:z-10 group-data-[variant=folder]/tabs-list:data-[state=active]:after:opacity-100 group-data-[variant=folder]/tabs-list:data-[state=active]:after:size-2 group-data-[variant=folder]/tabs-list:data-[state=active]:after:bg-transparent group-data-[variant=folder]/tabs-list:data-[state=active]:after:bg-[radial-gradient(circle_at_top_right,transparent_7.5px,var(--primary)_8px)] group-data-[variant=folder]/tabs-list:h-auto group-data-[variant=folder]/tabs-list:flex-none group-data-[variant=folder]/tabs-list:rounded-t-lg group-data-[variant=folder]/tabs-list:rounded-b-none group-data-[variant=folder]/tabs-list:border-(color:--tab-outline) group-data-[variant=folder]/tabs-list:border-b-0 group-data-[variant=folder]/tabs-list:px-1.5 sm:group-data-[variant=folder]/tabs-list:px-3 group-data-[variant=folder]/tabs-list:py-2 group-data-[variant=folder]/tabs-list:data-[state=active]:px-2.75 sm:group-data-[variant=folder]/tabs-list:data-[state=active]:px-4.5 group-data-[variant=folder]/tabs-list:data-[state=active]:py-2.5 group-data-[variant=folder]/tabs-list:data-[state=active]:border-primary group-data-[variant=folder]/tabs-list:data-[state=active]:bg-primary group-data-[variant=folder]/tabs-list:data-[state=active]:text-primary-foreground dark:group-data-[variant=folder]/tabs-list:data-[state=active]:border-primary dark:group-data-[variant=folder]/tabs-list:data-[state=active]:bg-primary dark:group-data-[variant=folder]/tabs-list:data-[state=active]:text-primary-foreground",
        className,
      )}
      {...props}
    />
  )
}

function TabsContent({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn("flex-1 outline-none", className)}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants }

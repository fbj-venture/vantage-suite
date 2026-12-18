import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from "lucide-react"
import { useTheme } from "next-themes"
import { Toaster as Sonner, type ToasterProps } from "sonner"

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      richColors
      closeButton
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          // Used by richColors: green success and red error toasts built from the theme variables.
          "--success-bg": "color-mix(in oklab, var(--success) 15%, var(--popover))",
          "--success-text": "var(--success-foreground)",
          "--success-border": "color-mix(in oklab, var(--success) 40%, var(--popover))",
          "--error-bg": "color-mix(in oklab, var(--destructive) 15%, var(--popover))",
          "--error-text": "var(--destructive-foreground)",
          "--error-border": "color-mix(in oklab, var(--destructive) 40%, var(--popover))",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster }

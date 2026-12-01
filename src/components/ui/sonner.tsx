"use client"

import { useTheme } from "next-themes"
import { Toaster as Sonner, ToasterProps } from "sonner"

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      style={
        {
          // FC27 AUTHENTIC toast skin — flat near-black card, hairline border,
          // 4px radius, ink hierarchy. Pinned here so toasts read as .ad-card
          // surfaces on every route (landing, book, owner), regardless of the
          // theme.css popover tokens.
          "--normal-bg": "#0C0C0C",
          "--normal-text": "#E7E7E3",
          "--normal-border": "rgba(255, 255, 255, 0.14)",
          "--border-radius": "4px",
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster }

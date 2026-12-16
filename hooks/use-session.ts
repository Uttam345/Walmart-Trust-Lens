"use client"

import { useEffect, useState } from "react"

/** Email of the signed-in user, or null. Updates when the sign-in form succeeds. */
export function useSessionEmail(): string | null {
  const [email, setEmail] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    const read = () => {
      fetch("/api/auth/me", { cache: "no-store" })
        .then((response) => response.json())
        .then((data) => {
          if (active) setEmail(data.user?.email ?? null)
        })
        .catch(() => {
          if (active) setEmail(null)
        })
    }

    read()
    window.addEventListener("trustlens:auth-changed", read)
    return () => {
      active = false
      window.removeEventListener("trustlens:auth-changed", read)
    }
  }, [])

  return email
}

"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { Scan, Users, Leaf, Trophy, MessageCircle, Menu, X, Shield, User } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export function Header() {
  const pathname = usePathname()
  const router = useRouter()
  // The menu belongs to the path it opened on, so navigation closes it without an effect.
  const [menuPath, setMenuPath] = useState<string | null>(null)
  const isMobileMenuOpen = menuPath === pathname
  const [email, setEmail] = useState<string | null>(null)
  const [isSigningOut, setIsSigningOut] = useState(false)

  const readSession = useCallback(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then((response) => response.json())
      .then((data) => setEmail(data.user?.email ?? null))
      .catch(() => setEmail(null))
  }, [])

  useEffect(() => {
    readSession()
    // The sign-in form fires this after a successful sign-in.
    window.addEventListener("trustlens:auth-changed", readSession)
    return () => window.removeEventListener("trustlens:auth-changed", readSession)
  }, [readSession])

  useEffect(() => {
    if (!isMobileMenuOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuPath(null)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [isMobileMenuOpen])

  const signOut = async () => {
    setIsSigningOut(true)
    try {
      await fetch("/api/auth/signout", { method: "POST" })
      setEmail(null)
      setMenuPath(null)
      window.dispatchEvent(new Event("trustlens:auth-changed"))
      router.refresh()
    } finally {
      setIsSigningOut(false)
    }
  }

  const closeMenu = () => setMenuPath(null)
  const isActive = (path: string) => pathname === path

  const navigationItems = [
    { href: "/", label: "Home", icon: null },
    { href: "/scanner", label: "Scanner", icon: Scan },
    { href: "/assistant", label: "AI assistant", icon: MessageCircle },
    { href: "/sustainability", label: "Eco guidance", icon: Leaf },
    { href: "/social", label: "Community", icon: Users },
    { href: "/achievements", label: "Achievements", icon: Trophy },
  ]

  return (
    <header className="sticky top-0 z-50 border-b border-gray-100 bg-white/95 shadow-sm backdrop-blur-lg">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="relative z-50 flex h-16 items-center justify-between gap-4">
          {/* Logo */}
          <Link href="/" className="flex shrink-0 items-center space-x-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-blue-700 shadow-lg">
              <Shield className="h-5 w-5 text-white" />
            </div>
            <div className="hidden sm:block">
              <span className="block text-lg font-bold leading-tight text-gray-900">TrustLens</span>
              <span className="-mt-1 block text-xs text-gray-500">by Walmart</span>
            </div>
            <span className="text-lg font-bold text-gray-900 sm:hidden">TrustLens</span>
          </Link>

          {/* Desktop navigation */}
          <nav aria-label="Main" className="hidden items-center gap-1 xl:flex">
            {navigationItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive(item.href) ? "page" : undefined}
                className={cn(
                  "flex items-center space-x-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                  isActive(item.href)
                    ? "bg-blue-50 text-blue-600 shadow-sm"
                    : "text-gray-600 hover:bg-blue-50/50 hover:text-blue-600",
                )}
              >
                {item.icon && <item.icon className="h-4 w-4" />}
                <span>{item.label}</span>
              </Link>
            ))}
          </nav>

          {/* Desktop account actions */}
          <div className="hidden shrink-0 items-center gap-2 border-l border-gray-200 pl-3 xl:flex">
            {email ? (
              <>
                <span
                  className="flex max-w-[160px] items-center gap-1.5 truncate text-sm text-gray-600"
                  title={email}
                >
                  <User className="h-4 w-4 shrink-0 text-gray-400" />
                  <span className="truncate">{email}</span>
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-xl"
                  onClick={signOut}
                  disabled={isSigningOut}
                >
                  {isSigningOut ? "Signing out…" : "Sign out"}
                </Button>
              </>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm" className="rounded-xl">
                  <Link href="/auth">Sign in</Link>
                </Button>
                <Button
                  asChild
                  size="sm"
                  className="rounded-xl bg-blue-600 text-white hover:bg-blue-700"
                >
                  <Link href="/auth?mode=signup">Create account</Link>
                </Button>
              </>
            )}
          </div>

          {/* Mobile actions */}
          <div className="flex items-center gap-2 xl:hidden">
            {!email && (
              <Button asChild variant="outline" size="sm" className="rounded-xl">
                <Link href="/auth" onClick={closeMenu}>
                  Sign in
                </Link>
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              className={cn(
                "rounded-xl p-2 transition-colors hover:bg-blue-50",
                isMobileMenuOpen ? "bg-blue-50 text-blue-600" : "text-gray-600 hover:text-blue-600",
              )}
              onClick={() => setMenuPath(isMobileMenuOpen ? null : pathname)}
              aria-label={isMobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={isMobileMenuOpen}
              aria-controls="mobile-menu"
            >
              {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>

        {/* Mobile navigation tray */}
        {isMobileMenuOpen && (
          <>
            <div
              className="fixed inset-0 z-40 bg-black/20 backdrop-blur-sm xl:hidden"
              onClick={closeMenu}
              aria-hidden="true"
            />

            <div
              id="mobile-menu"
              className="glass-effect dropdown-enter absolute right-3 top-[4.5rem] z-50 max-h-[calc(100dvh-5.5rem)] w-[min(20rem,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl border border-gray-100/50 shadow-2xl xl:hidden"
            >
              <nav aria-label="Mobile" className="space-y-1 p-3">
                {navigationItems.map((item, index) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={closeMenu}
                    aria-current={isActive(item.href) ? "page" : undefined}
                    style={{ animationDelay: `${index * 40}ms` }}
                    className={cn(
                      "group flex items-center space-x-3 rounded-xl px-4 py-3 text-base font-medium transition-colors",
                      isActive(item.href)
                        ? "border border-blue-200/50 bg-gradient-to-r from-blue-50 to-blue-100 text-blue-600 shadow-md"
                        : "text-gray-700 hover:bg-blue-50/60 hover:text-blue-600",
                    )}
                  >
                    <div
                      className={cn(
                        "flex h-8 w-8 items-center justify-center rounded-lg",
                        isActive(item.href)
                          ? "bg-blue-600 text-white shadow-lg"
                          : "bg-gray-100 text-gray-500 group-hover:bg-blue-100 group-hover:text-blue-600",
                      )}
                    >
                      {item.icon ? (
                        <item.icon className="h-4 w-4" />
                      ) : (
                        <div className="h-2 w-2 rounded-full bg-current" />
                      )}
                    </div>
                    <span className="flex-1">{item.label}</span>
                    <span className="text-blue-600 opacity-0 transition-opacity group-hover:opacity-100">
                      →
                    </span>
                  </Link>
                ))}
              </nav>

              <div className="border-t border-gray-100 p-4">
                {email ? (
                  <div className="space-y-3">
                    <div className="flex min-w-0 items-center gap-2 text-sm text-gray-600">
                      <User className="h-4 w-4 shrink-0 text-gray-400" />
                      <span className="truncate" title={email}>
                        {email}
                      </span>
                    </div>
                    <Button
                      variant="outline"
                      className="w-full rounded-xl"
                      onClick={signOut}
                      disabled={isSigningOut}
                    >
                      {isSigningOut ? "Signing out…" : "Sign out"}
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <Button asChild className="w-full rounded-xl bg-blue-600 text-white hover:bg-blue-700">
                      <Link href="/auth?mode=signup" onClick={closeMenu}>
                        Create a free account
                      </Link>
                    </Button>
                    <Button asChild variant="outline" className="w-full rounded-xl">
                      <Link href="/auth" onClick={closeMenu}>
                        Sign in
                      </Link>
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </header>
  )
}

"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Eye, EyeOff } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

type Mode = "signin" | "signup"

interface AuthFormProps {
  initialMode?: Mode
  /** Page to open after sign-in. Must start with "/". */
  nextPath?: string
}

export function AuthForm({ initialMode = "signin", nextPath = "/scanner" }: AuthFormProps) {
  const router = useRouter()
  const [mode, setMode] = useState<Mode>(initialMode)
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState("")
  const [isSending, setIsSending] = useState(false)

  const switchMode = (next: Mode) => {
    setMode(next)
    setError("")
  }

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError("")
    setIsSending(true)

    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      })
      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        setError(data.error ?? "Something went wrong. Please try again.")
        return
      }

      // The header is outside this page, so tell it to read the session again.
      window.dispatchEvent(new Event("trustlens:auth-changed"))
      router.push(nextPath)
      router.refresh()
    } catch {
      setError("Could not reach the server. Check your connection and try again.")
    } finally {
      setIsSending(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-gray-100 p-1">
        {(["signin", "signup"] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => switchMode(value)}
            disabled={isSending}
            aria-pressed={mode === value}
            className={cn(
              "rounded-md py-2 text-sm font-medium transition-colors disabled:opacity-60",
              mode === value ? "bg-white text-gray-900 shadow-sm" : "text-gray-600 hover:text-gray-900",
            )}
          >
            {value === "signin" ? "Sign in" : "Create account"}
          </button>
        ))}
      </div>

      <div>
        <h2 className="text-2xl font-bold text-gray-900">
          {mode === "signin" ? "Welcome back" : "Create your free account"}
        </h2>
        <p className="mt-1 text-sm text-gray-600">
          {mode === "signin"
            ? "Use the email and password you signed up with."
            : "Your email and password open the scanner and the assistant."}
        </p>
      </div>

      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            disabled={isSending}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              required
              minLength={8}
              disabled={isSending}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {mode === "signup" && (
            <p className="text-xs text-gray-500">Use at least 8 characters.</p>
          )}
        </div>

        {error && (
          <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        <Button type="submit" className="w-full bg-blue-600 text-white hover:bg-blue-700" disabled={isSending}>
          {isSending ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
        </Button>
      </form>
    </div>
  )
}

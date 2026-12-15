import Link from "next/link"
import { Shield } from "lucide-react"

const links = [
  { href: "/scanner", label: "Scanner" },
  { href: "/assistant", label: "AI Assistant" },
  { href: "/sustainability", label: "Eco Guidance" },
  { href: "/social", label: "Community" },
  { href: "/achievements", label: "Achievements" },
]

export function Footer() {
  return (
    <footer className="border-t border-gray-100 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 lg:px-8 md:flex-row md:items-start md:justify-between">
        <div className="max-w-xs">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-600">
              <Shield className="h-5 w-5 text-white" />
            </span>
            <span className="font-bold text-gray-900">TrustLens</span>
          </div>
          <p className="mt-3 text-sm text-gray-600">
            Product details come from real lookups. AI answers can make mistakes, so check the
            product page before you buy.
          </p>
        </div>

        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-gray-600">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className="hover:text-blue-600">
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  )
}

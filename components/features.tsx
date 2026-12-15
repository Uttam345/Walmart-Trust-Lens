import Link from "next/link"
import { Scan, MessageCircle, Leaf, Clock } from "lucide-react"

const features = [
  {
    icon: Scan,
    title: "Barcode scanner",
    description: "Use your camera or type the number. We look up the product details from Walmart.",
    note: "Needs an account",
    href: "/scanner",
  },
  {
    icon: MessageCircle,
    title: "Shopping assistant",
    description: "Ask a question in plain words. A live AI model writes the answer.",
    note: "Needs an account",
    href: "/assistant",
  },
  {
    icon: Leaf,
    title: "Eco guidance",
    description: "Point the camera at an item to get a simple tip on how to reuse or recycle it.",
    note: "Needs an account",
    href: "/sustainability",
  },
  {
    icon: Clock,
    title: "Scan history",
    description: "Every product you look up stays in a short list, saved to your account.",
    note: "Saved to your account",
    href: "/scanner",
  },
]

export function Features() {
  return (
    <section className="bg-gray-50 py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-14 text-center">
          <h2 className="text-3xl font-bold text-gray-900 sm:text-4xl">Four simple tools</h2>
          <p className="mx-auto mt-3 max-w-2xl text-lg text-gray-600">
            No points to collect. No fake reviews. Just the details you need before you pay.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
          {features.map((feature) => (
            <Link
              key={feature.title}
              href={feature.href}
              className="group rounded-2xl border border-transparent bg-white p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:border-blue-100 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <div className="mb-5 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50">
                <feature.icon className="h-6 w-6 text-blue-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900">{feature.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-600">{feature.description}</p>
              <div className="mt-4 flex items-center justify-between">
                <span className="text-xs font-medium text-gray-400">{feature.note}</span>
                <span className="text-xs font-semibold text-blue-600">Open →</span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}

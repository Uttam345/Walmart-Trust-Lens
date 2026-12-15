import { UserPlus, ScanLine, ListChecks } from "lucide-react"

const steps = [
  {
    icon: UserPlus,
    title: "Create an account",
    description: "Use your email and a password. It is free.",
  },
  {
    icon: ScanLine,
    title: "Scan a barcode",
    description: "Point your camera at the package, or type the number by hand.",
  },
  {
    icon: ListChecks,
    title: "Read the result",
    description: "See the name, brand and price. Your scans stay in your history.",
  },
]

export function HowItWorks() {
  return (
    <section className="bg-white py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-12 text-center">
          <h2 className="text-3xl font-bold text-gray-900 sm:text-4xl">How it works</h2>
          <p className="mx-auto mt-3 max-w-2xl text-lg text-gray-600">Three simple steps.</p>
        </div>

        <ol className="grid grid-cols-1 gap-8 md:grid-cols-3">
          {steps.map((step, index) => (
            <li key={step.title} className="rounded-2xl border border-gray-100 bg-gray-50/60 p-6">
              <div className="mb-4 flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-600 text-sm font-semibold text-white">
                  {index + 1}
                </span>
                <step.icon className="h-5 w-5 text-blue-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900">{step.title}</h3>
              <p className="mt-1 text-sm text-gray-600">{step.description}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

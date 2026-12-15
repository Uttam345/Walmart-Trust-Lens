import { currentUser } from "@/lib/auth"
import { SignInGate } from "@/components/sign-in-gate"
import { EcoScanner } from "@/components/eco-scanner-simple"
import { EcoTips } from "@/components/eco-tips"

export const dynamic = "force-dynamic"


export default async function SustainabilityPage() {
  const user = await currentUser()

  if (!user) {
    return (
      <SignInGate
        feature="eco guidance"
        description="Sign in to point the camera at an item and get a simple tip on how to reuse or recycle it."
        nextPath="/sustainability"
        icon="leaf"
        points={[
          "Photo analysis of the item in your hand",
          "A short tip on reuse, recycling or disposal",
          "General advice only, not a local rule book",
        ]}
      />
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <header className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Eco guidance</h1>
          <p className="mt-2 max-w-2xl text-gray-600">
            Take a photo of an item to get a simple tip. Tips are general guidance, so also check the
            label on the package.
          </p>
        </header>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          <div className="space-y-8 lg:col-span-2">
            <EcoScanner />
          </div>
          <div>
            <EcoTips />
          </div>
        </div>
      </div>
    </div>
  )
}

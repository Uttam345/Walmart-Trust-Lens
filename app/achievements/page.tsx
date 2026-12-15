import { currentUser } from "@/lib/auth"
import { SignInGate } from "@/components/sign-in-gate"
import { AchievementGrid } from "@/components/achievement-grid"

export const dynamic = "force-dynamic"


export default async function AchievementsPage() {
  const user = await currentUser()

  if (!user) {
    return (
      <SignInGate
        feature="achievements"
        description="Sign in to see the badges we plan to add. Badge progress is not tracked yet."
        nextPath="/achievements"
        icon="scan"
        points={[
          "See the badges planned for the scanner, eco scanner and community",
          "No points to buy and no hidden rewards",
          "Badges are a preview for now",
        ]}
      />
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <header className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Achievements</h1>
          <p className="mt-2 max-w-2xl text-gray-600">
            {user.email}, this page shows the badges we plan to add. Badge progress is not counted yet.
          </p>
        </header>

        <AchievementGrid />
      </div>
    </div>
  )
}

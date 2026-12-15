import { currentUser } from "@/lib/auth"
import { SignInGate } from "@/components/sign-in-gate"
import { ExamplePost } from "@/components/social-feed"
import { Users } from "lucide-react"

export const dynamic = "force-dynamic"


export default async function SocialPage() {
  const user = await currentUser()

  if (!user) {
    return (
      <SignInGate
        feature="the community page"
        description="Sign in to open the community page. Posting is not open yet, so the page is empty for now."
        nextPath="/social"
        icon="community"
        points={[
          "Posts will come from real shoppers, never invented",
          "Posting is not open yet",
          "A sample post shows the planned layout",
        ]}
      />
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
        <header className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Community</h1>
          <p className="mt-2 text-gray-600">Posts from shoppers who use TrustLens.</p>
        </header>

        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-dashed border-gray-300 bg-white p-6">
          <Users className="mt-0.5 h-5 w-5 shrink-0 text-gray-400" />
          <div>
            <h2 className="font-semibold text-gray-900">No posts yet</h2>
            <p className="mt-1 text-sm text-gray-600">
              The community opens when people start to share. There are no posts to show today.
            </p>
          </div>
        </div>

        <ExamplePost />
      </div>
    </div>
  )
}

import { currentUser } from "@/lib/auth"
import { SignInGate } from "@/components/sign-in-gate"
import { AssistantView } from "@/components/assistant-view"

export const dynamic = "force-dynamic"


export default async function AssistantPage() {
  const user = await currentUser()

  if (!user) {
    return (
      <SignInGate
        feature="the shopping assistant"
        description="Sign in to ask the assistant about products. It answers in plain words and keeps the conversation on this page."
        nextPath="/assistant"
        icon="chat"
        points={[
          "Ask about a product, a brand or a price",
          "Answers come from a live AI model",
          "The assistant can make mistakes, so check the product page",
        ]}
      />
    )
  }

  return <AssistantView />
}

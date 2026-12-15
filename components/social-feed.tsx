import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Star } from "lucide-react"

/**
 * One post, marked as an example. The community has no posts yet, so this shows
 * the shape of a post without pretending that a shopper wrote it.
 */
export function ExamplePost() {
  return (
    <Card className="border-dashed">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Badge variant="secondary">Example</Badge>
            <span className="text-sm text-gray-500">This is a sample post</span>
          </div>
          <div className="flex items-center gap-1">
            {[...Array(5)].map((_, index) => (
              <Star key={index} className="h-3.5 w-3.5 text-gray-300" />
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <p className="text-gray-700">
          &ldquo;I scanned this cereal to check the price. The result showed the brand and the price
          from the store page, and I saved it to compare with the shop near my house.&rdquo;
        </p>
        <p className="mt-3 text-xs text-gray-500">
          A real post will show the shopper name, the product and the date.
        </p>
      </CardContent>
    </Card>
  )
}

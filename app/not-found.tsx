import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Home, Search, Scan, Users } from "lucide-react"

export default function NotFound() {
  return (
    <div className="min-h-[calc(100vh-4rem)] bg-gray-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Search className="w-8 h-8 text-blue-600" />
          </div>
          <CardTitle className="text-2xl font-bold text-gray-900">Page Not Found</CardTitle>
        </CardHeader>
        <CardContent className="text-center space-y-4">
          <p className="text-gray-600">
            Sorry, we couldn&apos;t find the page you&apos;re looking for. It might have been moved or
            doesn&apos;t exist.
          </p>

          <div className="space-y-3">
            <Button asChild className="w-full bg-blue-600 hover:bg-blue-700">
              <Link href="/">
                <Home className="w-4 h-4 mr-2" />
                Go to Homepage
              </Link>
            </Button>

            <Button asChild variant="outline" className="w-full">
              <Link href="/scanner">
                <Scan className="w-4 h-4 mr-2" />
                Open the scanner
              </Link>
            </Button>

            <Button asChild variant="outline" className="w-full">
              <Link href="/social">
                <Users className="w-4 h-4 mr-2" />
                Open Community
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

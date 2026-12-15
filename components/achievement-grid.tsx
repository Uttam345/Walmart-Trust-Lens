import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Star, Scan, Users, Leaf, Trophy, Target, Lock } from "lucide-react"

/**
 * The badges the app plans to award. None is earned yet, so every card shows
 * "Not started". No made-up progress is shown.
 */
const achievements = [
  {
    title: "First scan",
    description: "Look up your first product by barcode.",
    icon: Scan,
    category: "Scanner",
  },
  {
    title: "Three scans",
    description: "Look up three different products.",
    icon: Target,
    category: "Scanner",
  },
  {
    title: "Eco check",
    description: "Ask for a tip on one item in the eco scanner.",
    icon: Leaf,
    category: "Eco",
  },
  {
    title: "Helper",
    description: "Post one product to the community.",
    icon: Users,
    category: "Community",
  },
]

const categoryColors: Record<string, string> = {
  Scanner: "bg-blue-100 text-blue-800",
  Eco: "bg-green-100 text-green-800",
  Community: "bg-purple-100 text-purple-800",
}

export function AchievementGrid() {
  return (
    <div>
      <div className="mb-6 flex items-center gap-2">
        <Star className="h-5 w-5 text-yellow-500" />
        <h2 className="text-xl font-semibold text-gray-900">Badges to earn</h2>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {achievements.map((achievement) => (
          <Card key={achievement.title}>
            <CardContent className="p-6">
              <div className="mb-4 flex items-start justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gray-100">
                  <achievement.icon className="h-6 w-6 text-gray-400" />
                </div>
                <span className="flex items-center gap-1 text-xs text-gray-500">
                  <Lock className="h-3.5 w-3.5" />
                  Not started
                </span>
              </div>

              <h3 className="font-semibold text-gray-900">{achievement.title}</h3>
              <p className="mt-1 mb-4 text-sm text-gray-600">{achievement.description}</p>

              <Badge variant="secondary" className={categoryColors[achievement.category]}>
                {achievement.category}
              </Badge>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-6 flex items-start gap-3 rounded-2xl border border-dashed border-gray-300 bg-white p-5">
        <Trophy className="mt-0.5 h-5 w-5 shrink-0 text-gray-400" />
        <p className="text-sm text-gray-600">
          Badge progress is not tracked yet. This page shows the planned badges and nothing more.
        </p>
      </div>
    </div>
  )
}

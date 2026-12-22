import { RaidHubRoute } from "@/core/RaidHubRoute"
import { cacheControl } from "@/middleware/cache-control"
import { zLeaderboardData } from "@/schema/components/LeaderboardData"
import { ErrorCode } from "@/schema/errors/ErrorCode"
import { zInt64 } from "@/schema/output"
import { zLeaderboardPagination } from "@/schema/query/LeaderboardPagination"
import {
    getIndividualDungeonLeaderboard,
    individualDungeonLeaderboardSortColumns,
    searchIndividualDungeonLeaderboard
} from "@/services/leaderboard/individual/dungeon"
import { getDungeonId } from "@/services/manifest/definitions"
import { z } from "zod"

const zCategory = z.enum(["clears", "freshClears", "sherpas"])

const categoryMap: Record<
    z.infer<typeof zCategory>,
    (typeof individualDungeonLeaderboardSortColumns)[number]
> = {
    clears: "clears",
    freshClears: "fresh_clears",
    sherpas: "sherpas"
}

export const leaderboardIndividualDungeonRoute = new RaidHubRoute({
    method: "get",
    description: `Individual leaderboards for a specific dungeon`,
    params: z.object({
        dungeon: z.string(),
        category: zCategory
    }),
    query: zLeaderboardPagination,
    response: {
        errors: [
            {
                statusCode: 404,
                code: ErrorCode.PlayerNotOnLeaderboardError,
                schema: z.object({
                    membershipId: zInt64()
                })
            },
            {
                statusCode: 404,
                code: ErrorCode.DungeonNotFoundError,
                schema: z.object({
                    dungeon: z.string()
                })
            }
        ],
        success: {
            statusCode: 200,
            schema: zLeaderboardData
        }
    },
    middleware: [cacheControl(15)],
    async handler(req) {
        const { category, dungeon } = req.params

        const { page, count, search } = req.query

        const dungeonDefinition = await getDungeonId(dungeon)

        if (!dungeonDefinition) {
            return RaidHubRoute.fail(ErrorCode.DungeonNotFoundError, {
                dungeon
            })
        }

        if (search) {
            const data = await searchIndividualDungeonLeaderboard({
                dungeonId: dungeonDefinition.id,
                membershipId: search,
                take: count,
                column: categoryMap[category]
            })

            if (!data) {
                return RaidHubRoute.fail(ErrorCode.PlayerNotOnLeaderboardError, {
                    membershipId: search
                })
            }

            return RaidHubRoute.ok({
                type: "individual" as const,
                format: "numerical" as const,
                page: data.page,
                count,
                entries: data.entries
            })
        } else {
            const entries = await getIndividualDungeonLeaderboard({
                dungeonId: dungeonDefinition.id,
                skip: (page - 1) * count,
                take: count,
                column: categoryMap[category]
            })

            return RaidHubRoute.ok({
                type: "individual" as const,
                format: "numerical" as const,
                page,
                count,
                entries
            })
        }
    }
})

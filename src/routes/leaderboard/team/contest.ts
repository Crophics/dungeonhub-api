import { RaidHubRoute } from "@/core/RaidHubRoute"
import { cacheControl } from "@/middleware/cache-control"
import { zLeaderboardData } from "@/schema/components/LeaderboardData"
import { ErrorCode } from "@/schema/errors/ErrorCode"
import { zInt64 } from "@/schema/output"
import { zLeaderboardPagination } from "@/schema/query/LeaderboardPagination"
import {
    getContestTeamLeaderboard,
    searchContestTeamLeaderboard
} from "@/services/leaderboard/team/contest"
import { getDungeonId } from "@/services/manifest/definitions"
import { z } from "zod"

export const leaderboardTeamContestRoute = new RaidHubRoute({
    method: "get",
    description: `Ranking of all teams (at most 3 players) which completed the dungeon's Contest version, or for dungeons without one, completed it during the Day One window.`,
    params: z.object({
        dungeon: z.string()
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
        const { dungeon } = req.params
        const { page, count, search } = req.query

        const definition = await getDungeonId(dungeon)

        if (!definition) {
            return RaidHubRoute.fail(ErrorCode.DungeonNotFoundError, {
                dungeon
            })
        }

        if (search) {
            const data = await searchContestTeamLeaderboard({
                membershipId: search,
                dungeonId: definition.id,
                take: count
            })

            if (!data) {
                return RaidHubRoute.fail(ErrorCode.PlayerNotOnLeaderboardError, {
                    membershipId: search
                })
            }

            return RaidHubRoute.ok({
                type: "team" as const,
                format: "duration" as const,
                page: data.page,
                count,
                entries: data.entries
            })
        } else {
            const entries = await getContestTeamLeaderboard({
                dungeonId: definition.id,
                skip: (page - 1) * count,
                take: count
            })

            return RaidHubRoute.ok({
                type: "team" as const,
                format: "duration" as const,
                page,
                count,
                entries
            })
        }
    }
})

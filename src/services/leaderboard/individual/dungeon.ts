import { pgReader } from "@/integrations/postgres"
import { convertStringToBigInt, convertStringToDate } from "@/integrations/postgres/transformer"
import { IndividualLeaderboardEntry } from "@/schema/components/LeaderboardData"

export const individualDungeonLeaderboardSortColumns = [
    "clears",
    "fresh_clears",
    "sherpas"
] as const

const validateColumn = (column: (typeof individualDungeonLeaderboardSortColumns)[number]) => {
    if (!individualDungeonLeaderboardSortColumns.includes(column)) {
        // Just an extra layer of run-time validation to ensure that the column is one of the valid columns
        throw new TypeError(`Invalid column: ${column}`)
    }
}

export const getIndividualDungeonLeaderboard = async ({
    dungeonId,
    skip,
    take,
    column
}: {
    dungeonId: number
    skip: number
    take: number
    column: (typeof individualDungeonLeaderboardSortColumns)[number]
}) => {
    validateColumn(column)

    return await pgReader.queryRows<IndividualLeaderboardEntry>(
        `SELECT
            individual_dungeon_leaderboard.${column}_position::int AS "position",
            individual_dungeon_leaderboard.${column}_rank::int AS "rank",
            individual_dungeon_leaderboard.${column}::int AS "value",
            JSONB_BUILD_OBJECT(
                'membershipId', membership_id::text,
                'membershipType', membership_type,
                'iconPath', icon_path,
                'displayName', display_name,
                'bungieGlobalDisplayName', bungie_global_display_name,
                'bungieGlobalDisplayNameCode', bungie_global_display_name_code,
                'lastSeen', last_seen,
                'isPrivate', is_private,
                'cheatLevel', cheat_level
            ) as "playerInfo"
        FROM individual_dungeon_leaderboard
        JOIN player USING (membership_id)
        WHERE ${column}_position > $1 AND ${column}_position <= ($1 + $2)
            AND activity_id = $3
        ORDER BY ${column}_position ASC`,
        {
            params: [skip, take, dungeonId],
            transformers: {
                playerInfo: {
                    membershipId: convertStringToBigInt,
                    lastSeen: convertStringToDate
                }
            }
        }
    )
}

export const searchIndividualDungeonLeaderboard = async ({
    membershipId,
    dungeonId,
    take,
    column
}: {
    membershipId: bigint | string
    dungeonId: number
    take: number
    column: (typeof individualDungeonLeaderboardSortColumns)[number]
}) => {
    validateColumn(column)

    const result = await pgReader.queryRow<{ position: number }>(
        `SELECT individual_dungeon_leaderboard.${column}_position::int AS "position"
        FROM individual_dungeon_leaderboard
        WHERE membership_id = $1::bigint AND activity_id = $2
        ORDER BY position ASC
        LIMIT 1`,
        { params: [membershipId, dungeonId] }
    )
    if (!result) return null

    const page = Math.ceil(result.position / take)
    return {
        page,
        entries: await getIndividualDungeonLeaderboard({
            dungeonId,
            skip: (page - 1) * take,
            take,
            column
        })
    }
}

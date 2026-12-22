import { pgReader } from "@/integrations/postgres"
import { convertStringToBigInt, convertStringToDate } from "@/integrations/postgres/transformer"
import { playerProfileQueryTimer } from "@/integrations/prometheus/metrics"
import { withHistogramTimer } from "@/integrations/prometheus/util"
import { PlayerInfo } from "@/schema/components/PlayerInfo"
import {
    PlayerProfileActivityStats,
    PlayerProfileGlobalStats,
    WorldFirstEntry
} from "@/schema/components/PlayerProfile"
import { pendingRunsCte } from "@/services/profile-loading"

export const getPlayer = async (membershipId: bigint | string) => {
    return await pgReader.queryRow<PlayerInfo>(
        `SELECT
            membership_id AS "membershipId",
            membership_type AS "membershipType",
            icon_path AS "iconPath",
            display_name AS "displayName",
            bungie_global_display_name AS "bungieGlobalDisplayName",
            bungie_global_display_name_code AS "bungieGlobalDisplayNameCode",
            last_seen AS "lastSeen",
            is_private AS "isPrivate",
            cheat_level AS "cheatLevel"
        FROM player
        WHERE membership_id = $1::bigint`,
        { params: [membershipId] }
    )
}

export const getPlayers = async (membershipIds: readonly (bigint | string)[]) => {
    if (!membershipIds.length) {
        return []
    }

    return await pgReader.queryRows<PlayerInfo>(
        `SELECT
            membership_id AS "membershipId",
            membership_type AS "membershipType",
            icon_path AS "iconPath",
            display_name AS "displayName",
            bungie_global_display_name AS "bungieGlobalDisplayName",
            bungie_global_display_name_code AS "bungieGlobalDisplayNameCode",
            last_seen AS "lastSeen",
            is_private AS "isPrivate",
            cheat_level AS "cheatLevel"
        FROM player
        WHERE membership_id = ANY($1::bigint[])`,
        { params: [membershipIds] }
    )
}
export const getPlayerActivityStats = async (membershipId: bigint | string) => {
    return await withHistogramTimer(
        playerProfileQueryTimer,
        {
            method: "getPlayerActivityStats"
        },
        () =>
            pgReader.queryRows<PlayerProfileActivityStats>(
                `WITH ${pendingRunsCte}
                SELECT
                    activity_definition.id::int AS "activityId",
                    COALESCE(player_stats.fresh_clears, 0)::int AS "freshClears",
                    (COALESCE(player_stats.clears, 0) + COALESCE(pending.clears, 0))::int AS "clears",
                    COALESCE((older.clears ->> activity_definition.id::text)::int, 0) AS "olderClears",
                    COALESCE(player_stats.sherpas, 0)::int AS "sherpas",
                    CASE WHEN fastest_instance_id IS NOT NULL
                        THEN JSONB_BUILD_OBJECT(
                            'instanceId', fastest.instance_id::text,
                            'hash', fastest.hash,
                            'activityId', av.activity_id,
                            'versionId', av.version_id::int,
                            'completed', fastest.completed,
                            'playerCount', fastest.player_count::int,
                            'score', fastest.score::int,
                            'fresh', fastest.fresh,
                            'flawless', fastest.flawless,
                            'skullHashes', fastest.skull_hashes,
                            'dateStarted', fastest.date_started,
                            'dateCompleted', fastest.date_completed,
                            'season', fastest.season_id::int,
                            'duration', fastest.duration::int,
                            'platformType', fastest.platform_type,
                            'isDayOne', fastest.date_completed < COALESCE(activity_definition.day_one_end, TIMESTAMP 'epoch'),
                            'isContest', (
                                CASE
                                    WHEN fa_cact.activity_id IS NOT NULL THEN (
                                        av.version_id = 32
                                        AND fastest.date_completed < COALESCE(activity_definition.contest_end, TIMESTAMP 'epoch')
                                    )
                                    ELSE fastest.date_completed < COALESCE(activity_definition.contest_end, TIMESTAMP 'epoch')
                                END
                            ),
                            'isWeekOne', fastest.date_completed < COALESCE(activity_definition.week_one_end, TIMESTAMP 'epoch'),
                            'isBlacklisted', bi.instance_id IS NOT NULL
                        )
                        ELSE NULL
                    END as "fastestInstance"
                FROM activity_definition
                LEFT JOIN player_stats ON activity_definition.id = player_stats.activity_id
                    AND player_stats.membership_id = $1::bigint
                LEFT JOIN pending ON pending.activity_id = activity_definition.id
                LEFT JOIN core.player_older_clears older ON older.membership_id = $1::bigint
                LEFT JOIN instance fastest ON player_stats.fastest_instance_id = fastest.instance_id
                LEFT JOIN blacklist_instance bi ON player_stats.fastest_instance_id = bi.instance_id
                LEFT JOIN activity_version av ON fastest.hash = av.hash
                LEFT JOIN (
                    SELECT DISTINCT av2.activity_id
                    FROM activity_version av2
                    WHERE av2.version_id = 32
                ) fa_cact ON fa_cact.activity_id = activity_definition.id
                WHERE activity_definition.is_dungeon
                ORDER BY activity_definition.id`,
                {
                    params: [membershipId],
                    transformers: {
                        fastestInstance: {
                            instanceId: convertStringToBigInt,
                            dateStarted: convertStringToDate,
                            dateCompleted: convertStringToDate
                        }
                    }
                }
            )
    )
}

export const getPlayerGlobalStats = async (membershipId: bigint | string) => {
    return await withHistogramTimer(
        playerProfileQueryTimer,
        {
            method: "getPlayerGlobalStats"
        },
        () =>
            pgReader.queryRow<PlayerProfileGlobalStats>(
                // Values are the player's current ones. Ranks come from the daily leaderboard, which only has stored runs.
                `WITH ${pendingRunsCte}, pending_total AS (
                    SELECT
                        COALESCE(SUM(clears), 0) AS clears,
                        COALESCE(SUM(time_played_seconds), 0) AS time_played_seconds
                    FROM pending
                )
                SELECT
                    JSONB_BUILD_OBJECT(
                        'value', (player.clears + pending_total.clears)::int,
                        'rank', lb.clears_rank::int,
                        'percentile', lb.clears_percentile
                    ) AS "clears",
                    JSONB_BUILD_OBJECT(
                        'value', player.fresh_clears::int,
                        'rank', lb.fresh_clears_rank::int,
                        'percentile', lb.fresh_clears_percentile
                    ) AS "freshClears",
                    JSONB_BUILD_OBJECT(
                        'value', player.sherpas::int,
                        'rank', lb.sherpas_rank::int,
                        'percentile', lb.sherpas_percentile
                    ) AS "sherpas",
                    JSONB_BUILD_OBJECT(
                        'value', CASE
                            -- The leaderboard shows 0 for accounts left out of In Dungeon Time (checkpoint bots)
                            WHEN lb.total_time_played = 0 THEN 0
                            ELSE player.total_time_played_seconds + pending_total.time_played_seconds
                        END::int,
                        'rank', lb.total_time_played_rank::int,
                        'percentile', lb.total_time_played_percentile
                    ) AS "totalTimePlayed",
                    JSONB_BUILD_OBJECT(
                        'value', COALESCE(player.sum_of_best, lb.speed, 0)::int,
                        'rank', lb.speed_rank::int,
                        'percentile', lb.speed_percentile
                    ) AS "sumOfBest",
                    JSONB_BUILD_OBJECT(
                        'value', player.wfr_score,
                        'rank', lb.wfr_score_rank::int,
                        'percentile', lb.wfr_score_percentile
                    ) AS "contest"
                FROM player
                CROSS JOIN pending_total
                LEFT JOIN individual_global_leaderboard lb USING (membership_id)
                WHERE membership_id = $1::bigint`,
                { params: [membershipId] }
            )
    )
}

export const getWorldFirstEntries = async (membershipId: bigint | string) => {
    return await withHistogramTimer(
        playerProfileQueryTimer,
        {
            method: "getWorldFirstEntries"
        },
        () =>
            pgReader.queryRows<WorldFirstEntry>(
                `
                SELECT DISTINCT ON (activity_definition.id)
                    activity_definition.id::int AS "activityId",
                    wf.rank::int AS "rank",
                    wf.instance_id AS "instanceId",
                    wf.time_after_launch::int AS "timeAfterLaunch",
                    (CASE WHEN wf.instance_id IS NOT NULL THEN wf.date_completed < COALESCE(activity_definition.day_one_end, TIMESTAMP 'epoch') ELSE false END) AS "isDayOne",
                    (
                        CASE
                            WHEN wf.instance_id IS NULL THEN false
                            WHEN wf_cact.activity_id IS NOT NULL THEN (
                                av.version_id = 32
                                AND i.date_completed < COALESCE(activity_definition.contest_end, TIMESTAMP 'epoch')
                            )
                            ELSE i.date_completed < COALESCE(activity_definition.contest_end, TIMESTAMP 'epoch')
                        END
                    ) AS "isContest",
                    (CASE WHEN wf.instance_id IS NOT NULL THEN wf.date_completed < COALESCE(activity_definition.week_one_end, TIMESTAMP 'epoch') ELSE false END) AS "isWeekOne",
                    COALESCE(wf.is_challenge_mode, false) AS "isChallengeMode"
                FROM dungeon_contest_leaderboard wf
                JOIN activity_definition ON wf.activity_id = activity_definition.id
                LEFT JOIN instance i ON i.instance_id = wf.instance_id
                LEFT JOIN activity_version av ON av.hash = i.hash
                LEFT JOIN (
                    SELECT DISTINCT av2.activity_id
                    FROM activity_version av2
                    WHERE av2.version_id = 32
                ) wf_cact ON wf_cact.activity_id = activity_definition.id
                WHERE wf.membership_ids @> $1::jsonb
                    AND wf.rank <= 500
                    AND activity_definition.is_dungeon = true
                ORDER BY activity_definition.id ASC, wf.rank ASC;`,
                { params: [`${[membershipId]}`] }
            )
    )
}

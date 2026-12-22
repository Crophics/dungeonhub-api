import { pgReader } from "@/integrations/postgres"
import { convertUInt32Value } from "@/integrations/postgres/transformer"
import { ActivityDefinition } from "@/schema/components/ActivityDefinition"
import { FeatDefinition } from "@/schema/components/FeatDefinition"
import { VersionDefinition } from "@/schema/components/VersionDefinition"

export const getActivityIdByPath = async (activityPath: string) => {
    return await pgReader.queryRow<{ id: number }>(
        `SELECT id::int FROM activity_definition WHERE path = $1`,
        { params: [activityPath] }
    )
}

export const getDungeonId = async (dungeonPath: string) => {
    return await pgReader.queryRow<{ id: number }>(
        `SELECT id::int FROM activity_definition WHERE path = $1 AND is_dungeon`,
        { params: [dungeonPath] }
    )
}

export const getVersionId = async (
    versionPath: string,
    associatedActivityId: number | null = null
) => {
    return await pgReader.queryRow<{ id: number }>(
        `SELECT id::int FROM version_definition WHERE path = $1 ${associatedActivityId ? "AND associated_activity_id = $2" : ""}`,
        { params: associatedActivityId ? [versionPath, associatedActivityId] : [versionPath] }
    )
}

export const getActivityVersion = async (activityPath: string, versionPath: string) => {
    return await pgReader.queryRow<{ activityId: number; versionId: number }>(
        `SELECT activity_id::int AS "activityId", version_id::int AS "versionId"
        FROM activity_version
        JOIN activity_definition ON activity_version.activity_id = activity_definition.id
        JOIN version_definition ON activity_version.version_id = version_definition.id
        WHERE activity_definition.path = $1 AND version_definition.path = $2
        LIMIT 1`,
        { params: [activityPath, versionPath] }
    )
}

export const listActivityDefinitions = async () => {
    return await pgReader.queryRows<ActivityDefinition>(
        `SELECT
            id::int,
            name,
            path,
            is_sunset AS "isSunset",
            is_dungeon AS "isDungeon",
            release_date AS "releaseDate",
            day_one_end AS "dayOneEnd",
            week_one_end AS "weekOneEnd",
            contest_end AS "contestEnd",
            milestone_hash AS "milestoneHash",
            splash_path AS "splashSlug"
        FROM activity_definition
        WHERE is_dungeon`,
        {
            transformers: {
                milestoneHash: convertUInt32Value
            }
        }
    )
}

/** Bungie manifest pgcrImage per dungeon (migration 019): the splash art used when no splash CDN is configured. */
export const listActivityPgcrImages = async (): Promise<Record<number, string>> => {
    const rows = await pgReader.queryRows<{ id: number; pgcrImage: string }>(
        `SELECT id::int, pgcr_image AS "pgcrImage"
        FROM activity_definition
        WHERE is_dungeon AND pgcr_image IS NOT NULL`
    )
    return Object.fromEntries(rows.map(r => [r.id, r.pgcrImage]))
}

export const listVersionDefinitions = async () => {
    return await pgReader.queryRows<VersionDefinition>(
        `SELECT
            id::int,
            name,
            path,
            associated_activity_id::int AS "associatedActivityId",
            is_challenge_mode AS "isChallengeMode"
        FROM version_definition`
    )
}

export const listHashes = async () => {
    return await pgReader.queryRows<{
        hash: number
        activityId: number
        versionId: number
    }>(
        `SELECT
            hash,
            activity_id::int AS "activityId",
            version_id::int AS "versionId"
        FROM activity_version
        JOIN activity_definition ON activity_definition.id = activity_version.activity_id
        WHERE activity_definition.is_dungeon`,
        {
            transformers: {
                hash: convertUInt32Value
            }
        }
    )
}

export const listFeatDefinitions = async () => {
    return await pgReader.queryRows<FeatDefinition>(
        `SELECT
            hash AS "hash",
            skull_hash AS "skullHash",
            name,
            name_short AS "shortName",
            description,
            description_short AS "shortDescription",
            icon_path AS "iconPath",
            modifier_power_contribution AS "modifierPowerContribution"
        FROM activity_feat_definition`,
        {
            transformers: {
                hash: convertUInt32Value,
                skullHash: convertUInt32Value
            }
        }
    )
}

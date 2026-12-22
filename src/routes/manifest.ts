import { RaidHubRoute } from "@/core/RaidHubRoute"
import { cacheControl } from "@/middleware/cache-control"
import { zActivityDefinition } from "@/schema/components/ActivityDefinition"
import { zFeatDefinition } from "@/schema/components/FeatDefinition"
import { zImageContentData } from "@/schema/components/ImageContentData"
import { zVersionDefinition } from "@/schema/components/VersionDefinition"
import { zNaturalNumber, zNumericalRecordKey } from "@/schema/output"
import { getCheckpointNamesForDungeons } from "@/services/manifest/checkpoint-names"
import {
    listActivityDefinitions,
    listActivityPgcrImages,
    listFeatDefinitions,
    listHashes,
    listVersionDefinitions
} from "@/services/manifest/definitions"
import { TierBreaks } from "@/services/manifest/tiers"
import { generateSplashUrls, generateVersionSplashUrls } from "@/services/manifest/urls"
import { DungeonVersion, RITE_OF_THE_NINE_VERSION_IDS } from "@/services/manifest/versions"
import { z } from "zod"

export const manifestRoute = new RaidHubRoute({
    method: "get",
    description: `The DungeonHub manifest provides definitions for all dungeons and versions in the DungeonHub database.`,
    middleware: [cacheControl(30)],
    response: {
        success: {
            statusCode: 200,
            schema: z
                .object({
                    hashes: z
                        .record(
                            zNumericalRecordKey("uint32"),
                            z.object({
                                activityId: zNaturalNumber(),
                                versionId: zNaturalNumber()
                            })
                        )
                        .openapi({
                            description:
                                "The mapping of each Bungie.net hash to a DungeonHub activityId and versionId"
                        }),
                    activityDefinitions: z
                        .record(zNumericalRecordKey(), zActivityDefinition)
                        .openapi({
                            description:
                                "The mapping of each DungeonHub activityId to its definition"
                        }),
                    versionDefinitions: z
                        .record(zNumericalRecordKey(), zVersionDefinition)
                        .openapi({
                            description:
                                "The mapping of each DungeonHub versionId to its definition"
                        }),
                    listedDungeonIds: z
                        .array(zNaturalNumber())
                        .openapi({
                            description:
                                "Every dungeon activityId, newest first, with sunset dungeons last"
                        })
                        .min(1),
                    sunsetDungeonIds: z.array(zNaturalNumber()).openapi({
                        description: "The list of sunset dungeon activityId"
                    }),
                    masterDungeonIds: z.array(zNaturalNumber()).openapi({
                        description: "The list of dungeon activityId which have a Master version"
                    }),
                    contestDungeonIds: z.array(zNaturalNumber()).openapi({
                        description:
                            "The list of dungeon activityId which had a Contest version or window"
                    }),
                    riteOfTheNineDungeonIds: z.array(zNaturalNumber()).openapi({
                        description:
                            "The list of dungeon activityId which have Rite of the Nine versions"
                    }),
                    standardVersionId: zNaturalNumber(),
                    masterVersionId: zNaturalNumber(),
                    contestVersionId: zNaturalNumber(),
                    riteOfTheNineVersionIds: z.array(zNaturalNumber()).openapi({
                        description:
                            "Rite of the Nine versionId values (Explorer, Eternity, Ultimatum). They count toward the parent dungeon's clears but are never Standard, Master or Contest."
                    }),
                    versionsForActivity: z.record(z.array(zNaturalNumber()).min(1)).openapi({
                        description: "The set of versionId for each activityId"
                    }),
                    rankingTiers: z.array(
                        z.object({
                            minPercentile: z.number().nonnegative().max(1),
                            tierName: z.string(),
                            tierColor: z.string().openapi({
                                description: "A tailwindcss color class for the tier"
                            })
                        })
                    ),
                    feats: z.array(zFeatDefinition),
                    splashUrls: z
                        .record(zNumericalRecordKey(), z.array(zImageContentData))
                        .openapi({
                            description:
                                "The mapping of each DungeonHub activityId to its splash image URLs"
                        }),
                    versionSplashUrls: z
                        .record(zNumericalRecordKey(), z.array(zImageContentData))
                        .openapi({
                            description:
                                "The mapping of each DungeonHub versionId to its splash image URLs"
                        }),
                    checkpointNames: z.record(zNumericalRecordKey(), z.string()).openapi({
                        description:
                            "The final-encounter (checkpoint) name for each dungeon activityId"
                    })
                })
                .strict()
        }
    },
    handler: async () => {
        const activitiesPromise = listActivityDefinitions()
        const versionsPromise = listVersionDefinitions()
        const [activities, versions, hashes, feats, splashUrls, versionSplashUrls] =
            await Promise.all([
                activitiesPromise,
                versionsPromise,
                listHashes(),
                listFeatDefinitions(),
                Promise.all([activitiesPromise, listActivityPgcrImages()]).then(
                    ([defs, pgcrImages]) => generateSplashUrls(defs, pgcrImages)
                ),
                versionsPromise.then(generateVersionSplashUrls)
            ])
        const versionsSetForActivity: Record<number, Set<number>> = {}
        for (const { activityId, versionId } of hashes) {
            if (!versionsSetForActivity[activityId]) {
                versionsSetForActivity[activityId] = new Set()
            }
            versionsSetForActivity[activityId].add(versionId)
        }
        const versionsForActivity: Record<number, number[]> = {}
        Object.entries(versionsSetForActivity).forEach(([activityId, set]) => {
            versionsForActivity[parseInt(activityId)] = [...set]
        })

        const listedDungeonIds = [...activities]
            .sort((a, b) => {
                if (+a.isSunset ^ +b.isSunset) {
                    return a.isSunset ? 1 : -1
                } else {
                    return b.id - a.id
                }
            })
            .map(a => a.id)
        const versionDefinitionsById = Object.fromEntries(versions.map(data => [data.id, data]))
        const activityIdsWithVersion = (versionIds: readonly number[]) => [
            ...new Set(hashes.filter(h => versionIds.includes(h.versionId)).map(h => h.activityId))
        ]

        return RaidHubRoute.ok({
            hashes: Object.fromEntries(
                hashes.map(h => [
                    h.hash,
                    {
                        activityId: h.activityId,
                        versionId: h.versionId
                    }
                ])
            ),
            activityDefinitions: Object.fromEntries(activities.map(data => [data.id, data])),
            versionDefinitions: versionDefinitionsById,
            listedDungeonIds,
            sunsetDungeonIds: activities.filter(a => a.isSunset).map(a => a.id),
            masterDungeonIds: activityIdsWithVersion([DungeonVersion.Master]),
            contestDungeonIds: activities.filter(a => a.contestEnd !== null).map(a => a.id),
            riteOfTheNineDungeonIds: activityIdsWithVersion(RITE_OF_THE_NINE_VERSION_IDS),
            standardVersionId: DungeonVersion.Standard,
            masterVersionId: DungeonVersion.Master,
            contestVersionId: DungeonVersion.Contest,
            riteOfTheNineVersionIds: [...RITE_OF_THE_NINE_VERSION_IDS],
            versionsForActivity: versionsForActivity,
            rankingTiers: TierBreaks,
            feats: feats,
            splashUrls: splashUrls,
            versionSplashUrls: versionSplashUrls,
            checkpointNames: getCheckpointNamesForDungeons(listedDungeonIds)
        })
    }
})

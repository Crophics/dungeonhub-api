import { zISO8601DateString, zNaturalNumber, zUInt32 } from "@/schema/output"
import { registry } from "@/schema/registry"
import { z } from "zod"

export type ActivityDefinition = z.input<typeof zActivityDefinition>
export const zActivityDefinition = registry.register(
    "ActivityDefinition",
    z
        .object({
            id: zNaturalNumber(),
            name: z.string(),
            path: z.string(),
            isSunset: z.boolean(),
            isDungeon: z.boolean(),
            releaseDate: zISO8601DateString({ nullable: true }),
            dayOneEnd: zISO8601DateString({ nullable: true }),
            contestEnd: zISO8601DateString({ nullable: true }),
            weekOneEnd: zISO8601DateString({ nullable: true }),
            milestoneHash: zUInt32().nullable(),
            splashSlug: z.string()
        })
        .strict()
        .openapi({
            description: "The definition of a dungeon in the DungeonHub database.",
            examples: [
                {
                    id: 9,
                    name: "Vesper's Host",
                    path: "vespershost",
                    isSunset: false,
                    isDungeon: true,
                    releaseDate: new Date("2024-10-11T17:00:00Z"),
                    dayOneEnd: new Date("2024-10-12T17:00:00Z"),
                    contestEnd: new Date("2024-10-13T17:00:00Z"),
                    weekOneEnd: new Date("2024-10-15T17:00:00Z"),
                    milestoneHash: null,
                    splashSlug: "vespershost"
                }
            ]
        })
)

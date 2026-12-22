import { streamR2BucketContents } from "@/integrations/r2"
import { ActivityDefinition } from "@/schema/components/ActivityDefinition"
import { ImageContentData, ImageSize } from "@/schema/components/ImageContentData"
import { VersionDefinition } from "@/schema/components/VersionDefinition"

/**
 * Splash art CDN root, the same variable as Services (CDN_SPLASH_BASE_URL): an image is served at
 * `<base>/<slug>/<size>.<ext>`. Unset means no CDN: each dungeon gets its official Bungie artwork (the manifest
 * pgcrImage stored in activity_definition.pgcr_image), and the Web-App's local placeholder when it has none.
 */
const getSplashBaseUrl = () => process.env.CDN_SPLASH_BASE_URL?.trim().replace(/\/+$/, "") || null

export const BUNGIE_ORIGIN = "https://www.bungie.net"

/** Served by the Web-App from `public/`; relative so it resolves on whichever origin renders it. */
export const SPLASH_PLACEHOLDER_URL = "/splash/placeholder.svg"

const placeholderFor = (slug: string): ImageContentData => ({
    slug,
    size: "large",
    fileName: "placeholder.svg",
    fileFormat: "svg",
    path: SPLASH_PLACEHOLDER_URL,
    url: SPLASH_PLACEHOLDER_URL
})

/** Bungie pgcr images are 1280x720, so they are offered as the "medium" (1366px) variant. */
const bungieImageFor = (slug: string, pgcrImage: string): ImageContentData => {
    const fileName = pgcrImage.split("/").pop() ?? pgcrImage
    return {
        slug,
        size: "medium",
        fileName,
        fileFormat: fileName.split(".").pop() ?? "jpg",
        path: pgcrImage,
        url: BUNGIE_ORIGIN + pgcrImage
    }
}

/**
 * Without a CDN, `fallback` decides each id's variants: activities use their Bungie art or the placeholder;
 * versions get none, so the Web-App shows the dungeon's art instead of a version placeholder.
 */
const indexSplashObjects = async (
    slugToIds: Map<string, number[]>,
    fallback: (slug: string, id: number) => ImageContentData[]
): Promise<Record<number, ImageContentData[]>> => {
    const allIds = [...new Set([...slugToIds.values()].flat())]
    const baseUrl = getSplashBaseUrl()
    if (!baseUrl) {
        const result: Record<number, ImageContentData[]> = {}
        for (const [slug, ids] of slugToIds) {
            for (const id of ids) result[id] = fallback(slug, id)
        }
        return result
    }

    const result: Record<number, ImageContentData[]> = Object.fromEntries(
        allIds.map(id => [id, []])
    )

    for await (const item of streamR2BucketContents({
        prefix: "content/splash/",
        useCache: true
    })) {
        const processed = processContentUrl(item, baseUrl)
        const ids = slugToIds.get(processed.slug)
        if (!ids) {
            continue
        }
        for (const id of ids) {
            result[id].push(processed)
        }
    }

    return result
}

const groupIdsBySlug = (entries: [string, number][]): Map<string, number[]> => {
    const slugToIds = new Map<string, number[]>()
    for (const [slug, id] of entries) {
        const ids = slugToIds.get(slug) ?? []
        ids.push(id)
        slugToIds.set(slug, ids)
    }
    return slugToIds
}

export const generateSplashUrls = async (
    defs: ActivityDefinition[],
    pgcrImages: Record<number, string> = {}
) => {
    return indexSplashObjects(
        groupIdsBySlug(defs.map(def => [def.splashSlug, def.id])),
        (slug, id) => [pgcrImages[id] ? bungieImageFor(slug, pgcrImages[id]) : placeholderFor(slug)]
    )
}

export const generateVersionSplashUrls = async (versions: VersionDefinition[]) => {
    return indexSplashObjects(
        groupIdsBySlug(
            versions
                .filter(version => version.associatedActivityId !== null)
                .map(version => [version.path, version.id])
        ),
        () => []
    )
}

const processContentUrl = (path: string, baseUrl: string): ImageContentData => {
    const components = path.split("/")
    const slug = components[2]
    const fileName = components[components.length - 1]
    const fileNameComponents = fileName.split(".")
    const size = fileNameComponents[0] as ImageSize
    const fileFormat = fileNameComponents[1]

    return {
        slug,
        size,
        fileName,
        fileFormat,
        path,
        url: `${baseUrl}/${slug}/${fileName}`
    }
}

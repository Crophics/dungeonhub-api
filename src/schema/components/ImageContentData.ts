import { registry } from "@/schema/registry"
import { z } from "zod"

export type ImageSize = z.input<typeof zImageSize>
export const zImageSize = registry.register(
    "ImageSize",
    z.enum(["tiny", "small", "medium", "large", "xlarge", "full"]).openapi({
        description: "The size of a CDN hosted image.",
        example: "medium"
    })
)

export type ImageContentData = z.input<typeof zImageContentData>
export const zImageContentData = registry.register(
    "ImageContentData",
    z
        .object({
            slug: z.string(),
            size: zImageSize,
            fileName: z.string(),
            fileFormat: z.string(),
            path: z.string(),
            url: z.string()
        })
        .strict()
        .openapi({
            description:
                "A splash image: a CDN URL under CDN_SPLASH_BASE_URL, or the relative Web-App placeholder when no CDN is configured.",
            example: {
                slug: "vespershost",
                size: "medium",
                fileName: "medium.jpg",
                fileFormat: "jpg",
                path: "content/splash/vespershost/medium.jpg",
                url: "https://cdn.example.com/splash/vespershost/medium.jpg"
            }
        })
)

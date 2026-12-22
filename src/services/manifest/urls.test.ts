import { afterEach, describe, expect, test } from "bun:test"
import {
    BUNGIE_ORIGIN,
    SPLASH_PLACEHOLDER_URL,
    generateSplashUrls,
    generateVersionSplashUrls
} from "./urls"

const defs = [
    { id: 3, splashSlug: "prophecy" },
    { id: 9, splashSlug: "vespershost" }
] as Parameters<typeof generateSplashUrls>[0]

describe("generateSplashUrls", () => {
    const original = process.env.CDN_SPLASH_BASE_URL
    afterEach(() => {
        if (original === undefined) delete process.env.CDN_SPLASH_BASE_URL
        else process.env.CDN_SPLASH_BASE_URL = original
    })

    test("without CDN_SPLASH_BASE_URL every activity gets the local placeholder", async () => {
        delete process.env.CDN_SPLASH_BASE_URL
        const urls = await generateSplashUrls(defs)
        expect(Object.keys(urls).map(Number).sort()).toEqual([3, 9])
        for (const variants of Object.values(urls)) {
            expect(variants).toHaveLength(1)
            expect(variants[0].url).toBe(SPLASH_PLACEHOLDER_URL)
            expect(variants[0].url.startsWith("/")).toBe(true)
        }
    })

    test("without CDN_SPLASH_BASE_URL a dungeon with a pgcr_image gets its Bungie artwork", async () => {
        delete process.env.CDN_SPLASH_BASE_URL
        const urls = await generateSplashUrls(defs, {
            3: "/img/destiny_content/pgcr/dungeon_prophecy.jpg"
        })
        expect(urls[3]).toEqual([
            {
                slug: "prophecy",
                size: "medium",
                fileName: "dungeon_prophecy.jpg",
                fileFormat: "jpg",
                path: "/img/destiny_content/pgcr/dungeon_prophecy.jpg",
                url: `${BUNGIE_ORIGIN}/img/destiny_content/pgcr/dungeon_prophecy.jpg`
            }
        ])
        expect(urls[9].map(v => v.url)).toEqual([SPLASH_PLACEHOLDER_URL])
    })

    test("without CDN_SPLASH_BASE_URL versions get no variants, so the dungeon art is used", async () => {
        delete process.env.CDN_SPLASH_BASE_URL
        const urls = await generateVersionSplashUrls([
            { id: 64, path: "explorer", associatedActivityId: 3 }
        ] as Parameters<typeof generateVersionSplashUrls>[0])
        expect(urls[64]).toEqual([])
    })

    test("with CDN_SPLASH_BASE_URL no placeholder is returned", async () => {
        process.env.CDN_SPLASH_BASE_URL = "https://cdn.example.com/splash/"
        const urls = await generateSplashUrls(defs)
        for (const variants of Object.values(urls)) {
            for (const v of variants) {
                expect(v.url.startsWith("https://cdn.example.com/splash/")).toBe(true)
                expect(v.url).toBe(`https://cdn.example.com/splash/${v.slug}/${v.fileName}`)
            }
        }
    })
})

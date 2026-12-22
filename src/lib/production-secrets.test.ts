import { describe, expect, test } from "bun:test"
import { readFileSync } from "fs"
import path from "path"
import { findProductionSecretProblems } from "./production-secrets"

const root = path.join(__dirname, "..", "..")

const validEnv = {
    JWT_SECRET: "j".repeat(64),
    CLIENT_SECRET: "c".repeat(64),
    ADMIN_CLIENT_SECRET: "a".repeat(64),
    POSTGRES_USER: "readonly",
    POSTGRES_PASSWORD: "pg-read-value",
    POSTGRES_WRITABLE_USER: "writer",
    POSTGRES_WRITABLE_PASSWORD: "pg-write-value",
    RABBITMQ_USER: "api",
    RABBITMQ_PASSWORD: "rabbit-value",
    RABBIT_API_USER: "api",
    RABBIT_API_PASSWORD: "rabbit-value",
    BUNGIE_API_KEY: "bungie-value"
}

const check = (overrides: Record<string, string | undefined> = {}, apiKeys = "[]") =>
    findProductionSecretProblems({ ...validEnv, ...overrides }, () => apiKeys)

describe("findProductionSecretProblems", () => {
    test("accepts real secrets", () => {
        expect(check()).toEqual([])
    })

    test("rejects every secret in example.env", () => {
        const example = Object.fromEntries(
            readFileSync(path.join(root, "example.env"), "utf8")
                .split("\n")
                .filter(line => /^[A-Z]/.test(line))
                .map(line => {
                    const [name, ...rest] = line.split("=")
                    return [name, rest.join("=").trim().replace(/^"|"$/g, "")]
                })
        )
        const problems = findProductionSecretProblems(example, () => "[]")
        for (const name of Object.keys(validEnv)) {
            expect(problems.some(problem => problem.startsWith(`${name} is`))).toBe(true)
        }
    })

    test.each(Object.keys(validEnv))("rejects a missing or blank %s", name => {
        expect(check({ [name]: undefined })).toEqual([`${name} is not set`])
        expect(check({ [name]: "  " })).toEqual([`${name} is not set`])
    })

    test("rejects short and reused signing secrets without printing them", () => {
        expect(check({ JWT_SECRET: "short-value" })).toEqual([
            "JWT_SECRET is shorter than 32 characters"
        ])
        expect(check({ ADMIN_CLIENT_SECRET: validEnv.CLIENT_SECRET })).toEqual([
            "ADMIN_CLIENT_SECRET is the same as CLIENT_SECRET"
        ])
    })

    test("rejects a read account that can also write", () => {
        expect(check({ POSTGRES_USER: "writer" })).toEqual([
            "POSTGRES_USER is the same as POSTGRES_WRITABLE_USER"
        ])
    })

    test("rejects the example API keys unless keys come from Postgres", () => {
        const example = readFileSync(path.join(root, "api-keys.example.json"), "utf8")
        expect(check({}, example)).toEqual([
            "API_KEYS_PATH contains a key from api-keys.example.json"
        ])
        expect(check({ API_KEYS_SOURCE: "postgres" }, example)).toEqual([])
    })
})

import { readFileSync } from "fs"

type Env = Record<string, string | undefined>

const MIN_SIGNING_SECRET_LENGTH = 32

const SIGNING_SECRETS = ["JWT_SECRET", "CLIENT_SECRET", "ADMIN_CLIENT_SECRET"]

const SERVICE_CREDENTIALS = [
    "POSTGRES_USER",
    "POSTGRES_PASSWORD",
    "POSTGRES_WRITABLE_USER",
    "POSTGRES_WRITABLE_PASSWORD",
    "RABBITMQ_USER",
    "RABBITMQ_PASSWORD",
    "RABBIT_API_USER",
    "RABBIT_API_PASSWORD",
    "BUNGIE_API_KEY"
]

// Values published in example.env, the Services defaults and the CI workflow. The signing secrets among them are also
// too short, but are listed so the reported reason is accurate.
const PLACEHOLDERS = new Set([
    "123abc",
    "abc123",
    "secretkey",
    "secret-token",
    "another-secret-token",
    "jwt-secret",
    "username",
    "password",
    "guest",
    "template",
    "changeme",
    "change_me"
])

const EXAMPLE_API_KEY = /00000000-0000-4000-8000-0000000000\d\d/

/**
 * Lists what is wrong with the secrets for a production start. Messages name the variable and never include its value.
 */
export const findProductionSecretProblems = (
    env: Env,
    readApiKeys: (path: string) => string = path => readFileSync(path, "utf8")
): string[] => {
    const problems: string[] = []
    const value = (name: string) => env[name]?.trim() ?? ""

    const checkPresent = (name: string): boolean => {
        if (!value(name)) {
            problems.push(`${name} is not set`)
            return false
        }
        if (PLACEHOLDERS.has(value(name).toLowerCase())) {
            problems.push(`${name} is a public placeholder`)
            return false
        }
        return true
    }

    SIGNING_SECRETS.forEach((name, i) => {
        if (!checkPresent(name)) return
        if (value(name).length < MIN_SIGNING_SECRET_LENGTH) {
            problems.push(`${name} is shorter than ${MIN_SIGNING_SECRET_LENGTH} characters`)
        }
        const duplicate = SIGNING_SECRETS.slice(0, i).find(other => value(other) === value(name))
        if (duplicate) problems.push(`${name} is the same as ${duplicate}`)
    })

    SERVICE_CREDENTIALS.forEach(checkPresent)

    // The admin query route runs arbitrary SQL as POSTGRES_USER, so that must not be the account that can write.
    if (value("POSTGRES_USER") && value("POSTGRES_USER") === value("POSTGRES_WRITABLE_USER")) {
        problems.push("POSTGRES_USER is the same as POSTGRES_WRITABLE_USER")
    }

    if ((env.API_KEYS_SOURCE ?? "file") !== "postgres") {
        try {
            if (EXAMPLE_API_KEY.test(readApiKeys(env.API_KEYS_PATH ?? "./api-keys.json"))) {
                problems.push("API_KEYS_PATH contains a key from api-keys.example.json")
            }
        } catch {
            problems.push("API_KEYS_PATH cannot be read")
        }
    }

    return problems
}

const assert = require("node:assert/strict")
const { after, before, test } = require("node:test")

process.env.NODE_ENV = "production"
process.env.FRONTEND_URL = "https://notes-frontend-new.onrender.com"

const app = require("../app")

let server
let apiURL

before(async () => {
    server = app.listen(0, "127.0.0.1")
    await new Promise((resolve, reject) => {
        server.once("listening", resolve)
        server.once("error", reject)
    })
    apiURL = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
    if (server) {
        await new Promise((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve())
        })
    }
})

test("allows credentialed preflight requests from the configured frontend", async () => {
    const response = await fetch(`${apiURL}/api/users/login`, {
        method: "OPTIONS",
        headers: {
            Origin: process.env.FRONTEND_URL,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type"
        }
    })

    assert.equal(response.status, 204)
    assert.equal(
        response.headers.get("access-control-allow-origin"),
        process.env.FRONTEND_URL
    )
    assert.equal(response.headers.get("access-control-allow-credentials"), "true")
})

test("rejects unconfigured origins, including localhost in production", async () => {
    for (const origin of ["https://untrusted.example", "http://localhost:5173"]) {
        const response = await fetch(`${apiURL}/health`, {
            headers: { Origin: origin }
        })

        assert.equal(response.status, 403)
        assert.deepEqual(await response.json(), { message: "Origin is not allowed" })
    }
})

test("mounts authentication routes only under the /api prefix", async () => {
    const headers = {
        Origin: process.env.FRONTEND_URL,
        "Content-Type": "application/json"
    }

    const missingPrefix = await fetch(`${apiURL}/users/login`, {
        method: "POST",
        headers,
        body: "{}"
    })
    const correctPrefix = await fetch(`${apiURL}/api/users/login`, {
        method: "POST",
        headers,
        body: "{}"
    })

    assert.equal(missingPrefix.status, 404)
    assert.equal(correctPrefix.status, 400)
    assert.equal(
        correctPrefix.headers.get("access-control-allow-origin"),
        process.env.FRONTEND_URL
    )
})

test("auth and notes routes are reachable at their documented API paths", async () => {
    const request = (path, method, body) => fetch(`${apiURL}${path}`, {
        method,
        headers: {
            Origin: process.env.FRONTEND_URL,
            "Content-Type": "application/json"
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) })
    })

    assert.equal((await request("/api/users/register", "POST", {})).status, 400)
    assert.equal((await request("/api/users/login", "POST", {})).status, 400)
    assert.equal((await request("/api/users/profile", "GET")).status, 401)
    assert.equal((await request("/api/users/refresh", "POST")).status, 401)

    const logout = await request("/api/users/logout", "POST")
    assert.equal(logout.status, 200)
    const clearedCookies = logout.headers.get("set-cookie")
    assert.match(clearedCookies, /accessToken=;/)
    assert.match(clearedCookies, /refreshToken=;/)
    assert.match(clearedCookies, /HttpOnly/)
    assert.match(clearedCookies, /Secure/)
    assert.match(clearedCookies, /SameSite=None/)

    const noteId = "000000000000000000000000"
    const noteRequests = [
        ["/api/notes", "GET"],
        ["/api/notes", "POST", {}],
        [`/api/notes/${noteId}`, "GET"],
        [`/api/notes/${noteId}`, "PUT", {}],
        [`/api/notes/${noteId}`, "DELETE"]
    ]

    for (const [path, method, body] of noteRequests) {
        assert.equal((await request(path, method, body)).status, 401)
    }
})

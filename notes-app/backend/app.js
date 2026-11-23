const express = require("express")
const cookieParser = require("cookie-parser")
const cors = require("cors")
const mongoose = require("mongoose")
const userRoutes = require("./routes/userRoute")
const noteRoutes = require("./routes/noteRoute")

const app = express()

app.disable("x-powered-by")
const isProduction = process.env.NODE_ENV === "production"
const configuredOrigins = (process.env.FRONTEND_URL || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean)
    .map((origin) => new URL(origin).origin)
const allowedOrigins = new Set(configuredOrigins)

if (!isProduction) {
    allowedOrigins.add("http://localhost:5173")
    allowedOrigins.add("http://127.0.0.1:5173")
}

app.use((req, res, next) => {
    const requestOrigin = req.get("origin")
    if (requestOrigin && !allowedOrigins.has(requestOrigin)) {
        return res.status(403).json({ message: "Origin is not allowed" })
    }

    const referer = req.get("referer")
    if (
        !requestOrigin &&
        referer &&
        !Array.from(allowedOrigins).some((origin) => referer === origin || referer.startsWith(`${origin}/`))
    ) {
        return res.status(403).json({ message: "Origin is not allowed" })
    }

    return next()
})

app.use(cors({
    origin(origin, callback) {
        return callback(null, Boolean(origin && allowedOrigins.has(origin)))
    },
    credentials: true
}))
app.use(express.json({ limit: "10kb" }))
app.use(express.urlencoded({ extended: true, limit: "10kb" }))
app.use(cookieParser())

app.get("/", (req, res) => {
    res.status(200).json({ message: "Notes API is running" })
})

app.get("/health", (req, res) => {
    const isConnected = mongoose.connection.readyState === 1
    res.status(isConnected ? 200 : 503).json({
        status: isConnected ? "ok" : "unavailable",
        database: isConnected ? "connected" : "disconnected"
    })
})

app.use("/api/users", userRoutes)
app.use("/api/notes", noteRoutes)

app.use((req, res) => {
    res.status(404).json({ message: "Route not found" })
})

app.use((error, req, res, next) => {
    if (res.headersSent) {
        return next(error)
    }

    const statusCode = error.statusCode || error.status || 500
    if (statusCode >= 500) {
        console.error("Request failed", {
            name: error.name,
            code: error.code
        })
    }

    return res.status(statusCode).json({
        message: statusCode >= 500 ? "Server error" : error.message
    })
})

module.exports = app

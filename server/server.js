const path = require("node:path");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const app = require("./src/app");

const port = Number(process.env.PORT) || 5000;
const server = app.listen(port, () => {
    console.log(`MedZyra API listening on port ${port}`);
});

function shutdown(signal) {
    server.close((error) => {
        if (error) {
            console.error(`Failed to close server after ${signal}:`, error);
            process.exitCode = 1;
        }
    });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

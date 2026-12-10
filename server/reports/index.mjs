import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import pg from "pg";
import { createHandler } from "./handler.mjs";

const db = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 3 });
db.on("error", (error) => console.error("database connection lost:", error.message));
const s3 = new S3Client({ forcePathStyle: true });
const store = {
  put: (Key, Body, ContentType) => s3.send(new PutObjectCommand({ Bucket: "reports", Key, Body, ContentType })),
};

if (!process.env.SENDER_SALT) throw new Error("SENDER_SALT is not set");
const handle = createHandler({ db, store, salt: process.env.SENDER_SALT, origin: "https://aayusharyaiam.github.io" });

export default { fetch: handle };

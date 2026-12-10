# Bug report receiver

The website's "Report a bug" form posts here. It runs as a Neon Function
(project `nudgepet`, function `reports`), with rows in Postgres and screenshots in
the private storage bucket `reports`.

## Reading reports

In the [Neon console](https://console.neon.tech), open the `nudgepet` project and
run this in the SQL Editor. Screenshots are under Storage, in the folder named
after the report's id.

    SELECT created_at, kind, message, email, system, app_version, id
    FROM reports WHERE status = 'new' ORDER BY created_at DESC;

Mark one as handled with `UPDATE reports SET status = 'done' WHERE id = '...';`

## Deploying a change

    npm install && npm test
    npx neonctl functions deploy reports --src index.mjs --project-id old-art-74325157

`SENDER_SALT` is already set on the function and carries over. Tables:
`schema.sql`.

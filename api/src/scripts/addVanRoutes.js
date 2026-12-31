import fs from 'fs';
import pkg from 'pg';
import config from '../config/config.js';
import { insertVanRoutes, updateVanRoutes } from './vanRoutes/insertVanRoutes.js';

// Run by hand: `npm run addVanRoutes` only tries it, `npm run addVanRoutes -- --save` saves.
// With `--update` it corrects the routes that are already there instead of adding the missing ones.
const SAVE_OPTION = '--save';
const UPDATE_OPTION = '--update';

const { Client } = pkg;
const routes = JSON.parse(fs.readFileSync(new URL('./vanRoutes/routes.json', import.meta.url), 'utf8'));

const client = config.databaseUrl
    ? new Client({
        connectionString: config.databaseUrl,
        ssl: { rejectUnauthorized: false },
    })
    : new Client({
        host: config.dbHost,
        user: config.dbUser,
        password: config.dbPassword,
        database: config.dbName,
        port: config.dbPort,
    });

async function addVanRoutes() {
    const save = process.argv.includes(SAVE_OPTION);
    const update = process.argv.includes(UPDATE_OPTION);
    try {
        await client.connect();
        const { added, updated, skipped } = update
            ? await updateVanRoutes(client, routes, { save })
            : await insertVanRoutes(client, routes, { save });
        const done = update ? updated : added;

        done.forEach((title) => console.log(`${save ? '✅ Done' : '🔎 Would do'}: ${title}`));
        skipped.forEach((title) => console.log(`Skipped, ${update ? 'not there' : 'already there'}: ${title}`));
        console.log(save ? `${done.length} routes saved` : `Nothing saved. To save, add ${SAVE_OPTION}`);
    } catch (error) {
        console.error('❌ Error with the routes, nothing was saved:', error);
        process.exitCode = 1;
    } finally {
        await client.end();
    }
}

addVanRoutes();

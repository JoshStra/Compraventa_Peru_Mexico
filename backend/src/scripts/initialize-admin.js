import { readFile } from "node:fs/promises";
import { loadConfig } from "../config.js";
import { createDatabase } from "../repositories/database.js";
import { migrate } from "../models/migrate.js";
import { initialAdmin } from "../services/initialAdmin.js";

let db;
try {
  if (!process.env.INITIAL_ADMIN_FILE)
    throw new Error("Falta INITIAL_ADMIN_FILE con la configuración privada.");
  let input;
  try {
    input = JSON.parse(await readFile(process.env.INITIAL_ADMIN_FILE, "utf8"));
  } catch {
    throw new Error(
      "No se pudo leer la configuración privada del administrador.",
    );
  }
  const config = loadConfig();
  db = createDatabase(config.databaseUrl);
  await migrate(db);
  const result = await initialAdmin({ db, config })(input);
  console.log(
    JSON.stringify({
      event: "initial_admin_ready",
      created: result.created,
      message: result.created
        ? "Administrador inicial creado."
        : "Administrador existente conservado sin cambiar la contraseña.",
    }),
  );
} catch (error) {
  console.error(
    JSON.stringify({
      event: "initial_admin_failed",
      code: error.code || "INITIAL_ADMIN_ERROR",
      message:
        error.status || !db
          ? error.message
          : "No se pudo inicializar el administrador. Revisa la base y la configuración privada.",
    }),
  );
  process.exitCode = 1;
} finally {
  await db?.close();
}

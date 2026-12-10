import argon2 from "argon2";
import { createHmac } from "node:crypto";
import { fail } from "../middleware/errors.js";
import { registerSchema, validate } from "../validators/index.js";

export function initialAdmin({ db, config }) {
  return async (value) => {
    const input = validate(registerSchema, value);
    if (!config.domains.includes(input.email.split("@")[1]))
      fail(
        400,
        "INSTITUTIONAL_DOMAIN",
        "Dominio del administrador no autorizado.",
      );
    return db.transaction(async (client) => {
      await client.query("SELECT pg_advisory_xact_lock(72130905)");
      const existing = (
        await client.query(
          "SELECT id,role,suspended FROM users WHERE email=$1",
          [input.email],
        )
      ).rows[0];
      if (existing) {
        if (existing.role !== "admin" || existing.suspended)
          fail(
            409,
            "INITIAL_ADMIN_EXISTS",
            "La cuenta ya existe y requiere una revisión manual de sus permisos.",
          );
        return { id: existing.id, created: false };
      }
      if ((await client.query("SELECT 1 FROM users LIMIT 1")).rows.length)
        fail(
          409,
          "INITIAL_ADMIN_DATABASE_NOT_EMPTY",
          "El administrador inicial solo se crea en una base sin cuentas.",
        );
      if (
        !(
          await client.query(
            "SELECT name FROM careers WHERE name=$1 AND active",
            [input.career],
          )
        ).rows.length
      )
        fail(400, "INVALID_CAREER", "Selecciona una carrera activa.");
      const studentHash = createHmac("sha256", config.secret)
        .update(input.studentId.toUpperCase())
        .digest("hex");
      const passwordHash = await argon2.hash(input.password, {
        type: argon2.argon2id,
      });
      const user = (
        await client.query(
          "INSERT INTO users(email,student_hash,name,password_hash,career,semester,role) VALUES($1,$2,$3,$4,$5,$6,'admin') RETURNING id",
          [
            input.email,
            studentHash,
            input.name,
            passwordHash,
            input.career,
            input.semester,
          ],
        )
      ).rows[0];
      await client.query(
        "INSERT INTO audit_events(actor_id,action,resource_id) VALUES($1,'admin_bootstrapped',$1)",
        [user.id],
      );
      return { id: user.id, created: true };
    });
  };
}

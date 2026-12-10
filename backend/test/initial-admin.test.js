import { test } from "node:test";
import assert from "node:assert/strict";
import argon2 from "argon2";
import { createHmac } from "node:crypto";
import request from "supertest";
import { testContext, registration, createTestUser } from "./helpers.js";
import { initialAdmin } from "../src/services/initialAdmin.js";

test("INIT-01 crea un administrador que puede iniciar sesión y consultar Gestión", async () => {
  const c = await testContext();
  try {
    const input = registration("initial-admin");
    const result = await initialAdmin(c)(input);
    assert.equal(result.created, true);
    const user = (
      await c.db.query("SELECT * FROM users WHERE id=$1", [result.id])
    ).rows[0];
    assert.equal(user.role, "admin");
    assert.equal(user.verified_at, null);
    assert.equal(user.suspended, false);
    assert(await argon2.verify(user.password_hash, input.password));
    assert.notEqual(user.password_hash, input.password);
    assert.equal(
      user.student_hash,
      createHmac("sha256", c.config.secret)
        .update(input.studentId.toUpperCase())
        .digest("hex"),
    );
    const agent = request.agent(c.app);
    const login = await agent
      .post("/api/v1/auth/login")
      .set("Origin", c.config.origins[0])
      .send({ email: input.email, password: input.password });
    assert.equal(login.status, 200);
    assert.equal(login.body.user.role, "admin");
    assert.equal((await agent.get("/api/v1/admin/overview")).status, 200);
    assert.equal(
      (
        await c.db.query(
          "SELECT count(*)::int AS count FROM audit_events WHERE action='admin_bootstrapped'",
        )
      ).rows[0].count,
      1,
    );
  } finally {
    await c.close();
  }
});

test("INIT-02 reiniciar conserva la contraseña y no duplica cuenta ni auditoría", async () => {
  const c = await testContext();
  try {
    const input = registration("preserve-admin");
    const initialize = initialAdmin(c);
    const first = await initialize(input);
    const before = (
      await c.db.query("SELECT password_hash FROM users WHERE id=$1", [
        first.id,
      ])
    ).rows[0];
    const second = await initialize({
      ...input,
      password: "Otra contraseña nueva 2026!",
    });
    assert.deepEqual(second, { id: first.id, created: false });
    const after = (
      await c.db.query("SELECT password_hash FROM users WHERE id=$1", [
        first.id,
      ])
    ).rows[0];
    assert.equal(after.password_hash, before.password_hash);
    assert.equal(
      (await c.db.query("SELECT count(*)::int AS count FROM users")).rows[0]
        .count,
      1,
    );
    assert.equal(
      (await c.db.query("SELECT count(*)::int AS count FROM audit_events"))
        .rows[0].count,
      1,
    );
  } finally {
    await c.close();
  }
});

test("INIT-03 no promueve ni cambia la contraseña de una cuenta estudiante existente", async () => {
  const c = await testContext();
  try {
    const person = await createTestUser(c, "existing-student");
    const before = (
      await c.db.query("SELECT password_hash FROM users WHERE id=$1", [
        person.user.id,
      ])
    ).rows[0];
    await assert.rejects(initialAdmin(c)(registration("existing-student")), {
      code: "INITIAL_ADMIN_EXISTS",
    });
    const after = (
      await c.db.query("SELECT role,password_hash FROM users WHERE id=$1", [
        person.user.id,
      ])
    ).rows[0];
    assert.equal(after.role, "student");
    assert.equal(after.password_hash, before.password_hash);
  } finally {
    await c.close();
  }
});

test("INIT-04 una base con otras cuentas no recibe un administrador inicial nuevo", async () => {
  const c = await testContext();
  try {
    await createTestUser(c, "unrelated-user");
    await assert.rejects(initialAdmin(c)(registration("new-admin")), {
      code: "INITIAL_ADMIN_DATABASE_NOT_EMPTY",
    });
    assert.equal(
      (await c.db.query("SELECT count(*)::int AS count FROM users")).rows[0]
        .count,
      1,
    );
  } finally {
    await c.close();
  }
});

test("INIT-05 no reactiva un administrador suspendido", async () => {
  const c = await testContext();
  try {
    const input = registration("suspended-admin");
    const first = await initialAdmin(c)(input);
    await c.db.query("UPDATE users SET suspended=true WHERE id=$1", [first.id]);
    await assert.rejects(initialAdmin(c)(input), {
      code: "INITIAL_ADMIN_EXISTS",
    });
    assert.equal(
      (await c.db.query("SELECT suspended FROM users WHERE id=$1", [first.id]))
        .rows[0].suspended,
      true,
    );
  } finally {
    await c.close();
  }
});

test("INIT-06 rechaza datos inválidos y dominios ajenos sin crear cuentas", async () => {
  const c = await testContext();
  try {
    const input = registration("invalid-admin");
    for (const patch of [
      { password: "short" },
      { role: "admin" },
      { studentId: "bad' id" },
    ])
      await assert.rejects(initialAdmin(c)({ ...input, ...patch }), {
        code: "VALIDATION_ERROR",
      });
    await assert.rejects(
      initialAdmin(c)({ ...input, email: "initial@gmail.com" }),
      { code: "INSTITUTIONAL_DOMAIN" },
    );
    await assert.rejects(
      initialAdmin(c)({ ...input, career: "Carrera inexistente" }),
      { code: "INVALID_CAREER" },
    );
    assert.equal(
      (await c.db.query("SELECT count(*)::int AS count FROM users")).rows[0]
        .count,
      0,
    );
  } finally {
    await c.close();
  }
});

test("INIT-07 dos arranques concurrentes crean una sola cuenta y un evento", async () => {
  const c = await testContext();
  try {
    const initialize = initialAdmin(c),
      input = registration("concurrent-admin");
    const results = await Promise.all([initialize(input), initialize(input)]);
    assert.deepEqual(results.map((r) => r.created).sort(), [false, true]);
    assert.equal(results[0].id, results[1].id);
    assert.equal(
      (await c.db.query("SELECT count(*)::int AS count FROM users")).rows[0]
        .count,
      1,
    );
    assert.equal(
      (await c.db.query("SELECT count(*)::int AS count FROM audit_events"))
        .rows[0].count,
      1,
    );
  } finally {
    await c.close();
  }
});

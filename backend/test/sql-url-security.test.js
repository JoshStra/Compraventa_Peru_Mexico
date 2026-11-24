import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import {
  testContext,
  createTestUser,
  createTestListing,
  registration,
} from "./helpers.js";

let context, seller, buyer, outsider, item, conversationId, operationId;
before(async () => {
  context = await testContext();
  seller = await createTestUser(context, "url-seller");
  buyer = await createTestUser(context, "url-buyer");
  outsider = await createTestUser(context, "url-outsider");
  item = await createTestListing(context, seller);
  const conversation = await buyer.send("post", "/conversations", {
    listingId: item.id,
  });
  assert.equal(conversation.status, 201);
  conversationId = conversation.body.id;
  assert.equal(
    (
      await buyer.send("post", `/conversations/${conversationId}/messages`, {
        body: "Mensaje privado del esquema aislado de seguridad.",
      })
    ).status,
    201,
  );
  const operation = await buyer.send("post", "/operations", {
    listingId: item.id,
  });
  assert.equal(operation.status, 201);
  operationId = operation.body.operation.id;
});
after(async () => context?.close());

test("SQL-URL-01 búsquedas con SQL se tratan como valores y conservan datos", async () => {
  const payloads = [
    "' OR '1'='1' --",
    "' UNION SELECT NULL --",
    "'; SELECT 1; --",
    "') OR TRUE /*",
  ];
  for (const payload of payloads) {
    for (const field of ["q", "career"]) {
      const response = await request(context.app)
        .get("/api/v1/listings")
        .query({ [field]: payload });
      assert.equal(response.status, 200, `${field}: ${payload}`);
      assert.equal(response.body.total, 0);
      assert.deepEqual(response.body.items, []);
    }
  }
  const row = (
    await context.db.query("SELECT title,status FROM listings WHERE id=$1", [
      item.id,
    ])
  ).rows[0];
  assert.deepEqual(row, { title: item.title, status: "available" });
  assert.equal(
    (await context.db.query("SELECT count(*)::int AS count FROM users")).rows[0]
      .count,
    3,
  );
});

test("SQL-URL-02 IDs filtros y credenciales manipulados no ejecutan SQL", async () => {
  const payload = "' OR 1=1 --";
  for (const route of [
    `/listings/${encodeURIComponent(payload)}`,
    `/users/${encodeURIComponent(payload)}`,
    `/images/${encodeURIComponent(payload)}`,
    `/conversations/${encodeURIComponent(payload)}/messages`,
  ]) {
    const response = await buyer.send("get", route);
    assert.equal(response.status, 400);
    assert.equal(response.body.error.code, "VALIDATION_ERROR");
  }
  for (const query of [
    { categoryId: payload },
    { minPrice: payload },
    { page: payload },
    { q: ["Calculadora", payload] },
    { orderBy: "title; SELECT 1" },
  ]) {
    assert.equal(
      (await request(context.app).get("/api/v1/listings").query(query)).status,
      400,
    );
  }
  const login = await request(context.app)
    .post("/api/v1/auth/login")
    .set("Origin", context.config.origins[0])
    .send({ email: registration("url-seller").email, password: payload });
  assert.equal(login.status, 401);
  assert.equal(login.body.error.code, "INVALID_CREDENTIALS");
  assert.equal(login.headers["set-cookie"], undefined);
  assert.equal(login.body.user, undefined);
});

test("SQL-URL-03 acceso directo y cookie inventada no sustituyen la sesión", async () => {
  for (const route of [
    "/admin/overview?role=admin&authenticated=true",
    "/me/listings",
    "/conversations",
    `/conversations/${conversationId}/messages`,
    "/operations",
    "/reports",
  ]) {
    for (const cookie of [undefined, `ct_session=${"a".repeat(64)}`]) {
      const call = request(context.app)
        .get(`/api/v1${route}`)
        .set("X-User-Id", seller.user.id)
        .set("X-Role", "admin");
      if (cookie) call.set("Cookie", cookie);
      const response = await call;
      assert.equal(response.status, 401, route);
      assert.equal(response.body.error.code, "AUTH_REQUIRED");
    }
  }
});

test("SQL-URL-04 URLs cabeceras y métodos alternos no elevan al estudiante a admin", async () => {
  const adminRoutes = [
    ["get", "/admin/overview?role=admin&userId=" + seller.user.id],
    ["head", "/ADMIN/overview/"],
    ["patch", `/admin/users/${seller.user.id}`, { suspended: true }],
    ["delete", `/admin/listings/${item.id}`],
    ["post", "/admin/categories", { name: "Intrusión de prueba" }],
    ["post", "/admin/careers", { name: "Intrusión de prueba" }],
  ];
  for (const [method, route, body] of adminRoutes) {
    const response = await outsider
      .send(method, route, body)
      .set("X-Role", "admin")
      .set("X-User-Id", seller.user.id)
      .set("X-Forwarded-For", "127.0.0.1")
      .set("X-Original-URL", "/api/v1/admin/overview")
      .set("X-Rewrite-URL", "/api/v1/admin/overview");
    assert.equal(response.status, 403, route);
  }
  const override = await outsider
    .send("post", `/admin/users/${seller.user.id}?_method=PATCH`, {
      suspended: true,
    })
    .set("X-HTTP-Method-Override", "PATCH");
  assert.equal(override.status, 404);
  const row = (
    await context.db.query("SELECT role,suspended FROM users WHERE id=$1", [
      seller.user.id,
    ])
  ).rows[0];
  assert.deepEqual(row, { role: "student", suspended: false });
  assert.equal(
    (await outsider.send("get", "/auth/session")).body.user.role,
    "student",
  );
});

test("SQL-URL-05 conocer IDs ajenos no permite leer mensajes ni modificar recursos", async () => {
  assert.equal(
    (await outsider.send("get", `/conversations/${conversationId}/messages`))
      .status,
    403,
  );
  assert.equal(
    (
      await outsider.send("post", `/conversations/${conversationId}/messages`, {
        body: "Intento de escribir en conversación ajena.",
      })
    ).status,
    403,
  );
  const edit = {
    title: "Título ajeno manipulado",
    description: item.description,
    location: item.location,
    categoryId: item.categoryId,
    career: item.career,
    modality: item.modality,
    condition: item.condition,
    price: item.price,
    imageIds: [],
  };
  assert.equal(
    (await outsider.send("patch", `/listings/${item.id}`, edit)).status,
    403,
  );
  assert.equal(
    (await outsider.send("delete", `/listings/${item.id}`)).status,
    403,
  );
  assert.equal(
    (
      await outsider.send("patch", `/operations/${operationId}`, {
        status: "cancelled",
      })
    ).status,
    403,
  );
  const listing = (
    await context.db.query(
      "SELECT title,status,deleted_at FROM listings WHERE id=$1",
      [item.id],
    )
  ).rows[0];
  assert.deepEqual(listing, {
    title: item.title,
    status: "available",
    deleted_at: null,
  });
  assert.equal(
    (
      await context.db.query(
        "SELECT count(*)::int AS count FROM messages WHERE conversation_id=$1",
        [conversationId],
      )
    ).rows[0].count,
    1,
  );
  assert.equal(
    (
      await context.db.query("SELECT status FROM operations WHERE id=$1", [
        operationId,
      ])
    ).rows[0].status,
    "pending",
  );
});

test("SQL-URL-06 parámetros de identidad no cambian el alcance de listas privadas", async () => {
  for (const route of ["conversations", "operations", "reports"]) {
    const response = await outsider.send(
      "get",
      `/${route}?userId=${buyer.user.id}&sellerId=${seller.user.id}&role=admin`,
    );
    assert.equal(response.status, 200);
    assert.deepEqual(response.body.items, []);
  }
  const filtered = await outsider.send(
    "get",
    `/me/listings?sellerId=${seller.user.id}`,
  );
  assert.equal(filtered.status, 400);
  const own = await outsider.send("get", "/me/listings");
  assert.equal(own.status, 200);
  assert.deepEqual(own.body.items, []);
});

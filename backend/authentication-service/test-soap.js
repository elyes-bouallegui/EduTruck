// test-soap.js
// À placer à côté de server.js (authentication-service), puis : node test-soap.js
const soap = require("soap");

let client;
(async () => {
  client = await soap.createClientAsync("http://localhost:3002/soap/auth?wsdl");
  const [res] = await client.LoginAsync({ identifier: "test@test.com", password: "x" });
  console.log("Login ->", res);
  console.log("Request sent:\n", client.lastRequest);
})().catch((e) => {
  console.error("FAILED:", e.message);
  if (client) console.error("Request sent:\n", client.lastRequest);
});

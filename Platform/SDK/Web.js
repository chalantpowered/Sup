const Test = require("node:test");
const Assert = require("node:assert/strict");
const Web = require("../Zero/Web.js");

const Kit = function (Code) {
  const Fail = function () {
    const Problem = new Error("Missing or insufficient permissions.");
    Problem.code = Code;
    return Promise.reject(Problem);
  };
  return {
    doc: function () { return {} },
    collection: function () { return {} },
    query: function () { return {} },
    getDoc: Fail,
    getDocs: Fail,
    writeBatch: function () { return { set: function () {}, update: function () {}, delete: function () {}, commit: Fail } }
  };
};

const Coded = function (Expected) {
  return function (Problem) {
    Assert.equal(Problem.Code, Expected);
    Assert.equal(Problem.message, "Missing or insufficient permissions.");
    return true;
  };
};

Test("refusals from the SDK carry the codes Cloud.js checks for", async function () {
  for (const [From, To] of [["permission-denied", "Denied"], ["not-found", "Missing"], ["unavailable", "Failed"]]) {
    const Driver = Web.Create({ Kit: Kit(From), Db: {} });
    await Assert.rejects(Driver.Get("Chats/x"), Coded(To));
    await Assert.rejects(Driver.Query("Chats", {}), Coded(To));
    await Assert.rejects(Driver.Commit([{ Kind: "Delete", Path: "Chats/x" }]), Coded(To));
  }
});

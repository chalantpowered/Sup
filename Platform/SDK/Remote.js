const Test = require("node:test");
const Assert = require("node:assert/strict");
const Crypto = require("node:crypto");
const Fs = require("node:fs");
const Os = require("node:os");
const Path = require("node:path");
const Remote = require("../Zero/Remote.js");
const Setup = require("../Zero/Setup.js");
const Config = require("../Zero/Config.js");
const Publish = require("../Zero/Publish.js");

const Pair = Crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
const Other = Crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
const Open = Pair.publicKey.export({ format: "jwk" });

const Frame = function (Serial, Project, Extra, Signer) {
  const Manifest = JSON.stringify(Object.assign({ Product: "Sup", Name: Project, Serial: Serial, Firebase: { apiKey: "k" + Project, authDomain: Project + ".firebaseapp.com", projectId: Project, appId: "app" + Project }, Issued: "now" }, Extra || {}));
  const Signature = Publish.Sign(Manifest, Signer || Pair.privateKey);
  return JSON.stringify({ Manifest: Manifest, Signature: Signature });
};

const Memory = function (Start) {
  const Data = Object.assign({}, Start || {});
  return { Data: Data, getItem: function (Key) { return Key in Data ? Data[Key] : null; }, setItem: function (Key, Value) { Data[Key] = Value; } };
};

const Env = function (Reply, Storage) {
  return {
    Subtle: Crypto.webcrypto.subtle,
    Storage: Storage,
    Fetch: function (Url) {
      const Text = Reply(Url);
      if (Text === null) return Promise.reject(new Error("offline"));
      if (Text === undefined) return new Promise(function () {});
      return Promise.resolve({ ok: true, status: 200, text: function () { return Promise.resolve(Text); } });
    }
  };
};

const Given = Object.assign({}, Setup, { Wait: 80, Source: Object.assign({}, Setup.Source, { Key: Open }) });

Test("with nothing reachable and nothing saved, the built-in project is used", async function () {
  const Chosen = await Remote.Pick(Given, Env(function () { return null; }, Memory()));
  {
    Assert.equal(Chosen.Project, "unifiswitcheri");
    Assert.equal(Chosen.From, "Built-in");
  }
});

Test("a signed remote project wins, is saved, and is used again offline", async function () {
  const Storage = Memory();
  const First = await Remote.Pick(Given, Env(function () { return Frame(1, "unifiswitcherii"); }, Storage));
  Assert.equal(First.Project, "unifiswitcherii");
  Assert.equal(First.From, "Remote");
  const Second = await Remote.Pick(Given, Env(function () { return null; }, Storage));
  Assert.equal(Second.Project, "unifiswitcherii");
  Assert.equal(Second.From, "Saved");
});

Test("the project can move again at any time, to any project, by a higher serial", async function () {
  const Storage = Memory();
  await Remote.Pick(Given, Env(function () { return Frame(1, "unifiswitcherii"); }, Storage));
  const Moved = await Remote.Pick(Given, Env(function () { return Frame(2, "unifiswitcheriii"); }, Storage));
  Assert.equal(Moved.Project, "unifiswitcheriii");
  const Back = await Remote.Pick(Given, Env(function () { return Frame(3, "unifiswitcheri"); }, Storage));
  Assert.equal(Back.Project, "unifiswitcheri");
  Assert.equal(Back.Serial, 3);
});

Test("a forged project file is ignored", async function () {
  const Chosen = await Remote.Pick(Given, Env(function () { return Frame(9, "evil", {}, Other.privateKey); }, Memory()));
  Assert.equal(Chosen.Project, "unifiswitcheri");
  Assert.equal(Chosen.From, "Built-in");
});

Test("an older serial never replaces a newer saved one", async function () {
  const Storage = Memory({ SupProject: Frame(5, "unifiswitcherii") });
  const Chosen = await Remote.Pick(Given, Env(function () { return Frame(3, "unifiswitcheriii"); }, Storage));
  Assert.equal(Chosen.Project, "unifiswitcherii");
  Assert.equal(Chosen.From, "Saved");
});

Test("another product's file and a tampered body are ignored", async function () {
  const Wrong = await Remote.Pick(Given, Env(function () { return Frame(2, "x", { Product: "Other" }); }, Memory()));
  Assert.equal(Wrong.From, "Built-in");
  const Body = JSON.parse(Frame(2, "unifiswitcherii"));
  Body.Manifest = Body.Manifest.replace("unifiswitcherii", "unifiswitcheriv");
  const Tampered = await Remote.Pick(Given, Env(function () { return JSON.stringify(Body); }, Memory()));
  Assert.equal(Tampered.From, "Built-in");
});

Test("a slow source cannot hold the app up past Wait", async function () {
  const Started = Date.now();
  const Chosen = await Remote.Pick(Given, Env(function () { return undefined; }, Memory()));
  Assert.equal(Chosen.From, "Built-in");
  Assert.ok(Date.now() - Started < 1000);
});

Test("one mirror failing does not stop another from answering", async function () {
  const Chosen = await Remote.Pick(Given, Env(function (Url) { return Url.includes("raw.github") ? null : Frame(1, "unifiswitcherii"); }, Memory()));
  Assert.equal(Chosen.Project, "unifiswitcherii");
});

Test("the built-in project, the key and the sources match the rest of the repo", function () {
  const Projects = JSON.parse(Fs.readFileSync(Path.join(__dirname, "..", "Zero", "Projects.json"), "utf8"));
  Assert.deepEqual(Setup.Firebase, Projects.I.Firebase);
  Assert.deepEqual(Setup.Source.Key, Config.Source.Key);
  Assert.equal(Setup.Source.Repo, Config.Source.Repo);
  Assert.equal(Setup.Source.Branch, Config.Source.Branch);
  Assert.equal(Setup.Product, Config.Product);
});

Test("Publish.Choose signs a project file, counting the serial up", function () {
  const Folder = Fs.mkdtempSync(Path.join(Os.tmpdir(), "Project"));
  const First = Publish.Choose(Folder, Pair.privateKey, "II", "t");
  const Second = Publish.Choose(Folder, Pair.privateKey, "III", "t");
  Assert.equal(First.Serial, 1);
  Assert.equal(Second.Serial, 2);
  Assert.equal(Second.Firebase.projectId, "unifiswitcheriii");
  Assert.throws(function () { Publish.Choose(Folder, Pair.privateKey, "Nope", "t"); });
});

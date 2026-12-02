const Test = require("node:test");
const Assert = require("node:assert/strict");
const Crypto = require("node:crypto");
const Fs = require("node:fs");
const Os = require("node:os");
const Path = require("node:path");
const Bundle = require("../Zero/Bundle.js");
const Publish = require("../Zero/Publish.js");

const Folder = Path.join(__dirname, "..", "Zero");
const Source = Path.join(Folder, "Launcher.html");
const Pair = Crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
const Shipped = require("node:vm").runInNewContext(Fs.readFileSync(Path.join(Folder, "Config.js"), "utf8") + "; Config").Shipped;
const Tail = Shipped.split(".")[2];
const Page = "<!DOCTYPE html><title>Sup</title><body>a </script> inside, and < and > too</body>";

const Project = function (Version) {
  const Root = Fs.mkdtempSync(Path.join(Os.tmpdir(), "Sup"));
  const Release = Path.join(Root, "Platform", "Releases", "26", "12", Version);
  Fs.mkdirSync(Release, { recursive: true });
  Fs.writeFileSync(Path.join(Release, "Sup.html"), Page);
  return { Root: Root, Release: Release };
};

const Sign = function (Made) {
  const Envelope = Publish.Envelope(Made.Root, Pair.privateKey, "2026-12-01T00:00:00.000Z");
  Fs.writeFileSync(Path.join(Made.Release, "Signed.json"), JSON.stringify(Envelope));
  return Envelope;
};

const Baseline = function (Text) {
  const Found = /<script type="application\/json" id="Baseline">(.*?)<\/script>/s.exec(Text);
  return Found ? JSON.parse(Found[1]) : null;
};

Test("the signed build the Launcher ships with is embedded whole, and survives awkward characters", function () {
  const Made = Project(Tail);
  const Envelope = Sign(Made);
  const Output = Path.join(Made.Root, "Out.html");
  Bundle(Source, Output, [], Made.Root);
  const Text = Fs.readFileSync(Output, "utf8");
  const Data = Baseline(Text);
  Assert.equal(Data.Envelope, JSON.stringify(Envelope));
  Assert.equal(Buffer.from(Data.Bytes, "base64").toString(), Page);
  Assert.ok(Text.indexOf('id="Baseline"') < Text.indexOf("<script>"));
  Assert.equal((Text.match(/<script type="application\/json"/g) || []).length, 1);
  const Parsed = JSON.parse(Envelope.Manifest);
  Assert.equal(Parsed.Version, Shipped);
  Fs.rmSync(Made.Root, { recursive: true });
});

Test("without a project root nothing is embedded", function () {
  const Made = Project(Tail);
  const Output = Path.join(Made.Root, "Out.html");
  Bundle(Source, Output, []);
  Assert.equal(Baseline(Fs.readFileSync(Output, "utf8")), null);
  Fs.rmSync(Made.Root, { recursive: true });
});

Test("a release file that no longer matches its signed manifest is refused", function () {
  const Made = Project(Tail);
  Sign(Made);
  Fs.writeFileSync(Path.join(Made.Release, "Sup.html"), Page + " changed");
  Assert.throws(function () { Bundle(Source, Path.join(Made.Root, "Out.html"), [], Made.Root); }, /does not match/);
  Fs.rmSync(Made.Root, { recursive: true });
});

Test("a missing signed manifest is refused", function () {
  const Made = Project(Tail);
  Assert.throws(function () { Bundle(Source, Path.join(Made.Root, "Out.html"), [], Made.Root); }, /No Signed.json/);
  Fs.rmSync(Made.Root, { recursive: true });
});

Test("a signed manifest for a different version than Shipped is refused", function () {
  const Made = Project("99");
  const Envelope = Sign(Made);
  const Other = Path.join(Made.Root, "Platform", "Releases", "26", "12", Tail);
  Fs.mkdirSync(Other, { recursive: true });
  Fs.writeFileSync(Path.join(Other, "Signed.json"), JSON.stringify(Envelope));
  Assert.throws(function () { Bundle(Source, Path.join(Made.Root, "Out.html"), [], Made.Root); }, new RegExp("Shipped is " + Shipped.replace(/\./g, "\\.")));
  Fs.rmSync(Made.Root, { recursive: true });
});

Test("Publish writes the same signed manifest beside the release as in Latest.json", function () {
  const Made = Project(Tail);
  const Key = Path.join(Made.Root, "Key.json");
  Fs.writeFileSync(Key, JSON.stringify(Pair.privateKey.export({ format: "jwk" })));
  Publish.Publish(Made.Root, Key);
  Assert.equal(Fs.readFileSync(Path.join(Made.Release, "Signed.json"), "utf8"), Fs.readFileSync(Path.join(Made.Root, "Latest.json"), "utf8"));
  Fs.rmSync(Made.Root, { recursive: true });
});

Test("the beta build drops the remote project picker and every Git host, and signs what it embeds", function () {
  const Source = require("node:fs").readFileSync(require("node:path").join(__dirname, "../Zero/Shell.html"), "utf8");
  const Cut = require("../Zero/Bundle.js").Detach(Source);
  Assert.ok(Source.includes("Remote.Pick"));
  Assert.ok(!Cut.includes("Remote.Pick"));
  Assert.ok(/Fade: 180\n\}\);/.test(Cut));
});

const Test = require("node:test");
const Assert = require("node:assert/strict");
const Crypto = require("node:crypto");
const Fs = require("node:fs");
const Os = require("node:os");
const Path = require("node:path");
const Backend = require("../Zero/Backend.js");
const Publish = require("../Zero/Publish.js");
const BaseConfig = require("../Zero/Config.js");

const Pair = Crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
const Public = Pair.publicKey.export({ format: "jwk" });
const Release = Buffer.from("<!DOCTYPE html><title>Sup</title>".repeat(400));
const Sha = Crypto.createHash("sha256").update(Release).digest("hex");

const MakeManifest = function (Changes) {
  return Object.assign({ Product: "Sup", Version: "26.11.1", Path: "Platform/Releases/26/11/1/Sup.html", Size: Release.length, Sha256: Sha, Issued: "2026-11-29T00:00:00.000Z" }, Changes || {});
};

const Wrap = function (Manifest, Key) {
  const Text = JSON.stringify(Manifest);
  return JSON.stringify({ Manifest: Text, Signature: Publish.Sign(Text, Key || Pair.privateKey) });
};

const Settings = function (Changes) {
  return Object.assign({}, BaseConfig, {
    Source: Object.assign({}, BaseConfig.Source, { Key: { kty: Public.kty, crv: Public.crv, x: Public.x, y: Public.y } }),
    Net: Object.assign({}, BaseConfig.Net, { Backoff: 0, Stall: 200, Connect: 200, Check: 200 })
  }, Changes || {});
};

const Stream = function (Bytes, Cut) {
  let Sent = 0;
  const Limit = Cut === undefined ? Bytes.length : Cut;
  return new ReadableStream({
    pull: function (Controller) {
      if (Sent >= Limit) {
        if (Limit < Bytes.length) return Controller.error(new Error("connection reset"));
        return Controller.close();
      }
      const End = Math.min(Limit, Sent + 1000);
      Controller.enqueue(new Uint8Array(Bytes.subarray(Sent, End)));
      Sent = End;
    }
  });
};

const Serve = function (Routes, Calls) {
  return async function (Url, Init) {
    const Name = new URL(Url).hostname;
    Calls.push({ Url: Url, Range: Init && Init.headers && Init.headers.Range });
    const Route = Routes[Name];
    if (!Route) throw new Error("offline");
    return Route(Url, Init || {});
  };
};

const Memory = function (Initial) {
  const Box = { Value: Initial || null, Brand: null };
  return {
    Box: Box,
    Get: async function (Name) { return Name === BaseConfig.Store.Brand ? Box.Brand : Box.Value; },
    Put: async function (Name, Value) {
      if (Name === BaseConfig.Store.Brand) Box.Brand = Value;
      else Box.Value = Value;
    }
  };
};

const Engine = function (Options) {
  const Reports = [];
  const Lines = [];
  const Skins = [];
  const Saves = [];
  const Made = Backend.Create({
    Baseline: Options.Baseline,
    Skin: function (Look, Saved) { Skins.push(Look); Saves.push(Saved === true); },
    Config: Options.Config || Settings(),
    Fetch: Options.Fetch,
    Subtle: Crypto.webcrypto.subtle,
    Store: Options.Store || Memory(),
    Sleep: async function () {},
    Now: function () { return 1; },
    Log: function () { Lines.push(Array.from(arguments).join(" ")); },
    Report: function (Event) { Reports.push(Event); }
  });
  return { Run: Made.Run, Local: Made.Local, Reports: Reports, Lines: Lines, Skins: Skins, Saves: Saves };
};

const Manifests = function (Text) {
  return async function () { return new Response(Text); };
};

const Bodies = function (Bytes) {
  return async function (Url, Init) {
    const Range = Init.headers && Init.headers.Range;
    if (Range) {
      const Start = Number(/bytes=(\d+)-/.exec(Range)[1]);
      return new Response(Stream(Bytes.subarray(Start)), { status: 206, headers: { "Content-Range": "bytes " + Start + "-" + (Bytes.length - 1) + "/" + Bytes.length } });
    }
    return new Response(Stream(Bytes));
  };
};

Test("manifest signature, product and fields are enforced", async function () {
  const Other = Crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
  const Cases = [
    [Wrap(MakeManifest(), Other.privateKey), "Unreachable"],
    [Wrap(MakeManifest({ Product: "Other" })), "Unreachable"],
    [Wrap(MakeManifest({ Path: "../Etc/Passwd" })), "Unreachable"],
    [Wrap(MakeManifest({ Size: Settings().Net.Limit + 1 })), "Unreachable"],
    [Wrap(MakeManifest({ Sha256: "zz" })), "Unreachable"],
    ["{}", "Unreachable"]
  ];
  for (const [Text, Code] of Cases) {
    const Calls = [];
    const Made = Engine({ Fetch: Serve({ "raw.githubusercontent.com": Manifests(Text), "fastly.jsdelivr.net": Manifests(Text), "cdn.jsdelivr.net": Manifests(Text) }, Calls) });
    await Assert.rejects(Made.Run(), function (Failure) { return Failure.Code === "Offline" || Failure.Code === Code; });
  }
});

Test("tampered manifest text fails the signature", async function () {
  const Good = JSON.parse(Wrap(MakeManifest()));
  Good.Manifest = Good.Manifest.replace("26.11.1", "26.11.9");
  const Text = JSON.stringify(Good);
  const Made = Engine({ Fetch: Serve({ "raw.githubusercontent.com": Manifests(Text), "fastly.jsdelivr.net": Manifests(Text), "cdn.jsdelivr.net": Manifests(Text) }, []) });
  await Assert.rejects(Made.Run(), function (Failure) { return Failure.Code === "Offline"; });
  Assert.ok(Made.Lines.some(function (Line) { return Line.includes("Signature"); }));
});

Test("downloads, verifies, saves, and reports monotonic real progress", async function () {
  const Store = Memory();
  const Text = Wrap(MakeManifest());
  const Made = Engine({ Store: Store, Fetch: Serve({ "raw.githubusercontent.com": function (Url, Init) { return Url.includes("Latest.json") ? Manifests(Text)() : Bodies(Release)(Url, Init); } }, []) });
  const Result = await Made.Run();
  Assert.equal(Result.Origin, "Network");
  Assert.equal(Result.Version, "26.11.1");
  Assert.deepEqual(Buffer.from(Result.Bytes), Release);
  Assert.equal(Store.Box.Value.Sha256, Sha);
  const Fractions = Made.Reports.map(function (Event) { return Event.Fraction; });
  const Downloads = Made.Reports.filter(function (Event) { return Event.Phase === "Download"; });
  Assert.ok(Downloads.length > 3);
  for (let Index = 1; Index < Fractions.length; Index++) Assert.ok(Fractions[Index] >= Fractions[Index - 1], "fraction went backwards at " + Index);
  Assert.ok(Fractions[Fractions.length - 1] > 0.98);
});

Test("a dropped connection resumes from the next source with a Range request", async function () {
  const Text = Wrap(MakeManifest());
  const Calls = [];
  const Made = Engine({
    Fetch: Serve({
      "raw.githubusercontent.com": function (Url) {
        if (Url.includes("Latest.json")) return Manifests(Text)();
        return new Response(Stream(Release, 3000));
      },
      "fastly.jsdelivr.net": Bodies(Release)
    }, Calls)
  });
  const Result = await Made.Run();
  Assert.deepEqual(Buffer.from(Result.Bytes), Release);
  Assert.ok(Calls.some(function (Call) { return Call.Range === "bytes=3000-"; }));
});

Test("a server that ignores Range restarts cleanly", async function () {
  const Text = Wrap(MakeManifest());
  let Served = 0;
  const Made = Engine({
    Fetch: Serve({
      "raw.githubusercontent.com": function (Url) {
        if (Url.includes("Latest.json")) return Manifests(Text)();
        Served++;
        return new Response(Stream(Release, Served === 1 ? 2000 : undefined));
      }
    }, [])
  });
  const Result = await Made.Run();
  Assert.deepEqual(Buffer.from(Result.Bytes), Release);
  Assert.equal(Served, 2);
});

Test("a corrupted download is rejected and never saved", async function () {
  const Text = Wrap(MakeManifest());
  const Bad = Buffer.from(Release);
  Bad[10] ^= 0xff;
  const Store = Memory();
  const Route = function (Url) { return Url.includes("Latest.json") ? Manifests(Text)() : Bodies(Bad)(Url, {}); };
  const Made = Engine({ Store: Store, Fetch: Serve({ "raw.githubusercontent.com": Route }, []) });
  await Assert.rejects(Made.Run(), function (Failure) { return Failure.Code === "Integrity"; });
  Assert.equal(Store.Box.Value, null);
});

Test("an oversized stream is cut off", async function () {
  const Text = Wrap(MakeManifest());
  const Long = Buffer.concat([Release, Buffer.from("extra")]);
  const Route = function (Url) { return Url.includes("Latest.json") ? Manifests(Text)() : Bodies(Long)(Url, {}); };
  const Made = Engine({ Fetch: Serve({ "raw.githubusercontent.com": Route, "fastly.jsdelivr.net": Route, "cdn.jsdelivr.net": Route }, []) });
  await Assert.rejects(Made.Run(), function (Failure) { return Failure.Code === "Unreachable"; });
  Assert.ok(Made.Lines.some(function (Line) { return Line.includes("Oversized"); }));
});

Test("an up-to-date saved copy opens without downloading", async function () {
  const Text = Wrap(MakeManifest());
  const Store = Memory({ Version: "26.11.1", Sha256: Sha, Bytes: new Uint8Array(Release).buffer });
  const Calls = [];
  const Made = Engine({ Store: Store, Fetch: Serve({ "raw.githubusercontent.com": Manifests(Text) }, Calls) });
  const Result = await Made.Run();
  Assert.equal(Result.Origin, "Cache");
  Assert.equal(Calls.length, 1);
});

Test("an older manifest never rolls the saved copy back", async function () {
  const Text = Wrap(MakeManifest({ Version: "26.11.1" }));
  const Newer = Buffer.from("newer");
  const NewerSha = Crypto.createHash("sha256").update(Newer).digest("hex");
  const Store = Memory({ Version: "26.11.2", Sha256: NewerSha, Bytes: new Uint8Array(Newer).buffer });
  const Made = Engine({ Store: Store, Fetch: Serve({ "raw.githubusercontent.com": Manifests(Text) }, []) });
  const Result = await Made.Run();
  Assert.equal(Result.Version, "26.11.2");
  Assert.equal(Result.Origin, "Offline");
});

Test("offline opens the saved copy, and fails clearly with none", async function () {
  const Store = Memory({ Version: "26.11.1", Sha256: Sha, Bytes: new Uint8Array(Release).buffer });
  const Dead = Serve({}, []);
  const Result = await Engine({ Store: Store, Fetch: Dead }).Run();
  Assert.equal(Result.Origin, "Offline");
  await Assert.rejects(Engine({ Fetch: Dead }).Run(), function (Failure) { return Failure.Code === "Offline"; });
});

Test("a corrupt saved copy is not opened offline", async function () {
  const Store = Memory({ Version: "26.11.1", Sha256: Sha, Bytes: new Uint8Array(Buffer.from("rotten")).buffer });
  await Assert.rejects(Engine({ Store: Store, Fetch: Serve({}, []) }).Run(), function (Failure) { return Failure.Code === "Corrupt"; });
});

Test("versions order numerically", function () {
  Assert.equal(Backend.Compare("26.11.10", "26.11.9"), 1);
  Assert.equal(Backend.Compare("26.12.1", "26.11.30"), 1);
  Assert.equal(Backend.Compare("27.01.1", "26.12.9"), 1);
  Assert.equal(Backend.Compare("26.11.1", "26.11.1"), 0);
  Assert.equal(Backend.Parse("v1"), null);
});

Test("Publish picks the newest release and signs a manifest the backend accepts", async function () {
  const Base = Fs.mkdtempSync(Path.join(Os.tmpdir(), "Sup"));
  for (const Version of ["26/11/1", "26/11/2", "26/11/10", "26/12/1"]) {
    Fs.mkdirSync(Path.join(Base, "Platform", "Releases", Version), { recursive: true });
    Fs.writeFileSync(Path.join(Base, "Platform", "Releases", Version, "Sup.html"), "Release " + Version);
  }
  Assert.equal(Publish.Newest(Base).Version, "26.12.1");
  Fs.rmSync(Path.join(Base, "Platform", "Releases", "26", "12"), { recursive: true });
  Assert.equal(Publish.Newest(Base).Version, "26.11.10");
  const Text = JSON.stringify(Publish.Envelope(Base, Pair.privateKey, "2026-11-29T00:00:00.000Z"));
  const Body = Buffer.from("Release 26/11/10");
  const Route = function (Url) {
    return Url.includes("Latest.json") ? Manifests(Text)() : Bodies(Body)(Url, {});
  };
  const Result = await Engine({ Fetch: Serve({ "raw.githubusercontent.com": Route }, []) }).Run();
  Assert.equal(Result.Version, "26.11.10");
  Assert.equal(Buffer.from(Result.Bytes).toString(), "Release 26/11/10");
  Fs.rmSync(Base, { recursive: true });
});

const Logo = Buffer.from("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'><circle cx='5' cy='5' r='4'/></svg>");
const Icon = Buffer.from("favicon-bytes");
const Hash = function (Bytes) { return Crypto.createHash("sha256").update(Bytes).digest("hex"); };
const Spec = function (Changes) {
  return Object.assign({
    Title: "Sup Beta",
    Keep: true,
    Cover: { Mode: "Full", Accent: "#ff2b2b", Left: "Build {Version}", Note: "by Chalant" },
    Logo: { File: "Logo.svg", Size: Logo.length, Sha256: Hash(Logo) },
    Favicon: { File: "Favicon.png", Size: Icon.length, Sha256: Hash(Icon) }
  }, Changes || {});
};

const BrandRoute = function (Text, Files) {
  return function (Url, Init) {
    if (Url.includes("Latest.json")) return Manifests(Text)();
    const Name = new URL(Url).pathname.split("/").pop();
    if (Files[Name]) return Promise.resolve(new Response(Files[Name]));
    return Bodies(Release)(Url, Init || {});
  };
};

Test("a new brand is fetched, verified, applied and saved", async function () {
  const Text = Wrap(MakeManifest({ Brand: Spec() }));
  const Store = Memory();
  const Made = Engine({ Store: Store, Fetch: Serve({ "raw.githubusercontent.com": BrandRoute(Text, { "Logo.svg": Logo, "Favicon.png": Icon }) }, []) });
  await Made.Run();
  Assert.equal(Made.Skins.length, 1);
  Assert.equal(Made.Skins[0].Spec.Title, "Sup Beta");
  Assert.deepEqual(Buffer.from(Made.Skins[0].Logo), Logo);
  Assert.deepEqual(Buffer.from(Made.Skins[0].Favicon), Icon);
  Assert.equal(Store.Box.Brand.Spec.Cover.Accent, "#ff2b2b");
});

Test("a saved brand is applied before the network answers", async function () {
  const Store = Memory({ Version: "26.11.1", Sha256: Sha, Bytes: new Uint8Array(Release).buffer });
  Store.Box.Brand = { Spec: Spec(), Logo: new Uint8Array(Logo).buffer, Favicon: new Uint8Array(Icon).buffer };
  const Made = Engine({ Store: Store, Fetch: Serve({}, []) });
  const Result = await Made.Run();
  Assert.equal(Result.Origin, "Offline");
  Assert.equal(Made.Skins.length, 1);
  Assert.deepEqual(Buffer.from(Made.Skins[0].Logo), Logo);
});

Test("an unchanged brand is not fetched again", async function () {
  const Text = Wrap(MakeManifest({ Brand: Spec() }));
  const Store = Memory({ Version: "26.11.1", Sha256: Sha, Bytes: new Uint8Array(Release).buffer });
  Store.Box.Brand = { Spec: Spec(), Logo: new Uint8Array(Logo).buffer, Favicon: new Uint8Array(Icon).buffer };
  const Calls = [];
  const Made = Engine({ Store: Store, Fetch: Serve({ "raw.githubusercontent.com": BrandRoute(Text, {}) }, Calls) });
  await Made.Run();
  Assert.equal(Made.Skins.length, 1);
  Assert.equal(Calls.length, 1);
});

Test("a changed brand reuses assets whose hash did not change", async function () {
  const Next = Spec({ Title: "Sup Two" });
  const Text = Wrap(MakeManifest({ Brand: Next }));
  const Store = Memory({ Version: "26.11.1", Sha256: Sha, Bytes: new Uint8Array(Release).buffer });
  Store.Box.Brand = { Spec: Spec(), Logo: new Uint8Array(Logo).buffer, Favicon: new Uint8Array(Icon).buffer };
  const Calls = [];
  const Made = Engine({ Store: Store, Fetch: Serve({ "raw.githubusercontent.com": BrandRoute(Text, {}) }, Calls) });
  await Made.Run();
  Assert.equal(Made.Skins.length, 2);
  Assert.equal(Made.Skins[1].Spec.Title, "Sup Two");
  Assert.equal(Calls.length, 1);
  Assert.equal(Store.Box.Brand.Spec.Title, "Sup Two");
});

Test("a brand asset with a bad checksum is dropped without failing the launch", async function () {
  const Text = Wrap(MakeManifest({ Brand: Spec() }));
  const Store = Memory();
  const Made = Engine({ Store: Store, Fetch: Serve({ "raw.githubusercontent.com": BrandRoute(Text, { "Logo.svg": Buffer.from("x".repeat(Logo.length)), "Favicon.png": Icon }), "fastly.jsdelivr.net": BrandRoute(Text, { "Logo.svg": Buffer.from("x".repeat(Logo.length)), "Favicon.png": Icon }), "cdn.jsdelivr.net": BrandRoute(Text, { "Logo.svg": Buffer.from("x".repeat(Logo.length)), "Favicon.png": Icon }) }, []) });
  const Result = await Made.Run();
  Assert.equal(Result.Origin, "Network");
  Assert.equal(Made.Skins[0].Logo, null);
  Assert.deepEqual(Buffer.from(Made.Skins[0].Favicon), Icon);
  Assert.equal(Store.Box.Brand, null);
});

Test("a release without a brand clears the saved one", async function () {
  const Text = Wrap(MakeManifest());
  const Store = Memory({ Version: "26.11.1", Sha256: Sha, Bytes: new Uint8Array(Release).buffer });
  Store.Box.Brand = { Spec: Spec(), Logo: new Uint8Array(Logo).buffer, Favicon: new Uint8Array(Icon).buffer };
  const Made = Engine({ Store: Store, Fetch: Serve({ "raw.githubusercontent.com": BrandRoute(Text, {}) }, []) });
  await Made.Run();
  Assert.equal(Made.Skins[1], null);
  Assert.equal(Store.Box.Brand, null);
});

Test("a tampered saved brand asset is dropped", async function () {
  const Store = Memory({ Version: "26.11.1", Sha256: Sha, Bytes: new Uint8Array(Release).buffer });
  Store.Box.Brand = { Spec: Spec(), Logo: new Uint8Array(Buffer.from("x".repeat(Logo.length))).buffer, Favicon: new Uint8Array(Icon).buffer };
  const Made = Engine({ Store: Store, Fetch: Serve({}, []) });
  await Made.Run();
  Assert.equal(Made.Skins[0].Logo, null);
  Assert.deepEqual(Buffer.from(Made.Skins[0].Favicon), Icon);
});

Test("brand validation rejects unsafe or malformed fields", function () {
  const Bad = [
    Spec({ Cover: { Mode: "Fancy" } }),
    Spec({ Cover: { Accent: "red; background:url(x)" } }),
    Spec({ Cover: { Left: "x".repeat(121) } }),
    Spec({ Title: "x".repeat(81) }),
    Spec({ Keep: "yes" }),
    Spec({ Logo: { File: "../Logo.svg", Size: 1, Sha256: Sha } }),
    Spec({ Logo: { File: "Logo.html", Size: 1, Sha256: Sha } }),
    Spec({ Logo: { File: "Logo.svg", Size: Backend.Cap + 1, Sha256: Sha } }),
    Spec({ Favicon: { File: "Favicon.png", Size: 1, Sha256: "nope" } })
  ];
  for (const Item of Bad) Assert.throws(function () { Backend.Audit(Item); }, function (Failure) { return Failure.Code === "Format"; });
  Backend.Audit(Spec());
  Backend.Audit(undefined);
  Backend.Audit({ Cover: { Mode: "Skip" } });
  Assert.equal(Backend.Kind("Logo.SVG"), "image/svg+xml");
  Assert.equal(Backend.Kind("Logo.exe"), null);
});

Test("Publish hashes Brand.json assets into the signed manifest", async function () {
  const Base = Fs.mkdtempSync(Path.join(Os.tmpdir(), "Sup"));
  const Folder = Path.join(Base, "Platform", "Releases", "26", "11", "2");
  Fs.mkdirSync(Folder, { recursive: true });
  Fs.writeFileSync(Path.join(Folder, "Sup.html"), Release);
  Fs.writeFileSync(Path.join(Folder, "Logo.svg"), Logo);
  Fs.writeFileSync(Path.join(Folder, "Favicon.png"), Icon);
  Fs.writeFileSync(Path.join(Folder, "Brand.json"), JSON.stringify({ Title: "Sup Beta", Cover: { Mode: "Skip" }, Logo: "Logo.svg", Favicon: "Favicon.png" }));
  const Text = JSON.stringify(Publish.Envelope(Base, Pair.privateKey, "2026-11-29T00:00:00.000Z"));
  const Parsed = JSON.parse(JSON.parse(Text).Manifest);
  Assert.equal(Parsed.Brand.Logo.Sha256, Hash(Logo));
  Assert.equal(Parsed.Brand.Cover.Mode, "Skip");
  const Made = Engine({ Fetch: Serve({ "raw.githubusercontent.com": function (Url, Init) {
    if (Url.includes("Latest.json")) return Manifests(Text)();
    const Name = new URL(Url).pathname.split("/").pop();
    if (Name === "Logo.svg") return Promise.resolve(new Response(Logo));
    if (Name === "Favicon.png") return Promise.resolve(new Response(Icon));
    return Bodies(Release)(Url, Init);
  } }, []) });
  const Result = await Made.Run();
  Assert.equal(Result.Version, "26.11.2");
  Assert.equal(Made.Skins[0].Spec.Cover.Mode, "Skip");
  Fs.writeFileSync(Path.join(Folder, "Brand.json"), JSON.stringify({ Cover: { Mode: "Nope" } }));
  Assert.throws(function () { Publish.Envelope(Base, Pair.privateKey, "x"); });
  Fs.rmSync(Base, { recursive: true });
});

Test("with a saved copy, one failed round goes offline instead of retrying", async function () {
  const Store = Memory({ Version: "26.11.1", Sha256: Sha, Bytes: new Uint8Array(Release).buffer });
  const Calls = [];
  const Result = await Engine({ Store: Store, Fetch: Serve({}, Calls) }).Run();
  Assert.equal(Result.Origin, "Offline");
  Assert.equal(Calls.length, BaseConfig.Source.Hosts.length);
  const Fresh = [];
  await Assert.rejects(Engine({ Fetch: Serve({}, Fresh) }).Run());
  Assert.equal(Fresh.length, BaseConfig.Source.Hosts.length * BaseConfig.Net.Rounds);
});

Test("a failed new release falls back to the verified saved copy", async function () {
  const Older = Buffer.from("older release");
  const Store = Memory({ Version: "26.11.1", Sha256: Hash(Older), Bytes: new Uint8Array(Older).buffer });
  const Text = Wrap(MakeManifest({ Version: "26.11.2" }));
  const Bad = Buffer.from(Release);
  Bad[10] ^= 0xff;
  const Route = function (Url) { return Url.includes("Latest.json") ? Manifests(Text)() : Bodies(Bad)(Url, {}); };
  const Result = await Engine({ Store: Store, Fetch: Serve({ "raw.githubusercontent.com": Route }, []) }).Run();
  Assert.equal(Result.Origin, "Fallback");
  Assert.equal(Result.Version, "26.11.1");
  Assert.deepEqual(Buffer.from(Result.Bytes), Older);
  Assert.equal(Store.Box.Value.Version, "26.11.1");
  const Dropped = Engine({ Store: Store, Fetch: Serve({ "raw.githubusercontent.com": function (Url) { return Url.includes("Latest.json") ? Manifests(Text)() : Promise.reject(new Error("reset")); } }, []) });
  Assert.equal((await Dropped.Run()).Origin, "Fallback");
});

Test("progress reports the installed version until an update lands, flagged as updating", async function () {
  const Older = Buffer.from("older release");
  const Store = Memory({ Version: "26.11.0", Sha256: Hash(Older), Bytes: new Uint8Array(Older).buffer });
  const Text = Wrap(MakeManifest());
  const Route = function (Url, Init) { return Url.includes("Latest.json") ? Manifests(Text)() : Bodies(Release)(Url, Init || {}); };
  const Made = Engine({ Store: Store, Fetch: Serve({ "raw.githubusercontent.com": Route }, []) });
  await Made.Run();
  const Busy = Made.Reports.filter(function (Event) { return Event.Updating; });
  Assert.ok(Busy.length > 3);
  Assert.ok(Busy.every(function (Event) { return Event.Version === "26.11.0"; }));
  const Last = Made.Reports[Made.Reports.length - 1];
  Assert.equal(Last.Updating, false);
  Assert.equal(Last.Version, "26.11.1");
  Assert.equal(Made.Reports[0].Updating, false);
});

Test("a start from cache is never flagged as updating", async function () {
  const Store = Memory({ Version: "26.11.1", Sha256: Sha, Bytes: new Uint8Array(Release).buffer });
  const Made = Engine({ Store: Store, Fetch: Serve({ "raw.githubusercontent.com": Manifests(Wrap(MakeManifest())) }, []) });
  await Made.Run();
  Assert.ok(Made.Reports.every(function (Event) { return Event.Updating === false && (Event.Version === "" || Event.Version === "26.11.1"); }));
  Assert.equal(Made.Reports[Made.Reports.length - 1].Version, "26.11.1");
});

Test("a failed update stops being flagged and shows the saved version", async function () {
  const Older = Buffer.from("older release");
  const Store = Memory({ Version: "26.11.0", Sha256: Hash(Older), Bytes: new Uint8Array(Older).buffer });
  const Bad = Buffer.from(Release);
  Bad[10] ^= 0xff;
  const Text = Wrap(MakeManifest());
  const Route = function (Url) { return Url.includes("Latest.json") ? Manifests(Text)() : Bodies(Bad)(Url, {}); };
  const Made = Engine({ Store: Store, Fetch: Serve({ "raw.githubusercontent.com": Route }, []) });
  const Result = await Made.Run();
  Assert.equal(Result.Origin, "Fallback");
  const Last = Made.Reports[Made.Reports.length - 1];
  Assert.equal(Last.Updating, false);
  Assert.equal(Last.Version, "26.11.0");
});

Test("the brand note line is validated", function () {
  Backend.Audit({ Cover: { Note: "Powered by Chalant." } });
  Assert.throws(function () { Backend.Audit({ Cover: { Note: "x".repeat(121) } }); }, function (Failure) { return Failure.Code === "Format"; });
  Assert.throws(function () { Backend.Audit({ Cover: { Note: 5 } }); }, function (Failure) { return Failure.Code === "Format"; });
});

Test("remote cover timings are validated", function () {
  Backend.Audit({ Cover: { Blank: 0, Appear: 600, Dim: 10000, Hold: 0, Linger: 1800, Tail: 10000, Dissolve: 700, Floor: 3000 } });
  const Bad = [{ Hold: -1 }, { Linger: 1.5 }, { Floor: -1 }, { Floor: 10001 }, { Tail: 10001 }, { Dissolve: "700" }, { Hold: null }, { Blank: -5 }, { Appear: 10001 }, { Dim: 0.5 }, { Blank: "500" }];
  for (const Cover of Bad) {
    Assert.throws(function () { Backend.Audit({ Cover: Cover }); }, function (Failure) { return Failure.Code === "Format"; });
  }
});

Test("Publish carries remote cover settings into the signed manifest", function () {
  const Base = Fs.mkdtempSync(Path.join(Os.tmpdir(), "Sup"));
  const Folder = Path.join(Base, "Platform", "Releases", "26", "12", "1");
  Fs.mkdirSync(Folder, { recursive: true });
  Fs.writeFileSync(Path.join(Folder, "Sup.html"), Release);
  Fs.writeFileSync(Path.join(Folder, "Brand.json"), JSON.stringify({ Cover: { Mode: "Skip", Dissolve: 0 } }));
  const Parsed = JSON.parse(JSON.parse(JSON.stringify(Publish.Envelope(Base, Pair.privateKey, "x"))).Manifest);
  Assert.deepEqual(Parsed.Brand.Cover, { Mode: "Skip", Dissolve: 0 });
  Fs.writeFileSync(Path.join(Folder, "Brand.json"), JSON.stringify({ Cover: { Hold: 99999 } }));
  Assert.throws(function () { Publish.Envelope(Base, Pair.privateKey, "x"); });
  Fs.rmSync(Base, { recursive: true });
});

const Gone = function (Status) {
  return function () { return Promise.resolve(new Response("no", { status: Status })); };
};

const Everywhere = function (Route) {
  return { "raw.githubusercontent.com": Route, "fastly.jsdelivr.net": Route, "cdn.jsdelivr.net": Route };
};

const Verdict = async function (Fetcher) {
  try {
    await Engine({ Fetch: Fetcher }).Run();
  } catch (Failure) {
    return Failure;
  }
  throw new Error("expected a failure");
};

Test("a first start explains why it found nothing: missing, blocked, forged, malformed, silent", async function () {
  const Missing = await Verdict(Serve(Everywhere(Gone(404)), []));
  Assert.equal(Missing.Code, "Offline");
  Assert.equal(Missing.Why, "Missing");
  Assert.equal(Missing.Causes.length, BaseConfig.Source.Hosts.length * BaseConfig.Net.Rounds);
  Assert.ok(Missing.Causes.every(function (Item) { return Item.Code === "Status" && Item.Status === 404; }));

  const Limited = await Verdict(Serve(Everywhere(Gone(429)), []));
  Assert.equal(Limited.Why, "Blocked");

  const Mixed = await Verdict(Serve({ "raw.githubusercontent.com": Gone(403), "fastly.jsdelivr.net": Gone(404), "cdn.jsdelivr.net": Gone(404) }, []));
  Assert.equal(Mixed.Why, "Blocked");

  const Other = Crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
  const Forged = await Verdict(Serve(Everywhere(Manifests(Wrap(MakeManifest(), Other.privateKey))), []));
  Assert.equal(Forged.Why, "Signature");

  const Foreign = await Verdict(Serve(Everywhere(Manifests(Wrap(MakeManifest({ Product: "Other" })))), []));
  Assert.equal(Foreign.Why, "Format");

  const Silent = await Verdict(Serve({}, []));
  Assert.equal(Silent.Why, "Silent");
  Assert.ok(Silent.Causes.every(function (Item) { return Item.Code === "Network"; }));

  const Broken = await Verdict(Serve(Everywhere(Gone(500)), []));
  Assert.equal(Broken.Why, "Silent");
});

Test("a forged manifest among honest 404s is still reported as a signature failure", async function () {
  const Other = Crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
  const Failure = await Verdict(Serve({ "raw.githubusercontent.com": Manifests(Wrap(MakeManifest(), Other.privateKey)), "fastly.jsdelivr.net": Gone(404), "cdn.jsdelivr.net": Gone(404) }, []));
  Assert.equal(Failure.Why, "Signature");
});

Test("classification of causes", function () {
  Assert.equal(Backend.Classify([]), "Silent");
  Assert.equal(Backend.Classify([{ Code: "Timeout" }, { Code: "Network" }]), "Silent");
  Assert.equal(Backend.Classify([{ Code: "Status", Status: 404 }, { Code: "Status", Status: 404 }]), "Missing");
  Assert.equal(Backend.Classify([{ Code: "Status", Status: 404 }, { Code: "Timeout" }]), "Silent");
  Assert.equal(Backend.Classify([{ Code: "Status", Status: 429 }]), "Blocked");
  Assert.equal(Backend.Classify([{ Code: "Status", Status: 404 }, { Code: "Format" }]), "Format");
  Assert.equal(Backend.Classify([{ Code: "Signature" }, { Code: "Format" }]), "Signature");
});

Test("a corrupt saved copy with no manifest carries the reason too", async function () {
  const Store = Memory({ Version: "26.11.1", Sha256: Sha, Bytes: new Uint8Array(Buffer.from("rotten")).buffer });
  let Caught = null;
  try {
    await Engine({ Store: Store, Fetch: Serve(Everywhere(Gone(404)), []) }).Run();
  } catch (Failure) {
    Caught = Failure;
  }
  Assert.equal(Caught.Code, "Corrupt");
  Assert.equal(Caught.Why, "Missing");
});

const Clip = Buffer.from("not really a video but it has bytes ".repeat(40));
const Opening = function (Changes) {
  return Spec({ Intro: Object.assign({ Play: "Update", Video: { File: "Intro.mp4", Size: Clip.length, Sha256: Hash(Clip) } }, Changes || {}) });
};

Test("the intro flag and video are validated, with a larger cap for the video", function () {
  Backend.Audit(Opening());
  Backend.Audit(Spec({ Intro: {} }));
  const Big = { File: "Intro.webm", Size: Backend.Cap + 1, Sha256: Sha };
  Backend.Audit(Spec({ Intro: { Video: Big } }));
  Assert.ok(Backend.Reel > Backend.Cap);
  const Bad = [
    Spec({ Intro: { Play: "Update" } }),
    Spec({ Intro: { Play: "Always" } }),
    Spec({ Intro: { Play: true } }),
    Spec({ Intro: "yes" }),
    Spec({ Intro: null }),
    Spec({ Intro: { Video: { File: "Intro.exe", Size: 5, Sha256: Sha } } }),
    Spec({ Intro: { Video: { File: "../Intro.mp4", Size: 5, Sha256: Sha } } }),
    Spec({ Intro: { Video: { File: "Intro.mp4", Size: Backend.Reel + 1, Sha256: Sha } } }),
    Spec({ Intro: { Video: { File: "Intro.mp4", Size: 5, Sha256: "nope" } } }),
    Spec({ Logo: { File: "Logo.svg", Size: Backend.Cap + 1, Sha256: Sha } })
  ];
  for (const Item of Bad) Assert.throws(function () { Backend.Audit(Item); }, function (Failure) { return Failure.Code === "Format"; });
});

Test("a release with an intro video is fetched, verified, applied and saved with its version", async function () {
  const Text = Wrap(MakeManifest({ Version: "26.12.2", Brand: Opening() }));
  const Store = Memory();
  const Made = Engine({ Store: Store, Fetch: Serve({ "raw.githubusercontent.com": BrandRoute(Text, { "Logo.svg": Logo, "Favicon.png": Icon, "Intro.mp4": Clip }) }, []) });
  await Made.Run();
  Assert.equal(Made.Skins.length, 1);
  Assert.deepEqual(Buffer.from(Made.Skins[0].Video), Clip);
  Assert.equal(Made.Skins[0].Version, "26.12.2");
  Assert.equal(Made.Saves[0], false);
  Assert.equal(Store.Box.Brand.Version, "26.12.2");
  Assert.deepEqual(Buffer.from(Store.Box.Brand.Video), Clip);
});

Test("a saved brand is restored with its video and version, flagged as saved, before the network", async function () {
  const Store = Memory({ Version: "26.12.1", Sha256: Sha, Bytes: new Uint8Array(Release).buffer });
  Store.Box.Brand = { Spec: Opening(), Version: "26.12.1", Logo: new Uint8Array(Logo).buffer, Favicon: new Uint8Array(Icon).buffer, Video: new Uint8Array(Clip).buffer };
  const Made = Engine({ Store: Store, Fetch: Serve({}, []) });
  await Made.Run();
  Assert.equal(Made.Skins.length, 1);
  Assert.equal(Made.Saves[0], true);
  Assert.equal(Made.Skins[0].Version, "26.12.1");
  Assert.deepEqual(Buffer.from(Made.Skins[0].Video), Clip);
});

Test("a damaged saved video is dropped, never played", async function () {
  const Store = Memory({ Version: "26.12.1", Sha256: Sha, Bytes: new Uint8Array(Release).buffer });
  Store.Box.Brand = { Spec: Opening(), Version: "26.12.1", Logo: new Uint8Array(Logo).buffer, Favicon: new Uint8Array(Icon).buffer, Video: new Uint8Array(Buffer.from("tampered")).buffer };
  const Made = Engine({ Store: Store, Fetch: Serve({}, []) });
  await Made.Run();
  Assert.equal(Made.Skins[0].Video, null);
});

Test("a new version with the same brand updates the saved version without refetching the video", async function () {
  const Text = Wrap(MakeManifest({ Version: "26.12.2", Brand: Opening() }));
  const Store = Memory({ Version: "26.12.1", Sha256: Sha, Bytes: new Uint8Array(Release).buffer });
  Store.Box.Brand = { Spec: Opening(), Version: "26.12.1", Logo: new Uint8Array(Logo).buffer, Favicon: new Uint8Array(Icon).buffer, Video: new Uint8Array(Clip).buffer };
  const Calls = [];
  const Made = Engine({ Store: Store, Fetch: Serve({ "raw.githubusercontent.com": BrandRoute(Text, {}) }, Calls) });
  await Made.Run();
  Assert.equal(Made.Skins.length, 1);
  Assert.equal(Store.Box.Brand.Version, "26.12.2");
  Assert.ok(!Calls.some(function (Call) { return Call.Url.includes("Intro.mp4"); }));
});

Test("a video with a bad checksum is dropped without failing the launch or saving the brand", async function () {
  const Text = Wrap(MakeManifest({ Brand: Opening() }));
  const Store = Memory();
  const Wrong = Buffer.from("x".repeat(Clip.length));
  const Files = { "Logo.svg": Logo, "Favicon.png": Icon, "Intro.mp4": Wrong };
  const Route = BrandRoute(Text, Files);
  const Made = Engine({ Store: Store, Fetch: Serve({ "raw.githubusercontent.com": Route, "fastly.jsdelivr.net": Route, "cdn.jsdelivr.net": Route }, []) });
  const Result = await Made.Run();
  Assert.equal(Result.Origin, "Network");
  Assert.equal(Made.Skins[0].Video, null);
  Assert.equal(Store.Box.Brand, null);
});

Test("Publish hashes the intro video from Brand.json into the signed manifest", async function () {
  const Base = Fs.mkdtempSync(Path.join(Os.tmpdir(), "Sup"));
  const Folder = Path.join(Base, "Platform", "Releases", "26", "12", "2");
  Fs.mkdirSync(Folder, { recursive: true });
  Fs.writeFileSync(Path.join(Folder, "Sup.html"), Release);
  Fs.writeFileSync(Path.join(Folder, "Intro.mp4"), Clip);
  Fs.writeFileSync(Path.join(Folder, "Brand.json"), JSON.stringify({ Intro: { Play: "Update", Video: "Intro.mp4" } }));
  const Parsed = JSON.parse(JSON.parse(JSON.stringify(Publish.Envelope(Base, Pair.privateKey, "x"))).Manifest);
  Assert.equal(Parsed.Brand.Intro.Play, "Update");
  Assert.equal(Parsed.Brand.Intro.Video.Sha256, Hash(Clip));
  Assert.equal(Parsed.Brand.Intro.Video.Size, Clip.length);
  Fs.writeFileSync(Path.join(Folder, "Brand.json"), JSON.stringify({ Intro: { Play: "Always" } }));
  Assert.throws(function () { Publish.Envelope(Base, Pair.privateKey, "x"); });
  Fs.rmSync(Base, { recursive: true });
});

const Packed = function (Bytes, Changes) {
  return function () {
    return { Envelope: Wrap(MakeManifest(Changes)), Bytes: new Uint8Array(Bytes || Release) };
  };
};

Test("the shipped build is verified, saved, and opened with no network", async function () {
  const Store = Memory();
  const Made = Engine({ Store: Store, Baseline: Packed(), Fetch: Serve({}, []) });
  const Local = await Made.Local();
  Assert.equal(Local.Origin, "Baseline");
  Assert.equal(Local.Version, "26.11.1");
  Assert.deepEqual(Buffer.from(Local.Bytes), Release);
  Assert.equal(Store.Box.Value.Sha256, Sha);
  const Again = await Engine({ Store: Store, Baseline: Packed(), Fetch: Serve({}, []) }).Local();
  Assert.equal(Again.Origin, "Local");
});

Test("a shipped build that does not match its signed manifest is never opened", async function () {
  const Bad = Buffer.from(Release);
  Bad[5] ^= 0xff;
  const Store = Memory();
  await Assert.rejects(Engine({ Store: Store, Baseline: Packed(Bad), Fetch: Serve({}, []) }).Local(), function (Failure) { return Failure.Code === "Offline"; });
  Assert.equal(Store.Box.Value, null);
  const Other = Crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
  const Forged = function () { return { Envelope: Wrap(MakeManifest(), Other.privateKey), Bytes: new Uint8Array(Release) }; };
  await Assert.rejects(Engine({ Store: Memory(), Baseline: Forged, Fetch: Serve({}, []) }).Local(), function (Failure) { return Failure.Code === "Offline"; });
  await Assert.rejects(Engine({ Store: Memory(), Fetch: Serve({}, []) }).Local(), function (Failure) { return Failure.Code === "Offline"; });
});

Test("a damaged saved copy is replaced by the shipped build", async function () {
  const Store = Memory({ Version: "26.11.1", Sha256: Sha, Bytes: new Uint8Array(Buffer.from("rotten")).buffer });
  const Local = await Engine({ Store: Store, Baseline: Packed(), Fetch: Serve({}, []) }).Local();
  Assert.equal(Local.Origin, "Baseline");
  Assert.deepEqual(Buffer.from(Local.Bytes), Release);
});

Test("with the shipped build, a fresh install that is offline opens it instead of failing", async function () {
  const Made = Engine({ Store: Memory(), Baseline: Packed(), Fetch: Serve({}, []) });
  const Result = await Made.Run();
  Assert.equal(Result.Origin, "Offline");
  Assert.equal(Result.Version, "26.11.1");
});

Test("when the release is the shipped build, nothing is downloaded and it is a quick start", async function () {
  const Text = Wrap(MakeManifest());
  const Calls = [];
  const Made = Engine({ Store: Memory(), Baseline: Packed(), Fetch: Serve({ "raw.githubusercontent.com": Manifests(Text) }, Calls) });
  const Result = await Made.Run();
  Assert.equal(Result.Origin, "Cache");
  Assert.equal(Calls.length, 1);
  Assert.ok(Made.Reports.every(function (Event) { return Event.Updating === false; }));
});

Test("when a newer release exists, the shipped build is the installed version and the update is real", async function () {
  const Newer = Buffer.from("a newer release of the app ".repeat(50));
  const NewerSha = Crypto.createHash("sha256").update(Newer).digest("hex");
  const Text = Wrap(MakeManifest({ Version: "26.12.2", Size: Newer.length, Sha256: NewerSha }));
  const Route = function (Url, Init) { return Url.includes("Latest.json") ? Manifests(Text)() : Bodies(Newer)(Url, Init || {}); };
  const Made = Engine({ Store: Memory(), Baseline: Packed(), Fetch: Serve({ "raw.githubusercontent.com": Route }, []) });
  const Result = await Made.Run();
  Assert.equal(Result.Origin, "Network");
  Assert.equal(Result.Version, "26.12.2");
  const Busy = Made.Reports.filter(function (Event) { return Event.Updating; });
  Assert.ok(Busy.length > 0);
  Assert.ok(Busy.every(function (Event) { return Event.Version === "26.11.1"; }));
});


Test("a saved copy older than the shipped build is replaced by it, online or offline", async function () {
  const Old = Buffer.from("an older saved release ".repeat(40));
  const OldSha = Crypto.createHash("sha256").update(Old).digest("hex");
  const Older = function () { return { Version: "26.10.1", Sha256: OldSha, Bytes: new Uint8Array(Old).buffer }; };
  const Store = Memory(Older());
  const Local = await Engine({ Store: Store, Baseline: Packed(), Fetch: Serve({}, []) }).Local();
  Assert.equal(Local.Version, "26.11.1");
  Assert.equal(Store.Box.Value.Version, "26.11.1");
  const Offline = await Engine({ Store: Memory(Older()), Baseline: Packed(), Fetch: Serve({}, []) }).Run();
  Assert.equal(Offline.Version, "26.11.1");
  const Text = Wrap(MakeManifest());
  const Online = await Engine({ Store: Memory(Older()), Baseline: Packed(), Fetch: Serve({ "raw.githubusercontent.com": Manifests(Text) }, []) }).Run();
  Assert.equal(Online.Origin, "Cache");
  Assert.equal(Online.Version, "26.11.1");
  const Newer = Packed(null, { Version: "26.9.1" });
  const Kept = await Engine({ Store: Memory(Older()), Baseline: Newer, Fetch: Serve({}, []) }).Local();
  Assert.equal(Kept.Version, "26.10.1");
});

Test("a list of public keys: a manifest signed by any of them opens, one signed by a key not on the list does not", async function () {
  const Second = Crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
  const Stranger = Crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
  const Jwk = function (Key) { const Made = Key.export({ format: "jwk" }); return { kty: Made.kty, crv: Made.crv, x: Made.x, y: Made.y }; };
  const Listed = Settings({ Source: Object.assign({}, BaseConfig.Source, { Key: [Jwk(Second.publicKey), Jwk(Pair.publicKey)] }) });
  for (const Signer of [Pair.privateKey, Second.privateKey]) {
    const Text = Wrap(MakeManifest(), Signer);
    const Made = Engine({ Config: Listed, Fetch: Serve({ "raw.githubusercontent.com": function (Url, Init) { return Url.includes("Latest.json") ? Manifests(Text)() : Bodies(Release)(Url, Init); } }, []) });
    Assert.equal((await Made.Run()).Version, "26.11.1");
  }
  const Forged = Wrap(MakeManifest(), Stranger.privateKey);
  const Made = Engine({ Config: Listed, Fetch: Serve({ "raw.githubusercontent.com": Manifests(Forged), "fastly.jsdelivr.net": Manifests(Forged), "cdn.jsdelivr.net": Manifests(Forged) }, []) });
  await Assert.rejects(Made.Run());
});

Test("the shipped keys: the new key signs from here on and the old key is still accepted, in the Launcher and the app alike", function () {
  const Setup = require("../Zero/Setup.js");
  Assert.ok(Array.isArray(BaseConfig.Source.Key));
  Assert.equal(BaseConfig.Source.Key.length, 2);
  Assert.deepEqual(Setup.Source.Key, BaseConfig.Source.Key);
  Assert.equal(BaseConfig.Source.Key[1].x, "-wXAlFnnuXF_YKKXKi1WGt8pxtJNj1Art3GmD7JgW0E");
});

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
const Release = Buffer.from("<!DOCTYPE html><title>Zero</title>".repeat(400));
const Sha = Crypto.createHash("sha256").update(Release).digest("hex");

const MakeManifest = function (Changes) {
  return Object.assign({ Product: "Zero", Version: "26.11.1", Path: "Platform/Releases/26/11/1/Zero.html", Size: Release.length, Sha256: Sha, Issued: "2026-11-29T00:00:00.000Z" }, Changes || {});
};

const Wrap = function (Manifest, Key) {
  const Text = JSON.stringify(Manifest);
  return JSON.stringify({ Manifest: Text, Signature: Publish.Sign(Text, Key || Pair.privateKey) });
};

const Settings = function (Changes) {
  return Object.assign({}, BaseConfig, { PublicKey: { kty: Public.kty, crv: Public.crv, x: Public.x, y: Public.y }, Backoff: 0, StallTimeout: 200, ConnectTimeout: 200, ManifestTimeout: 200 }, Changes || {});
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
  const Box = { Value: Initial || null };
  return {
    Box: Box,
    Get: async function () { return Box.Value; },
    Put: async function (Value) { Box.Value = Value; }
  };
};

const Engine = function (Options) {
  const Reports = [];
  const Lines = [];
  const Made = Backend.Create({
    Config: Options.Config || Settings(),
    Fetch: Options.Fetch,
    Subtle: Crypto.webcrypto.subtle,
    Store: Options.Store || Memory(),
    Sleep: async function () {},
    Now: function () { return 1; },
    Log: function () { Lines.push(Array.from(arguments).join(" ")); },
    Report: function (Event) { Reports.push(Event); }
  });
  return { Run: Made.Run, Reports: Reports, Lines: Lines };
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
    [Wrap(MakeManifest({ Size: Settings().MaxSize + 1 })), "Unreachable"],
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
  Assert.equal(Backend.CompareVersions("26.11.10", "26.11.9"), 1);
  Assert.equal(Backend.CompareVersions("26.12.1", "26.11.30"), 1);
  Assert.equal(Backend.CompareVersions("27.01.1", "26.12.9"), 1);
  Assert.equal(Backend.CompareVersions("26.11.1", "26.11.1"), 0);
  Assert.equal(Backend.ParseVersion("v1"), null);
});

Test("Publish picks the newest release and signs a manifest the backend accepts", async function () {
  const Base = Fs.mkdtempSync(Path.join(Os.tmpdir(), "Zero"));
  for (const Version of ["26/11/1", "26/11/2", "26/11/10", "26/12/1"]) {
    Fs.mkdirSync(Path.join(Base, "Platform", "Releases", Version), { recursive: true });
    Fs.writeFileSync(Path.join(Base, "Platform", "Releases", Version, "Zero.html"), "Release " + Version);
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

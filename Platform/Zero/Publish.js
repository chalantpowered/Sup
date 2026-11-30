const Crypto = require("node:crypto");
const Fs = require("node:fs");
const Os = require("node:os");
const Path = require("node:path");
const Config = require("./Config.js");

const Root = Path.resolve(__dirname, "..", "..");
const KeyPath = process.env.ZEROKEY || Path.join(Os.homedir(), ".zero", "Signing.json");

const Keygen = function (Target) {
  if (Fs.existsSync(Target)) throw new Error("A signing key already exists at " + Target);
  const Pair = Crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
  Fs.mkdirSync(Path.dirname(Target), { recursive: true, mode: 0o700 });
  Fs.writeFileSync(Target, JSON.stringify(Pair.privateKey.export({ format: "jwk" })), { mode: 0o600 });
  const Public = Pair.publicKey.export({ format: "jwk" });
  return { kty: Public.kty, crv: Public.crv, x: Public.x, y: Public.y };
};

const Newest = function (Base) {
  const Folder = Path.join(Base, "Platform", "Releases");
  const Numbers = function (Directory) {
    return Fs.readdirSync(Directory).filter(function (Name) { return /^\d+$/.test(Name); }).map(Number).sort(function (A, B) { return B - A; });
  };
  for (const Year of Numbers(Folder)) {
    for (const Month of Numbers(Path.join(Folder, String(Year)))) {
      for (const Version of Numbers(Path.join(Folder, String(Year), String(Month).padStart(2, "0")))) {
        const Relative = ["Platform", "Releases", String(Year), String(Month).padStart(2, "0"), String(Version), Config.Product + ".html"].join("/");
        if (Fs.existsSync(Path.join(Base, Relative))) {
          return { Relative: Relative, Version: String(Year).padStart(2, "0") + "." + String(Month).padStart(2, "0") + "." + Version };
        }
      }
    }
  }
  throw new Error("No release found under " + Folder);
};

const Sign = function (Text, Private) {
  return Crypto.sign("sha256", Buffer.from(Text), { key: Private, dsaEncoding: "ieee-p1363" }).toString("base64");
};

const Envelope = function (Base, Private, Issued) {
  const Release = Newest(Base);
  const Bytes = Fs.readFileSync(Path.join(Base, Release.Relative));
  const Manifest = JSON.stringify({
    Product: Config.Product,
    Version: Release.Version,
    Path: Release.Relative,
    Size: Bytes.length,
    Sha256: Crypto.createHash("sha256").update(Bytes).digest("hex"),
    Issued: Issued
  });
  return { Manifest: Manifest, Signature: Sign(Manifest, Private) };
};

const Publish = function (Base, Target) {
  const Private = Crypto.createPrivateKey({ key: JSON.parse(Fs.readFileSync(Target, "utf8")), format: "jwk" });
  const Result = Envelope(Base, Private, new Date().toISOString());
  Fs.writeFileSync(Path.join(Base, Config.Manifest), JSON.stringify(Result, null, 2) + "\n");
  return JSON.parse(Result.Manifest);
};

if (require.main === module) {
  const Command = process.argv[2] || "Sign";
  if (Command === "Keygen") {
    const Public = Keygen(KeyPath);
    console.log("Signing key written to " + KeyPath);
    console.log("Put this in Config.js as PublicKey:");
    console.log(JSON.stringify(Public));
  } else if (Command === "Sign") {
    const Manifest = Publish(Root, KeyPath);
    console.log("Signed " + Manifest.Version + " (" + Manifest.Size + " bytes) into " + Config.Manifest);
  } else {
    console.error("Usage: node Publish.js [Keygen|Sign]");
    process.exit(1);
  }
}

module.exports = { Keygen: Keygen, Newest: Newest, Sign: Sign, Envelope: Envelope, Publish: Publish };

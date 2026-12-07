const Crypto = require("node:crypto");
const Fs = require("node:fs");
const Os = require("node:os");
const Path = require("node:path");
const Config = require("./Config.js");
const Backend = require("./Backend.js");

const Root = Path.resolve(__dirname, "..", "..");
const Secret = process.env.ZEROKEY || Path.join(Os.homedir(), ".zero", "Signing.json");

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

const Sha = function (Bytes) {
  return Crypto.createHash("sha256").update(Bytes).digest("hex");
};

const Asset = function (Folder, File) {
  const Bytes = Fs.readFileSync(Path.join(Folder, File));
  return { File: File, Size: Bytes.length, Sha256: Sha(Bytes) };
};

const Brand = function (Folder) {
  const Source = Path.join(Folder, "Brand.json");
  if (!Fs.existsSync(Source)) return undefined;
  const Plan = JSON.parse(Fs.readFileSync(Source, "utf8"));
  const Spec = {};
  if (Plan.Title !== undefined) Spec.Title = Plan.Title;
  if (Plan.Keep !== undefined) Spec.Keep = Plan.Keep;
  if (Plan.Cover !== undefined) Spec.Cover = Plan.Cover;
  if (Plan.Logo !== undefined) Spec.Logo = Asset(Folder, Plan.Logo);
  if (Plan.Favicon !== undefined) Spec.Favicon = Asset(Folder, Plan.Favicon);
  if (Plan.Intro !== undefined) {
    const Opening = {};
    if (Plan.Intro.Play !== undefined) Opening.Play = Plan.Intro.Play;
    if (Plan.Intro.Video !== undefined) Opening.Video = Asset(Folder, Plan.Intro.Video);
    Spec.Intro = Opening;
  }
  Backend.Audit(Spec);
  return Spec;
};

const Envelope = function (Base, Private, Issued) {
  const Release = Newest(Base);
  const Bytes = Fs.readFileSync(Path.join(Base, Release.Relative));
  const Manifest = JSON.stringify({
    Product: Config.Product,
    Version: Release.Version,
    Path: Release.Relative,
    Size: Bytes.length,
    Sha256: Sha(Bytes),
    Brand: Brand(Path.dirname(Path.join(Base, Release.Relative))),
    Issued: Issued
  });
  return { Manifest: Manifest, Signature: Sign(Manifest, Private) };
};

const Publish = function (Base, Target) {
  const Private = Crypto.createPrivateKey({ key: JSON.parse(Fs.readFileSync(Target, "utf8")), format: "jwk" });
  const Result = Envelope(Base, Private, new Date().toISOString());
  const Text = JSON.stringify(Result, null, 2) + "\n";
  const Manifest = JSON.parse(Result.Manifest);
  Fs.writeFileSync(Path.join(Base, Config.Source.Manifest), Text);
  Fs.writeFileSync(Path.join(Base, Path.dirname(Manifest.Path), "Signed.json"), Text);
  return Manifest;
};

const Choose = function (Base, Private, Name, Issued) {
  const Projects = JSON.parse(Fs.readFileSync(Path.join(__dirname, "Projects.json"), "utf8"));
  if (!Projects[Name]) throw new Error("Unknown project " + Name + ". Known: " + Object.keys(Projects).join(", "));
  const Target = Path.join(Base, "Project.json");
  let Serial = 1;
  if (Fs.existsSync(Target)) Serial = JSON.parse(JSON.parse(Fs.readFileSync(Target, "utf8")).Manifest).Serial + 1;
  const Manifest = JSON.stringify({ Product: Config.Product, Name: Name, Serial: Serial, Firebase: Projects[Name].Firebase, Issued: Issued });
  Fs.writeFileSync(Target, JSON.stringify({ Manifest: Manifest, Signature: Sign(Manifest, Private) }, null, 2) + "\n");
  return JSON.parse(Manifest);
};

if (require.main === module) {
  const Command = process.argv[2] || "Sign";
  if (Command === "Keygen") {
    const Public = Keygen(Secret);
    console.log("Signing key written to " + Secret);
    console.log("Put this in Config.js as PublicKey:");
    console.log(JSON.stringify(Public));
  } else if (Command === "Sign") {
    const Manifest = Publish(Root, Secret);
    console.log("Signed " + Manifest.Version + " (" + Manifest.Size + " bytes) into " + Config.Source.Manifest);
  } else if (Command === "Check") {
    const Found = Newest(Root);
    const Latest = Path.join(Root, Config.Source.Manifest);
    const Signed = Fs.existsSync(Latest) ? JSON.parse(JSON.parse(Fs.readFileSync(Latest, "utf8")).Manifest) : null;
    const Sha = Crypto.createHash("sha256").update(Fs.readFileSync(Path.join(Root, Found.Relative))).digest("hex");
    const Current = Boolean(Signed && Signed.Version === Found.Version && Signed.Sha256 === Sha);
    console.log(Current ? "Current " + Found.Version : "Stale " + Found.Version);
    process.exit(Current ? 0 : 3);
  } else if (Command === "Project") {
    const Private = Crypto.createPrivateKey({ key: JSON.parse(Fs.readFileSync(Secret, "utf8")), format: "jwk" });
    const Made = Choose(Root, Private, process.argv[3], new Date().toISOString());
    console.log("Signed Project.json: " + Made.Name + " (" + Made.Firebase.projectId + "), serial " + Made.Serial);
  } else {
    console.error("Usage: node Publish.js [Keygen|Sign|Check|Project <Name>]");
    process.exit(1);
  }
}

module.exports = { Choose: Choose, Keygen: Keygen, Newest: Newest, Sign: Sign, Envelope: Envelope, Publish: Publish, Brand: Brand };

const Crypto = require("node:crypto");
const Fs = require("node:fs");
const Path = require("node:path");

const Baseline = function (Folder, Root) {
  const Shipped = /Shipped: "([^"]+)"/.exec(Fs.readFileSync(Path.join(Folder, "Config.js"), "utf8"))[1];
  const Parts = /^(\d{2})\.(\d{2})\.(\d+)$/.exec(Shipped);
  if (!Parts) throw new Error("Shipped is not a version: " + Shipped);
  const Release = Path.join(Root, "Platform", "Releases", Parts[1], Parts[2], String(Number(Parts[3])));
  const Signed = Path.join(Release, "Signed.json");
  if (!Fs.existsSync(Signed)) throw new Error("No Signed.json for " + Shipped + ". Run Publish.js Sign for that release first.");
  const Envelope = JSON.parse(Fs.readFileSync(Signed, "utf8"));
  const Manifest = JSON.parse(Envelope.Manifest);
  if (Manifest.Version !== Shipped) throw new Error("Signed.json is for " + Manifest.Version + " but Shipped is " + Shipped);
  const Bytes = Fs.readFileSync(Path.join(Root, Manifest.Path));
  if (Bytes.length !== Manifest.Size || Crypto.createHash("sha256").update(Bytes).digest("hex") !== Manifest.Sha256) {
    throw new Error("The release file does not match its signed manifest. Run Publish.js Sign again.");
  }
  const Json = JSON.stringify({ Envelope: JSON.stringify(Envelope), Bytes: Bytes.toString("base64") }).replace(/</g, "\\u003c");
  return '<script type="application/json" id="Baseline">' + Json + "</script>\n";
};

const Bundle = function (Source, Output, Changes, Root, Edit, Packed) {
  const Folder = Path.dirname(Source);
  const Page = Edit ? Edit(Fs.readFileSync(Source, "utf8")) : Fs.readFileSync(Source, "utf8");
  const Built = Page.replace(/<script src="([A-Za-z]+\.js)"><\/script>/g, function (Whole, Name) {
    let Code = Fs.readFileSync(Path.join(Folder, Name), "utf8");
    for (const [From, To] of Changes || []) Code = Code.split(From).join(To);
    if (Code.indexOf("</script") !== -1) throw new Error(Name + " contains a closing script tag");
    return "<script>\n" + Code + "</script>";
  });
  const Kinds = { png: "image/png", svg: "image/svg+xml" };
  const Inlined = Built.replace(/(url\(|src="|href=")([A-Za-z]+)\.(png|svg)(\)|")/g, function (Match, Open, Name, Kind, Close) {
    return Open + "data:" + Kinds[Kind] + ";base64," + Fs.readFileSync(Path.join(Folder, Name + "." + Kind)).toString("base64") + Close;
  });
  const Cut = Inlined.indexOf("<script>");
  const Shelf = Packed || (Root ? Baseline(Folder, Root) : "");
  const Whole = Shelf ? Inlined.slice(0, Cut) + Shelf + Inlined.slice(Cut) : Inlined;
  Fs.mkdirSync(Path.dirname(Output), { recursive: true });
  Fs.writeFileSync(Output, Whole);
  return Whole.length;
};

const Release = function (Version, Root) {
  const Parts = /^(\d{2})\.(\d{2})\.(\d+)$/.exec(Version || "");
  if (!Parts) throw new Error("Usage: node Platform/Zero/Bundle.js App YY.MM.N");
  const Folder = Path.join(__dirname);
  const Setup = Fs.readFileSync(Path.join(Folder, "Setup.js"), "utf8");
  if (!Setup.includes('Version: "' + Version + '"')) throw new Error("Setup.js Version is not " + Version);
  const Output = Path.join(Root, "Platform", "Releases", Parts[1], Parts[2], String(Number(Parts[3])), "Sup.html");
  return [Output, Bundle(Path.join(Folder, "Shell.html"), Output)];
};

const Detach = function (Page) {
  const Cut = Page.replace(/,\n  Pick: function \(Given\) \{[\s\S]*?\n  \}\n\}\);/, "\n});");
  if (Cut === Page) throw new Error("Shell.html has no Pick to remove");
  return Cut;
};

const Beta = function (Root, Secret) {
  const Folder = __dirname;
  const Shipped = /Shipped: "([^"]+)"/.exec(Fs.readFileSync(Path.join(Folder, "Config.js"), "utf8"))[1];
  const Staging = Path.join(Root, "Platform", "Dist", "BetaApp.html");
  const Offline = [[/Hosts: \[[\s\S]*?\n    \],/, "Hosts: [],"]];
  Bundle(Path.join(Folder, "Shell.html"), Staging, Offline, null, Detach);
  const Bytes = Fs.readFileSync(Staging);
  Fs.unlinkSync(Staging);
  if (/githubusercontent|jsdelivr|Remote\.Pick/.test(Bytes.toString("utf8"))) throw new Error("The beta app still reaches for Git");
  const Sha256 = Crypto.createHash("sha256").update(Bytes).digest("hex");
  const Manifest = JSON.stringify({ Product: "Sup", Version: Shipped, Path: "Beta", Size: Bytes.length, Sha256: Sha256, Issued: new Date().toISOString() });
  const Private = Crypto.createPrivateKey({ key: JSON.parse(Fs.readFileSync(Secret, "utf8")), format: "jwk" });
  const Signature = Crypto.sign("sha256", Buffer.from(Manifest), { key: Private, dsaEncoding: "ieee-p1363" }).toString("base64");
  const Json = JSON.stringify({ Envelope: JSON.stringify({ Manifest: Manifest, Signature: Signature }), Bytes: Bytes.toString("base64") }).replace(/</g, "\\u003c");
  const Shelf = '<script type="application/json" id="Baseline">' + Json + "</script>\n";
  const Changes = [
    Offline[0],
    ['Database: "SupLauncher"', 'Database: "SupBeta' + Sha256.slice(0, 12) + '"']
  ];
  const Output = Path.join(Root, "Platform", "Dist", "Beta.html");
  const Size = Bundle(Path.join(Folder, "Launcher.html"), Output, Changes, null, null, Shelf);
  const Made = Fs.readFileSync(Output, "utf8");
  if (/githubusercontent|jsdelivr|Remote\.Pick/.test(Made)) throw new Error("Beta still reaches for Git");
  return [Output, Size, Shipped];
};

const Site = function (Root) {
  const Output = Path.join(Root, "Platform", "Dist", "Site", "index.html");
  Fs.mkdirSync(Path.dirname(Output), { recursive: true });
  return [Output, Bundle(Path.join(__dirname, "Shell.html"), Output)];
};

if (require.main === module) {
  const Root = Path.resolve(__dirname, "..", "..");
  if (process.argv[2] === "Beta") {
    const Made = Beta(Root, process.env.ZEROKEY || Path.join(require("node:os").homedir(), ".zero", "Signing.json"));
    console.log(Path.relative(Root, Made[0]) + " " + Made[1] + " bytes, Sup " + Made[2] + " inside, offline, no Git");
  } else if (process.argv[2] === "Site") {
    const Made = Site(Root);
    console.log(Path.relative(Root, Made[0]) + " " + Made[1] + " bytes");
  } else if (process.argv[2] === "App") {
    const Made = Release(process.argv[3], Root);
    console.log(Path.relative(Root, Made[0]) + " " + Made[1] + " bytes");
  } else {
    const Size = Bundle(Path.join(__dirname, "Launcher.html"), Path.join(Root, "Platform", "Dist", "Launcher.html"), [], Root);
    console.log("Platform/Dist/Launcher.html " + Size + " bytes, with the shipped build embedded");
  }
}

Bundle.Beta = Beta;
Bundle.Detach = Detach;
Bundle.Site = Site;
module.exports = Bundle;

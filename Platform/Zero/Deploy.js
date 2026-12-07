const Fs = require("node:fs");
const Path = require("node:path");

const Read = function (Name) { return Fs.readFileSync(Path.join(__dirname, Name), "utf8"); };

const Indexes = async function (Token, Project) {
  const Wanted = JSON.parse(Read("Indexes.json")).indexes || [];
  for (const Index of Wanted) {
    const Url = "https://firestore.googleapis.com/v1/projects/" + Project + "/databases/(default)/collectionGroups/" + Index.collectionGroup + "/indexes";
    const Answer = await fetch(Url, {
      method: "POST",
      headers: { Authorization: "Bearer " + Token, "Content-Type": "application/json" },
      body: JSON.stringify({ queryScope: Index.queryScope || "COLLECTION", fields: Index.fields })
    });
    const Body = await Answer.text();
    const Name = Index.collectionGroup + " (" + Index.fields.map(function (Field) { return Field.fieldPath; }).join(", ") + ")";
    if (Answer.ok) console.log("Index " + Name + " created");
    else if (Answer.status === 409) console.log("Index " + Name + " already there");
    else if (Answer.status === 403) console.log("Index " + Name + " skipped: this key cannot create indexes. Add it in the Firebase console (Firestore, Indexes) if it is missing.");
    else throw new Error("Index " + Name + ": " + Answer.status + " " + Body);
  }
};

const Run = async function (Project) {
  if (!Project) throw new Error("Usage: node Platform/Zero/Deploy.js <project>");
  const Admin = require("firebase-admin");
  const Key = JSON.parse(Fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS, "utf8"));
  const Url = "https://" + Project + "-default-rtdb.firebaseio.com";
  const App = Admin.initializeApp({ credential: Admin.credential.cert(Key), projectId: Project, databaseURL: Url });
  const Rules = await Admin.securityRules(App).releaseFirestoreRulesetFromSource(Read("Firestore.rules"));
  console.log("Firestore rules released: " + Rules.name);
  await Admin.database(App).setRules(Read("Live.json"));
  console.log("Realtime Database rules set on " + Url);
  const Token = await App.options.credential.getAccessToken();
  await Indexes(Token.access_token, Project);
  await App.delete();
};

if (require.main === module) {
  Run(process.argv[2]).catch(function (Problem) {
    console.error(Problem && Problem.message ? Problem.message : Problem);
    process.exit(1);
  });
}

module.exports = { Run: Run };

const Test = require("node:test");
const Assert = require("node:assert/strict");
const Fs = require("node:fs");
const Path = require("node:path");
const Model = require("../Zero/Model.js");

const Rules = Fs.readFileSync(Path.join(__dirname, "..", "Zero", "Firestore.rules"), "utf8");

Test("the rate table in the rules is the one in Model.js", function () {
  const Found = Rules.match(/function Rates\(\) \{\s*return \{([^}]*)\};/);
  Assert.ok(Found, "Rates() in Firestore.rules");
  const Table = {};
  Found[1].split("],").forEach(function (Part) {
    const Pair = Part.match(/'([A-Za-z]+)': \[(\d+), (\d+), (\d+)/);
    if (Pair) Table[Pair[1]] = [Number(Pair[2]), Number(Pair[3]), Number(Pair[4])];
  });
  Assert.deepEqual(Table, Model.Rates);
});

Test("every kind is used by the rules and every gap, minute cap and day cap is sane", function () {
  Object.keys(Model.Rates).forEach(function (Kind) {
    const Limit = Model.Rates[Kind];
    Assert.ok(Rules.includes("Paced('" + Kind + "'") || (Kind === "Hall" || Kind === "Send") && Rules.includes("'Hall' : 'Send'"), Kind);
    Assert.ok(Limit[0] >= 0 && Limit[0] <= 60000, Kind);
    Assert.ok(Limit[1] >= 1 && Limit[2] >= Limit[1], Kind);
  });
});

Test("no write rule outside the exempt list skips pacing", function () {
  const Exempt = ["/Admins/", "/Banned/", "/Terms/", "/Joined/", "/Handles/", "/Rates/", "/Body/"];
  const Lines = Rules.split("\n");
  let Block = "";
  const Loose = [];
  Lines.forEach(function (Line, Index) {
    const Match = Line.match(/match (\/[^ ]+)/);
    if (Match) Block = Match[1];
    const Allow = Line.match(/allow ([a-z, ]+): if (.*)/);
    if (!Allow || !/create|update/.test(Allow[1])) return;
    if (/: if false;/.test(Line)) return;
    if (Exempt.some(function (Part) { return Block.includes(Part.replace(/\//g, "")); })) return;
    let Text = "";
    for (let At = Index; At < Lines.length; At++) {
      Text += Lines[At];
      if (/;\s*$/.test(Lines[At])) break;
    }
    if (!/Paced\(/.test(Text)) Loose.push(Block + " " + Allow[1]);
  });
  Assert.deepEqual(Loose, []);
});

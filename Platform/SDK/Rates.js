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
  const Exempt = ["/Admins/", "/Banned/", "/Joined/", "/Handles/", "/Rates/", "/Body/"];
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

Test("every list rule caps the query size, so nobody can pull a whole collection in one read", function () {
  const Loose = Rules.split("\n").filter(function (Line) {
    return /allow (read|list)/.test(Line) && !/: if false;/.test(Line) && !/Capped\(\d+\)/.test(Line);
  });
  Assert.deepEqual(Loose, []);
});

Test("the exempt writes are tied to a paced write in the same commit or capped by their own shape", function () {
  const Block = function (Name) {
    const Start = Rules.indexOf("match /" + Name + "/");
    return Rules.slice(Start, Rules.indexOf("\n      }\n", Start));
  };
  Assert.ok(/!exists\(Door\(\)\)/.test(Block("Body")), "a Sup or week picture is written only with its Sup or photo");
  Assert.ok(/!exists\(Door\(\)\)/.test(Block("Moments")) && /getAfter\(Door\(\)\)/.test(Block("Moments")), "a week picture is written only with its photo");
  Assert.ok(/!exists\(.*Members/.test(Block("Joined")) && /existsAfter\(.*Members/.test(Block("Joined")), "a joined mark is written only with its membership");
  Assert.ok(/getAfter\(.*Users/.test(Block("Handles")), "a handle is written only with the profile that names it");
  Assert.ok(/Paced\('Profile'/.test(Block("Terms")), "agreeing to the terms is paced");
});

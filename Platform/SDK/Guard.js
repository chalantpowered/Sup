const Test = require("node:test");
const Assert = require("node:assert/strict");
const Fs = require("node:fs");
const Path = require("node:path");
const Guard = require("../Zero/Guard.js");

const Word = function (Text) {
  return Buffer.from(Text, "base64").toString();
};

const Slur = Word("bmlnZ2Vy");
const Short = Word("ZmFn");

const Kind = function (Text, Where) {
  return Guard.Check(Text, Where).Kind;
};

Test("evasions still read as the word: spacing, leet, repeats, homoglyphs, zero width, accents, flags and fullwidth", function () {
  const Tries = [
    Slur,
    Slur.toUpperCase(),
    Slur.split("").join(" "),
    Slur.split("").join("."),
    Slur.split("").join("_"),
    "n1gg3r",
    "n!gg@r".replace("@", "e"),
    "niiiiggggerrr",
    Slur.replace("i", "і"),
    Slur.replace("e", "е"),
    Slur.slice(0, 2) + "​" + Slur.slice(2),
    Slur.slice(0, 2) + "⁠️" + Slur.slice(2),
    "nìggér",
    "ｎｉｇｇｅｒ",
    "🇳🇮🇬🇬🇪🇷",
    "ⓝⓘⓖⓖⓔⓡ",
    "𝐧𝐢𝐠𝐠𝐞𝐫",
    Short.split("").join(" "),
    "f4g"
  ];
  for (const Each of Tries) Assert.equal(Kind(Each), "Slur", JSON.stringify(Each));
});

Test("ordinary words that hide a bad one are left alone", function () {
  for (const Each of ["Scunthorpe is in England", "the cockpit and the peacock", "class assessment", "analysis of grapes", "the river Niger", "Hancock", "push it real good", "I want to diet", "shiitake soup", "raccoon in a cocoon", "pass the glass", "the flag is red", "Essex and Sussex", "cumulative score", "a therapist", "suicide squad was a movie", "he is 14 today", "hello"]) {
    Assert.equal(Guard.Check(Each, "Public").Ok, true, Each);
  }
});

Test("sex, minors and self harm are blocked everywhere, and self harm points to help", function () {
  Assert.equal(Kind("send nudes"), "Sexual");
  Assert.equal(Kind("s3nd n00dz"), "Sexual");
  Assert.equal(Kind("she is 14 and sexy"), "Minor");
  Assert.equal(Kind("l0li"), "Minor");
  for (const Each of ["kys", "k y s", "kill your self", "killl yourrr selfff", "I want to die", "i wanna die", "im suicidal", "gonna unalive"]) Assert.equal(Kind(Each), "Harm", Each);
  Assert.ok(/988/.test(Guard.Check("kms").Note));
  for (const Where of ["Private", "Public", "Name"]) Assert.equal(Guard.Check("send nudes", Where).Ok, false);
});

Test("cursing: fine in a DM or GC, too much is not, never in public or in a name", function () {
  Assert.equal(Guard.Check("this traffic is shit", "Private").Ok, true);
  Assert.equal(Guard.Check("FUUUCK yeah", "Private").Ok, true);
  Assert.equal(Guard.Check("fuck fuck shit fuck", "Private").Ok, false);
  Assert.equal(Guard.Check("this traffic is shit", "Public").Ok, false);
  Assert.equal(Guard.Check("damn it", "Public").Ok, true);
  Assert.equal(Guard.Check("damn crew", "Name").Ok, false);
});

Test("the rules carry the same list as the client, as one regex with no backslashes or quotes", function () {
  const Rule = Guard.Rule();
  Assert.ok(!/[\\']/.test(Rule));
  const Rules = Fs.readFileSync(Path.join(__dirname, "../Zero/Firestore.rules"), "utf8");
  Assert.ok(Rules.includes("return !Text.lower().matches('" + Rule + "');"), "run Guard.Rule() into Firestore.rules");
  const Pattern = new RegExp("^" + Rule.replace("(?s)", "") + "$", "s");
  for (const Each of [Slur, "n1gg3r", "ni gger", Slur.replace("i", "і"), "kys", "kill your self", Word("ZmFnZ290")]) Assert.ok(Pattern.test(Each.toLowerCase()), Each);
  for (const Each of ["hello", "class", "the flag", "Scunthorpe", "skys the limit"]) Assert.ok(!Pattern.test(Each.toLowerCase()), Each);
});

Test("pictures: the real type comes from the bytes, and a print matches near copies only", async function () {
  Assert.equal(Guard.Sniff(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])), "image/jpeg");
  Assert.equal(Guard.Sniff(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0, 0, 0, 0, 0])), "image/png");
  Assert.equal(Guard.Sniff(new TextEncoder().encode("<svg onload=alert(1)>")), null);
  const Gray = Array.from({ length: 72 }, function (Each, Index) { return (Index * 37) % 255; });
  const Print = Guard.Print(Gray);
  Assert.match(Print, /^[0-9a-f]{16}$/);
  const Brighter = Gray.map(function (Value) { return Value * 0.9 + 10; });
  Assert.equal(Guard.Distance(Print, Guard.Print(Brighter)), 0);
  Assert.ok(Guard.Distance(Print, Guard.Print(Gray.slice().reverse())) > 10);
  const Bytes = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6, 7, 8]);
  Assert.equal((await Guard.Images.Vet(Bytes, [Print], Brighter)).Ok, false);
  Assert.equal((await Guard.Images.Vet(Bytes, [], Gray)).Ok, true);
  Guard.Images.Classify = async function () { return { Block: true }; };
  Assert.equal((await Guard.Images.Vet(Bytes, [], Gray)).Ok, false);
  Guard.Images.Classify = null;
});

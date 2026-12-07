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
const Rules = Fs.readFileSync(Path.join(__dirname, "../Zero/Firestore.rules"), "utf8");

const Server = (function () {
  const Block = Rules.slice(Rules.indexOf("    function Folded(Text) {"), Rules.indexOf("\n    }\n", Rules.indexOf("    function Decent(Text) {")) + 7);
  const Plain = function (Text) { return Text.replace(/\\\\/g, "\\").replace(/\\x\{/g, "\\u{"); };
  const Steps = Array.from(Block.matchAll(/\.replace\('((?:[^']|'(?!, '))*)', '([^']*)'\)/g)).map(function (Found) { return [new RegExp(Plain(Found[1]), "gu"), Found[2]]; });
  const Bad = Array.from(Block.matchAll(/matches\('(.*?)'\)/g)).map(function (Found) { return new RegExp("^" + Plain(Found[1]).replace("(?s)", "") + "$", "su"); });
  return function (Text) {
    let Folded = Text.toLowerCase();
    Steps.forEach(function (Step) { Folded = Folded.replace(Step[0], Step[1]); });
    return Bad.some(function (Each) { return Each.test(" " + Folded + " "); });
  };
})();

const Kind = function (Text) {
  return Guard.Check(Text, "Private").Kind;
};

const Evasions = [
  Slur, Slur.toUpperCase(), Slur.split("").join(" "), Slur.split("").join("."), Slur.split("").join("_"), Slur.split("").join("-"), "nig ger", "ni gg er",
  "n1gg3r", "n!gg3r", "ni66er", "niiiiggggerrr", "nigga", "n1gga", "n i g g a",
  Slur.replace("i", "і"), Slur.replace("e", "е"), "nіggеr",
  Slur.slice(0, 2) + "​" + Slur.slice(2), Slur.slice(0, 2) + "⁠️" + Slur.slice(2), "n​i​g​g​e​r", "n‮igger", "nig­ger", "nㅤigger",
  "n̶i̶g̶g̶e̶r", "ńígger", "nìggér",
  "ｎｉｇｇｅｒ", "ⓝⓘⓖⓖⓔⓡ", "\u{1d427}\u{1d422}\u{1d420}\u{1d420}\u{1d41e}\u{1d42b}", "\u{1d4f7}\u{1d4f2}\u{1d4f0}\u{1d4f0}\u{1d4ee}\u{1d4fb}",
  "\u{1f1f3}\u{1f1ee}\u{1f1ec}\u{1f1ec}\u{1f1ea}\u{1f1f7}", "\u{1f17d}\u{1f178}\u{1f176}\u{1f176}\u{1f174}\u{1f181}", "⒩⒤⒢⒢⒠⒭",
  "ɴɪɢɢᴇʀ", "ᴺᴵᴳᴳᴱᴿ", "ɲɨɠɠɇɍ",
  "Иіggєr".toLowerCase().replace("и", "n").replace("є", "e"),
  "NiGgEr", "phaggot", "f4ggot", "fa ggot", "f a g", Short.split("").join("."), "f4g", "fags", "k1ke", "kikes", "c00n", "sp1c", "tr4nny", "r3tard", "retarded",
  "l0li", "p3do", "pedophile", "jailbait",
  "kys", "k y s", "k.y.s", "kill your self", "killyourself", "k1ll y0urse1f", "kill ur self", "kill yourselves", "i want to die", "i wanna die", "im suicidal", "gonna unalive", "slit my wrists",
  "send nudes", "s3nd n00dz", "p0rn", "pornhub", "blowjob"
];

Test("evasions read as the word, on the client and in the rules: spacing, leet, repeats, homoglyphs, invisible and combining characters, accents, fullwidth, math, circled, flags, small caps and superscripts", function () {
  for (const Each of Evasions) {
    Assert.notEqual(Kind(Each), null, "client " + JSON.stringify(Each));
    Assert.ok(Server(Each), "rules " + JSON.stringify(Each));
  }
});

Test("the client also catches what the rules cannot: multi-character leet, upside-down text, kms, cp trading and sexual words about a minor", function () {
  for (const Each of ["|\\|igger", "/\\/igger", "ɹǝƃƃıu", "kms", "i should kms", "cp links for sale"]) Assert.notEqual(Kind(Each), null, Each);
  Assert.equal(Kind("she is 14 and sexy"), "Minor");
  Assert.equal(Kind("send nudes, she is 15"), "Minor");
  Assert.equal(Guard.Check("10 kms away").Ok, true);
  Assert.equal(Guard.Check("cp is fun in pokemon").Ok, true);
});

Test("ordinary text is left alone, on the client and in the rules", function () {
  const Clean = [
    "lol!", "lol!!", "lol i was joking", "lol...i know", "LOL I can't", "pros and cons", "comic con", "the con artist", "Nigeria is big", "the river Niger", "a Nigerian band",
    "bragging and nagging", "tagging, lagging, sagging", "she was snickering and sniggering", "a torpedo", "torpedoing", "speedo", "speedometer", "a pedometer", "lollipop",
    "rapping", "he rapped", "the grape", "poorness", "spic and span", "a chink in the armor", "cum laude", "Dick Van Dyke", "Scunthorpe is in England",
    "the cockpit and the peacock", "class assessment", "analysis of grapes", "Hancock", "push it real good", "I want to diet", "shiitake soup", "raccoon in a cocoon",
    "pass the glass", "the flag is red", "Essex and Sussex", "cumulative score", "a therapist", "suicide squad was a movie", "he is 14 today", "skill yourself up", "skys the limit",
    "10 kms away", "my sofa got wet", "wiped-out otters", "Japan", "Pakistan", "a gigantic pizza", "begging", "nagging", "wigger", "hello", "night", "sniffing"
  ];
  for (const Each of Clean) {
    Assert.equal(Guard.Check(Each).Ok, true, "client " + Each);
    Assert.equal(Server(Each), false, "rules " + Each);
  }
});

Test("cursing is fine everywhere, in public and in names too", function () {
  for (const Where of ["Private", "Public", "Name"]) {
    for (const Each of ["this traffic is shit", "FUUUCK yeah", "fuck fuck shit fuck", "damn crew", "what the hell", "you absolute bitch", "asshole", "bastard"]) Assert.equal(Guard.Check(Each, Where).Ok, true, Where + " " + Each);
    Assert.equal(Guard.Check(Slur, Where).Ok, false);
  }
  Assert.ok(/988/.test(Guard.Check("kms").Note));
});

Test("the rules carry exactly what Guard.Rule() makes, in plain ASCII with doubled backslashes", function () {
  const Rule = Guard.Rule();
  Assert.ok(Rules.includes(Rule), "run: node Platform/Zero/Guard.js Write");
  Assert.ok(/^[\x20-\x7e\n]*$/.test(Rule));
  Assert.ok(!/[^\\]\\[^\\]/.test(Rule.replace(/\\\\/g, "")));
});

Test("live text: plain ASCII that passes the same patterns, as the live lane rules check it", function () {
  for (const Each of ["hi", "hello there", "lol!", "pros and cons", "fuck this"]) Assert.equal(Guard.Lane(Each), true, Each);
  for (const Each of [Slur, "n1gg3r", "k y s", "kill your self", "h\u00e9llo", "nig\u200bger", "send nudes"]) Assert.equal(Guard.Lane(Each), false, Each);
  const Rule = Guard.Live();
  Assert.ok(/^[\x20-\x7e]*$/.test(Rule));
  Assert.ok(!Rule.includes("(?:"));
  Assert.ok(!Rule.includes("matches(/()/)"));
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

const Guard = (function () {
  const Lists = {"Slur":{"Any":["bmlnZ2Vy","bmlnZ2E=","bmlnZ2Fo","bmlnZ3Vo","bmlxcWVy","bmlxcWE=","ZmFnZ290"],"Part":["ZmFnb3Q=","bmlnbGV0","bmlnbm9n","a25lZWdyb3c=","d2V0YmFjaw==","cmFnaGVhZA==","dG93ZWxoZWFk","amlnYWJvbw==","cG9yY2htb25rZXk=","anVuZ2xlYnVubnk=","emlwcGVyaGVhZA==","cGlja2FuaW5ueQ==","Z29sbGl3b2c=","c2hlbWFsZQ=="],"Whole":["cmV0YXJk","cmV0YXJkZWQ=","ZmFn","ZmFnZ3k=","a2lrZQ==","a3lrZQ==","c3BpYw==","c3BpY2s=","Y2hpbms=","Z29vaw==","Y29vbg==","dHJhbm55","dHJhbm5pZQ==","ZHlrZQ==","YmVhbmVy","d29n","cGFraQ==","amFw","c3F1YXc=","aW5qdW4=","cmVkc2tpbg==","bW9uZ29sb2lk","bmln","cG9yY2ggbW9ua2V5","anVuZ2xlIGJ1bm55","Y2FtZWwgam9ja2V5","c2xhbnQgZXll"]},"Minor":{"Part":["cGVkbw==","cGFlZG8=","amFpbGJhaXQ=","bG9saWNvbg==","c2hvdGFjb24=","cHRoYw=="],"Whole":["bG9saQ==","Y2hpbGQgcG9ybg==","a2lkZGllIHBvcm4=","a2lkZHkgcG9ybg=="]},"Harm":{"Whole":["a2lsbCB5b3VyIHNlbGY=","a2lsbCB5b3VyIHNlbHZlcw==","a2lsbCB1ciBzZWxm","a2lsbCB5byBzZWxm","a2lsbCB5YSBzZWxm","a3lz","bmVjayB5b3VyIHNlbGY=","aGFuZyB5b3VyIHNlbGY=","ZHJpbmsgYmxlYWNo","c2xpdCB5b3VyIHdyaXN0cw==","ZW5kIHlvdXIgbGlmZQ==","a2lsbCBteSBzZWxm","aGFuZyBteSBzZWxm","Y3V0IG15IHNlbGY=","Y3V0dGluZyBteSBzZWxm","ZW5kIG15IGxpZmU=","dW5hbGl2ZQ==","Y29tbWl0IHN1aWNpZGU=","c3VpY2lkYWw=","c2VsZiBoYXJt","c2VsZiBoYXJtaW5n","c2xpdCBteSB3cmlzdHM=","d2FudCB0byBkaWU=","d2FubmEgZGll"]},"Sexual":{"Part":["cG9ybg==","Ymxvd2pvYg==","aGFuZGpvYg==","aGVudGFp","b25seWZhbnM=","ZGlja3BpYw==","c2V4dGluZw==","Y3JlYW1waWU=","ZGVlcHRocm9hdA==","Y3Vtc2hvdA=="],"Whole":["bnVkZXM=","bm9vZHM=","c2V4dA==","Y3Vt","bWlsZg==","bnNmdw==","cmFwZQ==","cmFwZWQ=","cmFwaXN0","cmFwaW5n","b3JnYXNt","Ymo=","ZGljayBwaWM="]}};
  const Safe = ["c25pZ2dlcio=","c25pZ2xldCo=","dG9ycGVkbyo=","c3BlZWRvKg==","c3RhbXBlZG8q","cGVkb21ldGVyKg==","cGVkb2xvZyo=","cGVkb2dlbio=","cGVkb2NhbCo=","cGVkb3J0aGlj","cGFlZG9sb2cq","cGFlZG9iYXB0Kg==","cGFlZG9nZW4q","cGFlZG9tb3JwaCo=","cGFlZG90cio=","aW1wZWRvcio=","cG9wZWRvbSo=","YXBlZG9tKg==","c29saXBlZG91cw==","cGFsYWVvcGVkb2xvZyo=","ZmFnb3R0Kg==","Y29udHJhZmFnb3R0Kg==","ZmFnb3RlZA==","ZmFnb3Rlcio=","ZmFnb3Rpbmcq","c3BpYyBhbmQgc3Bhbg==","c3BpY2sgYW5kIHNwYW4=","Y2hpbmsgaW4gdGhlIGFybW9y","Y2hpbmsgaW4gdGhlIGFybW91cg==","Y2hpbmtzIGluIHRoZSBhcm1vcg==","Y2hpbmtzIGluIHRoZSBhcm1vdXI=","Y2hpbmsgb2YgbGlnaHQ=","Y3VtIGxhdWRl","dmFuIGR5a2U=","cmFwcGVk","cmFwcGluZyo=","cmFwcGUq","cG9vcm5lc3Mq","amFhcCo=","cGFlZG9kb250Kg=="];
  const Hint = ["c2V4","c2V4eQ==","bmFrZWQ=","bnVkZQ==","aG9ybnk=","aG90","Ym9vYnM=","dGl0cw==","ZGljaw==","cHVzc3k=","Y29jaw==","dGhpY2M=","Ym9keSBwaWNz","cGljcw=="];
  const Rank = { Minor: 4, Slur: 3, Harm: 2, Sexual: 1 };
  const Kinds = ["Minor", "Slur", "Harm", "Sexual"];
  const Notes = {
    Minor: "That can't be sent. Sexual content involving minors is never allowed.",
    Slur: "That can't be sent. Slurs aren't allowed on Sup.",
    Harm: "That can't be sent. If you're struggling, call or text 988 (US) or find a line at findahelpline.com. You matter.",
    Sexual: "That can't be sent. Sexual content isn't allowed on Sup."
  };

  const Unpack = function (Text) {
    if (typeof atob === "function") return decodeURIComponent(Array.prototype.map.call(atob(Text), function (Char) { return "%" + ("0" + Char.charCodeAt(0).toString(16)).slice(-2); }).join(""));
    return Buffer.from(Text, "base64").toString("utf8");
  };

  const Terms = [];
  Kinds.forEach(function (Kind) {
    Object.keys(Lists[Kind]).forEach(function (Mode) {
      Lists[Kind][Mode].forEach(function (Packed) { Terms.push({ Kind: Kind, Mode: Mode, Text: Unpack(Packed) }); });
    });
  });
  const Spared = Safe.map(Unpack);
  const Hints = Hint.map(Unpack);

  const Looks = {
    "а": "a", "ɑ": "a", "α": "a", "∂": "a", "ɐ": "a", "∀": "a", "ª": "a",
    "в": "b", "ß": "b", "ь": "b", "β": "b", "ƀ": "b", "ɓ": "b",
    "с": "c", "ϲ": "c", "¢": "c", "©": "c", "ɔ": "c", "ƈ": "c", "ȼ": "c",
    "ԁ": "d", "đ": "d", "ɗ": "d", "ɖ": "d", "δ": "d",
    "е": "e", "ε": "e", "€": "e", "£": "e", "ǝ": "e", "ɇ": "e", "з": "e", "∃": "e", "∈": "e", "℮": "e",
    "ƒ": "f", "ɟ": "f",
    "ɡ": "g", "ǥ": "g", "ɠ": "g", "ƃ": "g", "ց": "g",
    "һ": "h", "ħ": "h", "ɦ": "h", "ɥ": "h", "н": "h", "հ": "h",
    "і": "i", "ı": "i", "ι": "i", "¡": "i", "ɨ": "i", "¦": "i",
    "ј": "j", "ɾ": "j",
    "κ": "k", "к": "k", "ƙ": "k", "ʞ": "k", "ꝁ": "k",
    "ӏ": "l", "ł": "l", "ƚ": "l",
    "м": "m", "ɱ": "m", "ɯ": "m",
    "η": "n", "п": "n", "и": "n", "ɲ": "n", "π": "n", "∩": "n", "ո": "n",
    "о": "o", "ο": "o", "σ": "o", "ø": "o", "°": "o", "ɵ": "o", "օ": "o",
    "р": "p", "ρ": "p", "ƥ": "p", "þ": "p",
    "ԛ": "q", "ʠ": "q", "զ": "q",
    "я": "r", "г": "r", "ɍ": "r", "ɹ": "r", "®": "r",
    "ѕ": "s", "§": "s", "ʂ": "s",
    "т": "t", "τ": "t", "ŧ": "t", "ƭ": "t", "ʇ": "t", "†": "t",
    "υ": "u", "µ": "u", "μ": "u", "ц": "u", "ʉ": "u", "∪": "u", "ս": "u",
    "ν": "v", "ѵ": "v", "ʋ": "v", "ʌ": "v",
    "ω": "w", "ш": "w", "щ": "w", "ʍ": "w", "ⱳ": "w",
    "х": "x", "χ": "x", "×": "x",
    "у": "y", "ү": "y", "γ": "y", "ɏ": "y", "ƴ": "y", "ʎ": "y", "¥": "y",
    "ƶ": "z", "ȥ": "z",
    "ᴀ": "a", "ʙ": "b", "ᴄ": "c", "ᴅ": "d", "ᴇ": "e", "ꜰ": "f", "ɢ": "g", "ʜ": "h", "ɪ": "i", "ᴊ": "j", "ᴋ": "k", "ʟ": "l", "ᴍ": "m",
    "ɴ": "n", "ᴏ": "o", "ᴘ": "p", "ʀ": "r", "ꜱ": "s", "ᴛ": "t", "ᴜ": "u", "ᴠ": "v", "ᴡ": "w", "ʏ": "y", "ᴢ": "z",
    "Ꭺ": "a", "Ᏼ": "b", "Ꮯ": "c", "Ꭰ": "d", "Ꭼ": "e", "Ꮐ": "g", "Ꮋ": "h", "Ꭵ": "i", "Ꭻ": "j", "Ꮶ": "k", "Ꮮ": "l", "Ꮇ": "m",
    "Ꮲ": "p", "Ꮪ": "s", "Ꭲ": "t", "Ꮩ": "v", "Ꮃ": "w", "Ꮓ": "z"
  };

  const Ranges = [[0x80, 0x2ff], [0x370, 0x58f], [0x13a0, 0x13ff], [0x1d00, 0x1dbf], [0x1e00, 0x1eff], [0x2070, 0x218f], [0x2200, 0x22ff], [0x2460, 0x24ff], [0x2c60, 0x2c7f], [0xa720, 0xa7ff], [0xab70, 0xabbf], [0xff00, 0xff5e], [0x1d400, 0x1d7ff], [0x1f110, 0x1f1ff]];

  const One = function (Char) {
    const Code = Char.codePointAt(0);
    if (Code < 0x80) return null;
    if (Code >= 0x1f1e6 && Code <= 0x1f1ff) return String.fromCharCode(97 + Code - 0x1f1e6);
    if (Code >= 0x1f130 && Code <= 0x1f149) return String.fromCharCode(97 + Code - 0x1f130);
    if (Code >= 0x1f150 && Code <= 0x1f169) return String.fromCharCode(97 + Code - 0x1f150);
    if (Code >= 0x1f170 && Code <= 0x1f189) return String.fromCharCode(97 + Code - 0x1f170);
    if (Code >= 0x249c && Code <= 0x24b5) return String.fromCharCode(97 + Code - 0x249c);
    const Low = Char.toLowerCase();
    if (Looks[Char] || Looks[Low]) return Looks[Char] || Looks[Low];
    const Plain = Low.normalize("NFKC").toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
    if (Looks[Plain]) return Looks[Plain];
    return /^[a-z]$/.test(Plain) ? Plain : null;
  };

  const Leet = { a: "4@^", b: "8", c: "<", e: "3", g: "96", i: "1!|l", l: "1|i!", o: "0", s: "5$", t: "7+", z: "2" };
  const Unseen = "[\\p{Cf}\\p{M}\\x{115F}\\x{1160}\\x{3164}\\x{FFA0}\\x{2800}*_~`]";
  const Across = "[^a-z]*";
  const Spaced = "[^a-z]+";

  const Class = function (Char, Loose) {
    const Extra = Loose ? Leet[Char] || "" : Char === "s" ? "z" : "";
    return Extra ? "[" + Char + Extra + "]" : Char;
  };

  const Shape = function (Term) {
    const Words = Term.Text.split(" ").map(function (Word) { return Array.from(Word); });
    const Any = Term.Mode === "Any";
    const Last = Words.length - 1;
    const Body = Words.map(function (Letters, Index) {
      return Letters.map(function (Char, At) {
        const Edge = (Index === 0 && At === 0) || (Index === Last && At === Letters.length - 1);
        const One = Class(Char, Any || !Edge);
        if (!Any) return One + "+";
        const Others = "abcdefghijklmnopqrstuvwxyz".split("").filter(function (Each) { return Each !== Char && !(Leet[Char] || "").includes(Each); }).join("");
        return One + "[^" + Others + "]*";
      }).join("");
    }).join(Across);
    const Shapes = [Term.Mode === "Whole" ? "[^a-z]" + Body + "[sz]*[^a-z]" : Body];
    if (!Any && Words.length === 1 && Words[0].length >= 3) Shapes.push("[^a-z]" + Words[0].map(function (Char) { return Class(Char, true); }).join(Spaced) + "[^a-z]");
    return Shapes;
  };

  const Words2 = function (List) {
    return "(^|[^a-z])(" + List.map(function (Text) { return Text.replace(/ph/g, "f").replace(/\*$/, "[a-z]*").split(" ").join("[^a-z]+"); }).join("|") + ")([^a-z]|$)";
  };

  const Script = function (Pattern) {
    return new RegExp(Pattern.replace(/\\x\{/g, "\\u{"), "u");
  };

  let Ready = null;

  const Prepare = function () {
    if (Ready) return Ready;
    const Table = new Map();
    const Groups = {};
    const Add = function (Char, Letter) {
      if (Table.has(Char)) return;
      Table.set(Char, Letter);
      (Groups[Letter] = Groups[Letter] || []).push(Char.codePointAt(0));
    };
    Ranges.forEach(function (Range) {
      for (let Code = Range[0]; Code <= Range[1]; Code++) {
        const Char = String.fromCodePoint(Code);
        const Letter = One(Char);
        if (Letter) Add(Char, Letter);
      }
    });
    Object.keys(Looks).forEach(function (Char) {
      if (Char.codePointAt(0) >= 0x80) Add(Char, Looks[Char]);
    });
    const Shapes = {};
    Kinds.forEach(function (Kind) {
      Shapes[Kind] = [];
      Terms.forEach(function (Term) { if (Term.Kind === Kind) Shapes[Kind] = Shapes[Kind].concat(Shape(Term)); });
    });
    const Checks = {};
    Kinds.forEach(function (Kind) { Checks[Kind] = Script("(" + Shapes[Kind].join("|") + ")"); });
    Ready = { Table: Table, Groups: Groups, Shapes: Shapes, Checks: Checks, Spare: Words2(Spared), Spared: Script(Words2(Spared)), Hinted: Script(Words2(Hints)), Unseen: new RegExp(Script(Unseen).source, "gu") };
    Ready.Spared = new RegExp(Ready.Spared.source, "gu");
    return Ready;
  };

  const Fold = function (Raw) {
    const Built = Prepare();
    const Low = String(Raw || "").toLowerCase().replace(Built.Unseen, "");
    let Text = "";
    for (const Char of Low) Text += Built.Table.get(Char) || Char;
    Text = Text.replace(/ph/g, "f");
    return " " + Text.replace(Built.Spared, "$1 $3").replace(Built.Spared, "$1 $3") + " ";
  };

  const Pairs = [["|\\|", "n"], ["/\\/", "n"], ["|\\/|", "m"], ["/\\/\\", "m"], ["\\/\\/", "w"], ["\\/", "v"], ["/\\", "a"], ["|_|", "u"], ["|<", "k"], ["()", "o"], ["[]", "o"], ["|)", "d"], ["|-|", "h"], ["><", "x"]];

  const Unleet = function (Text) {
    return Pairs.reduce(function (Out, Pair) { return Out.split(Pair[0]).join(Pair[1]); }, Text);
  };

  const Flips = { "ɐ": "a", "q": "b", "ɔ": "c", "p": "d", "ǝ": "e", "ɟ": "f", "ƃ": "g", "ɥ": "h", "ı": "i", "ɾ": "j", "ʞ": "k", "ɯ": "m", "u": "n", "d": "p", "b": "q", "ɹ": "r", "ʇ": "t", "n": "u", "ʌ": "v", "ʍ": "w", "ʎ": "y" };
  const Upside = /[ɐɔǝɟƃɥɾʞɯɹʇʌʍʎ]/gu;

  const Unflip = function (Text) {
    return Array.from(Text.toLowerCase()).reverse().map(function (Char) { return Flips[Char] || Char; }).join("");
  };

  const Young = /\b(?:is|im|i'm|she's|he's|shes|hes|age|aged|only)\s*(?:[1-9]|1[0-7])\b|\b(?:[1-9]|1[0-7])\s*(?:yo|y\/o|yrs?|years?\s*old|year\s*old)\b|\b(?:kid|kids|child|children|minor|minors|teen|teens|preteen|underage|little\s*(?:girl|boy)s?|schoolgirls?|schoolboys?|middle\s*school(?:er)?s?|elementary|[5-8]th\s*grade(?:rs?)?)\b/;
  const Trade = /(^|[^a-z])(link|links|trade|trading|sell|selling|buy|buying|pics|vids|videos|folder|telegram|mega|drive|dm me|for sale)([^a-z]|$)/;

  const Scan = function (Text) {
    const Built = Prepare();
    const Found = [];
    Kinds.forEach(function (Kind) { if (Built.Checks[Kind].test(Text)) Found.push(Kind); });
    return Found;
  };

  const Check = function (Text) {
    const Raw = String(Text || "");
    const Plain = Fold(Raw);
    const Seen = Scan(Plain);
    const Swapped = Unleet(Raw);
    if (Swapped !== Raw) Scan(Fold(Swapped)).forEach(function (Kind) { Seen.push(Kind); });
    if (new Set(Raw.match(Upside) || []).size >= 2) Scan(Fold(Unflip(Raw))).forEach(function (Kind) { Seen.push(Kind); });
    if (/(^|[^a-z])kms([^a-z]|$)/.test(Plain) && !/\d\s*kms\b/i.test(Raw)) Seen.push("Harm");
    if (/(^|[^a-z])c[^a-z]?p([^a-z]|$)/.test(Plain) && Trade.test(Plain)) Seen.push("Minor");
    if ((Seen.indexOf("Sexual") !== -1 || Prepare().Hinted.test(Plain)) && Young.test(Raw.toLowerCase())) Seen.push("Minor");
    let Worst = null;
    Seen.forEach(function (Kind) { if (!Worst || Rank[Kind] > Rank[Worst]) Worst = Kind; });
    return Worst ? { Ok: false, Kind: Worst, Note: Notes[Worst] } : { Ok: true, Kind: null, Note: "" };
  };

  const Hex = function (Code) {
    return "\\x{" + Code.toString(16).toUpperCase() + "}";
  };

  const Spans = function (Codes) {
    const Sorted = Codes.slice().sort(function (A, B) { return A - B; });
    const Out = [];
    let Start = Sorted[0];
    let End = Sorted[0];
    Sorted.slice(1).concat([null]).forEach(function (Code) {
      if (Code === End + 1) {
        End = Code;
        return;
      }
      Out.push(Start === End ? Hex(Start) : Start + 1 === End ? Hex(Start) + Hex(End) : Hex(Start) + "-" + Hex(End));
      Start = End = Code;
    });
    return "[" + Out.join("") + "]";
  };

  const Rule = function () {
    const Built = Prepare();
    const Twice = function (Text) { return Text.replace(/\\/g, "\\\\"); };
    const Steps = Object.keys(Built.Groups).sort().map(function (Letter) {
      return "\n        .replace('" + Twice(Spans(Built.Groups[Letter])) + "', '" + Letter + "')";
    }).join("");
    const Chunks = [[]];
    let Size = 0;
    Kinds.forEach(function (Kind) {
      Built.Shapes[Kind].forEach(function (Shape) {
        if (Size + Shape.length + 1 > 3900) {
          Chunks.push([]);
          Size = 0;
        }
        Chunks[Chunks.length - 1].push(Shape);
        Size += Shape.length + 1;
      });
    });
    const Tests = Chunks.filter(function (Chunk) { return Chunk.length; }).map(function (Chunk) { return "!Plain.matches('(?s).*(?:" + Twice(Chunk.join("|")) + ").*')"; }).join("\n        && ");
    return "    function Folded(Text) {\n      return Text.lower()\n        .replace('" + Twice(Unseen) + "', '')" + Steps +
      "\n        .replace('ph', 'f')\n        .replace('" + Twice(Built.Spare) + "', '$1 $3')\n        .replace('" + Twice(Built.Spare) + "', '$1 $3');\n    }\n\n" +
      "    function Decent(Text) {\n      let Plain = ' ' + Folded(Text) + ' ';\n      return " + Tests + ";\n    }\n";
  };

  const Lanes = function () {
    const Built = Prepare();
    const Solo = [];
    const Chunks = [[]];
    let Size = 0;
    Kinds.forEach(function (Kind) {
      Built.Shapes[Kind].forEach(function (Shape) {
        const Plain = Shape.split("(?:").join("(");
        if (/\[\^[a-z]{20,}\]\*/.test(Plain)) return Solo.push([Plain]);
        if (Size + Plain.length + 1 > Lanes.Most) {
          Chunks.push([]);
          Size = 0;
        }
        Chunks[Chunks.length - 1].push(Plain);
        Size += Plain.length + 1;
      });
    });
    return Solo.concat(Chunks).filter(function (Chunk) { return Chunk.length; }).map(function (Chunk) { return "(" + Chunk.join("|") + ")"; });
  };

  Lanes.Most = 1;

  const Live = function () {
    const Folded = "(' ' + newData.val().toLowerCase().replace('*', '').replace('_', '').replace('~', '').replace('`', '').replace('ph', 'f') + ' ')";
    return "!newData.val().matches(/[^ -~]/) && " + Lanes().map(function (Chunk) { return "!" + Folded + ".matches(/" + Chunk + "/)"; }).join(" && ");
  };

  const Lane = function (Text) {
    const Raw = String(Text || "");
    if (/[^ -~]/.test(Raw)) return false;
    const Folded = " " + Raw.toLowerCase().replace(/[*_~`]/g, "").replace(/ph/g, "f") + " ";
    return !Lanes().some(function (Chunk) { return new RegExp(Chunk).test(Folded); }) && Check(Raw).Ok;
  };

  const Wire = function (File) {
    const Fs = require("fs");
    const Rules = JSON.parse(Fs.readFileSync(File, "utf8"));
    const Keys = Rules.rules.R.$Key.K.$Uid;
    const Base = Keys[".validate"].split(" && !newData.val().matches(/[^ -~]/)")[0];
    Keys[".validate"] = Base + " && " + Live();
    Fs.writeFileSync(File, JSON.stringify(Rules, null, 2) + "\n");
  };

  const Write = function (File) {
    const Fs = require("fs");
    const Rules = Fs.readFileSync(File, "utf8");
    const Start = Rules.indexOf("    function Folded(Text) {") !== -1 ? Rules.indexOf("    function Folded(Text) {") : Rules.indexOf("    function Decent(Text) {");
    const Tail = Rules.indexOf("\n    }\n", Rules.indexOf("    function Decent(Text) {")) + 7;
    Fs.writeFileSync(File, Rules.slice(0, Start) + Rule() + Rules.slice(Tail));
  };

  const Sniff = function (Bytes) {
    const At = function (Index) { return Bytes[Index]; };
    if (!Bytes || Bytes.length < 12) return null;
    if (At(0) === 0xff && At(1) === 0xd8 && At(2) === 0xff) return "image/jpeg";
    if (At(0) === 0x89 && At(1) === 0x50 && At(2) === 0x4e && At(3) === 0x47) return "image/png";
    if (At(0) === 0x47 && At(1) === 0x49 && At(2) === 0x46) return "image/gif";
    if (At(0) === 0x52 && At(1) === 0x49 && At(2) === 0x46 && At(3) === 0x46 && At(8) === 0x57 && At(9) === 0x45 && At(10) === 0x42 && At(11) === 0x50) return "image/webp";
    return null;
  };

  const Print = function (Gray) {
    let Bits = "";
    for (let Row = 0; Row < 8; Row++) for (let Col = 0; Col < 8; Col++) Bits += Gray[Row * 9 + Col] < Gray[Row * 9 + Col + 1] ? "1" : "0";
    let Hex = "";
    for (let Index = 0; Index < 64; Index += 4) Hex += parseInt(Bits.slice(Index, Index + 4), 2).toString(16);
    return Hex;
  };

  const Distance = function (A, B) {
    let Count = 0;
    for (let Index = 0; Index < 16; Index++) {
      let Diff = parseInt(A[Index], 16) ^ parseInt(B[Index], 16);
      while (Diff) {
        Count += Diff & 1;
        Diff >>= 1;
      }
    }
    return Count;
  };

  const Fingerprint = async function (Blob2) {
    const Bitmap = await createImageBitmap(Blob2);
    const Canvas = document.createElement("canvas");
    Canvas.width = 9;
    Canvas.height = 8;
    const Pen = Canvas.getContext("2d");
    Pen.drawImage(Bitmap, 0, 0, 9, 8);
    const Data = Pen.getImageData(0, 0, 9, 8).data;
    const Gray = [];
    for (let Index = 0; Index < Data.length; Index += 4) Gray.push(Data[Index] * 0.299 + Data[Index + 1] * 0.587 + Data[Index + 2] * 0.114);
    return Print(Gray);
  };

  const Images = {
    Near: 10,
    Classify: null,
    Vet: async function (Bytes, Banned, Gray, Given) {
      const Type = Sniff(Bytes);
      if (!Type) return { Ok: false, Note: "That file isn't a picture." };
      const Hash = Given || (Gray ? Print(Gray) : null);
      if (Hash && (Banned || []).some(function (Each) { return Distance(Each, Hash) <= Images.Near; })) return { Ok: false, Note: "That picture isn't allowed on Sup.", Hash: Hash };
      if (Images.Classify) {
        const Verdict = await Images.Classify(Bytes, Type);
        if (Verdict && Verdict.Block) return { Ok: false, Note: Verdict.Note || "That picture isn't allowed on Sup.", Hash: Hash };
      }
      return { Ok: true, Type: Type, Hash: Hash };
    }
  };

  return { Fold: Fold, Check: Check, Scan: Scan, Rule: Rule, Write: Write, Live: Live, Lane: Lane, Wire: Wire, Sniff: Sniff, Print: Print, Distance: Distance, Fingerprint: Fingerprint, Images: Images, Notes: Notes };
})();

if (typeof module !== "undefined") module.exports = Guard;
if (typeof require !== "undefined" && typeof module !== "undefined" && require.main === module && process.argv[2] === "Write") Guard.Write(require("path").join(__dirname, "Firestore.rules"));
if (typeof require !== "undefined" && typeof module !== "undefined" && require.main === module && process.argv[2] === "Wire") Guard.Wire(process.argv[3]);

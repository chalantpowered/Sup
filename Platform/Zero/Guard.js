const Guard = (function () {
  const Lists = {"Slur": {"Part": ["bmlnZ2Vy", "bmlnZ2E=", "ZmFnZ290", "c2FuZG5pZ2dlcg==", "d2V0YmFjaw==", "cmFnaGVhZA==", "dG93ZWxoZWFk"], "Whole": ["cmV0YXJk", "ZmFn", "ZmFncw==", "a2lrZQ==", "a2lrZXM=", "c3BpYw==", "c3BpY3M=", "Y2hpbms=", "Y2hpbmtz", "Z29vaw==", "Z29va3M=", "Y29vbg==", "Y29vbnM=", "dHJhbm55", "dHJhbm5pZXM=", "ZHlrZQ==", "ZHlrZXM=", "YmVhbmVy", "YmVhbmVycw==", "bmVncm8=", "cmV0YXJkcw==", "cmV0YXJkZWQ="]}, "Sexual": {"Part": ["cG9ybg==", "Ymxvd2pvYg==", "aGFuZGpvYg==", "aGVudGFp", "b25seWZhbnM=", "ZGlja3BpYw==", "c2V4dGluZw==", "Y3JlYW1waWU=", "ZGVlcHRocm9hdA==", "cHVzc2llcw==", "Y3Vtc2hvdA=="], "Whole": ["c2V4", "c2V4eQ==", "c2V4dA==", "bnVkZQ==", "bm9vZA==", "bnVkZXM=", "bnVkZXo=", "bmFrZWQ=", "Y29jaw==", "Y29ja3M=", "cHVzc3k=", "Y3Vt", "aG9ybnk=", "Ym9vYnM=", "dGl0cw==", "dGl0dGllcw==", "YW5hbA==", "cmFwZQ==", "cmFwZWQ=", "cmFwaXN0", "bWlsZg==", "bnNmdw==", "ZGljaw==", "ZGlja3M=", "cGVuaXM=", "dmFnaW5h", "b3JnYXNt", "Ymo=", "dGhvdA==", "aG9l", "c2x1dA==", "d2hvcmU=", "amVya29mZg=="]}, "Minor": {"Part": ["bG9saQ==", "c2hvdGE=", "amFpbGJhaXQ=", "cGVkbw==", "cGFlZG8="], "Whole": ["Y3A=", "dW5kZXJhZ2U=", "cHJldGVlbg=="]}, "Harm": {"Part": ["a2lsbHlvdXJzZWxm", "a2lsbHVyc2VsZg==", "a2lsbHlvc2VsZg==", "a2lsbG15c2VsZg==", "Y29tbWl0c3VpY2lkZQ==", "c3VpY2lkYWw=", "c2VsZmhhcm0=", "Y3V0bXlzZWxm", "aGFuZ215c2VsZg==", "ZW5kbXlsaWZl", "dW5hbGl2ZQ==", "c2xpdG15d3Jpc3Q=", "d2FubmFkaWU=", "d2FudHRvZGll"], "Whole": ["a3lz", "a21z"]}, "Strong": {"Part": ["ZnVjaw==", "bW90aGVyZnVjaw==", "c2hpdA==", "YnVsbHNoaXQ="], "Whole": ["Yml0Y2g=", "Yml0Y2hlcw==", "Y3VudA==", "Y3VudHM=", "YXNzaG9sZQ==", "YXNzaG9sZXM=", "YmFzdGFyZA==", "YmFzdGFyZHM=", "dHdhdA==", "cHJpY2s=", "d2Fua2Vy"]}, "Mild": {"Part": [], "Whole": ["ZGFtbg==", "aGVsbA==", "Y3JhcA==", "cGlzcw==", "YXNz", "YXJzZQ==", "Ymxvb2R5", "c3Vja3M="]}};
  const Safe = ["bmlnZXI=", "bmlnZXJpYQ==", "bmlnZXJpYW4=", "c2N1bnRob3JwZQ==", "Y29ja3BpdA==", "Y29ja2F0b28=", "cGVhY29jaw==", "aGFuY29jaw==", "c2hpdGFrZQ==", "c2hpaXRha2U=", "dGhlcmFwaXN0", "Z3JhcGU=", "ZHJhcGU=", "c2NyYXBl", "c2V4dGFudA==", "ZXNzZXg=", "c3Vzc2V4", "bWlkZGxlc2V4", "YW5hbHlzaXM=", "YW5hbHlzdA==", "Y2FuYWw=", "dGl0YW4=", "dGl0bGU=", "ZGlja2Vucw==", "YXNzZXNz", "Y2xhc3M=", "cGFzcw==", "Z2xhc3M=", "aGVsbG8=", "c2hlbGw=", "bWljaGVsbGU=", "Y3VtaW4=", "Y3VtdWxhdGl2ZQ==", "ZG9jdW1lbnQ=", "c3BpY2U=", "c3BlY2lmaWM=", "cmFjY29vbg==", "Y29jb29u", "dHljb29u", "c25pZ2dlcg==", "ZmFnZ290cw==", "cmV0YXJkYW50", "bmFrZWQgZXll", "Y3B1", "cHVzc3ljYXQ=", "Y29ja3RhaWw=", "aG9lZG93bg==", "c2hvZQ==", "d2hvZXZlcg==", "dGhlcmFwaXN0", "bW9tZW50dW0=", "c2N1bQ=="];

  const Rank = { Minor: 6, Slur: 5, Harm: 4, Sexual: 3, Strong: 2, Mild: 1 };
  const Notes = {
    Minor: "That can't be sent. Sexual content involving minors is never allowed.",
    Slur: "That can't be sent. Slurs aren't allowed on Sup.",
    Harm: "That can't be sent. If you're struggling, call or text 988 (US) or find a line at findahelpline.com. You matter.",
    Sexual: "That can't be sent. Sexual content isn't allowed on Sup.",
    Strong: "Ease up on the cursing.",
    Mild: ""
  };

  const Unpack = function (Text) {
    if (typeof atob === "function") return decodeURIComponent(Array.prototype.map.call(atob(Text), function (Char) { return "%" + ("0" + Char.charCodeAt(0).toString(16)).slice(-2); }).join(""));
    return Buffer.from(Text, "base64").toString("utf8");
  };

  const Terms = {};
  Object.keys(Lists).forEach(function (Kind) {
    Terms[Kind] = { Part: Lists[Kind].Part.map(Unpack), Whole: Lists[Kind].Whole.map(Unpack) };
  });
  const Spared = Safe.map(Unpack);

  const Looks = {
    "а": "a", "ɑ": "a", "α": "a", "@": "a", "4": "a", "^": "a", "∂": "a",
    "в": "b", "ß": "b", "8": "b", "6": "b",
    "с": "c", "ϲ": "c", "(": "c", "¢": "c", "©": "c", "<": "c",
    "ԁ": "d",
    "е": "e", "ё": "e", "ε": "e", "3": "e", "€": "e", "£": "e",
    "ƒ": "f",
    "ɡ": "g", "9": "g",
    "һ": "h", "#": "h",
    "і": "i", "ї": "i", "ı": "i", "ι": "i", "1": "i", "!": "i", "|": "i", "¡": "i",
    "ј": "j",
    "κ": "k", "к": "k",
    "ӏ": "l", "£l": "l",
    "м": "m",
    "η": "n", "п": "n", "и": "n",
    "о": "o", "ο": "o", "σ": "o", "0": "o", "ø": "o", "°": "o",
    "р": "p", "ρ": "p",
    "ԛ": "q",
    "я": "r", "г": "r",
    "ѕ": "s", "$": "s", "5": "s", "§": "s", "z": "z",
    "т": "t", "τ": "t", "7": "t", "+": "t",
    "υ": "u", "µ": "u", "ц": "u",
    "ν": "v", "ѵ": "v",
    "ω": "w", "ш": "w", "щ": "w",
    "х": "x", "χ": "x", "×": "x",
    "у": "y", "ү": "y", "γ": "y",
    "2": "z"
  };

  const Hidden = /[­͏؜ᅟᅠ឴឵᠋-᠎​-‏‪-‮⁠-⁯ㅤ︀-️﻿ﾠ]|\udb40[\udc00-\udcff]/g;

  const Letters = function (Text) {
    return Array.from(Text).map(function (Char) {
      const Code = Char.codePointAt(0);
      if (Code >= 0x1f1e6 && Code <= 0x1f1ff) return String.fromCharCode(97 + Code - 0x1f1e6);
      if (Code >= 0x1f130 && Code <= 0x1f149) return String.fromCharCode(97 + Code - 0x1f130);
      if (Code >= 0x1f150 && Code <= 0x1f169) return String.fromCharCode(97 + Code - 0x1f150);
      if (Code >= 0x1f170 && Code <= 0x1f189) return String.fromCharCode(97 + Code - 0x1f170);
      return Looks[Char] || Char;
    }).join("");
  };

  const Squeeze = function (Text) {
    return Text.replace(/(.)\1+/g, "$1");
  };

  const Fold = function (Raw) {
    let Text = String(Raw || "").normalize("NFKC").replace(Hidden, "").toLowerCase();
    Text = Text.normalize("NFD").replace(/\p{M}/gu, "");
    Text = Letters(Text);
    const Tokens = Text.split(/[^a-z]+/).filter(Boolean);
    const Joined = [];
    let Run = "";
    Tokens.forEach(function (Token) {
      if (Token.length === 1) {
        Run += Token;
        return;
      }
      if (Run.length > 1) Joined.push(Run);
      else if (Run) Joined.push(Run);
      Run = "";
      Joined.push(Token);
    });
    if (Run) Joined.push(Run);
    const Kept = Joined.filter(function (Token) { return Spared.indexOf(Token) === -1; });
    return {
      Words: Kept,
      Plain: Kept.map(Squeeze),
      Bounded: Kept.map(Squeeze).join("_"),
      Spaced: Kept.join(" ")
    };
  };

  const Hits = function (Folded) {
    const Found = [];
    Object.keys(Terms).forEach(function (Kind) {
      const Across = Kind === "Slur" || Kind === "Minor" || Kind === "Harm";
      Terms[Kind].Part.forEach(function (Term) {
        const Body = Across ? Array.from(Squeeze(Term)).map(function (Char) { return "(?:" + Char + "_?)+"; }).join("") : Squeeze(Term);
        const Pattern = new RegExp(Kind === "Harm" ? "(?:^|_)" + Body + "(?=_|$)" : Body);
        if (Pattern.test(Folded.Bounded)) Found.push({ Kind: Kind, Term: Term });
      });
      Terms[Kind].Whole.forEach(function (Term) {
        const Short = Squeeze(Term);
        Folded.Plain.forEach(function (Word) {
          if (Word === Short || Word === Short + "s" || Word === Short + "z") Found.push({ Kind: Kind, Term: Term });
        });
      });
    });
    return Found;
  };

  const Young = /\b(?:is|im|i'm|she's|he's|shes|hes|age|aged|only)\s*(?:[1-9]|1[0-7])\b|\b(?:[1-9]|1[0-7])\s*(?:yo|y\/o|yrs?|years?\s*old|year\s*old)\b|\b(?:kid|kids|child|children|minor|minors|teen|preteen|little\s*(?:girl|boy)|schoolgirl|schoolboy|middle\s*school(?:er)?|grade\s*\d)\b/;

  const Check = function (Text, Where) {
    const Folded = Fold(Text);
    const Found = Hits(Folded);
    const Kinds = Found.map(function (Hit) { return Hit.Kind; });
    if (Kinds.indexOf("Sexual") !== -1 && Young.test(String(Text || "").toLowerCase())) Kinds.push("Minor");
    const Strong = Kinds.filter(function (Kind) { return Kind === "Strong"; }).length;
    const Count = Math.max(1, Folded.Words.length);
    const Public = Where === "Public" || Where === "Name";
    let Worst = null;
    Kinds.forEach(function (Kind) { if (!Worst || Rank[Kind] > Rank[Worst]) Worst = Kind; });
    if (!Worst || Worst === "Mild") return { Ok: !(Where === "Name" && Worst === "Mild"), Kind: Worst, Note: Where === "Name" && Worst === "Mild" ? "Pick a cleaner name." : "" };
    if (Worst === "Strong") {
      const Heavy = Strong >= 4 || (Strong >= 2 && Strong / Count >= 0.5);
      if (Public || Heavy) return { Ok: false, Kind: "Strong", Note: Where === "Name" ? "Pick a cleaner name." : Notes.Strong };
      return { Ok: true, Kind: "Strong", Note: "" };
    }
    return { Ok: false, Kind: Worst, Note: Notes[Worst] };
  };

  const Letter = {
    a: "a4@аɑα", b: "b8вß", c: "cс¢", d: "dԁ", e: "e3еёε€", f: "fƒ", g: "g96ɡ", h: "hһ#", i: "i1!|lіїıι¡í", j: "jј", k: "kκк", l: "l1|iӏ",
    m: "mм", n: "nηпи", o: "o0оοσø", p: "pрρ", q: "qԛ", r: "rяг", s: "s5$ѕ§", t: "t7+тτ", u: "uυµцv", v: "vνѵ", w: "wωшщ", x: "xхχ×", y: "yуүγ", z: "z2"
  };

  const Rule = function () {
    const Shape = function (Term, Whole) {
      const Gap = Whole ? "[^a-z ]*" : "[^a-z]*";
      const Body = Array.from(Squeeze(Term)).map(function (Char) { return "[" + (Letter[Char] || Char).replace(/[\\\]\-^]/g, "\\$&") + "]+"; }).join(Gap);
      return Whole ? "(^|[^a-z])" + Body + "s?([^a-z]|$)" : Body;
    };
    const Parts2 = [];
    ["Slur", "Minor"].forEach(function (Kind) {
      Terms[Kind].Part.forEach(function (Term) { Parts2.push(Shape(Term, false)); });
      Terms[Kind].Whole.filter(function (Term) { return Term.length > 2 && !/s$/.test(Term); }).forEach(function (Term) { Parts2.push(Shape(Term, true)); });
    });
    ["killyourself", "killurself", "kys"].forEach(function (Term) { Parts2.push(Shape(Term, Term === "kys")); });
    return "(?s).*(" + Parts2.join("|") + ").*";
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

  return { Fold: Fold, Check: Check, Rule: Rule, Sniff: Sniff, Print: Print, Distance: Distance, Fingerprint: Fingerprint, Images: Images, Notes: Notes };
})();

if (typeof module !== "undefined") module.exports = Guard;

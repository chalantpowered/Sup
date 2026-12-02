const Test = require("node:test");
const Assert = require("node:assert/strict");
const Fs = require("node:fs");
const Path = require("node:path");
const Vm = require("node:vm");

const Folder = Path.join(__dirname, "..", "Zero");
const Sources = {};
for (const Name of ["Config", "Motion", "Intro", "Errors", "Backend", "Frontend"]) {
  Sources[Name] = Fs.readFileSync(Path.join(Folder, Name + ".js"), "utf8")
    .replace("const " + Name + " =", "var " + Name + " =")
    .replace(/if \(typeof module[^\n]*\n/, "");
}
const Shipped = Vm.runInNewContext(Sources.Config + "; Config").Shipped;

const Play = function (Plan) {
  const Clock = { Now: 0, Timers: [] };
  const Stored = {};
  const Edition = [];
  const Veil = [];
  const Asked = [];
  const Classes = [];
  const Paints = [];
  const Props = {};
  const Plays = [];
  const Shadowed = [];
  const Runs = [];
  const Locals = [];
  const Writes = [];
  const Listeners = {};
  const Keys = [];
  const Paint = new Proxy({}, { get() { return function () {}; }, set() { return true; } });
  let Opened = 0;
  let Failed = 0;

  const Make = function (Id) {
    const Item = {
      id: Id,
      style: new Proxy({}, {
        get(Target, Key) {
          if (Key === "setProperty") return function (Name, Value) { Props[Name] = Value; };
          return Target[Key];
        },
        set(Target, Key, Value) {
          if (Key === "opacity" && Id === "div") Veil.push({ At: Clock.Now, What: "opacity " + Value });
          if (Key === "opacity" && Id.startsWith("Layer")) Edition.push({ At: Clock.Now, Text: Item.textContent, Opacity: Value, Layer: Id });
          if (Key === "background" && Id === "Fill") Paints.push({ At: Clock.Now, Color: Value });
          Target[Key] = Value;
          return true;
        }
      }),
      textContent: "",
      dataset: {},
      childNodes: [],
      children: Id === "Edition" ? [Make("Layer0"), Make("Layer1"), Make("Layer2")] : [],
      classList: { add(Name) { Classes.push({ At: Clock.Now, Id: Id, Name: Name }); }, remove(Name) { Classes.push({ At: Clock.Now, Id: Id, Name: "-" + Name }); }, contains() { return false; }, toggle() {} },
      getContext() { return Paint; },
      setAttribute() {},
      getAttribute() { return ""; },
      querySelector() { return Make("inner"); },
      replaceChildren() {},
      addEventListener() {},
      cloneNode() { return Make("clone"); },
      attachShadow() { return { appendChild(Node) { Shadowed.push(Node.id); } }; },
      remove() { if (Id === "div") Veil.push({ At: Clock.Now, What: "removed" }); },
      get offsetWidth() { return 0; }
    };
    if (Id === "Video") {
      Item.addEventListener = function (Name, Work) { Listeners[Name] = Work; };
      Item.play = function () {
        Plays.push({ At: Clock.Now, What: "video" });
        if (Plan.VideoMs !== undefined) {
          Context.setTimeout(function () { if (Listeners.playing) Listeners.playing(); }, 10);
          Context.setTimeout(function () { if (Listeners.ended) Listeners.ended(); }, Plan.VideoMs);
        }
        if (Plan.VideoBroken) Context.setTimeout(function () { if (Listeners.error) Listeners.error(); }, 20);
        return Promise.resolve();
      };
    }
    return Item;
  };

  const Elements = {};
  const Document = {
    getElementById(Id) {
      Asked.push(Id);
      if (!Elements[Id]) {
        Elements[Id] = Make(Id);
        if (Id === "Baseline" && Plan.Baseline) Elements[Id].textContent = '{"Envelope":"e","Bytes":"AAAA"}';
      }
      return Elements[Id];
    },
    createElement(Tag) { return Make(Tag === "div" ? "div" : Tag === "video" ? "Video" : "other"); },
    body: { appendChild() {} },
    title: "Sup",
    open() { Opened = Clock.Now; },
    write() { if (Plan.BreakWrite) throw new Error("write failed"); },
    close() {},
    documentElement: { appendChild() { Veil.push({ At: Clock.Now, What: "mounted" }); } },
    head: { appendChild() {} },
    querySelectorAll() { return []; }
  };
  Document.getElementById("Cover").querySelector = function () { return Make("logo"); };

  const Context = {
    window: { addEventListener(Name, Work) { if (Name === "keydown") Keys.push(Work); }, removeEventListener() {}, crypto: { subtle: {} }, isSecureContext: true, innerWidth: 1280, innerHeight: 800, devicePixelRatio: 1 },
    performance: { now() { return Clock.Now; } },
    Path2D: class {},
    Blob: class {},
    URL: { createObjectURL() { return "blob:test"; }, revokeObjectURL() {} },
    document: Document,
    navigator: { storage: null, onLine: Plan.Online !== false },
    localStorage: {
      getItem(Key) {
        if (Plan.StorageBroken) throw new Error("storage blocked");
        return Key in Stored ? Stored[Key] : null;
      },
      setItem(Key, Value) {
        Writes.push({ At: Clock.Now, Key: Key, Value: Value });
        Stored[Key] = Value;
      },
      removeItem(Key) {
        Writes.push({ At: Clock.Now, Key: Key, Value: null });
        delete Stored[Key];
      }
    },
    sessionStorage: { setItem() {} },
    indexedDB: Plan.NoIndexedDb ? undefined : {},
    fetch() {},
    ReadableStream: function () {},
    TextDecoder: TextDecoder,
    Uint8Array: Uint8Array,
    crypto: { subtle: {} },
    btoa: btoa,
    atob: atob,
    requestAnimationFrame(Work) { Context.setTimeout(Work, 16); },
    Math: Math,
    JSON: JSON,
    Array: Array,
    Promise: Promise,
    Number: Number,
    String: String,
    Date: class extends Date { static now() { return Clock.Now; } },
    setTimeout(Work, Time) { Clock.Timers.push({ At: Clock.Now + Time, Work: Work }); return Clock.Timers.length; },
    setInterval(Work, Time) { Clock.Timers.push({ At: Clock.Now + Time, Work: Work, Every: Time }); return Clock.Timers.length; },
    clearTimeout(Id) { if (Clock.Timers[Id - 1]) Clock.Timers[Id - 1].Dead = true; },
    clearInterval(Id) { if (Clock.Timers[Id - 1]) Clock.Timers[Id - 1].Dead = true; }
  };
  if (!Plan.First) Stored.SupOpening = Plan.Last || "26.12.1";
  Vm.createContext(Context);
  for (const Name of ["Config", "Motion", "Intro", "Errors", "Backend", "Frontend"]) Vm.runInContext(Sources[Name], Context);

  Context.Backend.Database = function () { return {}; };
  Context.Backend.Create = function (Options) {
    return {
      Local: async function () {
        Locals.push(Clock.Now);
        if (Plan.LocalFail) {
          const Problem = new Error("simulated");
          Problem.Code = Plan.LocalFail;
          Problem.Why = "Silent";
          Problem.Causes = [];
          throw Problem;
        }
        return { Bytes: new Uint8Array(4), Version: "26.12.1", Origin: "Baseline" };
      },
      Run: async function () {
        Runs.push(Clock.Now);
        if (Plan.Skin) Options.Skin({ Spec: { Cover: Plan.Skin }, Logo: null, Favicon: null });
        if (Plan.Look) Options.Skin(Plan.Look, true);
        const Known = Plan.Saved !== undefined ? Plan.Saved : Plan.Steps && Plan.Steps[0] ? Plan.Steps[0].Event.Version : "";
        Options.Report({ Fraction: 0, Version: Known, Updating: false });
        for (const Step of Plan.Steps || []) {
          await new Promise(function (Resolve) { Context.setTimeout(Resolve, Step.After); });
          Options.Report(Step.Event);
        }
        if (Plan.Hang) return new Promise(function () {});
        if (Plan.Fail) {
          const Problem = new Error("simulated");
          if (Plan.Fail !== "Plain") Problem.Code = Plan.Fail;
          if (Plan.Why) Problem.Why = Plan.Why;
          Problem.Causes = Plan.Causes || [];
          throw Problem;
        }
        return Object.assign({}, Plan.Result, { Bytes: new Uint8Array(4) });
      }
    };
  };

  Vm.runInContext("Frontend.Start()", Context);
  for (const Press of Plan.Presses || []) {
    Context.setTimeout(function () { for (const Work of Keys) Work({ key: Press.Key, metaKey: Boolean(Press.Meta), ctrlKey: false, altKey: false }); }, Press.At);
  }

  const Limit = Plan.Hang ? 200000 : 20000;
  const Bars = [];
  return (async function () {
    for (let Guard = 0; Guard < Limit; Guard++) {
      await Promise.resolve();
      await new Promise(function (Resolve) { setImmediate(Resolve); });
      if (Opened && Clock.Now > Opened + 1000) break;
      const Next = Clock.Timers.filter(function (Item) { return !Item.Dead && Item.At >= Clock.Now; }).sort(function (A, B) { return A.At - B.At; })[0];
      if (!Next) break;
      Clock.Now = Next.At;
      if (Next.Every) Next.At = Clock.Now + Next.Every;
      else Next.Dead = true;
      Next.Work();
      for (const Mark of [500, 1000, 2000, 3000, 4000, 5000]) {
        if (Clock.Now >= Mark && !Bars.some(function (Item) { return Item.At === Mark; })) Bars.push({ At: Mark, Width: Document.getElementById("Fill").style.width });
      }
      if (Stored.SupErrors && !Plan.Long) {
        if (!Failed) Failed = Clock.Now;
        if (Clock.Now > Failed + 800) break;
      }
    }
    await Promise.resolve();
    const Layers = Document.getElementById("Edition").children;
    const Visible = Layers.find(function (Layer) { return Layer.style.opacity === "1"; });
    return {
      Ended: Clock.Now,
      Opened: Opened,
      Edition: Edition,
      Veil: Veil,
      Bars: Bars,
      Asked: Asked,
      Classes: Classes,
      Paints: Paints,
      Props: Props,
      Plays: Plays,
      Shadowed: Shadowed,
      Runs: Runs,
      Locals: Locals,
      Writes: Writes,
      Left: Stored,
      Corner: Document.getElementById("Before").textContent + (Visible ? Visible.textContent : ""),
      Errors: Stored.SupErrors ? JSON.parse(Stored.SupErrors) : [],
      Codes: Stored.SupErrorCodes ? JSON.parse(Stored.SupErrorCodes) : null
    };
  })();
};

const Cached = { Steps: [{ After: 100, Event: { Fraction: 0.96, Version: "26.11.1", Updating: false } }], Result: { Version: "26.11.1", Origin: "Cache" } };

const Updated = {
  Steps: [
    { After: 50, Event: { Fraction: 0.01, Version: "26.11.0", Updating: false } },
    { After: 50, Event: { Fraction: 0.4, Version: "26.11.0", Updating: true } },
    { After: 150, Event: { Fraction: 0.99, Version: "26.11.1", Updating: false } }
  ],
  Result: { Version: "26.11.1", Origin: "Network" }
};

const Texts = function (Run) {
  return Run.Edition.filter(function (Item) { return Item.Opacity === "1"; }).map(function (Item) { return Item.Text; }).filter(function (Text, Index, List) { return Text !== List[Index - 1]; });
};

Test("with no update the version just shows and the app opens at the 3 second minimum", async function () {
  const Run = await Play(Cached);
  Assert.deepEqual(Texts(Run), ["26.11.1"]);
  Assert.equal(Run.Opened, 3000);
  Assert.ok(!Run.Edition.some(function (Item) { return Item.Text === "(Updating)"; }));
  Assert.ok(Run.Veil.some(function (Item) { return Item.What === "mounted"; }));
  Assert.ok(Run.Veil.some(function (Item) { return Item.What === "removed"; }));
  Assert.equal(Run.Errors.length, 0);
});

Test("a real update shows the installed version, then (Updating), then the new version", async function () {
  const Run = await Play({
    Steps: [
      { After: 50, Event: { Fraction: 0.01, Version: "26.11.0", Updating: false } },
      { After: 50, Event: { Fraction: 0.4, Version: "26.11.0", Updating: true } },
      { After: 150, Event: { Fraction: 0.99, Version: "26.11.1", Updating: false } }
    ],
    Result: { Version: "26.11.1", Origin: "Network" }
  });
  Assert.deepEqual(Texts(Run), ["26.11.0", "(Updating)", "26.11.1"]);
  Assert.ok(Run.Opened >= 4800);
});

Test("a slow real update opens after the last second of the new version", async function () {
  const Run = await Play({
    Steps: [
      { After: 50, Event: { Fraction: 0.01, Version: "26.11.0", Updating: false } },
      { After: 250, Event: { Fraction: 0.1, Version: "26.11.0", Updating: true } },
      { After: 5450, Event: { Fraction: 0.99, Version: "26.11.1", Updating: false } }
    ],
    Result: { Version: "26.11.1", Origin: "Network" }
  });
  Assert.deepEqual(Texts(Run), ["26.11.0", "(Updating)", "26.11.1"]);
  Assert.ok(Run.Opened >= 5750 + 1520);
});

Test("a first install reads the shipped baseline, then (Updating), then the version", async function () {
  const Run = await Play({
    Steps: [
      { After: 50, Event: { Fraction: 0.01, Version: "", Updating: false } },
      { After: 50, Event: { Fraction: 0.3, Version: "", Updating: true } },
      { After: 200, Event: { Fraction: 0.99, Version: "26.12.1", Updating: false } }
    ],
    Result: { Version: "26.12.1", Origin: "Network" }
  });
  Assert.deepEqual(Texts(Run), [Shipped, "(Updating)", "26.12.1"]);
  Assert.equal(Run.Edition[0].Text, Shipped);
});

Test("Skip opens the moment the release is ready, Bar keeps the 3 second minimum", async function () {
  const Skip = await Play(Object.assign({ Skin: { Mode: "Skip" } }, Cached));
  Assert.equal(Skip.Opened, 100);
  const Bar = await Play(Object.assign({ Skin: { Mode: "Bar" } }, Cached));
  Assert.equal(Bar.Opened, 3000);
});

Test("remote timings and dissolve are honoured", async function () {
  const Run = await Play(Object.assign({ Skin: { Hold: 2000, Linger: 500, Tail: 500, Dissolve: 300 } }, Updated));
  const First = Run.Edition.find(function (Item) { return Item.Text === "(Updating)"; });
  Assert.ok(First.At >= 2500);
  Assert.equal(Run.Opened, 4540);
  const Gone = Run.Veil.find(function (Item) { return Item.What === "removed"; });
  Assert.equal(Gone.At - Run.Opened, 550);
  const Hard = await Play(Object.assign({ Skin: { Floor: 1500, Dissolve: 0 } }, Cached));
  Assert.equal(Hard.Opened, 1500);
  Assert.equal(Hard.Veil.length, 0);
});

Test("the bar never runs ahead of the clock and lands as the release opens", async function () {
  const Run = await Play(Updated);
  const Widths = Run.Bars.map(function (Item) { return parseFloat(Item.Width); });
  for (let Index = 1; Index < Widths.length; Index++) Assert.ok(Widths[Index] >= Widths[Index - 1]);
  Assert.ok(Widths[Widths.length - 1] > 80);
});

Test("with no update the bar fills smoothly across the 3 seconds and is full when the app opens", async function () {
  const Run = await Play(Cached);
  const Widths = Run.Bars.filter(function (Item) { return Item.At <= 3000; }).map(function (Item) { return parseFloat(Item.Width); });
  for (let Index = 1; Index < Widths.length; Index++) Assert.ok(Widths[Index] >= Widths[Index - 1]);
  Assert.ok(Widths[Widths.length - 1] >= 99);
});

Test("every start that is not a real download is quick, whatever the origin", async function () {
  for (const Origin of ["Cache", "Offline", "Fallback"]) {
    const Run = await Play({ Steps: Cached.Steps, Result: { Version: "26.11.1", Origin: Origin } });
    Assert.equal(Run.Opened, 3000, Origin);
    Assert.ok(!Run.Edition.some(function (Item) { return Item.Text === "(Updating)"; }), Origin);
  }
});

Test("the minimum is measured from the page start, so a slow check is delayed by a quarter second at most", async function () {
  const Slow = await Play({ Steps: [{ After: 3100, Event: { Fraction: 0.96, Version: "26.11.1", Updating: false } }], Result: { Version: "26.11.1", Origin: "Cache" } });
  Assert.equal(Slow.Opened, 3350);
  const Fast = await Play({ Steps: [{ After: 2000, Event: { Fraction: 0.96, Version: "26.11.1", Updating: false } }], Result: { Version: "26.11.1", Origin: "Cache" } });
  Assert.equal(Fast.Opened, 3000);
});

const Cases = [
  { Name: "E1 offline with nothing saved", Plan: { Fail: "Offline", Why: "Silent", Online: false }, Code: "E1" },
  { Name: "E2 release not published", Plan: { Fail: "Offline", Why: "Missing" }, Code: "E2" },
  { Name: "E3 blocked or rate limited", Plan: { Fail: "Offline", Why: "Blocked" }, Code: "E3" },
  { Name: "E4 sources silent while online", Plan: { Fail: "Offline", Why: "Silent", Online: true }, Code: "E4" },
  { Name: "E5 manifest not trusted", Plan: { Fail: "Offline", Why: "Signature" }, Code: "E5" },
  { Name: "E6 manifest malformed", Plan: { Fail: "Offline", Why: "Format" }, Code: "E6" },
  { Name: "E7 download damaged", Plan: { Fail: "Integrity" }, Code: "E7" },
  { Name: "E8 no source delivered the file", Plan: { Fail: "Unreachable" }, Code: "E8" },
  { Name: "E9 saved copy damaged", Plan: { Fail: "Corrupt", Why: "Silent" }, Code: "E9" },
  { Name: "E10 browser missing a feature", Plan: { NoIndexedDb: true }, Code: "E10" },
  { Name: "E11 unexpected error", Plan: { Fail: "Plain" }, Code: "E11" },
  { Name: "E12 release could not be opened", Plan: Object.assign({ BreakWrite: true, Skin: { Dissolve: 0 } }, Cached), Code: "E12" },
  { Name: "E13 gave up waiting", Plan: { Hang: true, Steps: [{ After: 50, Event: { Fraction: 0.01, Version: "26.11.1", Updating: false } }] }, Code: "E13" }
];

for (const Case of Cases) {
  Test("error " + Case.Name + " turns the version into the code, and is logged with its meaning", async function () {
    const Run = await Play(Case.Plan);
    Assert.equal(Run.Corner.replace(/\s+/g, " ").trim(), "Sup Error " + Case.Code);
    const Appeared = Run.Edition.filter(function (Item) { return Item.Opacity === "1"; });
    const Last = Appeared[Appeared.length - 1];
    Assert.equal(Last.Text, "Error " + Case.Code);
    const Shown = Appeared.slice(0, -1).filter(function (Item) { return Item.Text !== "Error " + Case.Code && Item.Text !== ""; });
    if (Case.Code !== "E10") {
      Assert.ok(Shown.length > 0, "a version was on screen before the error");
      Assert.ok(Run.Edition.some(function (Item) { return Item.Opacity === "0"; }), "the version faded out");
    }
    Assert.equal(Run.Errors.length, 1);
    Assert.equal(Run.Errors[0].Code, Case.Code);
    Assert.ok(Run.Errors[0].Meaning.length > 10);
    Assert.ok(Run.Errors[0].At);
    Assert.equal(Run.Codes[Case.Code], Run.Errors[0].Meaning);
    Assert.equal(Object.keys(Run.Codes).length, 13);
    Assert.ok(!Run.Asked.includes("Failure"));
  });
}

Test("an error before any version is known logs the shipped version, and (Updating) never lingers", async function () {
  const Run = await Play({ Fail: "Offline", Why: "Missing", Steps: [{ After: 50, Event: { Fraction: 0.2, Version: "", Updating: true } }] });
  Assert.equal(Run.Errors[0].Version, Shipped);
  Assert.ok(!Texts(Run).slice(-1)[0].includes("Updating"));
});

Test("every registry entry is a code E1.., and the mapping only returns known codes", function () {
  const Config = Vm.runInNewContext(Sources.Config + "; Config");
  const Names = Object.keys(Config.Errors.Codes);
  Assert.deepEqual(Names, Names.map(function (Item, Index) { return "E" + (Index + 1); }));
  for (const Name of Names) Assert.ok(Config.Errors.Codes[Name].length > 10);
  for (const Case of Cases) Assert.ok(Config.Errors.Codes[Case.Code]);
});

Test("the cover is blank for the intro, then every component fades in together", async function () {
  const Run = await Play(Cached);
  const Shown = Run.Classes.filter(function (Item) { return Item.Id === "Cover" && Item.Name === "Shown"; });
  Assert.equal(Shown.length, 1);
  Assert.equal(Shown[0].At, 500);
  Assert.equal(Run.Props["--Appear"], "600ms");
  Assert.equal(Run.Props["--Fade"], "520ms");
  Assert.equal(Run.Props["--Dim"], "520ms");
  Assert.equal(Run.Props["--Ramp"], "200ms");
});

Test("remote intro, appear and dim are honoured", async function () {
  const Run = await Play(Object.assign({ Skin: { Blank: 200, Appear: 900, Dim: 1200 } }, Cached));
  const Shown = Run.Classes.find(function (Item) { return Item.Name === "Shown"; });
  Assert.equal(Shown.At, 200);
  Assert.equal(Run.Props["--Appear"], "900ms");
  Assert.equal(Run.Props["--Dim"], "1200ms");
});

Test("an error that lands during the intro waits for the intro, then appears", async function () {
  const Run = await Play({ NoIndexedDb: true });
  const Failed = Run.Classes.find(function (Item) { return Item.Name === "Failed"; });
  const Shown = Run.Classes.filter(function (Item) { return Item.Name === "Shown"; });
  Assert.equal(Failed.At, 0);
  Assert.equal(Shown.length, 1);
  Assert.equal(Shown[0].At, 500);
  Assert.equal(Run.Corner.replace(/\s+/g, " ").trim(), "Sup Error E10");
});

Test("an error turns the bar gray in the same instant, leaving the fade to the stylesheet", async function () {
  const Run = await Play({ Fail: "Offline", Why: "Missing", Steps: [{ After: 700, Event: { Fraction: 0.2, Version: "26.12.1", Updating: false } }] });
  const Failed = Run.Classes.find(function (Item) { return Item.Name === "Failed"; });
  const Gray = Run.Paints.find(function (Item) { return Item.Color === "#7a7a7a"; });
  Assert.ok(Failed && Gray);
  Assert.equal(Failed.At, Gray.At);
  Assert.equal(Run.Classes.filter(function (Item) { return Item.Name === "Shown"; }).length, 1);
});

Test("no error ever paints the bar gray before it happens", async function () {
  const Run = await Play(Cached);
  Assert.ok(!Run.Paints.some(function (Item) { return Item.Color === "#7a7a7a"; }));
  Assert.ok(!Run.Classes.some(function (Item) { return Item.Name === "Failed"; }));
});

Test("the bar fade and the error text fade are the same length", async function () {
  const Config = Vm.runInNewContext(Sources.Config + "; Config");
  Assert.equal(Config.Motion.Dim, Config.Motion.Fade);
  const Run = await Play(Cached);
  Assert.equal(Run.Props["--Dim"], Run.Props["--Fade"]);
});

Test("on an error the bar and the text begin fading in the same instant", async function () {
  const Run = await Play({ Fail: "Offline", Why: "Silent", Steps: [{ After: 700, Event: { Fraction: 0.2, Version: "26.12.1", Updating: false } }] });
  const Failed = Run.Classes.find(function (Item) { return Item.Name === "Failed"; });
  const Gray = Run.Paints.find(function (Item) { return Item.Color === "#7a7a7a"; });
  const Out = Run.Edition.find(function (Item) { return Item.Opacity === "0" && Item.At >= Failed.At; });
  const Flip = Run.Edition.find(function (Item) { return Item.Text === "Error E4" && Item.Opacity === "1"; });
  Assert.equal(Gray.At, Failed.At);
  Assert.equal(Out.At, Failed.At);
  Assert.equal(Flip.At, Failed.At);
  Assert.equal(Run.Props["--Fade"], Run.Props["--Dim"]);
});

Test("an error that lands in the middle of a text fade restarts it, so both end together", async function () {
  const Run = await Play({
    Fail: "Offline",
    Why: "Silent",
    Steps: [
      { After: 50, Event: { Fraction: 0.01, Version: "26.12.1", Updating: false } },
      { After: 50, Event: { Fraction: 0.1, Version: "26.12.1", Updating: true } },
      { After: 1500, Event: { Fraction: 0.3, Version: "26.12.1", Updating: true } }
    ]
  });
  const Failed = Run.Classes.find(function (Item) { return Item.Name === "Failed"; });
  Assert.equal(Failed.At, 1600);
  const Fading = Run.Edition.filter(function (Item) { return Item.Opacity === "0" && Item.At === 1500; });
  Assert.equal(Fading.length, 1);
  const Flip = Run.Edition.find(function (Item) { return Item.Text === "Error E4" && Item.Opacity === "1"; });
  Assert.equal(Flip.At, 1600);
  const Gone = Run.Edition.find(function (Item) { return Item.Text === "(Updating)" && Item.Opacity === "0"; });
  Assert.equal(Gone.At, 1600);
  Assert.equal(Run.Corner.replace(/\s+/g, " ").trim(), "Sup Error E4");
});

Test("the bar is Sup green by default, in the page and in the brand reset, matching the logo", function () {
  const Page = Fs.readFileSync(Path.join(Folder, "Launcher.html"), "utf8");
  const Logo = Fs.readFileSync(Path.join(Folder, "Sup.svg"), "utf8");
  const Green = /stroke="(#[0-9A-Fa-f]{6})"/.exec(Logo)[1].toLowerCase();
  const Fill = /#Cover \.Track i \{[^}]*background: (#[0-9A-Fa-f]{6})/.exec(Page)[1].toLowerCase();
  const Reset = /Accent: "(#[0-9A-Fa-f]{6})"/.exec(Sources.Frontend)[1].toLowerCase();
  Assert.equal(Green, "#25d366");
  Assert.equal(Fill, Green);
  Assert.equal(Reset, Green);
});

Test("a release can still override the bar colour, and an error still fades it to gray", async function () {
  const Run = await Play(Object.assign({ Skin: { Accent: "#ff2b2b" } }, { Fail: "Offline", Why: "Missing", Steps: [{ After: 700, Event: { Fraction: 0.2, Version: "26.12.1", Updating: false } }] }));
  Assert.equal(Run.Paints[0].Color, "#ff2b2b");
  Assert.equal(Run.Paints[Run.Paints.length - 1].Color, "#7a7a7a");
});

Test("every text swap starts the new text and fades the old one in the same instant", async function () {
  const Run = await Play(Updated);
  const Appeared = Run.Edition.filter(function (Item) { return Item.Opacity === "1"; });
  Assert.ok(Appeared.length >= 3);
  for (const Item of Appeared.slice(1)) {
    const Old = Run.Edition.filter(function (Other) { return Other.Opacity === "0" && Other.At === Item.At; });
    Assert.equal(Old.length, 1, "the old text fades out at " + Item.At);
    Assert.notEqual(Old[0].Layer, Item.Layer);
  }
});

Test("the logo fades to the bar's gray with the same timing as the bar and the text", function () {
  const Page = Fs.readFileSync(Path.join(Folder, "Launcher.html"), "utf8");
  const Logo = Fs.readFileSync(Path.join(Folder, "Sup.svg"), "utf8");
  const Hex = /stroke="#([0-9A-Fa-f]{6})"/.exec(Logo)[1];
  const Gray = parseInt(/const Gray = "#([0-9A-Fa-f]{2})/.exec(Sources.Motion)[1], 16);
  const Luma = 0.2126 * parseInt(Hex.slice(0, 2), 16) + 0.7152 * parseInt(Hex.slice(2, 4), 16) + 0.0722 * parseInt(Hex.slice(4, 6), 16);
  const Factor = parseFloat(/#Cover\.Failed \.Logo img \{ filter: grayscale\(1\) brightness\(([0-9.]+)\)/.exec(Page)[1]);
  Assert.ok(Math.abs(Luma * Factor - Gray) < 1, "logo gray " + (Luma * Factor) + " vs bar gray " + Gray);
  Assert.match(Page, /#Cover \.Logo img \{ filter: grayscale\(0\) brightness\(1\); transition: filter var\(--Dim\) ease; \}/);
  Assert.match(Page, /#Cover \.Track i \{ transition: width var\(--Ramp\) linear, background-color var\(--Dim\) ease; \}/);
  Assert.match(Page, /#Edition > span \{[^}]*transition: opacity var\(--Fade\) ease/);
});

Test("the swapping text sits on the same line as the label, whichever layer it is in", function () {
  const Page = Fs.readFileSync(Path.join(Folder, "Launcher.html"), "utf8");
  Assert.match(Page, /#Edition \{ display: inline-grid; vertical-align: top; \}/);
  const Corner = /#Corner \{[^}]*line-height: (\d+)px/.exec(Page)[1];
  const Layer = /#Edition > span \{[^}]*line-height/.exec(Page);
  Assert.equal(Corner, "16");
  Assert.equal(Layer, null);
  Assert.ok(!/#Stamp \{[^}]*line-height/.test(Page));
});

const Marked = function (Run, Id, Name) {
  return Run.Classes.filter(function (Item) { return Item.Id === Id && Item.Name === Name; });
};

const Flagged = function (Changes) {
  return Object.assign({ Look: { Spec: { Intro: { Play: "Update" } }, Version: "26.12.2", Logo: null, Favicon: null, Video: null }, Last: "26.12.1" }, Changes || {});
};

Test("on a first open the intro appears at once, plays, then fades into the loading screen", async function () {
  const Run = await Play(Object.assign({ First: true }, Cached));
  const On = Marked(Run, "Stage", "On");
  Assert.equal(On.length, 1);
  Assert.equal(On[0].At, 0);
  const Shown = Marked(Run, "Cover", "Shown");
  Assert.equal(Shown.length, 1);
  Assert.ok(Shown[0].At >= 10500 && Shown[0].At <= 10530, "cover appears when the intro ends: " + Shown[0].At);
  const Out = Marked(Run, "Stage", "Out");
  Assert.equal(Out.length, 1);
  Assert.equal(Out[0].At, Shown[0].At);
  const Write = Run.Writes.find(function (Item) { return Item.Key === "SupOpening"; });
  Assert.equal(Write.Value, Shipped);
  Assert.equal(Write.At, Shown[0].At);
});

Test("the 3 second minimum counts from the end of the intro, with the bar untouched until then", async function () {
  const Run = await Play(Object.assign({ First: true }, Cached));
  const Shown = Marked(Run, "Cover", "Shown")[0];
  const Span = Run.Opened - Shown.At;
  Assert.equal(Span, 3000);
  const During = Run.Bars.filter(function (Item) { return Item.At < 10000; });
  Assert.ok(During.length > 3);
  Assert.ok(During.every(function (Item) { return Item.Width === undefined; }));
});

Test("later opens skip the intro entirely", async function () {
  const Run = await Play(Cached);
  Assert.equal(Marked(Run, "Stage", "On").length, 0);
  Assert.equal(Run.Plays.length, 0);
  Assert.equal(Run.Writes.filter(function (Item) { return Item.Key === "SupOpening"; }).length, 0);
});

Test("the built-in intro is silent and plays nothing but its animation", async function () {
  const Run = await Play(Object.assign({ First: true }, Cached));
  Assert.equal(Run.Plays.length, 0);
  const Shown = Marked(Run, "Cover", "Shown")[0];
  Assert.ok(Shown.At >= 10500 && Shown.At <= 10530);
  Assert.equal(Run.Errors.length, 0);
});

Test("the four shots are the same length and the animation still lasts ten seconds", function () {
  const Text = require("node:fs").readFileSync(Path.join(__dirname, "..", "Zero", "Intro.js"), "utf8");
  const Shots = Array.from(Text.matchAll(/\{ A: (-?[\d.]+), B: ([\d.]+),/g)).map(function (Item) { return [Number(Item[1]), Number(Item[2])]; });
  Assert.equal(Shots.length, 4);
  const Lengths = Shots.map(function (Item) { return Item[1] - Item[0]; });
  Lengths.forEach(function (Length) { Assert.ok(Math.abs(Length - Lengths[0]) < 1e-9, "uneven shot: " + Lengths); });
  Shots.forEach(function (Item, Index) { if (Index) Assert.equal(Item[0], Shots[Index - 1][1]); });
  Assert.equal(Shots[0][0], -0.5);
  Assert.equal(Shots[3][1], 10);
});

Test("an error during the intro is held back: the intro is never cut, the error appears with the cover", async function () {
  const Run = await Play({ First: true, Long: true, Fail: "Offline", Why: "Missing", Steps: [{ After: 100, Event: { Fraction: 0.1, Version: "", Updating: false } }] });
  const Failed = Marked(Run, "Cover", "Failed")[0];
  const Shown = Marked(Run, "Cover", "Shown");
  const Out = Marked(Run, "Stage", "Out");
  Assert.equal(Failed.At, 100);
  Assert.equal(Shown.length, 1);
  Assert.ok(Shown[0].At >= 10500);
  Assert.equal(Out[0].At, Shown[0].At);
  Assert.equal(Run.Errors[0].Code, "E2");
  Assert.equal(Run.Corner.replace(/\s+/g, " ").trim(), "Sup Error E2");
});

const Reel = { Spec: { Intro: { Play: "Update", Video: { File: "Intro.mp4", Size: 4, Sha256: "0".repeat(64) } } }, Version: "26.12.2", Logo: null, Favicon: null, Video: new Uint8Array(4) };

Test("a flag without a video never replays the built-in animation", async function () {
  const Run = await Play(Object.assign({}, Flagged(), Cached));
  Assert.equal(Marked(Run, "Stage", "On").length, 0);
  Assert.equal(Run.Plays.length, 0);
  Assert.equal(Run.Opened, 3000);
});

Test("a flagged video plays once, on the first open after the update, then the loading screen runs", async function () {
  const Run = await Play(Object.assign({ VideoMs: 3000 }, Flagged({ Look: Reel }), Cached));
  Assert.equal(Marked(Run, "Stage", "On")[0].At, 0);
  Assert.equal(Run.Writes.find(function (Item) { return Item.Key === "SupOpening"; }).Value, "26.12.2");
  Assert.equal(Marked(Run, "Cover", "Shown")[0].At, 3000);
  const Again = await Play(Object.assign({ VideoMs: 3000 }, Flagged({ Look: Reel, Last: "26.12.2" }), Cached));
  Assert.equal(Marked(Again, "Stage", "On").length, 0);
});

Test("the flag is ignored in Skip mode, and when the flag is not Update", async function () {
  const Skipped = await Play(Object.assign({ VideoMs: 3000 }, Flagged({ Look: { Spec: { Cover: { Mode: "Skip" }, Intro: Reel.Spec.Intro }, Version: "26.12.2", Logo: null, Favicon: null, Video: new Uint8Array(4) } }), Cached));
  Assert.equal(Marked(Skipped, "Stage", "On").length, 0);
  const Unflagged = await Play(Object.assign({ VideoMs: 3000 }, Flagged({ Look: { Spec: { Intro: { Video: Reel.Spec.Intro.Video } }, Version: "26.12.2", Logo: null, Favicon: null, Video: new Uint8Array(4) } }), Cached));
  Assert.equal(Marked(Unflagged, "Stage", "On").length, 0);
});

Test("a remote video replaces the built-in animation, and the cover follows when it ends", async function () {
  const Look = { Spec: { Intro: { Play: "Update", Video: { File: "Intro.mp4", Size: 4, Sha256: "0".repeat(64) } } }, Version: "26.12.2", Logo: null, Favicon: null, Video: new Uint8Array(4) };
  const Run = await Play(Object.assign({ VideoMs: 3000 }, Flagged({ Look: Look }), Cached));
  Assert.equal(Run.Plays.filter(function (Item) { return Item.What === "video"; }).length, 1);
  Assert.equal(Run.Plays.length, 1);
  const Shown = Marked(Run, "Cover", "Shown")[0];
  Assert.equal(Shown.At, 3000);
  Assert.equal(Run.Writes.find(function (Item) { return Item.Key === "SupOpening"; }).Value, "26.12.2");
});

Test("a remote video that fails or never starts is skipped, and the open carries on", async function () {
  const Look = { Spec: { Intro: { Play: "Update", Video: { File: "Intro.mp4", Size: 4, Sha256: "0".repeat(64) } } }, Version: "26.12.2", Logo: null, Favicon: null, Video: new Uint8Array(4) };
  const Broken = await Play(Object.assign({ VideoBroken: true }, Flagged({ Look: Look }), Cached));
  Assert.ok(Marked(Broken, "Cover", "Shown")[0].At <= 40);
  const Stuck = await Play(Object.assign({}, Flagged({ Look: Look }), Cached));
  Assert.equal(Marked(Stuck, "Cover", "Shown")[0].At, 4000);
  Assert.ok(Stuck.Opened > 0);
});

Test("when storage is blocked there is no first-open intro and nothing breaks", async function () {
  const Run = await Play(Object.assign({ StorageBroken: true }, Cached));
  Assert.equal(Marked(Run, "Stage", "On").length, 0);
  Assert.ok(Run.Opened > 0);
});

Test("first load: the intro fades in at once, then fades straight into the app with no loading screen", async function () {
  const Run = await Play({ First: true, Baseline: true });
  Assert.equal(Marked(Run, "Stage", "On")[0].At, 0);
  Assert.equal(Marked(Run, "Cover", "Shown").length, 0);
  Assert.equal(Marked(Run, "Stage", "Out").length, 0);
  Assert.ok(Run.Opened >= 10500 && Run.Opened <= 10530, "the app opens as the intro ends: " + Run.Opened);
  Assert.ok(Run.Shadowed.includes("Stage"));
  Assert.ok(!Run.Shadowed.includes("clone"));
  const Write = Run.Writes.find(function (Item) { return Item.Key === "SupOpening"; });
  Assert.equal(Write.Value, Shipped);
  Assert.equal(Write.At, Run.Opened);
  Assert.ok(Run.Veil.some(function (Item) { return Item.What === "mounted"; }));
});

Test("first load uses only the shipped build: no network check, no bar, no version text", async function () {
  const Run = await Play({ First: true, Baseline: true });
  Assert.equal(Run.Runs.length, 0);
  Assert.equal(Run.Locals.length, 1);
  Assert.equal(Run.Locals[0], 0);
  Assert.ok(Run.Bars.every(function (Item) { return Item.Width === undefined; }));
  Assert.equal(Run.Errors.length, 0);
});

Test("first load with a damaged shipped build shows the loading screen and the error after the intro", async function () {
  const Run = await Play({ First: true, Baseline: true, LocalFail: "Corrupt" });
  const Shown = Marked(Run, "Cover", "Shown");
  Assert.equal(Shown.length, 1);
  Assert.ok(Shown[0].At >= 10500 && Shown[0].At <= 10530);
  Assert.equal(Run.Opened, 0);
  Assert.equal(Run.Errors[0].Code, "E9");
  Assert.equal(Run.Corner.replace(/\s+/g, " ").trim(), "Sup Error E9");
});

Test("every load after the first runs the loading screen and the update check, even with a shipped build", async function () {
  const Run = await Play(Object.assign({ Baseline: true }, Cached));
  Assert.equal(Run.Runs.length, 1);
  Assert.equal(Run.Locals.length, 0);
  Assert.equal(Marked(Run, "Stage", "On").length, 0);
  Assert.equal(Marked(Run, "Cover", "Shown")[0].At, 500);
  Assert.equal(Run.Opened, 3000);
});

Test("a real update on the second load shows (Updating) over the shipped version", async function () {
  const Run = await Play(Object.assign({ Baseline: true }, Updated));
  Assert.deepEqual(Texts(Run), ["26.11.0", "(Updating)", "26.11.1"]);
  Assert.equal(Marked(Run, "Stage", "On").length, 0);
});

Test("the temporary R hotkey clears the opening marker so the next reload replays the intro", async function () {
  const Run = await Play(Object.assign({ Presses: [{ At: 1000, Key: "r" }] }, Cached));
  const Cleared = Run.Writes.find(function (Item) { return Item.Key === "SupOpening" && Item.Value === null; });
  Assert.equal(Cleared.At, 1000);
  Assert.ok(!("SupOpening" in Run.Left));
  const Next = await Play(Object.assign({ First: true, Baseline: true }, {}));
  Assert.equal(Marked(Next, "Stage", "On")[0].At, 0);
});

Test("pressing R during the intro still replays it: the intro does not write the marker back", async function () {
  const Run = await Play({ First: true, Baseline: true, Presses: [{ At: 3000, Key: "R" }] });
  Assert.ok(!("SupOpening" in Run.Left));
  Assert.equal(Run.Writes.filter(function (Item) { return Item.Key === "SupOpening" && Item.Value === "26.12.1"; }).length, 0);
});

Test("R with a modifier is left alone, so the browser's own reload shortcut is not hijacked", async function () {
  const Run = await Play(Object.assign({ Presses: [{ At: 1000, Key: "r", Meta: true }, { At: 1200, Key: "x" }] }, Cached));
  Assert.equal(Run.Writes.filter(function (Item) { return Item.Key === "SupOpening"; }).length, 0);
});


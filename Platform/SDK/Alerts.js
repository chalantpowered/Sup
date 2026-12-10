const Test = require("node:test");
const Assert = require("node:assert");
const Fs = require("node:fs");
const Path = require("node:path");
const Vm = require("node:vm");

const Zero = Path.join(__dirname, "..", "Zero");

class Node {
  constructor(Tag) {
    this.tagName = Tag.toUpperCase();
    this.children = [];
    this.className = "";
    this.Text = "";
  }

  get textContent() {
    return this.Text + this.children.map(function (Kid) { return Kid.textContent; }).join("");
  }

  set textContent(Value) {
    this.Text = String(Value);
    this.children = [];
  }

  appendChild(Kid) {
    this.children.push(Kid);
    return Kid;
  }

  removeChild(Kid) {
    this.children.splice(this.children.indexOf(Kid), 1);
    return Kid;
  }

  addEventListener() {}
}

const Load = function () {
  const Clock = { Now: 0, Jobs: [] };
  const Stored = {};
  const Context = Vm.createContext({
    document: { createElement: function (Tag) { return new Node(Tag); }, createTextNode: function (Text) { const Made = new Node("#text"); Made.Text = Text; return Made; } },
    setTimeout: function (Work, Wait) { const Job = { At: Clock.Now + Wait, Work: Work }; Clock.Jobs.push(Job); return Job; },
    clearTimeout: function (Job) { const At = Clock.Jobs.indexOf(Job); if (At !== -1) Clock.Jobs.splice(At, 1); },
    JSON: JSON, Date: Date, Array: Array, String: String, Object: Object
  });
  for (const Name of ["Dom", "Alerts"]) Vm.runInContext(Fs.readFileSync(Path.join(Zero, Name + ".js"), "utf8"), Context, { filename: Name + ".js" });
  const Alerts = Vm.runInContext("Alerts", Context);
  const Page = new Node("body");
  const Win = { localStorage: { getItem: function (Key) { return Stored[Key] || null; }, setItem: function (Key, Value) { Stored[Key] = Value; } } };
  const Pile = Alerts.Create(Page, Win);
  const Pass = function (Ms) {
    const Stop = Clock.Now + Ms;
    for (;;) {
      Clock.Jobs.sort(function (A, B) { return A.At - B.At; });
      const Next = Clock.Jobs[0];
      if (!Next || Next.At > Stop) break;
      Clock.Jobs.shift();
      Clock.Now = Next.At;
      Next.Work();
    }
    Clock.Now = Stop;
  };
  const Pills = function () { return Pile.Element.children.map(function (Item) { return { Class: Item.className, Text: Item.textContent }; }); };
  return { Alerts: Alerts, Pile: Pile, Pass: Pass, Pills: Pills, Stored: Stored };
};

Test("every code is unique, starts after the Launcher's E1 to E13, and reads Sup Error EN. Ask Support.", function () {
  const { Alerts } = Load();
  const Numbers = Object.keys(Alerts.Codes).map(function (Key) { return Alerts.Codes[Key][0]; });
  Assert.equal(new Set(Numbers).size, Numbers.length);
  Assert.ok(Math.min.apply(null, Numbers) >= 14);
  Assert.equal(Alerts.Text("Credentials"), "Sup Error E14. Ask Support.");
});

Test("problems map to codes: auth codes, driver codes, refusals, network, and anything else", function () {
  const { Alerts } = Load();
  Assert.equal(Alerts.Which({ code: "auth/invalid-credential" }), "Credentials");
  Assert.equal(Alerts.Which({ Code: "Slow" }), "Slow");
  Assert.equal(Alerts.Which(new Error("Missing or insufficient permissions.")), "Denied");
  Assert.equal(Alerts.Which(new Error("Failed to fetch")), "Offline");
  Assert.equal(Alerts.Which(new Error("firestore internal")), "Unknown");
  Assert.equal(Alerts.Which("Mismatch"), "Mismatch");
});

Test("a pill folds open, stays five seconds, folds away, and is removed after its exit", function () {
  const { Pile, Pass, Pills } = Load();
  Pile.Raise("Mismatch");
  Assert.deepEqual(Pills(), [{ Class: "Alert Shut", Text: "Sup Error E22. Ask Support." }]);
  Pass(30);
  Assert.equal(Pills()[0].Class, "Alert");
  Pass(4900);
  Assert.equal(Pills()[0].Class, "Alert");
  Pass(100);
  Assert.equal(Pills()[0].Class, "Alert Shut");
  Pass(400);
  Assert.deepEqual(Pills(), []);
});

Test("pills stack, a repeat restarts its timer instead of stacking, and at most four show", function () {
  const { Pile, Pass, Pills, Stored } = Load();
  Pile.Raise("Mismatch");
  Pass(3000);
  Pile.Raise("Nameless");
  Pile.Raise("Mismatch");
  Assert.equal(Pills().length, 2);
  Pass(4000);
  Assert.deepEqual(Pills().map(function (Item) { return Item.Class; }), ["Alert", "Alert"]);
  Pass(1500);
  Assert.equal(Pills().length, 0);
  ["Busy", "Gone", "Heavy", "Hollow", "Files"].forEach(function (Key) { Pile.Raise(Key); });
  Pass(30);
  Assert.equal(Pills().filter(function (Item) { return Item.Class === "Alert"; }).length, 4);
  Assert.ok(Pills()[0].Text.includes("E35") && Pills()[0].Class === "Alert Shut");
  const Log = JSON.parse(Stored.SupAppErrors);
  Assert.equal(Log.length, 8);
  Assert.equal(Log[0].Code, "E22");
});

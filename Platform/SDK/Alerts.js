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
    this.Listeners = {};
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

  addEventListener(Name, Work) {
    (this.Listeners[Name] = this.Listeners[Name] || []).push(Work);
  }

  fire(Name) {
    (this.Listeners[Name] || []).forEach(function (Work) { Work({}); });
  }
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

Test("every code is unique, starts after the Launcher's E1 to E13, and codes read Sup Error EN. Ask Support., while fixable ones are plain Pascal Case words", function () {
  const { Alerts } = Load();
  const Numbers = Object.keys(Alerts.Codes).map(function (Key) { return Alerts.Codes[Key][0]; });
  Assert.equal(new Set(Numbers).size, Numbers.length);
  Assert.ok(Math.min.apply(null, Numbers) >= 14);
  Assert.equal(Alerts.Text("Denied"), "Sup Error E28. Ask Support.");
  Assert.equal(Alerts.Text("Credentials"), "Wrong Username Or Password.");
  Assert.equal(Alerts.Text("Blocked", { Code: "Blocked", Kind: "Slur", message: "x" }), "That Can't Be Sent. Slurs Aren't Allowed On Sup.");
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

Test("a pill opens in front, stays five seconds, fades out where it is, and is removed after its exit", function () {
  const { Pile, Pass, Pills } = Load();
  Pile.Raise("Mismatch");
  Assert.deepEqual(Pills(), [{ Class: "Alert D0 Shut", Text: "The Passwords Don't Match." }]);
  Pass(30);
  Assert.equal(Pills()[0].Class, "Alert D0");
  Pass(4900);
  Assert.equal(Pills()[0].Class, "Alert D0");
  Pass(100);
  Assert.equal(Pills()[0].Class, "Alert D0 Gone");
  Pass(400);
  Assert.deepEqual(Pills(), []);
});

Test("a pill behind that runs out just fades where it is, and the ones in front never move", function () {
  const { Pile, Pass, Pills } = Load();
  Pile.Raise("Busy");
  Pass(1000);
  Pile.Raise("Gone");
  Pass(30);
  Assert.deepEqual(Pills().map(function (Item) { return Item.Class; }), ["Alert D1", "Alert D0"]);
  Pass(4000);
  Assert.deepEqual(Pills().map(function (Item) { return Item.Class; }), ["Alert D1 Gone", "Alert D0"]);
  Pass(400);
  Assert.deepEqual(Pills().map(function (Item) { return Item.Class; }), ["Alert D0"]);
});

Test("pills stack on top of each other, newest in front, a repeat restarts its timer, and at most three show", function () {
  const { Pile, Pass, Pills, Stored } = Load();
  Pile.Raise("Mismatch");
  Pass(3000);
  Pile.Raise("Nameless");
  Pass(30);
  Assert.deepEqual(Pills().map(function (Item) { return Item.Class; }), ["Alert D1", "Alert D0"]);
  Pile.Raise("Mismatch");
  Assert.equal(Pills().length, 2);
  Pass(4000);
  Assert.deepEqual(Pills().map(function (Item) { return Item.Class; }), ["Alert D1", "Alert D0"]);
  Pass(1500);
  Assert.equal(Pills().length, 0);
  ["Busy", "Gone", "Heavy", "Hollow"].forEach(function (Key) { Pile.Raise(Key); });
  Pass(30);
  Assert.deepEqual(Pills().map(function (Item) { return Item.Class; }), ["Alert D2 Gone", "Alert D2", "Alert D1", "Alert D0"]);
  Assert.ok(Pills()[0].Text.includes("Call") && Pills()[3].Text.includes("Empty"));
  const Log = JSON.parse(Stored.SupAppErrors);
  Assert.equal(Log.length, 7);
  Assert.equal(Log[0].Code, "E22");
});

Test("hovering the stack holds every pill, and leaving gives them five seconds again", function () {
  const { Pile, Pass, Pills } = Load();
  Pile.Raise("Busy");
  Pass(4000);
  Pile.Element.fire("mouseenter");
  Pass(20000);
  Assert.equal(Pills()[0].Class, "Alert D0");
  Pile.Element.fire("mouseleave");
  Pass(4900);
  Assert.equal(Pills()[0].Class, "Alert D0");
  Pass(500);
  Assert.equal(Pills().length, 0);
});

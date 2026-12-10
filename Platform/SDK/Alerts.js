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
    this.style = {};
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
  const Keys = [];
  const Doc = { hidden: false, Listeners: {}, addEventListener: function (Name, Work) { (this.Listeners[Name] = this.Listeners[Name] || []).push(Work); } };
  const Win = { document: Doc, addEventListener: function (Name, Work) { if (Name === "keydown") Keys.push(Work); }, localStorage: { getItem: function (Key) { return Stored[Key] || null; }, setItem: function (Key, Value) { Stored[Key] = Value; } } };
  const Pile = Alerts.Create(Page, Win, function () { return Clock.Now; });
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
  const Hide = function (On) { Doc.hidden = On; Doc.Listeners.visibilitychange.forEach(function (Work) { Work(); }); };
  const Press = function (Event) { Keys.forEach(function (Work) { Work(Event); }); };
  return { Alerts: Alerts, Pile: Pile, Pass: Pass, Pills: Pills, Stored: Stored, Hide: Hide, Press: Press };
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
  const Front = Pile.Element.children[1].style.bottom;
  Pass(4000);
  Assert.deepEqual(Pills().map(function (Item) { return Item.Class; }), ["Alert D1 Gone", "Alert D0"]);
  Assert.equal(Pile.Element.children[1].style.bottom, Front);
  Pass(400);
  Assert.deepEqual(Pills().map(function (Item) { return Item.Class; }), ["Alert D0"]);
});

Test("pills stack like Sonner: 14 px of lift and 5% smaller per layer, the ones behind take the front's height, and a repeat restarts its timer", function () {
  const { Pile, Pass, Pills } = Load();
  Pile.Raise("Mismatch");
  Pass(3000);
  Pile.Raise("Nameless");
  Pile.Raise("Busy");
  Pass(30);
  const Kids = Pile.Element.children;
  Assert.deepEqual(Kids.map(function (Item) { return [Item.className, Item.style.bottom, Item.style.transform]; }), [["Alert D2", "28px", "scale(0.9)"], ["Alert D1", "14px", "scale(0.95)"], ["Alert D0", "0px", "scale(1)"]]);
  Assert.deepEqual(Kids.map(function (Item) { return Item.children[0].style.height; }), ["36px", "36px", "36px"]);
  Pile.Raise("Mismatch");
  Assert.equal(Pills().length, 3);
  Pass(4500);
  Assert.equal(Pills()[0].Class, "Alert D2");
});

Test("a fourth pill waits hidden behind the three instead of being lost, and shows once one leaves", function () {
  const { Pile, Pass, Pills } = Load();
  Pile.Raise("Busy");
  Pass(1000);
  ["Gone", "Heavy", "Hollow"].forEach(function (Key) { Pile.Raise(Key); });
  Pass(30);
  Assert.deepEqual(Pills().map(function (Item) { return Item.Class; }), ["Alert D2 Hide", "Alert D2", "Alert D1", "Alert D0"]);
  Pass(4000);
  Assert.equal(Pills()[0].Class, "Alert D2 Hide");
  Pass(1000);
  Assert.deepEqual(Pills().map(function (Item) { return Item.Class; }), ["Alert D0", "Alert D2 Gone", "Alert D1 Gone", "Alert D0 Gone"]);
  Assert.ok(Pills()[0].Text.includes("Call"));
  Pass(3900);
  Assert.equal(Pills()[0].Class, "Alert D0");
  Pass(500);
  Assert.equal(Pills().length, 0);
});

Test("hovering widens the stack, lays the pills out by their heights 14 px apart, and holds the time each had left", function () {
  const { Pile, Pass, Pills } = Load();
  Pile.Raise("Busy");
  Pass(1000);
  Pile.Raise("Gone");
  Pass(3000);
  Pile.Element.fire("mouseenter");
  Assert.equal(Pile.Element.className, "Alerts Wide");
  Assert.deepEqual(Pile.Element.children.map(function (Item) { return [Item.style.bottom, Item.style.transform]; }), [["50px", "scale(1)"], ["0px", "scale(1)"]]);
  Assert.equal(Pile.Element.style.height, "86px");
  Pass(60000);
  Assert.equal(Pills().length, 2);
  Pile.Element.fire("mouseleave");
  Pass(900);
  Assert.equal(Pills()[0].Class, "Alert D1");
  Pass(200);
  Assert.equal(Pills()[0].Class, "Alert D1 Gone");
  Pass(1500);
  Assert.equal(Pills().length, 0);
});

Test("a hidden tab holds every timer, and they carry on with what they had left", function () {
  const { Pile, Pass, Pills, Hide } = Load();
  Pile.Raise("Busy");
  Pass(2000);
  Hide(true);
  Pass(60000);
  Assert.equal(Pills()[0].Class, "Alert D0");
  Hide(false);
  Pass(2900);
  Assert.equal(Pills()[0].Class, "Alert D0");
  Pass(200);
  Assert.equal(Pills()[0].Class, "Alert D0 Gone");
});

Test("Alt+T opens and focuses the stack, Escape closes it, and the list is labelled for screen readers", function () {
  const { Pile, Press } = Load();
  Assert.equal(Pile.Element.tagName, "OL");
  Assert.equal(Pile.Element.ariaLabel, "Notifications Alt+T");
  Assert.equal(Pile.Element.ariaLive, "polite");
  Pile.Raise("Busy");
  let Focused = false;
  Pile.Element.focus = function () { Focused = true; Pile.Element.fire("focusin"); };
  Press({ altKey: true, code: "KeyT", key: "t" });
  Assert.ok(Focused);
  Assert.equal(Pile.Element.className, "Alerts Wide");
  Press({ key: "Escape" });
  Assert.equal(Pile.Element.className, "Alerts");
});

Test("notes carry a title, text and an action, can stay until closed, and say when they close", function () {
  const { Pile, Pass, Pills } = Load();
  let Ran = 0;
  let Shut = 0;
  const Handle = Pile.Notify({ Title: "Ann", Text: "sup?", Action: { Label: "Open", Run: function () { Ran++; } }, Life: Infinity, Closed: function () { Shut++; } });
  Pass(60000);
  Assert.equal(Pills()[0].Text, "Annsup?Open");
  Assert.equal(Pills()[0].Class, "Alert D0");
  const Button = Pile.Element.children[0].children[0].children[1];
  Button.Listeners.click[0]({});
  Assert.equal(Ran, 1);
  Assert.equal(Shut, 1);
  Assert.equal(Pills()[0].Class, "Alert D0 Gone");
  const Next = Pile.Notify({ Text: "later" });
  Next.Close();
  Assert.equal(Pills()[1].Class, "Alert D0 Gone");
  Assert.ok(Handle.Close);
});

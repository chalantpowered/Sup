const Test = require("node:test");
const Assert = require("node:assert/strict");
const Fs = require("node:fs");
const Path = require("node:path");
const Vm = require("node:vm");
const Rest = require("../Zero/Rest.js");
const Model = require("../Zero/Model.js");
const Glyphs = require("../Zero/Icons.js");

const Host = process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8181";
const Project = "demo-sup";
const Zero = Path.join(__dirname, "..", "Zero");
const Order = ["Setup", "Guard", "Model", "Cloud", "Alphabet", "Arx", "Dom", "Mark", "Terms", "Icons", "Parts", "Alerts", "Voice", "Calls", "Demo", "Sups", "Messages", "Settings", "Contacts", "Screens", "App"];
const Started = [];

const Segment = function (Data) {
  return Buffer.from(JSON.stringify(Data)).toString("base64url");
};

const Token = function (Uid) {
  const Now = Math.floor(Date.now() / 1000);
  return Segment({ alg: "none", typ: "JWT" }) + "." + Segment({ iss: "https://securetoken.google.com/" + Project, aud: Project, auth_time: Now, user_id: Uid, sub: Uid, iat: Now, exp: Now + 3600, firebase: { identities: {}, sign_in_provider: "password" } }) + ".";
};

const Driver = function (Uid) {
  return Rest.Create({ Base: "http://" + Host + "/v1", Project: Project, Uid: Uid, Token: async function () { return Token(Uid); } });
};

const Reset = async function () {
  const Response = await fetch("http://" + Host + "/emulator/v1/projects/" + Project + "/databases/(default)/documents", { method: "DELETE" });
  if (!Response.ok) throw new Error("emulator reset failed");
};

const Memory = function () {
  const Data = new Map();
  const Watches = new Set();
  const Tell = function (Path) {
    const Cut = Path.lastIndexOf("/");
    Watches.forEach(function (Entry) {
      if (Entry.Path === Path.slice(0, Cut)) Entry.Handler(Path.slice(Cut + 1), Data.has(Path) ? Data.get(Path) : null);
    });
  };
  return {
    Data: Data,
    Mark: async function (Path, Value) { Data.set(Path, Value); Tell(Path); },
    Remove: async function (Path) { Data.delete(Path); Tell(Path); },
    Leave: async function () {},
    Watch: function (Path, Handler) {
      const Entry = { Path: Path, Handler: Handler };
      Watches.add(Entry);
      Data.forEach(function (Value, Key) { if (Key.startsWith(Path + "/") && Key.indexOf("/", Path.length + 1) === -1) Handler(Key.slice(Path.length + 1), Value); });
      return function () { Watches.delete(Entry); };
    },
    Offline: function () {},
    Online: function () {}
  };
};

let Wires = Memory();

const Phone = function () {
  const Made = { Mics: [], Speakers: [], Tones: 0 };
  Made.Can = function () { return true; };
  Made.Speaker = function () {
    const Ear = { Heard: [], Stopped: false };
    Ear.Play = function (Who, Bytes) { Ear.Heard.push([Who, Bytes[0]]); };
    Ear.Level = function () { return 0.5; };
    Ear.Drop = function () {};
    Ear.Stop = function () { Ear.Stopped = true; };
    Made.Speakers.push(Ear);
    return Ear;
  };
  Made.Mic = async function (Take) {
    const Mic = { Take: Take, Muted: false, Stopped: false };
    Mic.Mute = function (On) { Mic.Muted = On; };
    Mic.Stop = function () { Mic.Stopped = true; };
    Made.Mics.push(Mic);
    return Mic;
  };
  Made.Tone = function () { Made.Tones++; return function () { Made.Tones--; }; };
  return Made;
};
let Blobs = 0;

Test.beforeEach(async function () {
  Wires = Memory();
  await Reset();
});

class Node {
  constructor(Tag, Value) {
    this.tagName = Tag.toUpperCase();
    this.Value = Value;
    this.children = [];
    this.Listeners = {};
    this.value = "";
    this.checked = false;
    this.style = {};
  }

  get firstChild() {
    return this.children[0] || null;
  }

  get textContent() {
    return this.tagName === "#TEXT" ? this.Value : this.children.map(function (Kid) { return Kid.textContent; }).join("");
  }

  set textContent(Text) {
    this.children = [new Node("#text", String(Text))];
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

  click() {
    (this.Listeners.click || []).forEach(function (Work) { Work({ target: this }); }, this);
  }

  focus() {}

  getBoundingClientRect() {
    return { left: 0, top: 0, width: 360, height: 640 };
  }

  getContext() {
    const Calls = this.Calls = this.Calls || [];
    return new Proxy({}, { get: function (Target, Key) { return Key in Target ? Target[Key] : function () { Calls.push(String(Key)); }; }, set: function (Target, Key, Value) { Target[Key] = Value; return true; } });
  }
}

const Document = {
  createElement: function (Tag) { return new Node(Tag); },
  createTextNode: function (Text) { return new Node("#text", Text); },
  body: new Node("body")
};

const Walk = function (Start, Visit) {
  Visit(Start);
  Start.children.forEach(function (Kid) { Walk(Kid, Visit); });
};

const All = function (Start, Match) {
  const Found = [];
  Walk(Start, function (Item) { if (Match(Item)) Found.push(Item); });
  return Found;
};

const Landed = function (Run) {
  return Until(function () { return Named(Run.Root, "Account").length === 0 && Run.Root.textContent.includes("Sup General"); }, "signed in", Run.Root);
};

const Profiled = async function () {
  const Run = await Launch(null);
  Fill(Run.Root, "Username", "terms" + Math.floor(Math.random() * 1e6));
  Fill(Run.Root, "Password", "secret12");
  Fill(Run.Root, "Confirm Password", "secret12");
  Submit(Run.Root);
  await Until(function () { return All(Run.Root, function (Item) { return String(Item.className).split(" ").indexOf("Profile5") !== -1; }).length === 1; }, "profile step", Run.Root);
  return Run;
};

const Agree = function (Start) {
  const Box = All(Start, function (Item) { return Item.tagName === "INPUT" && Item.type === "checkbox"; })[0];
  Box.checked = true;
};

const Submit = function (Start) {
  const Found = All(Start, function (Item) { return Item.tagName === "BUTTON" && String(Item.className).split(" ")[0] === "Go"; })[0];
  if (!Found) throw new Error("No submit button");
  Found.click();
};

const Click = function (Start, Text, Index) {
  const Match = function (Item) { return Item.tagName === "BUTTON" && (Item.textContent === Text || Item.ariaLabel === Text); };
  const Found = All(Start, Match).concat(Start.SideRef ? All(Start.SideRef, Match) : [])[Index || 0];
  if (!Found) throw new Error("No button " + Text + " in: " + Start.textContent.slice(0, 400));
  Found.click();
};

const Input = function (Start, Label) {
  const Bare = All(Start, function (Item) { return (Item.tagName === "INPUT" || Item.tagName === "TEXTAREA") && Item.placeholder === Label; })[0];
  if (Bare) return Bare;
  const Found = All(Start, function (Item) { return Item.tagName === "LABEL" && Item.textContent.startsWith(Label); })[0];
  if (!Found) throw new Error("No field " + Label);
  return Found.children[Found.children.length - 1];
};

const Fill = function (Start, Label, Value) {
  Input(Start, Label).value = Value;
};

const Until = async function (Check, What, Root) {
  const Stop = Date.now() + 8000;
  for (;;) {
    let Good = false;
    try {
      Good = Check();
    } catch (Problem) {
      Good = false;
    }
    if (Good) return;
    if (Date.now() > Stop) throw new Error("Timed out waiting for " + (What || Check.toString()) + (Root ? " | page: " + Root.textContent.slice(0, 600) : ""));
    await new Promise(function (Done) { setTimeout(Done, 15); });
  }
};

const Alerted = function (Run, Code) {
  return Shows(Run.BodyRef, "Sup Error E" + Code + ". Ask Support.");
};

const Told = function (Run, Text) {
  return Until(function () { return All(Run.BodyRef, function (Item) { return String(Item.className).split(" ")[0] === "Pill7"; }).some(function (Item) { return Item.textContent === Text; }); }, "pill: " + Text, Run.BodyRef);
};

const Shows = function (Root, Text) {
  return Until(function () { return Root.textContent.includes(Text); }, "text: " + Text, Root);
};

const Launch = async function (Uid, Settings) {
  const Root = new Node("div");
  Root.SideRef = new Node("nav");
  Root.BodyRef = new Node("body");
  const Stored = { SupOpening: "26.12.3" };
  const Keys = [];
  const Win = {
    addEventListener: function (Name, Work) { if (Name === "keydown") Keys.push(Work); },
    localStorage: { removeItem: function (Key) { delete Stored[Key]; } }
  };
  const State = { Watcher: null, Users: [], Service: null };
  const Service = {
    Watch: function (Callback) { State.Watcher = Callback; Callback(Uid ? { Uid: Uid, Email: Uid + "@x.test" } : null); return function () {}; },
    SignIn: async function (Email) { State.Users.push(Email); State.Watcher({ Uid: Email.split("@")[0], Email: Email }); },
    SignUp: async function (Email) { State.Users.push(Email); State.Watcher({ Uid: Email.split("@")[0], Email: Email }); },
    SignOut: async function () { State.Watcher(null); },
    Drop: async function () { State.Dropped = (State.Dropped || 0) + 1; State.Watcher(null); },
    Driver: function (Who) { return Driver(Who); },
    Live: async function () { return Wires; }
  };
  State.Service = Service;
  const Context = Vm.createContext({ document: Document, console: console, crypto: require("node:crypto").webcrypto, btoa: btoa, atob: atob, Promise: Promise, Date: Date, setTimeout: setTimeout, clearTimeout: clearTimeout, Blob: Blob, URL: { createObjectURL: function () { return "blob:sup/" + (++Blobs); }, revokeObjectURL: function () {} } });
  for (const Name of Order) Vm.runInContext(Fs.readFileSync(Path.join(Zero, Name + ".js"), "utf8"), Context, { filename: Name + ".js" });
  const Setup = Vm.runInContext("Setup", Context);
  const Wanted = Object.assign({ Home: "Chats", Version: Setup.Version, Marker: Setup.Marker, Firebase: Setup.Firebase, Emulator: null }, Settings || {});
  const Link = { Start: async function (Given) { Started.push(Given); return Service; } };
  const Handle = await Vm.runInContext("App", Context).Start({ Root: Root, Side: Root.SideRef, Body: Root.BodyRef, Setup: Wanted, Link: Link, Window: Win, Pick: (Settings || {}).Pick, Fade: (Settings || {}).Fade, Gear: (Settings || {}).Gear, Phone: (Settings || {}).Phone || Phone() });
  return { Go: Handle.Go, Root: Root, SideRef: Root.SideRef, BodyRef: Root.BodyRef, Stored: Stored, State: State, Press: function (Key, Extra) { Keys.forEach(function (Work) { Work(Object.assign({ key: Key, target: { tagName: "BODY" } }, Extra || {})); }); } };
};

const Person = async function (Uid, Name) {
  const Cloud = require("../Zero/Cloud.js");
  const Mine = Cloud.Create(Driver(Uid));
  await Mine.Register(Uid, Name || Uid);
  return Mine;
};

const Admin = function (Uid) {
  return Rest.Create({ Base: "http://" + Host + "/v1", Project: Project, Uid: "owner", Token: async function () { return "owner"; } }).Commit([{ Kind: "Set", Path: "Admins/" + Uid, Data: { At: Model.Now } }]);
};

Test("an unconfigured build says it is not connected", async function () {
  const Run = await Launch("alice", { Firebase: null, Emulator: null });
  Assert.ok(Run.Root.textContent.includes("Not connected"));
});

Test("signed out shows sign in, and signing in leads to profile setup for a new person", async function () {
  const Run = await Launch(null);
  Assert.ok(Run.Root.textContent.includes("Sign In"));
  Fill(Run.Root, "Username", "zed");
  Fill(Run.Root, "Password", "secret12");
  Fill(Run.Root, "Confirm Password", "secret12");
  Assert.ok(!Run.Root.textContent.includes("TOS"));
  Submit(Run.Root);
  await Until(function () { return All(Run.Root, function (Item) { return String(Item.className).split(" ").indexOf("Profile5") !== -1; }).length === 1; }, "profile step", Run.Root);
  Assert.equal(await Driver("zed").Get("Users/zed/Terms/26.12.3"), null);
  Assert.ok(Run.Root.textContent.includes("@zed"));
  Assert.throws(function () { Input(Run.Root, "Username"); });
  Fill(Run.Root, "Name", "Zed");
  Fill(Run.Root, "Bio", "hi there");
  Agree(Run.Root);
  Submit(Run.Root);
  await Landed(Run);
  const Signed = await Driver("zed").Get("Users/zed/Terms/26.12.3");
  Assert.equal(Signed.Data.Version, "26.12.3");
  Assert.ok(Signed.Data.At > 0);
  Assert.equal((await Driver("zed").Get("Users/zed")).Data.Bio, "hi there");
  const Seen = await Driver("zed").Get("Handles/zed");
  Assert.equal(Seen.Data.Uid, "zed");
});

Test("usernames: sign up turns a username into a hidden login, refuses bad ones before asking, and sign in takes the same username", async function () {
  const Run = await Launch(null);
  Fill(Run.Root, "Username", "No Spaces");
  Fill(Run.Root, "Password", "secret12");
  Fill(Run.Root, "Confirm Password", "secret12");
  Submit(Run.Root);
  await Told(Run, "Usernames Are 3 To 20 Of a-z, 0-9 And _.");
  Fill(Run.Root, "Username", Buffer.from("bjFnZ2Vy", "base64").toString());
  Submit(Run.Root);
  await Told(Run, "Pick A Different Username.");
  Assert.deepEqual(Run.State.Users, []);
  Fill(Run.Root, "Username", "@Ann_1");
  Submit(Run.Root);
  await Until(function () { return All(Run.Root, function (Item) { return String(Item.className).split(" ").indexOf("Profile5") !== -1; }).length === 1; }, "profile step", Run.Root);
  Assert.deepEqual(Run.State.Users, ["ann_1@sup.invalid"]);
  Assert.ok(Run.Root.textContent.includes("@ann_1"));
});

Test("an older account picks a username on the profile step, and a taken one is reported in a pill", async function () {
  await Person("alice", "Alice");
  const Run = await Launch("bob");
  await Until(function () { return All(Run.Root, function (Item) { return String(Item.className).split(" ").indexOf("Profile5") !== -1; }).length === 1; }, "profile step", Run.Root);
  Fill(Run.Root, "Username", "alice");
  Fill(Run.Root, "Name", "Bob");
  Agree(Run.Root);
  Submit(Run.Root);
  await Shows(Run.BodyRef, "Sup Error E");
  Fill(Run.Root, "Username", "bobby");
  Submit(Run.Root);
  await Landed(Run);
  Assert.equal((await Driver("bob").Get("Users/bob")).Data.Handle, "bobby");
});

Test("direct chat flow", async function () {
  await Person("alice", "Alice");
  await Person("bob", "Bob");
  const Run = await Launch("alice");
  await Landed(Run);
  Fill(Run.Root, "Handle", "bob");
  Click(Run.Root, "Open");
  await Until(function () { return All(Run.Root, function (Item) { return Item.tagName === "TEXTAREA"; }).length === 1; }, "thread open", Run.Root);
  const Box = All(Run.Root, function (Item) { return Item.tagName === "TEXTAREA"; })[0];
  Box.value = "hello bob";
  Click(Run.Root, "Send");
  await Shows(Run.Root, "hello bob");
  await Until(function () { return Named(Run.Root, "Msg").length === 1 && !Named(Run.Root, "Msg")[0].className.includes("Wait"); }, "delivered", Run.Root);
  Click(Run.Root, "👍");
  await Shows(Run.Root, "👍 1");
  Click(Run.Root, "Edit");
  Assert.equal(Box.value, "hello bob");
  Assert.ok(Run.Root.textContent.includes("Editing Message"));
  Box.value = "hello again";
  Click(Run.Root, "Send");
  await Shows(Run.Root, "hello again");
  await Shows(Run.Root, "Edited");
  Assert.equal(Box.value, "");
  Click(Run.Root, "Reply");
  Box.value = "a reply";
  Click(Run.Root, "Send");
  await Until(function () { return Named(Run.Root, "Gist").some(function (Item) { return Item.textContent === "hello again"; }); }, "quote", Run.Root);
  Click(Run.Root, "Delete For Everyone");
  await Shows(Run.Root, "You Deleted This Message");
  const Bob = await Launch("bob");
  await Until(function () { return Named(Bob.Root, "Convo").length === 2; }, "solo row", Bob.Root);
  Named(Bob.Root, "Convo")[0].click();
  await Shows(Bob.Root, "a reply");
  await Shows(Bob.Root, "This Message Was Deleted");
});

Test("group chat: create, rename, add, remove, leave", async function () {
  await Person("alice", "Alice");
  await Person("bob", "Bob");
  await Person("carol", "Carol");
  const Run = await Launch("alice");
  await Landed(Run);
  Click(Run.Root, "New Chat");
  Click(Run.Root, "GC");
  Fill(Run.Root, "GC name", "Trio");
  Fill(Run.Root, "Handles, comma separated", "bob");
  Click(Run.Root, "Create");
  await Until(function () { return Named(Run.Root, "Flow").length === 1; }, "squad open", Run.Root);
  Assert.ok(Run.Root.textContent.includes("2 Members"));
  const Leaves = function () { return All(Run.Root, function (Item) { return Item.tagName === "BUTTON" && Item.textContent === "Leave"; }).length; };
  Assert.equal(Named(Run.Root, "Split")[0].className, "Split");
  Click(Run.Root, "Details");
  Assert.equal(Named(Run.Root, "Split")[0].className, "Split Open");
  Assert.equal(Named(Run.Root, "Who2")[0].className, "Who2 On");
  Assert.ok(Run.Root.textContent.includes("Permissions"));
  Assert.ok(Run.Root.textContent.includes("Owner"));
  Fill(Run.Root, "Rename", "Trio2");
  Click(Run.Root, "Rename");
  await Until(function () { return Named(Run.Root, "Flow").length === 1 && Run.Root.textContent.includes("Trio2"); }, "renamed", Run.Root);
  Fill(Run.Root, "Add handles", "carol");
  Click(Run.Root, "Add");
  await Until(function () { return Run.Root.textContent.includes("Carol"); }, "carol joined");
  Click(Run.Root, "Remove", 1);
  await Until(function () { return !Run.Root.textContent.includes("Carol") && Run.Root.textContent.includes("Make owner"); }, "carol removed", Run.Root);
  Assert.equal(Leaves(), 0);
  Assert.equal(Named(Run.Root, "Split")[0].className, "Split Open");
  Click(Run.Root, "Make owner");
  await Until(function () { return Leaves() === 1; }, "owner handed over", Run.Root);
  Assert.ok(!Run.Root.textContent.includes("Settings"));
  Click(Run.Root, "Leave");
  await Landed(Run);
});

Test("servers: found, channels, post, invite, join from discover, moderation", async function () {
  await Person("alice", "Alice");
  await Person("bob", "Bob");
  const Run = await Launch("alice");
  await Landed(Run);
  Run.Go("Servers");
  await Shows(Run.Root, "You have not joined any servers");
  Fill(Run.Root, "Name", "Den");
  Click(Run.Root, "Create", 0);
  await Shows(Run.Root, "Den (Owner)");
  await Shows(Run.Root, "#general");
  Fill(Run.Root, "Channel name", "news");
  All(Run.Root, function (Item) { return Item.tagName === "SELECT"; })[0].value = "Board";
  Click(Run.Root, "Open channel");
  await Shows(Run.Root, "#news (board)");
  Click(Run.Root, "#general");
  await Shows(Run.Root, "#general");
  All(Run.Root, function (Item) { return Item.tagName === "TEXTAREA"; })[0].value = "welcome";
  Click(Run.Root, "Send");
  await Shows(Run.Root, "welcome");
  Click(Run.Root, "Back to server");
  await Shows(Run.Root, "Invites");
  Click(Run.Root, "Create invite");
  await Until(function () { return Run.Root.textContent.includes("expires"); }, "invite listed", Run.Root);
  Click(Run.Root, "#news (board)");
  await Shows(Run.Root, "#news");
  All(Run.Root, function (Item) { return Item.tagName === "TEXTAREA"; })[0].value = "board post";
  Click(Run.Root, "Send");
  await Shows(Run.Root, "board post");
  Click(Run.Root, "Comments");
  await Until(function () { return All(Run.Root, function (Item) { return Item.tagName === "TEXTAREA"; }).length === 2; }, "comment box");
  const Boxes = All(Run.Root, function (Item) { return Item.tagName === "TEXTAREA"; });
  Boxes[1].value = "nice";
  Click(Run.Root, "Send", 1);
  await Shows(Run.Root, "nice");

  const Bob = await Launch("bob");
  await Shows(Bob.Root, "Sup General");
  Bob.Go("Servers");
  await Shows(Bob.Root, "Den");
  Click(Bob.Root, "Join");
  await Shows(Bob.Root, "Den (Member)");
  await Shows(Bob.Root, "#general");
  Click(Bob.Root, "#general");
  await Shows(Bob.Root, "welcome");
  Click(Bob.Root, "Back to server");
  await Shows(Bob.Root, "Members");
  Click(Bob.Root, "Leave server");
  await Shows(Bob.Root, "You have not joined any servers");

  Click(Run.Root, "Back to server");
  await Shows(Run.Root, "Members");
  await Until(function () { return !Run.Root.textContent.includes("Bob"); }, "bob gone");
});

Test("servers: join with an invite code, ranks, kick, ban, unban, transfer", async function () {
  const Alice = await Person("alice", "Alice");
  await Person("bob", "Bob");
  const Home = await Alice.Found("Vault", false, "");
  const Code = await Alice.Summon(Home, 7);
  const Bob = await Launch("bob");
  await Shows(Bob.Root, "Sup General");
  Bob.Go("Servers");
  await Shows(Bob.Root, "Join with an invite");
  Fill(Bob.Root, "Invite code", Code);
  Click(Bob.Root, "Join", 0);
  await Shows(Bob.Root, "Vault (Member)");
  const Run = await Launch("alice");
  await Landed(Run);
  Run.Go("Servers");
  await Shows(Run.Root, "Vault");
  Click(Run.Root, "Vault");
  await Shows(Run.Root, "Bob");
  All(Run.Root, function (Item) { return Item.tagName === "SELECT"; })[0].value = "Mod";
  Click(Run.Root, "Set rank");
  await Until(function () { return Run.Root.textContent.includes("Mod"); }, "rank");
  const Why = All(Run.Root, function (Item) { return Item.tagName === "INPUT" && Item.placeholder === "reason"; })[0];
  Why.value = "spam";
  Click(Run.Root, "Ban");
  await Shows(Run.Root, "Banned");
  await Until(function () { return Run.Root.textContent.includes("spam"); }, "ban listed");
  Click(Run.Root, "Unban");
  await Until(function () { return !Run.Root.textContent.includes("spam"); }, "unbanned");
  Bob.Go("Servers");
  await Shows(Bob.Root, "You have not joined any servers");
});

Test("board: admins post, pin, edit, delete; everyone reacts and comments", async function () {
  await Person("alice", "Alice");
  await Person("bob", "Bob");
  await Admin("alice");
  const Run = await Launch("alice");
  await Landed(Run);
  Run.Go("Board");
  await Shows(Run.Root, "No news yet");
  Fill(Run.Root, "Title", "Rules");
  Fill(Run.Root, "Text", "be kind");
  Click(Run.Root, "Post");
  await Shows(Run.Root, "be kind");
  Click(Run.Root, "Pin");
  await Shows(Run.Root, "📌 Rules");
  const Bob = await Launch("bob");
  await Shows(Bob.Root, "Sup General");
  Bob.Go("Board");
  await Shows(Bob.Root, "be kind");
  Assert.ok(!Bob.Root.textContent.includes("Post News"));
  Click(Bob.Root, "🔥");
  await Shows(Bob.Root, "🔥 1");
  Click(Bob.Root, "Comments");
  await Until(function () { return All(Bob.Root, function (Item) { return Item.tagName === "TEXTAREA"; }).length === 1; }, "comment box");
  All(Bob.Root, function (Item) { return Item.tagName === "TEXTAREA"; })[0].value = "agreed";
  Click(Bob.Root, "Send");
  await Shows(Bob.Root, "agreed");
  Click(Run.Root, "Delete");
  await Shows(Run.Root, "(deleted)");
});

Test("stacks: write, publish, read, comment, unpublish, delete", async function () {
  await Person("alice", "Alice");
  await Person("bob", "Bob");
  const Run = await Launch("alice");
  await Landed(Run);
  Run.Go("Stacks");
  await Shows(Run.Root, "No articles");
  Click(Run.Root, "Write an article");
  Fill(Run.Root, "Title", "On Sup");
  Fill(Run.Root, "Subtitle", "a note");
  Fill(Run.Root, "Body", "long text");
  Fill(Run.Root, "Tags", "news, sup");
  Click(Run.Root, "Save");
  await Shows(Run.Root, "On Sup [Draft]");
  Click(Run.Root, "Publish");
  await Shows(Run.Root, "On Sup [Published]");
  Click(Run.Root, "Edit");
  await Until(function () { return Input(Run.Root, "Body").value === "long text"; }, "form loaded", Run.Root);
  Fill(Run.Root, "Body", "longer text");
  Click(Run.Root, "Save");
  await Shows(Run.Root, "longer text");
  const Bob = await Launch("bob");
  await Shows(Bob.Root, "Sup General");
  Bob.Go("Stacks");
  await Shows(Bob.Root, "On Sup");
  Fill(Bob.Root, "Filter by tag", "sup");
  Click(Bob.Root, "Filter");
  await Shows(Bob.Root, "On Sup");
  Click(Bob.Root, "On Sup");
  await Shows(Bob.Root, "longer text");
  Click(Bob.Root, "❤️");
  await Shows(Bob.Root, "❤️ 1");
  Click(Bob.Root, "Comments");
  await Until(function () { return All(Bob.Root, function (Item) { return Item.tagName === "TEXTAREA"; }).length === 1; }, "comment box");
  All(Bob.Root, function (Item) { return Item.tagName === "TEXTAREA"; })[0].value = "good read";
  Click(Bob.Root, "Send");
  await Shows(Bob.Root, "good read");
  Click(Run.Root, "Unpublish");
  await Shows(Run.Root, "On Sup [Draft]");
  Click(Run.Root, "Delete");
  await Shows(Run.Root, "(deleted)");
});

Test("forums: admin creates, member starts a thread, mods pin, lock and move", async function () {
  await Person("alice", "Alice");
  await Person("bob", "Bob");
  await Admin("alice");
  const Run = await Launch("alice");
  await Landed(Run);
  Run.Go("Forums");
  await Shows(Run.Root, "No forums");
  Fill(Run.Root, "Name", "Hall");
  Fill(Run.Root, "Categories", "General, Help");
  Fill(Run.Root, "Moderator handles", "bob");
  Click(Run.Root, "Create");
  await Shows(Run.Root, "Hall");
  await Shows(Run.Root, "No threads");
  const Bob = await Launch("bob");
  await Shows(Bob.Root, "Sup General");
  Bob.Go("Forums");
  await Shows(Bob.Root, "Hall");
  Assert.ok(!Bob.Root.textContent.includes("Create a forum"));
  Click(Bob.Root, "Hall");
  await Shows(Bob.Root, "New thread");
  All(Bob.Root, function (Item) { return Item.tagName === "SELECT"; })[0].value = "General";
  Fill(Bob.Root, "Title", "Question");
  Fill(Bob.Root, "Text", "how?");
  Click(Bob.Root, "Start thread");
  await Shows(Bob.Root, "Question [General]");
  All(Bob.Root, function (Item) { return Item.tagName === "TEXTAREA" && Item.placeholder === "Reply"; })[0].value = "me too";
  Click(Bob.Root, "Send");
  await Shows(Bob.Root, "me too");
  Click(Bob.Root, "Pin");
  await Shows(Bob.Root, "📌");
  Click(Bob.Root, "Lock");
  await Shows(Bob.Root, "Replies (locked)");
  All(Bob.Root, function (Item) { return Item.tagName === "TEXTAREA" && Item.placeholder === "Reply"; })[0].value = "after lock";
  Click(Bob.Root, "Send");
  await Shows(Bob.BodyRef, "Sup Error E");
  Assert.ok(!Bob.Root.textContent.includes("after lock") || All(Bob.Root, function (Item) { return Item.className === "Text" && Item.textContent === "after lock"; }).length === 0);
  All(Bob.Root, function (Item) { return Item.tagName === "SELECT"; })[0].value = "Help";
  Click(Bob.Root, "Move");
  await Shows(Bob.Root, "[Help]");
  Click(Bob.Root, "Back to forum");
  await Shows(Bob.Root, "1 replies");
  Click(Run.Root, "All");
  await Shows(Run.Root, "Question");
});

Test("me: edit profile, block and unblock, sign out", async function () {
  await Person("alice", "Alice");
  await Person("bob", "Bob");
  const Run = await Launch("alice");
  await Landed(Run);
  Click(Run.Root, "Profile");
  await Until(function () { return Named(Run.Root, "Settings").length === 1 && Input(Run.Root, "Name"); }, "profile");
  Fill(Run.Root, "Name", "Alice B");
  Assert.ok(Run.Root.textContent.includes("Username @alice"));
  Assert.throws(function () { Input(Run.Root, "Handle"); });
  Click(Run.Root, "Save");
  await Until(async function () { return true; });
  await Until(function () { return Run.Root.textContent.includes("Sup General"); }, "restarted");
  Click(Run.Root, "Profile");
  await Until(function () { return Input(Run.Root, "Name").value === "Alice B"; }, "name saved");
  Assert.equal((await Driver("alice").Get("Handles/alice")).Data.Uid, "alice");
  Click(Run.Root, "Privacy");
  await Shows(Run.Root, "Nobody blocked");
  Fill(Run.Root, "Block a handle", "bob");
  Click(Run.Root, "Block");
  await Shows(Run.Root, "Unblock");
  Click(Run.Root, "Unblock");
  await Shows(Run.Root, "Nobody blocked");
  Click(Run.Root, "Sign out");
  await Shows(Run.Root, "Sign In");
});

Test("temporary R hotkey clears the opening marker, except in a field or with a modifier", async function () {
  await Person("alice", "Alice");
  const Run = await Launch("alice");
  await Landed(Run);
  Run.Press("r", { target: { tagName: "INPUT" } });
  Run.Press("r", { metaKey: true });
  Assert.ok("SupOpening" in Run.Stored);
  Run.Press("R");
  Assert.ok(!("SupOpening" in Run.Stored));
  await Shows(Run.Root, "Intro will replay on the next reload");
});

Test("every tab renders for a signed in admin without a screen failure", async function () {
  await Person("alice", "Alice");
  await Admin("alice");
  const Run = await Launch("alice");
  await Landed(Run);
  for (const Name of ["Servers", "Board", "Stacks", "Forums", "Me", "Chats", "Sups"]) {
    Run.Go(Name);
    await Until(function () { return !Run.Root.textContent.includes("Screen failed"); }, Name);
    Assert.ok(!Run.Root.textContent.includes("Screen failed"), Name);
  }
});

Test("the app connects to the project the remote file picked, and Profile never names it", async function () {
  await Person("alice", "Alice");
  const Chosen = { Firebase: { apiKey: "k", authDomain: "d", projectId: "unifiswitcherii", appId: "a" }, Project: "unifiswitcherii", Serial: 4, From: "Remote" };
  const Run = await Launch("alice", { Pick: async function () { return Chosen; } });
  await Landed(Run);
  Assert.equal(Started[Started.length - 1].Firebase.projectId, "unifiswitcherii");
  Click(Run.Root, "Profile");
  await Until(function () { return Named(Run.Root, "Settings").length === 1; }, "profile", Run.Root);
  Click(Run.Root, "About");
  await Shows(Run.Root, "Sup 26.12.3");
  Assert.ok(!/firebase|unifi|backend/i.test(Run.Root.textContent));
});

Test("if the picker throws, the app still starts on the built-in project", async function () {
  await Person("alice", "Alice");
  const Run = await Launch("alice", { Pick: async function () { throw new Error("boom"); } });
  await Landed(Run);
  Assert.equal(Started[Started.length - 1].Firebase.projectId, "unifiswitcheri");
});

Test("Account opens on Sign Up, on the left, and the tabs slide, fold the extras and crossfade the button word, never cutting", async function () {
  const Run = await Launch(null);
  const Pick = function (Name) { return All(Run.Root, function (Item) { return String(Item.className).split(" ")[0] === Name; })[0]; };
  const Tabs = All(Run.Root, function (Item) { return Item.tagName === "BUTTON" && String(Item.className).split(" ")[0] === "Tab"; });
  Assert.deepEqual(Tabs.map(function (Item) { return Item.textContent; }), ["Sign Up", "Sign In"]);
  Assert.equal(Tabs[0].className, "Tab On");
  Assert.equal(All(Run.Root, function (Item) { return Item.className === "Fold Form"; }).length, 1);
  const Words = All(Run.Root, function (Item) { return String(Item.className).split(" ")[0] === "Word"; });
  Assert.equal(Words.map(function (Item) { return Item.textContent; }).join("|"), "Sign In|Sign Up");
  Assert.equal(Words[0].className, "Word");
  Assert.equal(Words[1].className, "Word On");
  Click(Run.Root, "Sign In", 0);
  Assert.equal(Tabs[1].className, "Tab On");
  Assert.equal(Tabs[0].className, "Tab");
  Assert.equal(All(Run.Root, function (Item) { return Item.className === "Fold Form Shut"; }).length, 1);
  Assert.equal(Words[0].className, "Word On");
  Assert.equal(Words[1].className, "Word");
  Click(Run.Root, "Sign Up");
  Assert.equal(Tabs[0].className, "Tab On");
  Assert.equal(All(Run.Root, function (Item) { return Item.className === "Fold Form"; }).length, 1);
  Assert.ok(!Run.Root.textContent.includes("Sup 26.12.3"));
  Assert.equal(All(Run.Root, function (Item) { return Item.textContent === "Account"; }).length, 0);
  ["Username", "Password", "Confirm Password"].forEach(function (Name) { Assert.equal(Input(Run.Root, Name).placeholder, Name); });
  Assert.equal(All(Run.Root, function (Item) { return Item.className === "Cap"; }).length, 0);
  Assert.deepEqual(All(Run.Root, function (Item) { return Item.tagName === "CANVAS"; }).map(function (Item) { return Item.className.split(" ")[0] + (Item.className.split(" ")[1] ? " " + Item.className.split(" ")[1] : ""); }).sort(), ["Logo5"]);
  Assert.equal(All(Run.Root, function (Item) { return Item.ariaLabel === "Welcome to Sup"; }).length, 1);
});

Test("Account: spacing is one even gap, because the folds are the only things that come and go", async function () {
  const Run = await Launch(null);
  const Card = All(Run.Root, function (Item) { return String(Item.className).split(" ")[0] === "Card"; })[0];
  const Kinds = Card.children.map(function (Item) { return String(Item.className).split(" ")[0]; });
  Assert.deepEqual(Kinds, ["Tabs", "Field", "Field", "Fold", "Go"]);
  const Sheet = Fs.readFileSync(Path.join(Zero, "Shell.html"), "utf8");
  Assert.ok(/\.Card \{[^}]*display: flex; flex-direction: column; gap: 12px/.test(Sheet));
  Assert.ok(/\.Card \.Field \{ margin: 0; \}/.test(Sheet));
  Assert.ok(/\.Fold\.Shut \{[^}]*margin-top: -12px/.test(Sheet));
  Assert.ok(/\.Inner \{[^}]*gap: 12px/.test(Sheet));
});

Test("Account: sign up has no TOS, and the profile step after it needs a name and the TOS ticked, and records the agreement only once it is ticked", async function () {
  const Run = await Launch(null);
  Assert.equal(All(Run.Root, function (Item) { return Item.tagName === "INPUT" && Item.type === "checkbox"; }).length, 0);
  Assert.ok(!Run.Root.textContent.includes("TOS"));
  Fill(Run.Root, "Username", "fox");
  Fill(Run.Root, "Password", "secret12");
  Fill(Run.Root, "Confirm Password", "secret12");
  Submit(Run.Root);
  await Until(function () { return All(Run.Root, function (Item) { return String(Item.className).split(" ").indexOf("Profile5") !== -1; }).length === 1; }, "profile step", Run.Root);
  Assert.deepEqual(Run.State.Users, ["fox@sup.invalid"]);
  Assert.ok(Run.Root.textContent.includes("I Agree To The TOS."));
  const Box = All(Run.Root, function (Item) { return Item.tagName === "INPUT" && Item.type === "checkbox"; })[0];
  Assert.equal(Box.checked, false);
  Submit(Run.Root);
  await Told(Run, "Enter Your Name.");
  Fill(Run.Root, "Name", "Fox");
  Submit(Run.Root);
  await Told(Run, "Agree To The TOS To Continue.");
  Assert.equal(await Driver("fox").Get("Users/fox"), null);
  Assert.equal(await Driver("fox").Get("Users/fox/Terms/26.12.3"), null);
  Agree(Run.Root);
  Submit(Run.Root);
  await Landed(Run);
  Assert.equal((await Driver("fox").Get("Users/fox/Terms/26.12.3")).Data.Version, "26.12.3");
  Assert.equal((await Driver("fox").Get("Users/fox")).Data.Name, "Fox");
});

Test("Profile step: a picked photo shows at once, Remove takes it back, and the photo is uploaded as the face once the profile is made", async function () {
  const Jpeg = new Uint8Array(3000).fill(5);
  Jpeg.set([0xff, 0xd8, 0xff, 0xe0]);
  const Run = await Launch(null, { Gear: { Square: async function () { return Jpeg; } } });
  Fill(Run.Root, "Username", "pix");
  Fill(Run.Root, "Password", "secret12");
  Fill(Run.Root, "Confirm Password", "secret12");
  Submit(Run.Root);
  await Until(function () { return All(Run.Root, function (Item) { return String(Item.className).split(" ").indexOf("Profile5") !== -1; }).length === 1; }, "profile step", Run.Root);
  const Picker = All(Run.Root, function (Item) { return Item.tagName === "INPUT" && Item.type === "file"; })[0];
  const Pick = function () { Picker.files = [{ name: "me.jpg", type: "image/jpeg" }]; Fire(Picker, "change"); };
  const Says = function () { return All(Named(Run.Root, "Pick5")[0], function (Item) { return Item.className === "Word On"; })[0].textContent; };
  Assert.equal(Says(), "Upload Photo");
  Assert.equal(Named(Run.Root, "Clear5")[0].className, "Clear5 Gone5");
  Pick();
  await Until(function () { return Says() === "Replace Photo"; }, "replace");
  Assert.equal(Named(Run.Root, "Clear5")[0].className, "Clear5");
  Assert.equal(All(Named(Run.Root, "Face5")[0], function (Item) { return Item.tagName === "IMG"; }).length, 1);
  Click(Run.Root, "Remove");
  await Until(function () { return Says() === "Upload Photo"; }, "upload");
  Assert.equal(All(Named(Run.Root, "Face5")[0], function (Item) { return Item.tagName === "IMG"; }).length, 0);
  Pick();
  await Until(function () { return Says() === "Replace Photo"; }, "replace again");
  Fill(Run.Root, "Name", "Pix");
  Agree(Run.Root);
  Submit(Run.Root);
  await Landed(Run);
  const Mine = (await Driver("pix").Get("Users/pix")).Data;
  Assert.ok(/^[A-Za-z0-9]{20}$/.test(Mine.Avatar));
});

Test("Account: mismatched passwords are refused before any request, an error pill rises in, and Enter submits", async function () {
  const Run = await Launch(null);
  const Pills = function () { return All(Run.BodyRef, function (Item) { return String(Item.className).split(" ")[0] === "Alert"; }); };
  Assert.equal(Pills().length, 0);
  Fill(Run.Root, "Username", "kim");
  Fill(Run.Root, "Password", "secret12");
  Fill(Run.Root, "Confirm Password", "secret13");
  Submit(Run.Root);
  await Told(Run, "The Passwords Don't Match.");
  await Until(function () { return Pills()[0].className === "Alert D0"; }, "pill open");
  Submit(Run.Root);
  await new Promise(function (Done) { setTimeout(Done, 60); });
  Assert.equal(Pills().length, 1);
  Assert.deepEqual(Run.State.Users, []);
  Fill(Run.Root, "Confirm Password", "secret12");
  Input(Run.Root, "Confirm Password").Listeners.keydown.forEach(function (Work) { Work({ key: "Enter" }); });
  await Until(function () { return All(Run.Root, function (Item) { return String(Item.className).split(" ").indexOf("Profile5") !== -1; }).length === 1; }, "profile step", Run.Root);
  Assert.deepEqual(Run.State.Users, ["kim@sup.invalid"]);
});

Test("Account: sign up refuses short and obvious passwords in plain words, before any request", async function () {
  const Run = await Launch(null);
  Fill(Run.Root, "Username", "kim");
  Fill(Run.Root, "Password", "abc");
  Fill(Run.Root, "Confirm Password", "abc");
  Submit(Run.Root);
  await Told(Run, "Passwords Need At Least 6 Characters.");
  for (const Guess of ["password", "123456", "kim2024", "aaaaaaa", "qwerty"]) {
    Fill(Run.Root, "Password", Guess);
    Fill(Run.Root, "Confirm Password", Guess);
    Submit(Run.Root);
    await Told(Run, "Pick A Less Obvious Password.");
  }
  Assert.deepEqual(Run.State.Users, []);
  Assert.ok(!Run.BodyRef.textContent.includes("Sup Error"));
});

Test("Account: sign in failures are shown as a plain error pill", async function () {
  const Run = await Launch(null);
  Run.State.Service.SignIn = async function () { const Problem = new Error("Firebase: Error (auth/invalid-credential)."); Problem.code = "auth/invalid-credential"; throw Problem; };
  Click(Run.Root, "Sign In", 0);
  Fill(Run.Root, "Username", "kim");
  Fill(Run.Root, "Password", "nope");
  Submit(Run.Root);
  await Told(Run, "Wrong Username Or Password.");
});

Test("with a fade set, a screen change fades the page out, swaps, then fades back in, and a second change meanwhile only updates what comes next", async function () {
  await Person("alice", "Alice");
  const Run = await Launch("alice", { Fade: 60 });
  await Until(function () { return Run.Root.textContent.includes("Sup General"); }, "first screen", Run.Root);
  Run.Go("Servers");
  Assert.equal(Run.Root.className, "Out");
  Assert.ok(!Run.Root.textContent.includes("You have not joined"));
  Run.Go("Board");
  await Until(function () { return Run.Root.className === ""; }, "faded back in");
  await Shows(Run.Root, "No news yet");
  Assert.ok(!Run.Root.textContent.includes("You have not joined"));
  const Main = All(Run.Root, function (Item) { return Item.tagName === "MAIN"; })[0];
  Assert.equal(Main.className, "Rise");
});

Test("Profile step: TOS is an underlined button in the checkbox line, and it opens, and every way of closing it closes the modal", async function () {
  const Run = await Profiled();
  const Say = All(Run.Root, function (Item) { return String(Item.className).split(" ")[0] === "Say"; })[0];
  Assert.equal(Say.textContent, "I Agree To The TOS.");
  const Law = All(Say, function (Item) { return Item.tagName === "BUTTON"; })[0];
  Assert.equal(Law.textContent, "TOS");
  Assert.equal(Law.className, "Terms");
  const Modal = All(Run.Root, function (Item) { return String(Item.className).split(" ")[0] === "Modal"; })[0];
  Assert.equal(Modal.className, "Modal");
  let Stopped = 0;
  let Prevented = 0;
  Law.Listeners.click.forEach(function (Work) { Work({ preventDefault: function () { Prevented++; }, stopPropagation: function () { Stopped++; } }); });
  Assert.equal(Modal.className, "Modal Open");
  Assert.equal(Prevented, 1);
  Assert.equal(Stopped, 1);
  Assert.equal(All(Run.Root, function (Item) { return Item.type === "checkbox"; })[0].checked, false);
  Click(Run.Root, "Close");
  Assert.equal(Modal.className, "Modal");
  Law.click();
  Modal.Listeners.keydown.forEach(function (Work) { Work({ key: "x" }); });
  Assert.equal(Modal.className, "Modal Open");
  Modal.Listeners.keydown.forEach(function (Work) { Work({ key: "Escape" }); });
  Assert.equal(Modal.className, "Modal");
  Law.click();
  Modal.Listeners.click.forEach(function (Work) { Work({ target: All(Modal, function (Item) { return Item.className === "Sheet"; })[0] }); });
  Assert.equal(Modal.className, "Modal Open");
  Modal.Listeners.click.forEach(function (Work) { Work({ target: Modal }); });
  Assert.equal(Modal.className, "Modal");
});

Test("Profile step: the TOS modal shows the real limits and this version", async function () {
  const Run = await Profiled();
  const Text = All(Run.Root, function (Item) { return String(Item.className).split(" ")[0] === "Modal"; })[0].textContent;
  Assert.ok(Text.includes("Terms Of Service"));
  Assert.ok(Text.includes("Version 26.12.3"));
  Assert.ok(Text.includes("GCs of up to " + Model.Limits.Members + " people"));
  Assert.ok(!/Furry|Firebase|Firestore|Google|ARX|backend|host/i.test(Text));
  Assert.ok(Text.includes("files up to 4 MB each"));
  Assert.ok(Text.includes("at most " + Model.Limits.Files + " files"));
  Assert.ok(Text.includes("3 to 20 letters, numbers or underscores"));
  Assert.ok(Model.Limits.Handle.source.includes("{3,20}"));
});

Test("Account: signing in does not record an agreement, and a failed sign up does not leave one pending", async function () {
  await Person("alice", "Alice");
  const Run = await Launch(null);
  Run.State.Service.SignUp = async function () { throw new Error("nope"); };
  Fill(Run.Root, "Username", "bob");
  Fill(Run.Root, "Password", "secret12");
  Fill(Run.Root, "Confirm Password", "secret12");
  Submit(Run.Root);
  await Alerted(Run, 40);
  Click(Run.Root, "Sign In", 0);
  Fill(Run.Root, "Username", "alice");
  Fill(Run.Root, "Password", "secret12");
  Submit(Run.Root);
  await Until(function () { return Run.Root.textContent.includes("Sup General"); }, "signed in", Run.Root);
  Assert.equal(await Driver("alice").Get("Users/alice/Terms/26.12.3"), null);
});

Test("Account: pressing the button fades the screen at once, before the sign in answers, and a failure fades it back", async function () {
  const Run = await Launch(null, { Fade: 60 });
  let Let = null;
  Run.State.Service.SignIn = function () { return new Promise(function (Done, Fail) { Let = Fail; }); };
  await Until(function () { return Run.Root.className === "" && Run.Root.textContent.includes("Sign Up"); }, "account screen", Run.Root);
  Click(Run.Root, "Sign In", 0);
  Fill(Run.Root, "Username", "kim");
  Fill(Run.Root, "Password", "pw");
  Submit(Run.Root);
  Assert.equal(Run.Root.className, "Out");
  const Problem = new Error("x");
  Problem.code = "auth/invalid-credential";
  Let(Problem);
  await Until(function () { return Run.Root.className === ""; }, "faded back in", Run.Root);
  await Told(Run, "Wrong Username Or Password.");
});

Test("Account: a successful sign in swaps straight away once the page is already faded out", async function () {
  const Run = await Launch(null, { Fade: 400 });
  await Until(function () { return Run.Root.className === "" && Run.Root.textContent.includes("Sign Up"); }, "account screen", Run.Root);
  Click(Run.Root, "Sign In", 0);
  Fill(Run.Root, "Username", "zed");
  Fill(Run.Root, "Password", "pw");
  const Before = Date.now();
  Submit(Run.Root);
  Assert.equal(Run.Root.className, "Out");
  await Until(function () { return Run.Root.className === "" && All(Run.Root, function (Item) { return String(Item.className).split(" ").indexOf("Profile5") !== -1; }).length === 1; }, "signed in screen", Run.Root);
  Assert.ok(Date.now() - Before < 300);
});

Test("the sidebar holds the S mark, Chats, a bigger Camera in the middle, Profile and Back, the open tab is marked (Friends counts as Chats), and the home look is on only for tab screens", async function () {
  await Person("alice", "Alice");
  const Run = await Launch("alice");
  await Until(function () { return Run.Root.textContent.includes("Sup General"); }, "first screen", Run.Root);
  const Side = Run.SideRef;
  const Buttons = All(Side, function (Item) { return Item.tagName === "BUTTON"; });
  Assert.deepEqual(Buttons.map(function (Item) { return Item.ariaLabel; }), ["Chats", "Camera", "Profile", "Back"]);
  Assert.equal(Buttons[0].innerHTML, Glyphs.Chats);
  Assert.equal(Buttons[1].innerHTML, Glyphs.Camera);
  Assert.equal(Buttons[2].innerHTML, Glyphs.Circles);
  Buttons.forEach(function (Item) { Assert.ok(String(Item.innerHTML).startsWith("<svg")); });
  Assert.ok(All(Side, function (Item) { return Item.className === "Mark" && String(Item.innerHTML).includes("#25D366"); }).length === 1);
  Assert.equal(Run.BodyRef.className, "Home Flush");
  Assert.deepEqual(Buttons.slice(0, 3).map(function (Item) { return Item.className; }), ["On", "Hub", ""]);
  Click(Run.Root, "Profile");
  await Until(function () { return Buttons[2].className === "On"; }, "profile marked", Run.Root);
  Assert.deepEqual(Buttons.slice(0, 3).map(function (Item) { return Item.className; }), ["", "Hub", "On"]);
  Click(Run.Root, "Chats");
  await Until(function () { return Buttons[0].className === "On" && Run.Root.textContent.includes("Sup General"); }, "chats marked", Run.Root);
  Click(Run.Root, "Friends");
  await Shows(Run.Root, "No Friends Yet");
  Assert.equal(Buttons[0].className, "On");
  Assert.ok(!Run.Root.textContent.includes("Sup 26.12.3"));
});

Test("the Chats tab gets a green dot while a DM or GC has messages you have not opened, and loses it once you open them", async function () {
  await Person("alice", "Alice");
  const Bob = await Person("bob", "Bob");
  const DM = await Bob.Direct("alice");
  const Run = await Launch("alice", { Home: "Me" });
  const Tab = function () { return All(Run.SideRef, function (Item) { return Item.tagName === "BUTTON"; })[0]; };
  await Until(function () { return Tab().innerHTML === Glyphs.Chats; }, "quiet at first", Run.Root);
  await Bob.Send(Bob.Places.Chat(DM), "sup");
  await Until(function () { return Tab().innerHTML === Glyphs.Fresh && Tab().ariaLabel === "Chats, Unread"; }, "green dot", Run.Root);
  Assert.ok(Glyphs.Fresh.includes("#25D366"));
  Run.Go("Chat", DM);
  await Until(function () { return Tab().innerHTML === Glyphs.Chats; }, "dot gone while the chat is open", Run.Root);
  Run.Go("Me");
  await Until(function () { return Tab().innerHTML === Glyphs.Chats; }, "still gone after leaving", Run.Root);
});

Test("the Chats list is live: a new message moves its row up with the time, a green dot and the preview, and search narrows the rows", async function () {
  await Person("alice", "Alice");
  const Bob = await Person("bob", "Bob");
  const Run = await Launch("alice", { Home: "Chats" });
  await Shows(Run.Root, "Pick a Chat");
  Assert.ok(Run.Root.textContent.includes("Chats"));
  const DM = await Bob.Direct("alice");
  await Bob.Send(Bob.Places.Chat(DM), "sup alice");
  await Until(function () { return Named(Run.Root, "Convo").some(function (Row) { return Row.className.includes("New6") && Row.textContent.includes("sup alice"); }); }, "live row with the preview", Run.Root);
  const Row = Named(Run.Root, "Convo").find(function (Each) { return Each.className.includes("New6"); });
  Assert.equal(Named(Row, "Dot6").length, 1);
  Assert.ok(Named(Row, "When6")[0].textContent.length > 0);
  Assert.ok(Named(Run.Root, "Convo")[0].className.includes("New6"));
  const Box = All(Run.Root, function (Item) { return Item.ariaLabel === "Search"; })[0];
  Box.value = "zzz";
  Fire(Box, "input");
  Assert.ok(Named(Run.Root, "Convo").every(function (Each) { return Each.className.includes("Gone6"); }));
  Box.value = "sup alice";
  Fire(Box, "input");
  Assert.ok(!Row.className.includes("Gone6"));
  Row.click();
  await Until(function () { return Named(Run.Root, "Convo").every(function (Each) { return !Each.className.includes("New6"); }); }, "dot gone once opened", Run.Root);
});

Test("signed out has no sidebar look", async function () {
  const Run = await Launch(null);
  Assert.equal(Run.BodyRef.className, "");
});

const Tiles = function (Root) {
  return All(Root, function (Item) { return Item.tagName === "BUTTON" && String(Item.className).split(" ")[0] === "Tile"; });
};

Test("Parts helpers: hues and initials", function () {
  global.Dom = require("../Zero/Dom.js");
  global.Icons = require("../Zero/Icons.js");
  const Parts = require("../Zero/Parts.js");
  Assert.equal(Parts.Initials("Maya Chen"), "MC");
  Assert.equal(Parts.Initials("sam"), "S");
  Assert.equal(Parts.Initials(""), "?");
  Assert.ok(Parts.Glyphs.includes(Parts.Glyph("maya")));
  Assert.equal(Parts.Glyph("maya"), Parts.Glyph("maya"));
  Assert.equal(Parts.Glyph("maya", "🍕"), "🍕");
  Assert.ok([0, 1, 2, 3, 4].includes(Parts.Hue("maya")));
  Assert.equal(Parts.Hue("maya"), Parts.Hue("maya"));
});

const Pixels = Buffer.alloc(300, 7).toString("base64");

const Camera = function () {
  const Log = { Opened: 0, Stopped: 0, Shots: 0, Composed: 0 };
  return {
    Log: Log,
    Open: async function (Facing) { Log.Opened += 1; Log.Facing = Facing; return { Video: new Node("video"), Facing: Facing, Stop: function () { Log.Stopped += 1; }, Torch: async function (On) { Log.Torch = On; } }; },
    Shoot: async function () { Log.Shots += 1; return { Base64: Pixels, Url: "data:image/jpeg;base64," + Pixels }; },
    Compose: async function (Shot, Marks) { Log.Composed += 1; Log.Marks = Marks; return Pixels; }
  };
};

const Named = function (Root, Name) {
  return All(Root, function (Item) { return String(Item.className).split(" ")[0] === Name; });
};

const Fire = function (Item, Name, Event) {
  (Item.Listeners[Name] || []).forEach(function (Work) { Work(Object.assign({ preventDefault: function () {}, pointerId: 1 }, Event || {})); });
};

const Mode = function (Root) {
  return Named(Root, "Stage")[0].className;
};

Test("Camera: take, edit, Send To, and the other person has it waiting", async function () {
  const Alice = await Person("alice", "Alice");
  const Bob = await Person("bob", "Bob");
  const Chat = await Alice.Direct("bob");
  const Gear = Camera();
  const Run = await Launch("alice", { Home: "Sups", Gear: Gear });
  await Until(function () { return Named(Run.Root, "Stage")[0] && Mode(Run.Root) === "Stage Aim"; }, "camera aiming", Run.Root);
  Assert.equal(Gear.Log.Opened, 1);
  Click(Run.Root, "Take A Sup");
  await Until(function () { return Mode(Run.Root) === "Stage Edit"; }, "editing", Run.Root);
  Assert.equal(Gear.Log.Shots, 1);
  await Until(function () { return Named(Run.Root, "Dest").length === 1; }, "destinations", Run.Root);
  Click(Run.Root, "Send To");
  Assert.equal(Mode(Run.Root), "Stage Choose");
  Assert.ok(Named(Run.Root, "Pill").some(function (Item) { return Item.className === "Pill Hot Big2 Dim"; }));
  Named(Run.Root, "Dest")[0].click();
  Assert.equal(Named(Run.Root, "Dest")[0].className, "Dest On");
  Click(Run.Root, "Send");
  await Until(function () { return Mode(Run.Root) === "Stage Aim Thanks"; }, "sent flash", Run.Root);
  const Mail = await Bob.Waiting();
  Assert.equal(Mail.length, 1);
  Assert.equal(Mail[0].Chat, Chat);
  Assert.equal(Mail[0].Data.Author, "alice");
  Assert.equal(Gear.Log.Composed, 0);
});

Test("Camera: the frame is portrait, the shutter blinks black, and one primary take button is shown while aiming", async function () {
  await Person("alice", "Alice");
  const Run = await Launch("alice", { Home: "Sups", Gear: Camera() });
  await Until(function () { return Named(Run.Root, "Stage")[0] && Mode(Run.Root) === "Stage Aim"; }, "aiming", Run.Root);
  Assert.equal(Named(Run.Root, "Shutter").length, 1);
  Assert.equal(Named(Run.Root, "Blink")[0].className, "Blink");
  Click(Run.Root, "Take A Sup");
  await Until(function () { return Mode(Run.Root) === "Stage Edit"; }, "editing", Run.Root);
  Assert.ok(Named(Run.Root, "Blink")[0].className === "Blink Hit" || Named(Run.Root, "Blink")[0].className === "Blink");
  await Until(function () { return Named(Run.Root, "Blink")[0].className === "Blink"; }, "blink fades", Run.Root);
});

Test("Camera: drawings and text boxes are composed into the picture, undo removes them, and retake clears them", async function () {
  const Alice = await Person("alice", "Alice");
  const Bob = await Person("bob", "Bob");
  const Chat = await Alice.Direct("bob");
  const Gear = Camera();
  const Run = await Launch("alice", { Home: "Sups", Gear: Gear });
  await Until(function () { return Named(Run.Root, "Stage")[0] && Mode(Run.Root) === "Stage Aim"; }, "aiming", Run.Root);
  Click(Run.Root, "Take A Sup");
  await Until(function () { return Mode(Run.Root) === "Stage Edit"; }, "editing", Run.Root);
  Click(Run.Root, "Draw");
  Assert.equal(Mode(Run.Root), "Stage Edit Draw");
  Click(Run.Root, "Color 5");
  const Ink = Named(Run.Root, "Ink")[0];
  Fire(Ink, "pointerdown", { clientX: 36, clientY: 64 });
  Fire(Ink, "pointermove", { clientX: 180, clientY: 320 });
  Fire(Ink, "pointerup", {});
  Assert.ok(Ink.Calls.includes("stroke"));
  Click(Run.Root, "Add Text");
  Assert.equal(Mode(Run.Root), "Stage Edit");
  Assert.equal(Named(Run.Root, "Band").length, 1);
  const Band = Named(Run.Root, "Band")[0];
  All(Run.Root, function (Item) { return Item.className === "Said2"; })[0].value = " hi there ";
  Fire(Named(Run.Root, "Grip")[0], "pointerdown", {});
  Fire(Named(Run.Root, "Stage")[0], "pointermove", { clientX: 100, clientY: 160 });
  Fire(Named(Run.Root, "Stage")[0], "pointerup", {});
  Assert.equal(Band.style.top, "25%");
  Click(Run.Root, "Add Text");
  Assert.equal(Named(Run.Root, "Band").length, 2);
  Click(Run.Root, "Undo");
  Assert.equal(Named(Run.Root, "Band").length, 1);
  await Until(function () { return Named(Run.Root, "Dest").length === 1; }, "destinations", Run.Root);
  Click(Run.Root, "Send To");
  Named(Run.Root, "Dest")[0].click();
  Click(Run.Root, "Send");
  await Until(function () { return Mode(Run.Root) === "Stage Aim Thanks"; }, "sent", Run.Root);
  Assert.equal(Gear.Log.Composed, 1);
  Assert.equal(Gear.Log.Marks.Strokes.length, 1);
  Assert.equal(Gear.Log.Marks.Strokes[0].Color, "#2f6bff");
  Assert.equal(JSON.stringify(Gear.Log.Marks.Texts), JSON.stringify([{ Text: "hi there", Y: 0.25 }]));
  Assert.equal((await Bob.Waiting()).length, 1);
  Assert.equal(Named(Run.Root, "Band").length, 0);
});

Test("Camera: retake drops the picture and its marks and goes back to the live view, and Back from Send To returns to the editor", async function () {
  await Person("alice", "Alice");
  const Run = await Launch("alice", { Home: "Sups", Gear: Camera() });
  await Until(function () { return Named(Run.Root, "Stage")[0] && Mode(Run.Root) === "Stage Aim"; }, "aiming", Run.Root);
  Click(Run.Root, "Take A Sup");
  await Until(function () { return Mode(Run.Root) === "Stage Edit"; }, "editing", Run.Root);
  Click(Run.Root, "Add Text");
  Click(Run.Root, "Send To");
  Assert.equal(Mode(Run.Root), "Stage Choose");
  Click(Run.Root, "Back");
  Assert.equal(Mode(Run.Root), "Stage Edit");
  Click(Run.Root, "Retake");
  Assert.equal(Mode(Run.Root), "Stage Aim");
  Assert.equal(Named(Run.Root, "Band").length, 0);
});

Test("Camera: Paint draws strokes in a relative size and text on a band, and the pictures are cropped portrait", function () {
  global.Dom = require("../Zero/Dom.js");
  global.Icons = require("../Zero/Icons.js");
  global.Parts = require("../Zero/Parts.js");
  const Sups = require("../Zero/Sups.js");
  const Log = [];
  const Brush = new Proxy({}, { get: function (Target, Key) { return Key in Target ? Target[Key] : function () { Log.push([String(Key)].concat(Array.from(arguments))); }; }, set: function (Target, Key, Value) { Target[Key] = Value; return true; } });
  Sups.Paint(Brush, 360, 640, { Strokes: [{ Color: "#fff", Size: 0.01, Points: [[0, 0], [0.5, 0.5]] }], Texts: [{ Text: "hey", Y: 0.5 }, { Text: "", Y: 0.2 }] });
  Assert.equal(Brush.lineWidth, 3.6);
  Assert.deepEqual(Log.filter(function (Item) { return Item[0] === "lineTo"; }).map(function (Item) { return Item.slice(1); }), [[0, 0], [180, 320]]);
  Assert.equal(Log.filter(function (Item) { return Item[0] === "fillText"; }).length, 1);
  Assert.equal(Log.filter(function (Item) { return Item[0] === "fillRect"; }).length, 1);
  Assert.equal(Sups.Shades.length, 6);
});

Test("Sups: no camera shows the allow notice, and Allow Camera tries again", async function () {
  await Person("alice", "Alice");
  let Fail = true;
  const Gear = Camera();
  const Open = Gear.Open;
  Gear.Open = async function () { if (Fail) throw new Error("denied"); return Open(); };
  const Run = await Launch("alice", { Home: "Sups", Gear: Gear });
  await Until(function () { return Named(Run.Root, "Stage")[0] && Named(Run.Root, "Stage")[0].className === "Stage Dark"; }, "camera off", Run.Root);
  Assert.ok(Run.Root.textContent.includes("Camera Access Is Needed"));
  Fail = false;
  Click(Run.Root, "Allow Camera");
  await Until(function () { return Named(Run.Root, "Stage")[0].className === "Stage Aim"; }, "camera live", Run.Root);
});

Test("Sups: opening a waiting Sup shows it once, then it is gone", async function () {
  const Alice = await Person("alice", "Alice");
  const Bob = await Person("bob", "Bob");
  const Chat = await Bob.Direct("alice");
  await Bob.Snap(Chat, Pixels, "look");
  const Run = await Launch("alice", { Home: "Sups", Gear: Camera() });
  await Until(function () { return Named(Run.Root, "Gift").length === 1; }, "gift listed", Run.Root);
  Named(Run.Root, "Gift")[0].click();
  await Until(function () { return Named(Run.Root, "Viewer")[0].className === "Viewer Open"; }, "viewer open", Run.Root);
  Assert.equal(Named(Run.Root, "Shot").length, 1);
  Assert.ok(Named(Run.Root, "Cap2")[0].textContent === "look");
  Assert.ok(Run.Root.textContent.includes("Opens Once"));
  Click(Run.Root, "Close");
  Assert.equal(Named(Run.Root, "Viewer")[0] === undefined || Named(Run.Root, "Viewer")[0].className !== "Viewer Open", true);
  Assert.equal((await Alice.Waiting()).length, 0);
  Assert.equal((await Bob.Sups(Chat, 10)).length, 0);
});

Test("Camera: flip switches between the front and back cameras and stops the old one, flash toggles", async function () {
  await Person("alice", "Alice");
  const Gear = Camera();
  const Run = await Launch("alice", { Home: "Sups", Gear: Gear });
  await Until(function () { return Named(Run.Root, "Stage")[0] && Named(Run.Root, "Stage")[0].className === "Stage Aim"; }, "camera live", Run.Root);
  Assert.equal(Gear.Log.Facing, "user");
  Click(Run.Root, "Flip Camera");
  await Until(function () { return Gear.Log.Opened === 2; }, "reopened", Run.Root);
  Assert.equal(Gear.Log.Facing, "environment");
  Assert.equal(Gear.Log.Stopped, 1);
  await new Promise(function (Done) { setTimeout(Done, 30); });
  Click(Run.Root, "Flash");
  Assert.ok(Named(Run.Root, "Round").some(function (Item) { return Item.className === "Round On"; }));
  Click(Run.Root, "Take A Sup");
  await Until(function () { return Named(Run.Root, "Stage")[0].className === "Stage Edit"; }, "still taken", Run.Root);
  Assert.equal(Gear.Log.Torch, false);
});

Test("Profile: two panes like Messages, you on the left with the sections under you, and each section opens on the right", async function () {
  await Person("alice", "Alice");
  await Admin("alice");
  const Run = await Launch("alice");
  await Shows(Run.Root, "Sup General");
  Click(Run.Root, "Profile");
  await Until(function () { return Named(Run.Root, "Settings").length === 1; }, "profile", Run.Root);
  Assert.equal(Run.BodyRef.className, "Home Flush");
  Assert.ok(Named(Run.Root, "Card3")[0].textContent.includes("@alice · Admin"));
  for (const Name of ["Account", "Picture", "Privacy", "About"]) {
    Click(Run.Root, Name);
    await Until(function () { return Named(Run.Root, "Top3").some(function (Item) { return Item.textContent.startsWith(Name); }); }, Name, Run.Root);
    Assert.ok(Named(Run.Root, "Convo").some(function (Item) { return Item.className === "Convo On" && Item.ariaLabel === Name; }), Name);
  }
  Click(Run.Root, "Privacy");
  await Shows(Run.Root, "Nobody blocked");
  Assert.ok(Run.Root.textContent.includes("Sign out"));
});

Test("Camera: both free columns hold a wave canvas, and they are drawn by the same Mark as the Account", async function () {
  await Person("alice", "Alice");
  const Run = await Launch("alice", { Home: "Sups", Gear: Camera() });
  await Until(function () { return Named(Run.Root, "Rule").length === 2; }, "rule columns", Run.Root);
  const Kinds = Named(Run.Root, "Rule").map(function (Item) { return Item.children[0].className; });
  Assert.equal(JSON.stringify(Kinds), JSON.stringify(["Wave Top", "Wave Low"]));
});

Test("Camera fills the frame like Today, so the portrait frame gets a definite height, and Contacts sits flush like Messages", async function () {
  await Person("alice", "Alice");
  const Run = await Launch("alice", { Home: "Sups", Gear: Camera() });
  await Until(function () { return Named(Run.Root, "Booth").length === 1; }, "booth", Run.Root);
  Assert.equal(All(Run.Root, function (Item) { return Item.tagName === "MAIN"; })[0].className, "Rise Full");
  Run.Go("Contacts");
  await Until(function () { return Run.Root.textContent.includes("No Friends Yet"); }, "contacts", Run.Root);
  Assert.equal(All(Run.Root, function (Item) { return Item.tagName === "MAIN"; })[0].className, "Rise Full");
  Assert.equal(Run.BodyRef.className, "Home Flush");
});

Test("Messages: the inbox filters DMs and GCs with the Account's tabs, and each row is a name over the latest message", async function () {
  await Person("alice", "Alice");
  const Bob = await Person("bob", "Bob");
  await Person("carol", "Carol");
  const DM = await Bob.Direct("alice");
  await Bob.Send(Bob.Places.Chat(DM), "psst");
  await Bob.Group("Crew", ["alice", "carol"]);
  const Run = await Launch("alice");
  await Until(function () { return Named(Run.Root, "Convo").length === 3; }, "two chats and Sup General", Run.Root);
  Assert.equal(Named(Run.Root, "Tabs")[0].children.map(function (Item) { return Item.textContent; }).join(), "All,DMs,GCs");
  await Until(function () { return Named(Run.Root, "Prev").map(function (Item) { return Item.textContent; }).sort().join() === "No Messages Yet,No Messages Yet,psst"; }, "previews", Run.Root);
  Assert.equal(Named(Run.Root, "Prev").length, 3);
  Assert.equal(Named(Run.Root, "Age").length, 0);
  Click(Run.Root, "GCs");
  Assert.equal(Named(Run.Root, "Convo").length, 2);
  Assert.ok(Named(Run.Root, "Convo")[0].textContent.includes("Crew"));
  Assert.ok(Named(Run.Root, "Convo")[1].textContent.includes("Sup General"));
  Click(Run.Root, "DMs");
  Assert.equal(Named(Run.Root, "Convo").length, 1);
  Named(Run.Root, "Convo")[0].click();
  await Until(function () { return Named(Run.Root, "Flow").length === 1 && Run.Root.textContent.includes("psst"); }, "opened", Run.Root);
});

const Pops = function (Root) {
  return All(Root, function (Item) { return String(Item.className).split(" ").includes("Pop"); });
};

Test("Messages: reactions are chips that toggle, the emoji picker folds like the Account's panels, and Enter sends", async function () {
  await Person("alice", "Alice");
  const Bob = await Person("bob", "Bob");
  const Chat = await Bob.Direct("alice");
  await Bob.Send(Bob.Places.Chat(Chat), "react to me");
  const Run = await Launch("alice", { Home: "Chats" });
  await Until(function () { return Named(Run.Root, "Convo").length === 2; }, "row", Run.Root);
  Named(Run.Root, "Convo")[0].click();
  await Until(function () { return Named(Run.Root, "Msg").length === 1; }, "message", Run.Root);
  Assert.equal(Pops(Run.Root)[0].className, "Fold Pop Shut");
  Click(Run.Root, "React");
  Assert.equal(Pops(Run.Root)[0].className, "Fold Pop");
  Click(Run.Root, "🔥");
  await Until(function () { return Named(Run.Root, "Chip2").length === 1 && Named(Run.Root, "Chip2")[0].textContent === "🔥 1"; }, "chip", Run.Root);
  Assert.equal(Named(Run.Root, "Chip2")[0].className, "Chip2 On");
  Named(Run.Root, "Chip2")[0].click();
  await Until(function () { return Named(Run.Root, "Chip2").length === 0; }, "chip gone", Run.Root);
  const Box = All(Run.Root, function (Item) { return Item.tagName === "TEXTAREA"; })[0];
  Box.value = "sent with enter";
  Fire(Box, "keydown", { key: "Enter", shiftKey: false });
  await Until(function () { return Run.Root.textContent.includes("sent with enter"); }, "enter sent", Run.Root);
  Assert.equal(Box.value, "");
});

Test("Messages: the name chevron slides in the details panel with handles and bios, and a DM can block from it", async function () {
  const Alice = await Person("alice", "Alice");
  await Alice.Reprofile("Alice", "hi there", null);
  const Bob = await Person("bob", "Bob");
  const Chat = await Bob.Direct("alice");
  const Run = await Launch("alice", { Home: "Chats" });
  await Until(function () { return Named(Run.Root, "Convo").length === 2; }, "row", Run.Root);
  Named(Run.Root, "Convo")[0].click();
  await Until(function () { return Named(Run.Root, "Flow").length === 1; }, "open", Run.Root);
  Assert.equal(Named(Run.Root, "Split")[0].className, "Split");
  await Until(function () { return Named(Run.Root, "Small").some(function (Item) { return Item.textContent === "@bob"; }); }, "dm status", Run.Root);
  Click(Run.Root, "Details");
  Assert.equal(Named(Run.Root, "Split")[0].className, "Split Open");
  await Until(function () { return Run.Root.textContent.includes("@bob") && Run.Root.textContent.includes("@alice · hi there"); }, "profiles", Run.Root);
  Click(Run.Root, "Block");
  await Until(function () { return Run.Root.textContent.includes("Blocked"); }, "blocked", Run.Root);
  Click(Run.Root, "Close");
  Assert.equal(Named(Run.Root, "Split")[0].className, "Split");
  Assert.equal(Named(Run.Root, "Who2")[0].className, "Who2");
  Assert.ok(await Alice.Blocked().then(function (Rows) { return Rows.length === 1; }));
  Assert.ok(Chat);
});

Test("D on Messages fills the inbox with demo chats you can open, react in and send to, and a second D brings the real data back", async function () {
  await Person("alice", "Alice");
  const Run = await Launch("alice", { Home: "Chats" });
  await Until(function () { return Run.Root.textContent.includes("Sup General"); }, "empty inbox", Run.Root);
  Run.Press("d");
  await Until(function () { return Named(Run.Root, "Convo").length === 5; }, "demo chats", Run.Root);
  Assert.ok(Run.Root.textContent.includes("Weekend Crew"));
  Assert.ok(Run.Root.textContent.includes("Design Club"));
  Named(Run.Root, "Convo")[0].click();
  await Until(function () { return Run.Root.textContent.includes("Are we still on for dinner at eight?"); }, "thread", Run.Root);
  Assert.ok(Run.Root.textContent.includes("🔥 2"));
  Click(Run.Root, "😂");
  await Until(function () { return Run.Root.textContent.includes("😂 1"); }, "reacted", Run.Root);
  const Box = All(Run.Root, function (Item) { return Item.tagName === "TEXTAREA"; })[0];
  Box.value = "demo hello";
  Click(Run.Root, "Send");
  await Until(function () { return Run.Root.textContent.includes("demo hello"); }, "sent in demo", Run.Root);
  Run.Press("d");
  await Until(function () { return Run.Root.textContent.includes("Sup General") && !Run.Root.textContent.includes("Weekend Crew"); }, "real again", Run.Root);
});

Test("Messages, Camera, Contacts and Profile drop the frame so their panels sit on the page, and Board keeps it", async function () {
  await Person("alice", "Alice");
  const Run = await Launch("alice", { Home: "Chats", Gear: Camera() });
  await Until(function () { return Named(Run.Root, "Chats3").length === 1; }, "mail", Run.Root);
  Assert.equal(Run.BodyRef.className, "Home Flush");
  Run.Go("Me");
  await Until(function () { return Named(Run.Root, "Settings").length === 1; }, "profile", Run.Root);
  Assert.equal(Run.BodyRef.className, "Home Flush");
  Run.Go("Sups");
  await Until(function () { return Named(Run.Root, "Booth").length === 1; }, "camera", Run.Root);
  Assert.equal(Run.BodyRef.className, "Home Flush");
  Assert.equal(All(Run.Root, function (Item) { return Item.className === "Pane Roster" || Item.className === "Pane Studio"; }).length, 2);
  Run.Go("Board");
  await Until(function () { return Run.Root.textContent.includes("New post") || Named(Run.Root, "Mail").length === 0; }, "board", Run.Root);
  Assert.equal(Run.BodyRef.className, "Home");
});

Test("Messages: a row is a face, the name in white and the latest message, which updates when you send and is shortened by CSS", async function () {
  await Person("alice", "Alice");
  const Bob = await Person("bob", "Bob");
  const Chat = await Bob.Direct("alice");
  await Bob.Send(Bob.Places.Chat(Chat), "first");
  await Bob.Send(Bob.Places.Chat(Chat), "the newest one");
  const Run = await Launch("alice", { Home: "Chats" });
  await Until(function () { return Named(Run.Root, "Prev").length === 2 && Named(Run.Root, "Prev")[0].textContent === "the newest one"; }, "latest shown", Run.Root);
  Assert.equal(Named(Run.Root, "Convo")[0].children.length, 2);
  Named(Run.Root, "Convo")[0].click();
  await Until(function () { return Named(Run.Root, "Flow").length === 1; }, "thread", Run.Root);
  const Box = All(Run.Root, function (Item) { return Item.tagName === "TEXTAREA"; })[0];
  Box.value = "my reply";
  Click(Run.Root, "Send");
  await Until(function () { return Named(Run.Root, "Prev")[0].textContent === "my reply"; }, "preview follows", Run.Root);
});

Test("Contacts: add by handle, online shows green and offline shows the handle, nickname and note edits, block and unblock, remove", async function () {
  const Alice = await Person("alice", "Alice");
  const Bob = await Person("bob", "Bob");
  await Bob.Reprofile("Bob", "likes trains", null);
  await Person("carol", "Carol");
  await Bob.Beat();
  const Run = await Launch("alice", { Home: "Contacts" });
  await Shows(Run.Root, "No Friends Yet");
  Click(Run.Root, "Add Friend");
  Fill(Run.Root, "Handle", "@bob");
  Click(Run.Root, "Add");
  await Until(function () { return Named(Run.Root, "Convo").length === 1 && Run.Root.textContent.includes("likes trains"); }, "bob added and open", Run.Root);
  await Until(function () { return Named(Run.Root, "Prev").some(function (Item) { return Item.textContent === "Online" && Item.className === "Prev Here"; }); }, "bob online", Run.Root);
  Assert.ok(Named(Run.Root, "Face").some(function (Item) { return Item.className.includes("Live2"); }));
  Fill(Run.Root, "Handle", "carol");
  Click(Run.Root, "Add");
  await Until(function () { return Named(Run.Root, "Convo").length === 2; }, "carol added", Run.Root);
  await Until(function () { return Named(Run.Root, "Prev").some(function (Item) { return Item.textContent === "@carol"; }); }, "carol offline shows handle", Run.Root);
  Click(Run.Root, "Online");
  await Until(function () { return Named(Run.Root, "Convo").length === 1 && Named(Run.Root, "Convo")[0].textContent.includes("Bob"); }, "online filter", Run.Root);
  Click(Run.Root, "All");
  await Until(function () { return Named(Run.Root, "Convo").some(function (Item) { return Item.textContent.includes("Bob"); }); }, "bob row", Run.Root);
  Named(Run.Root, "Convo").find(function (Item) { return Item.textContent.includes("Bob"); }).click();
  await Shows(Run.Root, "likes trains");
  Fill(Run.Root, "Nickname", "Bobby");
  Fill(Run.Root, "Note", "trains guy");
  Click(Run.Root, "Save");
  await Until(function () { return Named(Run.Root, "Big").some(function (Item) { return Item.textContent === "Bobby"; }); }, "nicknamed", Run.Root);
  const Kept = (await Alice.Contacts()).find(function (Row) { return Row.Id === "bob"; });
  Assert.equal(Kept.Data.Note, "trains guy");
  Click(Run.Root, "Block");
  await Until(function () { return Named(Run.Root, "Convo").length === 1; }, "blocked leaves the list", Run.Root);
  Assert.equal((await Alice.Blocked()).length, 1);
  Click(Run.Root, "Blocked");
  await Until(function () { return Named(Run.Root, "Prev").some(function (Item) { return Item.textContent === "Blocked"; }); }, "blocked tab", Run.Root);
  Click(Run.Root, "Unblock");
  await Until(function () { return Run.Root.textContent.includes("Nobody Blocked"); }, "unblocked", Run.Root);
  Click(Run.Root, "All");
  await Until(function () { return Named(Run.Root, "Convo").length === 2; }, "back in list", Run.Root);
  Click(Run.Root, "Remove");
  await Until(function () { return Named(Run.Root, "Convo").length === 1 && Run.Root.textContent.includes("Pick a Friend"); }, "removed", Run.Root);
});

Test("Contacts: Message opens the DM with that person", async function () {
  const Alice = await Person("alice", "Alice");
  await Person("bob", "Bob");
  await Alice.Befriend("bob");
  const Run = await Launch("alice", { Home: "Contacts" });
  await Until(function () { return Named(Run.Root, "Convo").length === 1; }, "row", Run.Root);
  Named(Run.Root, "Convo")[0].click();
  await Until(function () { return Run.Root.textContent.includes("Send A Sup"); }, "card", Run.Root);
  Click(Run.Root, "Message");
  await Until(function () { return Named(Run.Root, "Flow").length === 1; }, "dm open", Run.Root);
  await Until(function () { return Named(Run.Root, "Small").some(function (Item) { return Item.textContent === "@bob"; }); }, "dm status", Run.Root);
});

Test("Contacts: Online lists everyone online, not just contacts, with the ring, and you can add them from there", async function () {
  const Alice = await Person("alice", "Alice");
  const Dana = await Person("dana", "Dana");
  await Person("erin", "Erin");
  await Dana.Beat();
  const Run = await Launch("alice", { Home: "Contacts" });
  await Shows(Run.Root, "No Friends Yet");
  Click(Run.Root, "Online");
  await Until(function () { return Named(Run.Root, "Convo").length === 1 && Named(Run.Root, "Convo")[0].textContent.includes("Dana"); }, "dana online", Run.Root);
  await Until(function () { return Named(Run.Root, "Face").some(function (Item) { return Item.className.includes("Live2"); }); }, "ring", Run.Root);
  Assert.ok(!Run.Root.textContent.includes("Erin"));
  Named(Run.Root, "Convo")[0].click();
  await Shows(Run.Root, "Add Friend");
  Click(Run.Root, "Add Friend", 1);
  for (let Tries = 0; Tries < 100 && !(await Alice.Contacts()).length; Tries++) await new Promise(function (Done) { setTimeout(Done, 20); });
  Assert.equal((await Alice.Contacts())[0].Id, "dana");
});

Test("D on Contacts fills it with demo people, some online, one blocked", async function () {
  await Person("alice", "Alice");
  const Run = await Launch("alice", { Home: "Contacts" });
  await Shows(Run.Root, "No Friends Yet");
  Run.Press("d");
  await Until(function () { return Named(Run.Root, "Convo").length === 5; }, "demo contacts", Run.Root);
  await Until(function () { return Named(Run.Root, "Big").some(function (Item) { return Item.textContent === "Jonny"; }); }, "nickname", Run.Root);
  await Until(function () { return Named(Run.Root, "Prev").filter(function (Item) { return Item.textContent === "Online"; }).length === 2; }, "two online", Run.Root);
  Click(Run.Root, "Online");
  await Until(function () { return Named(Run.Root, "Convo").length === 3 && Named(Run.Root, "Convo")[1].textContent.includes("Nova"); }, "everyone online, not just contacts", Run.Root);
  Click(Run.Root, "Blocked");
  await Until(function () { return Named(Run.Root, "Convo").length === 1; }, "demo blocked", Run.Root);
  Run.Press("d");
  await Shows(Run.Root, "No Friends Yet");
});

Test("every face is an emoji: yours changes from Profile and shows everywhere, a GC's changes from its details panel by the owner", async function () {
  const Alice = await Person("alice", "Alice");
  const Bob = await Person("bob", "Bob");
  const Chat = await Alice.Group("Trio", ["bob"]);
  const Run = await Launch("alice", { Home: "Me" });
  await Until(function () { return Named(Run.Root, "Settings").length === 1; }, "profile", Run.Root);
  const Mine = function () { return All(Run.Root, function (Item) { return Item.ariaLabel === "Change Picture"; })[0]; };
  Assert.ok(require("../Zero/Parts.js").Glyphs.includes(Mine().textContent));
  Click(Run.Root, "Change Picture");
  await Shows(Run.Root, "Upload Photo");
  Click(Run.Root, "Emoji 🦊");
  await Until(function () { return Mine().textContent === "🦊"; }, "picked", Run.Root);
  for (let Tries = 0; Tries < 100 && (await Bob.Person("alice")).Avatar !== "🦊"; Tries++) await new Promise(function (Done) { setTimeout(Done, 20); });
  Assert.equal((await Bob.Person("alice")).Avatar, "🦊");
  Run.Go("Chat", Chat);
  await Until(function () { return Named(Run.Root, "Flow").length === 1; }, "open", Run.Root);
  Click(Run.Root, "Details");
  await Until(function () { return Named(Run.Root, "Face").some(function (Item) { return Item.textContent === "🦊"; }); }, "my emoji in members", Run.Root);
  Click(Run.Root, "Change Emoji");
  Click(Run.Root, "Emoji 🚀");
  await Until(function () { return Named(Run.Root, "Flow").length === 1 && Named(Run.Root, "Convo").some(function (Item) { return Item.textContent.includes("🚀"); }); }, "gc emoji", Run.Root);
  for (let Tries = 0; Tries < 100 && (await Alice.Conversation(Chat)).Data.Emoji !== "🚀"; Tries++) await new Promise(function (Done) { setTimeout(Done, 20); });
  Assert.equal((await Alice.Conversation(Chat)).Data.Emoji, "🚀");
});

Test("GC photos: the owner gets Upload Photo in the details panel, a photo shows with Remove Photo, and members get neither", async function () {
  const Alice = await Person("alice", "Alice");
  await Person("bob", "Bob");
  const Chat = await Alice.Group("Trio", ["bob"]);
  const Run = await Launch("alice");
  await Shows(Run.Root, "Sup General");
  Run.Go("Chat", Chat);
  await Until(function () { return Named(Run.Root, "Flow").length === 1; }, "open", Run.Root);
  Click(Run.Root, "Details");
  await Shows(Run.Root, "Upload Photo");
  Assert.ok(!Run.Root.textContent.includes("Remove Photo"));
  const Jpeg = new Uint8Array(3000).fill(5);
  Jpeg.set([0xff, 0xd8, 0xff, 0xe0]);
  const Id = await Alice.Repicture(Chat, Jpeg, "image/jpeg");
  Run.Go("Chat", Chat);
  await Until(function () { return Named(Run.Root, "Flow").length === 1; }, "reopen", Run.Root);
  Click(Run.Root, "Details");
  await Shows(Run.Root, "Remove Photo");
  Assert.ok(Run.Root.textContent.includes("Replace Photo"));
  Click(Run.Root, "Remove Photo");
  for (let Tries = 0; Tries < 100 && (await Alice.Conversation(Chat)).Data.Emoji === Id; Tries++) await new Promise(function (Done) { setTimeout(Done, 20); });
  Assert.ok(require("../Zero/Parts.js").Glyphs.includes((await Alice.Conversation(Chat)).Data.Emoji));
  const Other = await Launch("bob");
  await Shows(Other.Root, "Sup General");
  Other.Go("Chat", Chat);
  await Until(function () { return Named(Other.Root, "Flow").length === 1; }, "bob open", Other.Root);
  Click(Other.Root, "Details");
  await Shows(Other.Root, "Permissions");
  Assert.ok(!Other.Root.textContent.includes("Upload Photo"));
});

Test("Messages like WhatsApp: a day label, an unread divider, sent then read ticks, big lone emoji, links, and the sender's online status", async function () {
  const Alice = await Person("alice", "Alice");
  const Bob = await Person("bob", "Bob");
  const Chat = await Bob.Direct("alice");
  await Bob.Send(Bob.Places.Chat(Chat), "see https://example.com/x now");
  await Bob.Send(Bob.Places.Chat(Chat), "🔥🔥");
  await Bob.Beat();
  const Run = await Launch("alice", { Home: "Chats" });
  await Until(function () { return Named(Run.Root, "Convo").length === 2; }, "row", Run.Root);
  Named(Run.Root, "Convo")[0].click();
  await Until(function () { return Named(Run.Root, "Msg").length === 2; }, "messages", Run.Root);
  Assert.ok(Named(Run.Root, "Day2").some(function (Item) { return Item.textContent === "Today"; }));
  Assert.ok(Named(Run.Root, "Day2").some(function (Item) { return Item.textContent === "2 Unread Messages"; }));
  const Link = All(Run.Root, function (Item) { return Item.tagName === "A"; })[0];
  Assert.equal(Link.href, "https://example.com/x");
  Assert.equal(Link.rel, "noopener noreferrer");
  Assert.ok(Named(Run.Root, "Bub").some(function (Item) { return Item.className.includes("Big3") && Item.textContent.startsWith("🔥🔥"); }));
  await Until(function () { return Named(Run.Root, "Small").some(function (Item) { return Item.textContent === "Online" && Item.className === "Small Here"; }); }, "online", Run.Root);
  const Box = All(Run.Root, function (Item) { return Item.tagName === "TEXTAREA"; })[0];
  Box.value = "seen it";
  Click(Run.Root, "Send");
  Assert.ok(Named(Run.Root, "Msg").some(function (Item) { return Item.className.includes("Wait") && Item.textContent.includes("seen it"); }));
  Assert.equal(Box.value, "");
  await Until(function () { return All(Run.Root, function (Item) { return Item.ariaLabel === "Sent"; }).length > 0; }, "sent tick", Run.Root);
  const Other = await Launch("bob", { Home: "Chats" });
  await Until(function () { return Named(Other.Root, "Convo").length === 2; }, "bob row", Other.Root);
  Named(Other.Root, "Convo")[0].click();
  await Shows(Other.Root, "seen it");
  const Live = (await Alice.Conversation(Chat)).Data.Live;
  await Until(function () { return typeof Wires.Data.get("R/" + Live + "/S/bob") === "number"; }, "bob's receipt");
  await Until(function () { return All(Run.Root, function (Item) { return Item.ariaLabel === "Read"; }).length > 0; }, "read tick", Run.Root);
});

Test("Messages: in a GC the sender's name heads each run and the face sits on its last bubble, Delete For Me hides only for you, Up edits your last message and Esc cancels", async function () {
  const Alice = await Person("alice", "Alice");
  const Bob = await Person("bob", "Bob");
  const Chat = await Alice.Group("Trio", ["bob"]);
  await Bob.Send(Bob.Places.Chat(Chat), "one");
  await Bob.Send(Bob.Places.Chat(Chat), "two");
  await Alice.Send(Alice.Places.Chat(Chat), "mine");
  const Run = await Launch("alice", { Home: "Chats" });
  await Until(function () { return Named(Run.Root, "Convo").length === 2; }, "row", Run.Root);
  Named(Run.Root, "Convo")[0].click();
  await Until(function () { return Named(Run.Root, "Msg").length === 3; }, "messages", Run.Root);
  Assert.equal(Named(Run.Root, "Sender").length, 1);
  const Slots = Named(Run.Root, "Slot");
  Assert.equal(Slots.length, 2);
  Assert.equal(Slots[0].children.length, 0);
  Assert.equal(Slots[1].children.length, 1);
  const Box = All(Run.Root, function (Item) { return Item.tagName === "TEXTAREA"; })[0];
  Box.value = "";
  Fire(Box, "keydown", { key: "ArrowUp" });
  Assert.equal(Box.value, "mine");
  Assert.ok(Run.Root.textContent.includes("Editing Message"));
  Fire(Box, "keydown", { key: "Escape" });
  Assert.equal(Box.value, "");
  Assert.ok(!Run.Root.textContent.includes("Editing Message"));
  Click(Run.Root, "Delete For Me");
  await Until(function () { return Named(Run.Root, "Msg").length === 2 && !Named(Run.Root, "Text").some(function (Item) { return Item.textContent === "one"; }); }, "hidden", Run.Root);
  Assert.equal((await Bob.Messages(Bob.Places.Chat(Chat))).length, 3);
});

Test("Messages: the unread divider stays while you read up, and goes once you scroll to the bottom yourself", async function () {
  await Person("alice", "Alice");
  const Bob = await Person("bob", "Bob");
  const Chat = await Bob.Direct("alice");
  await Bob.Send(Bob.Places.Chat(Chat), "one");
  await Bob.Send(Bob.Places.Chat(Chat), "two");
  const Run = await Launch("alice", { Home: "Chats" });
  await Until(function () { return Named(Run.Root, "Convo").length === 2; }, "row", Run.Root);
  Named(Run.Root, "Convo")[0].click();
  const Divider = function () { return All(Run.Root, function (Item) { return Item.className === "Day2 New2"; }).length; };
  await Until(function () { return Named(Run.Root, "Msg").length === 2 && Divider() === 1; }, "divider", Run.Root);
  const Scroll = Named(Run.Root, "Scroll")[0];
  Scroll.scrollHeight = 1000;
  Scroll.clientHeight = 400;
  Scroll.scrollTop = 600;
  Fire(Scroll, "scroll");
  Assert.equal(Divider(), 1);
  Fire(Scroll, "wheel");
  Scroll.scrollTop = 100;
  Fire(Scroll, "scroll");
  Assert.equal(Divider(), 1);
  Scroll.scrollTop = 600;
  Fire(Scroll, "scroll");
  Assert.equal(Divider(), 0);
  Click(Run.Root, "👍");
  await Until(function () { return Run.Root.textContent.includes("👍 1"); }, "redrawn", Run.Root);
  Assert.equal(Divider(), 0);
});

Test("Sup General: everyone has it, it says Everyone, and it has no members list, no Leave and no Sups", async function () {
  await Person("alice", "Alice");
  const Bob = await Person("bob", "Bob");
  await Bob.Inbox();
  await Bob.Send(Bob.Places.Chat("General"), "hi all");
  const Run = await Launch("alice", { Home: "Chats", Gear: Camera() });
  await Until(function () { return Named(Run.Root, "Convo").length === 1 && Named(Run.Root, "Prev")[0].textContent === "hi all"; }, "general row", Run.Root);
  Named(Run.Root, "Convo")[0].click();
  await Until(function () { return Named(Run.Root, "Flow").length === 1 && Named(Run.Root, "Msg").length === 1; }, "open", Run.Root);
  Assert.ok(Named(Run.Root, "Small").some(function (Item) { return Item.textContent === "Everyone"; }));
  Assert.ok(!All(Run.Root, function (Item) { return Item.ariaLabel === "Send A Sup"; }).length);
  Click(Run.Root, "Details");
  await Shows(Run.Root, "You can't leave it");
  Assert.ok(!All(Run.Root, function (Item) { return Item.tagName === "BUTTON" && Item.textContent === "Leave"; }).length);
  Assert.ok(!Run.Root.textContent.includes("Members"));
  Run.Go("Sups");
  await Until(function () { return Named(Run.Root, "Booth").length === 1 && Run.Root.textContent.includes("Start a DM or a GC first"); }, "no general in send to", Run.Root);
});

Test("Today is gone: no Today tab, no Today screen, Chats is home, and the Camera keeps its ages", function () {
  Assert.equal(require("../Zero/Setup.js").Home, "Chats");
  Assert.ok(!Fs.existsSync(Path.join(__dirname, "../Zero/Today.js")));
  global.Dom = require("../Zero/Dom.js");
  global.Icons = require("../Zero/Icons.js");
  global.Parts = require("../Zero/Parts.js");
  const Sups = require("../Zero/Sups.js");
  Assert.equal(Sups.Ago(1000000, 1000000 + 20000), "Now");
  Assert.equal(Sups.Ago(1000000, 1000000 + 5 * 60000), "5m");
  Assert.equal(Sups.Ago(1000000, 1000000 + 3 * 3600000), "3h");
  Assert.equal(Sups.Ago(1000000, 1000000 + 2 * 86400000), "2d");
});

Test("the empty right column on Messages is one plain line: Pick a Chat", async function () {
  await Person("alice", "Alice");
  const Run = await Launch("alice");
  await Shows(Run.Root, "Pick a Chat");
  const Empty = Named(Run.Root, "Hollow2");
  Assert.equal(Empty.length, 1);
  Assert.equal(Empty[0].textContent, "Pick a Chat");
  Assert.ok(!Run.Root.textContent.includes("Your DMs and GCs open here"));
});

Test("the empty right column on Contacts is one plain line too: Pick a Friend", async function () {
  await Person("alice", "Alice");
  const Run = await Launch("alice", { Home: "Contacts" });
  await Shows(Run.Root, "Pick a Friend");
  const Empty = Named(Run.Root, "Hollow2");
  Assert.equal(Empty.length, 1);
  Assert.equal(Empty[0].textContent, "Pick a Friend");
  Assert.ok(!Run.Root.textContent.includes("Your people show up here"));
});

Test("signing up with a username whose handle an older account holds says so and Pick Another Username drops the new login and goes back", async function () {
  await require("../Zero/Cloud.js").Create(Driver("legacy")).Register("olduid", "Old");
  const Run = await Launch(null);
  Fill(Run.Root, "Username", "olduid");
  Fill(Run.Root, "Password", "secret12");
  Fill(Run.Root, "Confirm Password", "secret12");
  Submit(Run.Root);
  await Shows(Run.Root, "@olduid Is Already Taken.");
  Click(Run.Root, "Pick Another Username");
  await Until(function () { return Named(Run.Root, "Account").length === 1 && All(Run.Root, function (Item) { return String(Item.className).split(" ").indexOf("Profile5") !== -1; }).length === 0; }, "back to sign up", Run.Root);
  Assert.ok(Input(Run.Root, "Confirm Password"));
  Assert.ok(!Run.Root.textContent.includes("Is Already Taken"));
  Assert.equal(Run.State.Dropped, 1);
});

Test("Files and pictures: pictures show inline and open in the viewer, other files show a card with name and size, and attaching shows chips then sends", async function () {
  const Alice = await Person("alice", "Alice");
  await Person("bob", "Bob");
  const Chat = await Alice.Direct("bob");
  const Jpeg = new Uint8Array(3000).fill(5);
  Jpeg.set([0xff, 0xd8, 0xff, 0xe0]);
  const Pic = await Alice.Upload("beach.jpg", "image/jpeg", Jpeg, "Chat/" + Chat);
  const Doc = await Alice.Upload("notes.txt", "text/plain", new TextEncoder().encode("hello there!"), "Chat/" + Chat);
  await Alice.Send(Alice.Places.Chat(Chat), "look", { Files: [Pic, Doc] });
  const Run = await Launch("alice", { Home: "Chats" });
  await Until(function () { return Named(Run.Root, "Convo").length === 2; }, "rows", Run.Root);
  Named(Run.Root, "Convo")[0].click();
  await Until(function () { return Named(Run.Root, "Pic").some(function (Item) { return Item.className === "Pic" && Item.children[0] && Item.children[0].tagName === "IMG"; }); }, "inline picture", Run.Root);
  await Until(function () { return Named(Run.Root, "Doc").some(function (Item) { return Item.textContent.includes("notes.txt") && Item.textContent.includes("12 B"); }); }, "file card", Run.Root);
  Named(Run.Root, "Pic").find(function (Item) { return Item.className === "Pic"; }).click();
  const Viewer = Named(Document.body, "Viewer").pop();
  Assert.ok(Viewer.className.includes("Open"));
  Assert.ok(Viewer.textContent.includes("beach.jpg"));
  Click(Viewer, "Close");
  Assert.ok(!Viewer.className.includes("Open"));

  const Input = All(Run.Root, function (Item) { return Item.tagName === "INPUT" && Item.type === "file"; })[0];
  const Text = new TextEncoder().encode("plan: tacos");
  Input.files = [{ name: "plan.txt", type: "text/plain", size: Text.length, arrayBuffer: async function () { return Text.buffer.slice(0); } }];
  (Input.Listeners.change || []).forEach(function (Work) { Work({ target: Input }); });
  await Until(function () { return Named(Run.Root, "Chip3").some(function (Item) { return Item.textContent.includes("plan.txt"); }); }, "chip", Run.Root);
  Assert.ok(All(Run.Root, function (Item) { return Item.className === "Fold Tray2"; }).length === 1);
  Click(Run.Root, "Send");
  Assert.ok(All(Run.Root, function (Item) { return Item.className === "Small Up3" && Item.textContent === "Sending 1 File"; }).length === 1);
  await Until(function () { return Named(Run.Root, "Doc").some(function (Item) { return Item.textContent.includes("plan.txt"); }); }, "sent file", Run.Root);
  Assert.ok(All(Run.Root, function (Item) { return Item.className === "Fold Shut Tray2"; }).length === 1);
  const Rows = await Alice.Messages(Alice.Places.Chat(Chat), 5);
  const Got = await Alice.Download(Rows[0].Data.Files[0]);
  Assert.equal(new TextDecoder().decode(Got.Bytes), "plan: tacos");
});

Test("Voice calls: calling rings the other side, accepting connects both, voice flows, mute stops it, hanging up ends it for both, and declining a DM call ends it", async function () {
  const Alice = await Person("alice", "Alice");
  await Person("bob", "Bob");
  const Chat = await Alice.Direct("bob");
  const Ann = Phone();
  const Ben = Phone();
  const Run = await Launch("alice", { Home: "Chats", Phone: Ann });
  const Other = await Launch("bob", { Home: "Chats", Phone: Ben });
  const Card = function (Who) { return Named(Who.BodyRef, "Call4")[0]; };
  await Until(function () { return Named(Run.Root, "Convo").length === 2; }, "rows", Run.Root);
  Named(Run.Root, "Convo")[0].click();
  await Until(function () { return All(Run.Root, function (Item) { return Item.ariaLabel === "Call"; }).length === 1; }, "call button", Run.Root);
  Click(Run.Root, "Call");
  Assert.ok(Card(Run).className.includes("Open"));
  Assert.ok(Card(Run).textContent.includes("Calling…"));
  await Until(function () { return Card(Other).textContent.includes("Incoming Call"); }, "ring", Other.BodyRef);
  await Until(function () { return Card(Other).textContent.includes("Alice"); }, "caller name", Other.BodyRef);
  Assert.equal(Ben.Tones, 1);
  Click(Other.BodyRef, "Accept");
  Assert.equal(Ben.Tones, 0);
  await Until(function () { return /\d:\d\d/.test(Card(Run).textContent) && /\d:\d\d/.test(Card(Other).textContent); }, "connected", Run.BodyRef);
  Ann.Mics[0].Take(new Uint8Array([42, 1]));
  await Until(function () { return Ben.Speakers[0].Heard.some(function (Each) { return Each[0] === "alice" && Each[1] === 42; }); }, "voice");
  Click(Run.BodyRef, "Mute");
  Assert.equal(Ann.Mics[0].Muted, true);
  Ann.Mics[0].Take(new Uint8Array([43]));
  await new Promise(function (Done) { setTimeout(Done, 80); });
  Assert.ok(!Ben.Speakers[0].Heard.some(function (Each) { return Each[1] === 43; }));
  Assert.ok(All(Run.BodyRef, function (Item) { return Item.ariaLabel === "Unmute"; }).length === 1);
  Click(Run.BodyRef, "Hang Up");
  Assert.ok(Card(Run).textContent.includes("Call Ended"));
  Assert.equal(Ann.Mics[0].Stopped, true);
  await Until(function () { return Card(Other).textContent.includes("Call Ended"); }, "ended for bob", Other.BodyRef);
  await Until(function () { return !Card(Run).className.includes("Open") && !Card(Other).className.includes("Open"); }, "cards close", Run.BodyRef);
  Assert.ok(!Wires.Data.has("R/" + (await Alice.Conversation(Chat)).Data.Live + "/C/alice"));

  Click(Run.Root, "Call");
  await Until(function () { return Card(Other).textContent.includes("Incoming Call"); }, "second ring", Other.BodyRef);
  Click(Other.BodyRef, "Decline");
  await Until(function () { return Card(Run).textContent.includes("Declined"); }, "declined", Run.BodyRef);
});

Test("Voice calls in a GC: everyone rings, the chat shows the call with Join, and Sup General has no call button", async function () {
  const Alice = await Person("alice", "Alice");
  await Person("bob", "Bob");
  await Person("carol", "Carol");
  const Chat = await Alice.Group("Trio", ["bob", "carol"]);
  const Call = await Alice.Ring(Chat);
  const Cara = Phone();
  const Run = await Launch("carol", { Home: "Chats", Phone: Cara });
  const Card = function () { return Named(Run.BodyRef, "Call4")[0]; };
  await Until(function () { return Card().textContent.includes("Incoming GC Call") && Card().textContent.includes("Trio"); }, "gc ring", Run.BodyRef);
  Click(Run.BodyRef, "Decline");
  await Until(function () { return !Card().className.includes("Open"); }, "dismissed", Run.BodyRef);
  await Until(function () { return Named(Run.Root, "Convo").length === 2; }, "rows", Run.Root);
  Run.Go("Chat", Chat);
  await Until(function () { return All(Run.Root, function (Item) { return Item.className === "Fold Banner4" && Item.textContent.includes("Call Ringing"); }).length === 1; }, "banner", Run.Root);
  Click(Run.Root, "Join");
  await Until(function () { return Cara.Mics.length === 1; }, "joined", Run.BodyRef);
  Assert.ok(Card().className.includes("Open"));
  Run.Go("Chat", "General");
  await Shows(Run.Root, "Everyone");
  Assert.equal(All(Run.Root, function (Item) { return Item.ariaLabel === "Call"; }).length, 0);
  Assert.ok(Call);
});

Test("phones: opening a chat or a Profile section marks the layout Picked, and Back returns to the list", async function () {
  await Person("alice", "Alice");
  const Run = await Launch("alice");
  await Shows(Run.Root, "Pick a Chat");
  const Layout = function () { return Named(Run.Root, "Chats3")[0]; };
  await Until(function () { return Named(Run.Root, "Convo").length > 0; }, "inbox", Run.Root);
  Named(Run.Root, "Convo")[0].click();
  await Until(function () { return Layout().className === "Chats3 Mail Picked" && All(Run.Root, function (Item) { return Item.className === "Square Back5"; }).length === 1; }, "picked", Run.Root);
  Click(Run.Root, "Back");
  await Until(function () { return Layout().className === "Chats3 Mail" && Run.Root.textContent.includes("Pick a Chat"); }, "back to the list", Run.Root);
  const Me = await Launch("alice", { Home: "Me" });
  await Until(function () { return All(Me.Root, function (Item) { return Item.ariaLabel === "Privacy"; }).length === 1; }, "sections", Me.Root);
  Assert.equal(Named(Me.Root, "Settings")[0].className, "Settings Mail");
  Click(Me.Root, "Privacy");
  await Until(function () { return Named(Me.Root, "Settings")[0].className === "Settings Mail Picked"; }, "section picked", Me.Root);
  Click(Me.Root, "Back");
  Assert.equal(Named(Me.Root, "Settings")[0].className, "Settings Mail");
});

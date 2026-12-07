const Test = require("node:test");
const Assert = require("node:assert/strict");
globalThis.Alphabet = require("../Zero/Alphabet.js");
const Arx = require("../Zero/Arx.js");
const Voice = require("../Zero/Voice.js");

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

const Key = "AbCdEfGhIjKlMnOpQrSt";

const Ear = function () {
  const Heard = [];
  return { Heard: Heard, Play: function (Who, Bytes) { Heard.push([Who, Array.from(Bytes)]); }, Drop: function () {}, Stop: function () { this.Stopped = true; } };
};

const Mouth = function () {
  const Made = { Take: null, Muted: false, Stopped: false };
  Made.Open = async function (Take) {
    Made.Take = Take;
    return { Mute: function (On) { Made.Muted = On; }, Stop: function () { Made.Stopped = true; } };
  };
  return Made;
};

const Settle = function () { return new Promise(function (Done) { setTimeout(Done, 30); }); };

const Person = async function (Wire, Me, Extra) {
  const Lane = Arx.Create({ Me: Me, Gap: 0, Connect: async function () { return Wire; } });
  const Room = await Lane.Join(Key);
  const Ear2 = Ear();
  const Mouth2 = Mouth();
  const Seen = [];
  const Engine = Voice.Create(Object.assign({ Room: Room, Me: Me, Speaker: Ear2, Changed: function (State) { Seen.push(State); } }, Extra || {}));
  await Engine.Start(Mouth2.Open);
  return { Engine: Engine, Ear: Ear2, Mouth: Mouth2, Seen: Seen };
};

Test("packets round trip through Base93 with sequence numbers and frame lengths", function () {
  const Frames = [new Uint8Array([1, 2, 3]), new Uint8Array(0), new Uint8Array(300).fill(200)];
  const Text = Voice.Pack(65535, Frames);
  Assert.ok(!/[^ -~]/.test(Text));
  const Back = Voice.Unpack(Text);
  Assert.equal(Back.Seq, 65535);
  Assert.deepEqual(Back.Frames.map(function (Each) { return Array.from(Each); }), Frames.map(function (Each) { return Array.from(Each); }));
  Assert.throws(function () { Voice.Unpack(Voice.Pack(1, [new Uint8Array(10)]).slice(0, 6)); });
});

Test("sequence numbers wrap around", function () {
  Assert.ok(Voice.Newer(0, 65535));
  Assert.ok(Voice.Newer(5, 4));
  Assert.ok(!Voice.Newer(4, 5));
  Assert.ok(!Voice.Newer(7, 7));
  Assert.ok(Voice.Newer(1, null));
});

Test("frames from one person reach the other in order, each once, and never echo back", async function () {
  const Wire = Memory();
  const Ann = await Person(Wire, "ann");
  const Bob = await Person(Wire, "bob");
  await Settle();
  Assert.deepEqual(Ann.Engine.Others(), ["bob"]);
  Assert.deepEqual(Bob.Engine.Others(), ["ann"]);
  for (let Index = 0; Index < 12; Index++) Ann.Mouth.Take(new Uint8Array([Index, 7]));
  await Settle();
  Assert.deepEqual(Bob.Ear.Heard.map(function (Each) { return Each[1][0]; }), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  Assert.ok(Bob.Ear.Heard.every(function (Each) { return Each[0] === "ann"; }));
  Assert.equal(Ann.Ear.Heard.length, 0);
  Assert.ok(Wire.Data.get("R/" + Key + "/V/ann").length > 0);
});

Test("a backlog keeps only the newest frames, and stale packets are ignored", async function () {
  const Wire = Memory();
  const Bob = await Person(Wire, "bob");
  Wire.Mark("R/" + Key + "/V/ann", Voice.Pack(10, [new Uint8Array([10]), new Uint8Array([11])]));
  Wire.Mark("R/" + Key + "/V/ann", Voice.Pack(9, [new Uint8Array([9]), new Uint8Array([10]), new Uint8Array([11]), new Uint8Array([12])]));
  Wire.Mark("R/" + Key + "/V/ann", "not a packet \u0001");
  Assert.deepEqual(Bob.Ear.Heard.map(function (Each) { return Each[1][0]; }), [10, 11, 12]);
  const Ann = await Person(Wire, "ann");
  Ann.Mouth.Take(new Uint8Array(1300));
  Ann.Mouth.Take(new Uint8Array(0));
  await Settle();
  Assert.equal(Bob.Ear.Heard.length, 3);
});

Test("muting stops sending and clears your voice, and stopping leaves the call", async function () {
  const Wire = Memory();
  const Ann = await Person(Wire, "ann");
  const Bob = await Person(Wire, "bob");
  Ann.Engine.Mute(true);
  Assert.equal(Ann.Mouth.Muted, true);
  Ann.Mouth.Take(new Uint8Array([1]));
  await Settle();
  Assert.equal(Bob.Ear.Heard.length, 0);
  Assert.ok(!Wire.Data.has("R/" + Key + "/V/ann"));
  Ann.Engine.Mute(false);
  Ann.Mouth.Take(new Uint8Array([2]));
  await Settle();
  Assert.equal(Bob.Ear.Heard.length, 1);
  await Ann.Engine.Stop();
  await Settle();
  Assert.equal(Ann.Mouth.Stopped, true);
  Assert.equal(Ann.Ear.Stopped, true);
  Assert.ok(!Wire.Data.has("R/" + Key + "/C/ann"));
  Assert.ok(!Wire.Data.has("R/" + Key + "/V/ann"));
  Assert.deepEqual(Bob.Engine.Others(), []);
});

Test("a call holds at most four: the fifth to join finds it full", async function () {
  const Wire = Memory();
  const People = [];
  for (const Who of ["a1", "a2", "a3", "a4"]) {
    People.push(await Person(Wire, Who));
    await new Promise(function (Done) { setTimeout(Done, 5); });
  }
  const Late = await Person(Wire, "a5");
  await Settle();
  Assert.equal(Late.Engine.Full(), true);
  Assert.ok(People.every(function (Each) { return !Each.Engine.Full(); }));
  Assert.equal(Late.Seen[Late.Seen.length - 1].Full, true);
});

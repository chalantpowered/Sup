const Arx = (function () {
  const Kinds = {
    Typing: { Code: "T", Check: function (Value) { return Value === true } },
    Keys: { Code: "K", Check: function (Value) { return typeof Value === "string" && Value.length <= 1000 } },
    Seen: { Code: "S", Keep: true, Check: function (Value) { return Number.isInteger(Value) && Value > 0 && Value < 1e14 } },
    Call: { Code: "C", Check: function (Value) { return Number.isInteger(Value) && Value > 0 && Value < 1e14 } },
    Voice: { Code: "V", Check: function (Value) { return typeof Value === "string" && Value.length > 0 && Value.length <= 4000 && !/[^ -~]/.test(Value) } }
  };
  const Pattern = /^([A-Za-z0-9]{20}|General)$/;
  const Letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

  const Fail = function (Code, Message) {
    const Error = new globalThis.Error(Message);
    Error.Code = Code;
    return Error;
  };

  const Key = function () {
    let Out = "";
    while (Out.length < 20) {
      const Bytes = new Uint8Array(32);
      globalThis.crypto.getRandomValues(Bytes);
      for (let At = 0; At < Bytes.length && Out.length < 20; At++) if (Bytes[At] < 248) Out += Letters[Bytes[At] % 62];
    }
    return Out;
  };

  const Timers = { Later: function (Work, Wait) { return setTimeout(Work, Wait) }, Cancel: function (Id) { clearTimeout(Id) }, Now: function () { return Date.now() } };

  const Create = function (Options) {
    const Me = Options.Me;
    const Idle = Options.Idle === undefined ? 30000 : Options.Idle;
    const Clock = Options.Clock || Timers;
    const Gap = Options.Gap === undefined ? 100 : Options.Gap;
    const Vet = Options.Vet || null;
    const Queue = new Map();
    let Last = -Infinity;
    let Flushing = null;
    let Pending = null;
    let Driver = null;
    let Online = false;
    let Holds = 0;
    let Timer = null;
    let Closed = false;

    const Rest = function () {
      if (Timer !== null) Clock.Cancel(Timer);
      Timer = null;
      if (!Driver || Holds > 0) return;
      Timer = Clock.Later(function () {
        Timer = null;
        if (Holds > 0 || !Online) return;
        Online = false;
        Driver.Offline();
      }, Idle);
    };

    const Wake = function () {
      if (!Driver || Closed) return;
      if (!Online) {
        Online = true;
        Driver.Online();
      }
      Rest();
    };

    const Lane = async function () {
      if (Closed) throw Fail("Closed", "Live lane is closed");
      if (!Pending) Pending = Promise.resolve(Options.Connect()).then(function (Made) {
        Driver = Made;
        Online = true;
        Rest();
        return Made;
      }, function (Error) {
        Pending = null;
        throw Error;
      });
      await Pending;
      if (Closed) throw Fail("Closed", "Live lane is closed");
      Wake();
      return Driver;
    };

    const Schedule = function () {
      if (Flushing !== null || !Queue.size || Closed) return;
      const Wait = Last + Gap - Clock.Now();
      if (Wait <= 0) return Flush();
      Flushing = Clock.Later(function () {
        Flushing = null;
        Flush();
      }, Wait);
    };

    const Flush = function () {
      if (!Queue.size || Closed) return;
      const Path = Queue.keys().next().value;
      const Item = Queue.get(Path);
      Queue.delete(Path);
      Last = Clock.Now();
      Item.Lines.Mark(Path, Item.Value, "P/" + Me).then(Item.Done, function (Error) {
        if (Item.Again || Queue.has(Path) || Closed) return Item.Failed(Error);
        Item.Again = true;
        Queue.set(Path, Item);
        Schedule();
      });
      Schedule();
    };

    const Pace = function (Lines, Path, Value) {
      return new Promise(function (Done, Failed) {
        const Prior = Queue.get(Path);
        if (Prior) Prior.Done();
        Queue.set(Path, { Lines: Lines, Value: Value, Done: Done, Failed: Failed, Again: false });
        Schedule();
      });
    };

    const Drop = function (Path) {
      const Prior = Queue.get(Path);
      if (!Prior) return;
      Queue.delete(Path);
      Prior.Done();
    };

    const Hold = function () {
      let Done = false;
      Holds++;
      Wake();
      return function () {
        if (Done) return;
        Done = true;
        Holds--;
        Rest();
      };
    };

    const Join = async function (Room) {
      if (typeof Room !== "string" || !Pattern.test(Room)) throw Fail("Key", "Not a room key");
      const Lines = await Lane();
      const Base = "R/" + Room + "/";
      const Mine = new Set();
      const Leaving = new Map();
      const Offs = new Set();
      let Gone = false;

      const Kind = function (Name) {
        if (!Object.prototype.hasOwnProperty.call(Kinds, Name)) throw Fail("Kind", "Unknown kind " + Name);
        if (Gone) throw Fail("Gone", "Room was left");
        return Kinds[Name];
      };

      const Send = async function (Name, Value) {
        const Found = Kind(Name);
        const Path = Base + Found.Code + "/" + Me;
        const Clearing = Value === null || Value === false || Value === undefined;
        if (!Clearing && !Found.Check(Value)) throw Fail("Value", "Bad value for " + Name);
        if (!Clearing && Vet && !Vet(Name, Value, Room)) throw Fail("Blocked", "That can't be sent");
        Wake();
        if (Found.Keep) {
          if (Clearing) {
            Drop(Path);
            return Lines.Remove(Path);
          }
          return Pace(Lines, Path, Value);
        }
        if (!Leaving.has(Path)) Leaving.set(Path, Lines.Leave(Path).catch(function (Error) {
          Leaving.delete(Path);
          throw Error;
        }));
        await Leaving.get(Path);
        if (Clearing) {
          Drop(Path);
          Mine.delete(Path);
          return Lines.Remove(Path);
        }
        Mine.add(Path);
        return Pace(Lines, Path, Value);
      };

      const On = function (Name, Handler) {
        const Found = Kind(Name);
        const Off = Lines.Watch(Base + Found.Code, function (Who, Value) {
          if (!Gone) Handler(Who, Value === undefined ? null : Value);
        });
        Offs.add(Off);
        return function () {
          if (!Offs.delete(Off)) return;
          Off();
        };
      };

      const Leave = function () {
        if (Gone) return Promise.resolve();
        Gone = true;
        Offs.forEach(function (Off) { Off() });
        Offs.clear();
        const Clear = Array.from(Mine).map(function (Path) {
          Drop(Path);
          return Lines.Remove(Path);
        });
        Mine.clear();
        return Promise.all(Clear).then(function () {});
      };

      return { Key: Room, Me: Me, Send: Send, On: On, Leave: Leave };
    };

    const Close = function () {
      if (Closed) return;
      Closed = true;
      Holds = 0;
      if (Flushing !== null) Clock.Cancel(Flushing);
      Flushing = null;
      Queue.forEach(function (Item) { Item.Done() });
      Queue.clear();
      if (Timer !== null) Clock.Cancel(Timer);
      Timer = null;
      if (Driver && Online) Driver.Offline();
      Online = false;
    };

    return {
      Close: Close,
      Join: Join,
      Wake: Wake,
      Hold: Hold,
      Online: function () { return Online }
    };
  };

  return { Create: Create, Key: Key, Kinds: Kinds, Pattern: Pattern };
})();

if (typeof module !== "undefined") module.exports = Arx;

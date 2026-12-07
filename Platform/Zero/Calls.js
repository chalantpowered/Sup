const Calls = (function () {
  const H = Dom.Make;
  const Times = { Ring: 45000, Lonely: 12000, Linger: 1400, Tick: 500 };

  const Clock = function (Millis) {
    const Seconds = Math.max(0, Math.floor(Millis / 1000));
    return Math.floor(Seconds / 60) + ":" + String(Seconds % 60).padStart(2, "0");
  };

  const Named = function (Ctx, Data) {
    if (!Data) return H("span", { Text: "Call" });
    if (Data.Kind !== "Direct") return H("span", { Text: Data.Name || "GC" });
    const Other = Data.Members.find(function (Uid) { return Uid !== Ctx.Me; });
    return Other ? Parts.Who(Ctx, Other, true) : H("span", { Text: "DM" });
  };

  const Create = function (Ctx, Mount, Gear) {
    const Card = H("div", { Class: "Call4" });
    Mount.appendChild(Card);
    const State = { Now: null, Ring: null, Rows: [], Dismissed: new Set(), Closed: false, Stop: null, Tone: null };

    const Quiet = function () {
      if (State.Tone) State.Tone();
      State.Tone = null;
    };

    const Button = function (Label, Icon, Kind, Work) {
      return H("button", { Class: "Round4 " + Kind, Type: "button", AriaLabel: Label, Html: Icon, Click: Work });
    };

    const Status = function (Now) {
      if (Now.Phase === "Ended") return Now.Note || "Call Ended";
      if (Now.Phase === "Calling") return "Calling…";
      if (Now.Phase === "Joining") return "Connecting…";
      return Clock(Date.now() - Now.Start);
    };

    const Draw = function () {
      const Now = State.Now;
      if (Now) {
        Now.Line = H("div", { Class: "Small", Text: Status(Now) });
        Now.Faces = {};
        const People = Now.Others.map(function (Uid) {
          const Face = Parts.Face(Ctx, Uid);
          Now.Faces[Uid] = Face;
          return Face;
        });
        Dom.Fill(Card,
          H("div", { Class: "Row" }, Parts.Room(Ctx, Now.Chat, Now.Data), H("div", { Class: "Whose Grow" }, H("div", { Class: "Big Words Cut" }, Named(Ctx, Now.Data)), Now.Line)),
          People.length ? H("div", { Class: "People4" }, People) : null,
          Now.Phase === "Ended" ? null : H("div", { Class: "Keys4" },
            Button(Now.Muted ? "Unmute" : "Mute", Now.Muted ? Icons.Muted : Icons.Mic, Now.Muted ? "Mute4 On" : "Mute4", function () { Mute(Now); }),
            Button("Hang Up", Icons.Calls, "End4", function () { Hang(Now); })));
        Card.className = "Call4 Open" + (Now.Phase === "Ended" ? " Over4" : "");
        return;
      }
      const Ring = State.Ring;
      if (Ring) {
        Dom.Fill(Card,
          H("div", { Class: "Row" }, Ring.Room ? Parts.Room(Ctx, Ring.Chat, Ring.Room) : Parts.Face(Ctx, Ring.Data.Caller), H("div", { Class: "Whose Grow" }, H("div", { Class: "Big Words Cut" }, Named(Ctx, Ring.Room)), H("div", { Class: "Small", Text: Ring.Room && Ring.Room.Kind !== "Direct" ? "Incoming GC Call" : "Incoming Call" }))),
          H("div", { Class: "Keys4" },
            Button("Decline", Icons.Calls, "End4", Decline),
            Button("Accept", Icons.Calls, "Take4", Accept)));
        Card.className = "Call4 Open Ring4";
        return;
      }
      Card.className = "Call4";
    };

    const Tick = function (Now) {
      if (State.Now !== Now || Now.Phase !== "On") return;
      if (Now.Line) Now.Line.textContent = Status(Now);
      Object.keys(Now.Faces || {}).forEach(function (Uid) {
        const Face = Now.Faces[Uid];
        const Talking = Now.Speaker.Level && Now.Speaker.Level(Uid) > 0.02;
        const Base = Face.className.replace(" Talk4", "");
        Face.className = Talking ? Base + " Talk4" : Base;
      });
      setTimeout(function () { Tick(Now); }, Times.Tick);
    };

    const End = function (Now, Note, Close) {
      if (Now.Over) return;
      Now.Over = true;
      if (Now.Engine) Now.Engine.Stop().catch(function () {});
      else Now.Speaker.Stop();
      if (Now.Hold) Now.Hold();
      if (Now.Stop) Now.Stop();
      if (Close && Now.Call) Ctx.Cloud.Hang(Now.Chat, Now.Call).catch(function () {});
      if (State.Now !== Now) return;
      Now.Phase = "Ended";
      Now.Note = Note;
      Draw();
      setTimeout(function () {
        if (State.Now !== Now) return;
        State.Now = null;
        Draw();
        Pick();
      }, Times.Linger);
    };

    const Hang = function (Now) {
      End(Now, "Call Ended", !Now.Others.length || !Now.Data || Now.Data.Kind === "Direct");
    };

    const Mute = function (Now) {
      if (!Now.Engine) return;
      Now.Muted = Now.Engine.Mute(!Now.Muted);
      Draw();
    };

    const Update = function (Now, Seen) {
      if (State.Now !== Now || Now.Over) return;
      Now.Others = Seen.Others;
      if (Seen.Full) return End(Now, "Call Is Full", false);
      if (Now.Others.length && Now.Phase !== "On") {
        Now.Phase = "On";
        Now.Was = true;
        Now.Start = Date.now();
        Draw();
        Tick(Now);
        return;
      }
      if (Now.Was && !Now.Others.length) return End(Now, "Call Ended", true);
      Draw();
    };

    const Begin = async function (Chat, Data, Call, Answer) {
      if (State.Closed) return;
      if (State.Now && !State.Now.Over) {
        Ctx.Say("You're Already In A Call");
        return;
      }
      if (!Gear.Can()) {
        Ctx.Say("Calls Aren't Supported In This Browser");
        return;
      }
      const Now = { Chat: Chat, Data: Data, Call: Call, Phase: Call ? "Joining" : "Calling", Speaker: Gear.Speaker(), Engine: null, Others: [], Muted: false, Start: 0, Hold: null, Stop: null, Was: false, Over: false };
      State.Now = Now;
      Draw();
      try {
        if (!Now.Call) Now.Call = await Ctx.Cloud.Ring(Chat);
        else if (Answer) Ctx.Cloud.Answer(Chat, Now.Call).catch(function () {});
        if (Now.Over) return;
        Now.Stop = Ctx.Cloud.Calls(Chat, function (Rows) {
          if (!Rows.some(function (Row) { return Row.Id === Now.Call; })) End(Now, Now.Was ? "Call Ended" : (Call ? "Call Ended" : "Declined"), false);
        }, function () {});
        const Room = await Parts.Lane(Ctx, Chat, Data);
        if (!Room) throw new Error("No Connection. Try Again.");
        if (Now.Over) return Room.Leave();
        Now.Hold = Ctx.Arx.Hold();
        Now.Engine = Voice.Create({ Room: Room, Me: Ctx.Me, Speaker: Now.Speaker, Changed: function (Seen) { Update(Now, Seen); } });
        await Now.Engine.Start(Gear.Mic);
      } catch (Problem) {
        const Denied = Problem && (Problem.name === "NotAllowedError" || Problem.name === "SecurityError");
        End(Now, Denied ? "Allow The Microphone To Call" : Parts.Plain(Problem && Problem.message), true);
        return;
      }
      setTimeout(function () {
        if (!Now.Was && !Now.Over) End(Now, Call ? "Nobody's Here" : "No Answer", true);
      }, Call ? Times.Lonely : Times.Ring);
    };

    const Pick = function () {
      const Fresh = State.Rows.filter(function (Row) {
        return Row.Data.Caller !== Ctx.Me && !State.Dismissed.has(Row.Id) && Date.now() - (Row.Data.At || 0) < Times.Ring && !(State.Now && State.Now.Call === Row.Id);
      });
      if (State.Ring && !Fresh.some(function (Row) { return Row.Id === State.Ring.Id; })) {
        State.Ring = null;
        Quiet();
      }
      if (!State.Ring && !State.Now && Fresh.length) {
        const Ring = Object.assign({ Room: null }, Fresh[0]);
        State.Ring = Ring;
        State.Tone = Gear.Tone ? Gear.Tone() : null;
        Ctx.Cloud.Conversation(Ring.Chat).then(function (Found) {
          if (State.Ring !== Ring) return;
          if (!Found) return Decline();
          Ring.Room = Found.Data;
          Draw();
        }, function () {});
        setTimeout(function () {
          if (State.Ring !== Ring) return;
          State.Dismissed.add(Ring.Id);
          State.Ring = null;
          Quiet();
          Draw();
        }, Math.max(0, Times.Ring - (Date.now() - (Ring.Data.At || 0))));
      }
      Draw();
    };

    const Accept = function () {
      const Ring = State.Ring;
      if (!Ring) return;
      State.Ring = null;
      State.Dismissed.add(Ring.Id);
      Quiet();
      if (!Ring.Room) {
        Draw();
        return;
      }
      Begin(Ring.Chat, Ring.Room, Ring.Id, true);
    };

    const Decline = function () {
      const Ring = State.Ring;
      if (!Ring) return;
      State.Ring = null;
      State.Dismissed.add(Ring.Id);
      Quiet();
      if (!Ring.Room || Ring.Room.Kind === "Direct") Ctx.Cloud.Hang(Ring.Chat, Ring.Id).catch(function () {});
      Draw();
      Pick();
    };

    const Close = function () {
      if (State.Closed) return;
      State.Closed = true;
      if (State.Stop) State.Stop();
      Quiet();
      if (State.Now) {
        const Now = State.Now;
        State.Now = null;
        if (!Now.Over) Hang(Now);
      }
      State.Ring = null;
      if (Card.parentNode) Card.parentNode.removeChild(Card);
      else if (Mount.removeChild) Mount.removeChild(Card);
    };

    if (Ctx.Cloud.Rings) State.Stop = Ctx.Cloud.Rings(function (Rows) {
      State.Rows = Rows;
      Pick();
    }, function () {});

    return {
      Start: function (Chat, Data) { return Begin(Chat, Data, null, false); },
      Join: function (Chat, Data, Call) { return Begin(Chat, Data, Call, true); },
      Close: Close,
      Busy: function () { return Boolean(State.Now && !State.Now.Over); },
      In: function (Call) { return Boolean(State.Now && State.Now.Call === Call && !State.Now.Over); }
    };
  };

  return { Create: Create, Times: Times, Clock: Clock };
})();

if (typeof module !== "undefined") module.exports = Calls;

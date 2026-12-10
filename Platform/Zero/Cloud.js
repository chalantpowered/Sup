const Cloud = (function () {
  const Shape = typeof Model !== "undefined" ? Model : require("./Model.js");

  const Create = function (Driver) {
    const Me = Driver.Uid;
    const Limits = Shape.Limits;

    const Put = function (Path, Data) {
      return { Kind: "Set", Path: Path, Data: Data };
    };

    const Change = function (Path, Pairs) {
      return { Kind: "Update", Path: Path, Fields: Pairs };
    };

    const Drop = function (Path) {
      return { Kind: "Delete", Path: Path };
    };

    const Pairs = function (Data) {
      return Object.keys(Data).map(function (Key) { return [[Key], Data[Key]]; });
    };

    const Code = function (Length) {
      const Letters = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
      const Bytes = crypto.getRandomValues(new Uint8Array(Length));
      return Array.from(Bytes, function (Byte) { return Letters[Byte % Letters.length]; }).join("");
    };

    const Paces = {};
    const Sleep = function (Wait) {
      return new Promise(function (Done) { setTimeout(Done, Wait); });
    };

    const Slow = function () {
      const Problem = new Error("Slow Down. Try Again In A Moment.");
      Problem.Code = "Slow";
      return Problem;
    };

    const Learn = async function (Kind, State) {
      const Found = await Driver.Get("Users/" + Me + "/Rates/" + Kind);
      State.Known = true;
      State.Local = Date.now();
      if (!Found) {
        State.Exists = false;
        return;
      }
      State.Exists = true;
      State.Minute = Number(Found.Data.Minute) || 0;
      State.Minutes = Found.Data.Minutes || 0;
      State.Day = Number(Found.Data.Day) || 0;
      State.Days = Found.Data.Days || 0;
    };

    const Plan = function (Kind, State, For, Careful) {
      const Limit = Shape.Rates[Kind];
      const Now = Date.now();
      const Path = "Users/" + Me + "/Rates/" + Kind;
      if (!State.Exists) return { Write: Put(Path, { At: Shape.Now, Minute: Shape.Now, Minutes: 1, Day: Shape.Now, Days: 1, For: For }), Roll: [true, true] };
      const Minute = !Careful && Now - State.Minute >= 63000;
      const Day = !Careful && Now - State.Day >= 86460000;
      if (!Minute && State.Minutes >= Limit[1]) throw Slow();
      if (!Day && State.Days >= Limit[2]) throw Slow();
      const Fields = [[["At"], Shape.Now], [["For"], For]];
      Fields.push(Minute ? [["Minute"], Shape.Now] : [["Minutes"], Shape.Increment(1)]);
      if (Minute) Fields.push([["Minutes"], 1]);
      Fields.push(Day ? [["Day"], Shape.Now] : [["Days"], Shape.Increment(1)]);
      if (Day) Fields.push([["Days"], 1]);
      return { Write: Change(Path, Fields), Roll: [Minute, Day] };
    };

    const Spent = function (State, Roll) {
      const Now = Date.now();
      State.Exists = true;
      State.Local = Now;
      if (Roll[0]) {
        State.Minute = Now;
        State.Minutes = 1;
      } else State.Minutes += 1;
      if (Roll[1]) {
        State.Day = Now;
        State.Days = 1;
      } else State.Days += 1;
    };

    const Do = function (Kind, For, Writes) {
      if (!Shape.Rates[Kind]) throw new Error("Unknown rate " + Kind);
      const State = Paces[Kind] = Paces[Kind] || { Known: false, Exists: false, Local: 0, Minute: 0, Minutes: 0, Day: 0, Days: 0, Line: Promise.resolve() };
      const Gap = Shape.Rates[Kind][0];
      const Work = State.Line.then(async function () {
        if (!State.Known) await Learn(Kind, State);
        const Wait = State.Local + Gap + 25 - Date.now();
        if (Gap && Wait > 0) await Sleep(Wait);
        let Step = Plan(Kind, State, For, false);
        try {
          await Driver.Commit(Writes.concat([Step.Write]));
        } catch (Problem) {
          if (Problem.Code !== "Denied") throw Problem;
          await Learn(Kind, State);
          Step = Plan(Kind, State, For, true);
          if (Gap) await Sleep(Gap + 25);
          try {
            await Driver.Commit(Writes.concat([Step.Write]));
          } catch (Again) {
            State.Known = false;
            throw Again;
          }
        }
        Spent(State, Step.Roll);
      });
      State.Line = Work.catch(function () {});
      return Work;
    };

    const Touchy = function (Path) {
      return /^Chats\//.test(Path) ? "Touch" : "Post";
    };

    const Places = {
      Chat: function (Chat) {
        return { Messages: "Chats/" + Chat + "/Messages", Bump: "Chats/" + Chat, Limit: Limits.Text };
      },
      Channel: function (Server, Channel, Board) {
        return { Messages: "Servers/" + Server + "/Channels/" + Channel + "/Messages", Limit: Board ? Limits.Board : Limits.Text };
      },
      Thread: function (Forum, Thread) {
        return { Messages: "Forums/" + Forum + "/Threads/" + Thread + "/Replies", Count: "Forums/" + Forum + "/Threads/" + Thread, Limit: Limits.Reply };
      },
      Comments: function (Parent) {
        return { Messages: Parent + "/Comments", Limit: Limits.Comment };
      }
    };

    const Where = function (Path) {
      return /^Chats\//.test(Path) && !/^Chats\/Team\//.test(Path) ? "Private" : "Public";
    };

    const Send = async function (Place, Text, Options) {
      const Extra = Options || {};
      Shape.Vet(Text, Where(Place.Messages));
      const Id = Driver.NewId();
      const Writes = [Put(Place.Messages + "/" + Id, Shape.Message(Me, Text, Extra.Files, Extra.Reply, Place.Limit))];
      if (Place.Bump) Writes.push(Change(Place.Bump, [[["Updated"], Shape.Now], [["Last"], Id]]));
      if (Place.Count) Writes.push(Change(Place.Count, [[["Updated"], Shape.Now], [["Replies"], Shape.Increment(1)], [["Last"], Id]]));
      const Kind = /^Chats\/Team\//.test(Place.Messages) ? "Hall" : /^Chats\//.test(Place.Messages) ? "Send" : "Post";
      await Do(Kind, Place.Messages + "/" + Id, Writes);
      return Id;
    };

    const Snap = async function (Chat, Image, Caption, Hash) {
      const Data = Shape.Sup(Me, Image, Caption);
      await Clear(Image, Hash);
      const Id = Driver.NewId();
      const Door = "Chats/" + Chat + "/Sups/" + Id;
      await Do("Sup", Door, [Put(Door, Data), Put(Door + "/Body/Image", { Image: Image })]);
      return Id;
    };

    const Sups = function (Chat, Count) {
      return Driver.Query("Chats/" + Chat + "/Sups", { Order: [["At", "desc"]], Limit: Math.min(Count || 20, 100) });
    };

    const Waiting = async function (Count) {
      const Rows = await Driver.Query("Chats", { Where: [["Members", "array-contains", Me]], Order: [["Updated", "desc"]], Limit: Math.min(Count || 12, 100) });
      const Found = [];
      for (const Row of Rows) {
        const Sent = await Sups(Row.Id, 10);
        Sent.forEach(function (Sup) {
          if (Sup.Data.Author !== Me && Sup.Data.Opened.indexOf(Me) === -1) Found.push({ Chat: Row.Id, Room: Row.Data, Id: Sup.Id, Data: Sup.Data });
        });
      }
      Found.sort(function (A, B) { return new Date(B.Data.At).getTime() - new Date(A.Data.At).getTime(); });
      return Found;
    };

    const Peek = async function (Chat, Id) {
      const Door = "Chats/" + Chat + "/Sups/" + Id;
      const Sheet = await Driver.Get(Door);
      if (!Sheet || Sheet.Data.Author === Me || Sheet.Data.Opened.indexOf(Me) !== -1) return null;
      const Body = await Driver.Get(Door + "/Body/Image");
      if (!Body) return null;
      await Do("Touch", Door, [Change(Door, [[["Opened"], Shape.Union([Me])]])]);
      try {
        await Driver.Commit([Drop(Door + "/Body/Image"), Drop(Door)]);
      } catch (Problem) {
        if (Problem.Code !== "Denied") throw Problem;
      }
      return { Author: Sheet.Data.Author, Caption: Sheet.Data.Caption, At: Sheet.Data.At, Image: Body.Data.Image };
    };

    const Moments = function (User, Count) {
      return Driver.Query("Users/" + User + "/Moments", { Order: [["At", "desc"]], Limit: Math.min(Count || 60, 100) });
    };

    const Keep = async function (Image, Caption, Hash) {
      const When = Shape.Week(Date.now());
      const Data = Shape.Moment(When, Image, Caption);
      await Clear(Image, Hash);
      const Mine = await Moments(Me, Limits.Moments + 4);
      if (Mine.filter(function (Row) { return Row.Data.Week === When; }).length >= Limits.Moments) {
        const Problem = new Error("Your Week Is Full.");
        Problem.Code = "Full";
        throw Problem;
      }
      const Id = Driver.NewId();
      const Path = "Users/" + Me + "/Moments/" + Id;
      await Do("Moment", Path, [Put(Path, Data), Put(Path + "/Body/Image", { Image: Image })]);
      return Id;
    };

    const Develop = async function (User, Id) {
      const Body = await Driver.Get("Users/" + User + "/Moments/" + Id + "/Body/Image");
      return Body ? Body.Data.Image : null;
    };

    const Discard = function (Id) {
      const Path = "Users/" + Me + "/Moments/" + Id;
      return Driver.Commit([Drop(Path + "/Body/Image"), Drop(Path)]);
    };

    const Weeks = async function () {
      const People = (await Contacts()).slice(0, 50);
      const Found = await Promise.all(People.map(function (Row) {
        return Moments(Row.Id, 60).then(function (Rows) { return { Uid: Row.Id, Rows: Rows }; }, function (Problem) {
          if (Problem.Code === "Denied") return { Uid: Row.Id, Rows: [] };
          throw Problem;
        });
      }));
      return Found.filter(function (Each) { return Each.Rows.length; });
    };

    const Unsend = function (Chat, Id) {
      const Door = "Chats/" + Chat + "/Sups/" + Id;
      return Driver.Commit([Drop(Door + "/Body/Image"), Drop(Door)]);
    };

    const Edit = function (Path, Text, Limit) {
      Shape.Vet(Text, Where(Path));
      return Do(Touchy(Path), Path, [Change(Path, Pairs(Shape.Edit(Text, Limit)))]);
    };

    const Erase = function (Path) {
      return Do(Touchy(Path), Path, [Change(Path, Pairs(Shape.Erase()))]);
    };

    const React = async function (Path, Emoji) {
      const Key = Shape.Key(Emoji);
      const Found = await Driver.Get(Path);
      const List = ((Found && Found.Data.Reactions) || {})[Key] || [];
      const Adding = List.indexOf(Me) === -1;
      await Do(Touchy(Path), Path, [Change(Path, [[["Reactions", Key], Adding ? Shape.Union([Me]) : Shape.Remove([Me])], [["Touched"], Key]])]);
      return Adding;
    };

    const Messages = function (Place, Count) {
      return Driver.Query(Place.Messages, { Order: [["At", "desc"]], Limit: Math.min(Count || 50, 500) });
    };

    const Listen = function (Place, Count, Callback, Failed) {
      return Driver.Watch(Place.Messages, { Order: [["At", "desc"]], Limit: Math.min(Count || 50, 500) }, Callback, Failed);
    };

    const Register = function (Handle, Name, Bio) {
      return Do("Profile", "Users/" + Me, [Put("Users/" + Me, Shape.Profile(Handle, Name, Bio, null)), Put("Handles/" + Handle, { Uid: Me })]);
    };

    const Rehandle = async function (Handle) {
      if (!Limits.Handle.test(Handle)) throw Shape.Fault("Handle must be 3 to 20 of a-z, 0-9 and _");
      Shape.Vet(Handle, "Name");
      const Mine = await Driver.Get("Users/" + Me);
      if (Mine.Data.Handle === Handle) return;
      await Do("Profile", "Users/" + Me, [Change("Users/" + Me, [[["Handle"], Handle]]), Put("Handles/" + Handle, { Uid: Me }), Drop("Handles/" + Mine.Data.Handle)]);
    };

    const Reprofile = function (Name, Bio, Avatar) {
      Shape.Profile("placeholder", Name, Bio, Avatar);
      return Do("Profile", "Users/" + Me, [Change("Users/" + Me, [[["Name"], Name], [["Bio"], Bio || ""], [["Avatar"], Avatar || null]])]);
    };

    const Find = async function (Handle) {
      if (typeof Handle !== "string" || !Limits.Handle.test(Handle)) return null;
      const Found = await Driver.Get("Handles/" + Handle);
      return Found ? Found.Data.Uid : null;
    };

    const Person = async function (Uid) {
      const Found = await Driver.Get("Users/" + Uid);
      return Found ? Found.Data : null;
    };

    const Block = function (Other) {
      return Do("Social", "Users/" + Me + "/Blocks/" + Other, [Put("Users/" + Me + "/Blocks/" + Other, { At: Shape.Now })]);
    };

    const Unblock = function (Other) {
      return Do("Social", "Users/" + Me + "/Blocks/" + Other, [Drop("Users/" + Me + "/Blocks/" + Other)]);
    };

    const Contacts = function () {
      return Driver.Query("Users/" + Me + "/Contacts", { Limit: 500 });
    };

    const Befriend = function (Other) {
      if (Other === Me) throw new Error("That is you");
      return Do("Social", "Users/" + Me + "/Contacts/" + Other, [Put("Users/" + Me + "/Contacts/" + Other, { Nick: "", Note: "", At: Shape.Now })]);
    };

    const Relabel = function (Other, Nick, Note) {
      const Name = String(Nick || "").trim();
      const About = String(Note || "");
      if (Name.length > 40) throw new Error("Nickname is too long");
      if (About.length > 300) throw new Error("Note is too long");
      return Do("Social", "Users/" + Me + "/Contacts/" + Other, [Change("Users/" + Me + "/Contacts/" + Other, [[["Nick"], Name], [["Note"], About]])]);
    };

    const Unfriend = function (Other) {
      return Do("Social", "Users/" + Me + "/Contacts/" + Other, [Drop("Users/" + Me + "/Contacts/" + Other)]);
    };

    const Beat = function () {
      return Do("Beat", "Presence/" + Me, [Put("Presence/" + Me, { At: Shape.Now })]);
    };

    const Presence = async function (Uid) {
      const Found = await Driver.Get("Presence/" + Uid);
      return Found ? Found.Data.At : null;
    };

    const Around = function () {
      return Driver.Query("Presence", { Where: [["At", ">=", new Date(Date.now() - 5 * 60000)]], Order: [["At", "desc"]], Limit: 100 });
    };

    const Admin = async function () {
      return Boolean(await Driver.Get("Admins/" + Me));
    };

    const Direct = async function (Other) {
      const Id = Shape.DirectId(Me, Other);
      let Found = null;
      try {
        Found = await Driver.Get("Chats/" + Id);
      } catch (Problem) {
        if (Problem.Code !== "Denied") throw Problem;
      }
      if (!Found) await Do("Chat", "Chats/" + Id, [Put("Chats/" + Id, Shape.Direct(Me, Other, Driver.NewId()))]);
      return Id;
    };

    const Group = async function (Name, Others) {
      const Id = Driver.NewId();
      await Do("Chat", "Chats/" + Id, [Put("Chats/" + Id, Shape.Group(Me, Name, Others, Driver.NewId()))]);
      return Id;
    };

    const Fixed = async function (Id, Fresh) {
      const Found = await Driver.Get("Chats/" + Id);
      if (Found) return { Id: Id, Data: Found.Data };
      try {
        await Driver.Commit([Put("Chats/" + Id, Fresh())]);
      } catch (Problem) {}
      const Made = await Driver.Get("Chats/" + Id);
      return Made ? { Id: Id, Data: Made.Data } : null;
    };

    const Team = function () {
      return Fixed("Team", Shape.Team);
    };

    const Inbox = async function (Count) {
      const Rows = await Driver.Query("Chats", { Where: [["Members", "array-contains", Me]], Order: [["Updated", "desc"]], Limit: Math.min(Count || 50, 100) });
      const Kept = await Team().catch(function () { return null; });
      if (Kept && !Rows.some(function (Row) { return Row.Id === Kept.Id; })) Rows.push(Kept);
      const Stamp = function (Row) { return Shape.Order(Row); };
      return Rows.sort(function (A, B) { return Stamp(B) - Stamp(A); });
    };

    const Inboxes = function (Callback, Failed) {
      return Driver.Watch("Chats", { Where: [["Members", "array-contains", Me]], Order: [["Updated", "desc"]], Limit: 50 }, Callback, Failed);
    };

    const Rename = function (Chat, Name) {
      Shape.Group(Me, Name, []);
      return Do("Manage", "Chats/" + Chat, [Change("Chats/" + Chat, [[["Name"], Name]])]);
    };

    const Restyle = function (Chat, Emoji) {
      const Glyph = String(Emoji || "");
      if (!Glyph || Glyph.length > 16) throw new Error("Pick one emoji");
      return Driver.Get("Chats/" + Chat).then(function (Found) {
        const Old = Found ? Found.Data.Emoji : null;
        return Do("Manage", "Chats/" + Chat, [Change("Chats/" + Chat, [[["Emoji"], Glyph]])]).then(function () {
          if (Shape.Photo(Old)) return Forget(Old).catch(function () {});
        });
      });
    };

    const Repicture = async function (Chat, Bytes, Type, Hash) {
      if (!Bytes || !Bytes.length) throw new Error("Pick a picture");
      if (Bytes.length > 400000) throw new Error("Picture is too large");
      const Found = await Driver.Get("Chats/" + Chat);
      if (!Found || Found.Data.Kind !== "Group" || !Shape.Can(Found.Data, Me, "Edit")) throw Shape.Fault("You can't change this GC's photo");
      Type = (await Screen(Bytes, Hash)).Type;
      const Old = Found.Data.Emoji;
      const Id = await Upload("Picture", Type || "image/jpeg", Bytes, "Chat/" + Chat);
      await Do("Manage", "Chats/" + Chat, [Change("Chats/" + Chat, [[["Emoji"], Id]])]);
      if (Shape.Photo(Old)) await Forget(Old).catch(function () {});
      return Id;
    };

    const Invite = function (Chat, Users) {
      return Do("Manage", "Chats/" + Chat, [Change("Chats/" + Chat, [[["Members"], Shape.Union(Users)]])]);
    };

    const Exclude = function (Chat, User) {
      return Do("Manage", "Chats/" + Chat, [Change("Chats/" + Chat, [[["Members"], Shape.Remove([User])], [["Live"], null], [["Admins"], Shape.Remove([User])]])]);
    };

    const Promote = function (Chat, User) {
      return Do("Manage", "Chats/" + Chat, [Change("Chats/" + Chat, [[["Admins"], Shape.Union([User])]])]);
    };

    const Demote = function (Chat, User) {
      return Do("Manage", "Chats/" + Chat, [Change("Chats/" + Chat, [[["Admins"], Shape.Remove([User])]])]);
    };

    const Permit = async function (Chat, Act, Level) {
      if (Shape.Acts.indexOf(Act) === -1) throw Shape.Fault("No such permission");
      if (Shape.Levels.indexOf(Level) === -1) throw Shape.Fault("Pick Everyone, Admins or Owner");
      return Do("Manage", "Chats/" + Chat, [Change("Chats/" + Chat, [[["Perms", Act], Level]])]);
    };

    const Hand = function (Chat, User) {
      return Do("Manage", "Chats/" + Chat, [Change("Chats/" + Chat, [[["Owner"], User]])]);
    };

    const Leave = function (Chat) {
      return Do("Manage", "Chats/" + Chat, [Change("Chats/" + Chat, [[["Members"], Shape.Remove([Me])], [["Live"], null], [["Admins"], Shape.Remove([Me])]])]);
    };

    const Room = async function (Chat) {
      if (Chat === "Team") throw Shape.Fault("Team Sup has no live room");
      const Found = await Driver.Get("Chats/" + Chat);
      if (!Found) throw Shape.Fault("No such chat");
      if (Shape.Photo(Found.Data.Live)) return Found.Data.Live;
      let Failure = null;
      try {
        await Driver.Commit([Change("Chats/" + Chat, [[["Live"], Driver.NewId()]])]);
      } catch (Problem) {
        Failure = Problem;
      }
      const Again = await Driver.Get("Chats/" + Chat);
      if (Again && Shape.Photo(Again.Data.Live)) return Again.Data.Live;
      throw Failure || Shape.Fault("No live room for this chat");
    };

    const Ring = async function (Chat) {
      if (Chat === "Team") throw Shape.Fault("This chat has no calls");
      const Room2 = await Driver.Get("Chats/" + Chat);
      if (!Room2) throw Shape.Fault("No such chat");
      const Id = Driver.NewId();
      const Path = "Chats/" + Chat + "/Calls/" + Id;
      await Do("Call", Path, [Put(Path, Shape.Call(Me, Room2.Data.Members))]);
      return Id;
    };

    const Answer = function (Chat, Call) {
      const Path = "Chats/" + Chat + "/Calls/" + Call;
      return Do("Touch", Path, [Change(Path, [[["State"], "On"]])]);
    };

    const Hang = function (Chat, Call) {
      const Path = "Chats/" + Chat + "/Calls/" + Call;
      return Do("Touch", Path, [Change(Path, [[["State"], "Over"], [["Ended"], Shape.Now]])]);
    };

    const Rings = function (Callback, Failed) {
      return Driver.Watch("Calls", { Group: true, Where: [["Members", "array-contains", Me], ["State", "==", "Ring"]], Limit: 10 }, function (Rows) {
        Callback(Rows.map(function (Row) { return { Id: Row.Id, Chat: String(Row.Path || "").split("/")[1], Data: Row.Data }; }));
      }, Failed);
    };

    const Calls = function (Chat, Callback, Failed) {
      return Driver.Watch("Chats/" + Chat + "/Calls", { Where: [["State", "in", ["Ring", "On"]]], Limit: 3 }, Callback, Failed);
    };

    const Found = async function (Name, Public, About) {
      const Id = Driver.NewId();
      await Do("Post", "Servers/" + Id, [Put("Servers/" + Id, Shape.Server(Me, Name, Public, About, null)), Put("Servers/" + Id + "/Members/" + Me, Shape.Member("Owner")), Put("Users/" + Me + "/Joined/" + Id, { At: Shape.Now })]);
      const Lane = Driver.NewId();
      await Do("Post", "Servers/" + Id + "/Channels/" + Lane, [Put("Servers/" + Id + "/Channels/" + Lane, Shape.Channel("general", "Text", "", 0))]);
      return Id;
    };

    const Join = function (Server, Code) {
      return Do("Post", "Servers/" + Server + "/Members/" + Me, [Put("Servers/" + Server + "/Members/" + Me, Shape.Member("Member", Code)), Put("Users/" + Me + "/Joined/" + Server, { At: Shape.Now })]);
    };

    const Depart = function (Server) {
      return Driver.Commit([Drop("Servers/" + Server + "/Members/" + Me), Drop("Users/" + Me + "/Joined/" + Server)]);
    };

    const Mine = async function () {
      const Rows = await Driver.Query("Users/" + Me + "/Joined", { Limit: 200 });
      const Found = [];
      for (const Row of Rows) {
        let Seat = null;
        try {
          Seat = await Driver.Get("Servers/" + Row.Id + "/Members/" + Me);
        } catch (Problem) {
          if (Problem.Code !== "Denied") throw Problem;
        }
        if (!Seat) {
          await Driver.Commit([Drop("Users/" + Me + "/Joined/" + Row.Id)]);
          continue;
        }
        const Home = await Driver.Get("Servers/" + Row.Id);
        if (Home) Found.push({ Id: Row.Id, Data: Home.Data, Seat: Seat.Data });
      }
      return Found;
    };

    const Agree = function (Version) {
      if (!/^\d{2}\.\d{2}\.\d+$/.test(Version)) throw Shape.Fault("Version looks like 26.12.1");
      return Do("Profile", "Users/" + Me + "/Terms/" + Version, [Put("Users/" + Me + "/Terms/" + Version, { Version: Version, At: Shape.Now })]);
    };

    const Agreed = async function (Version) {
      const Found = await Driver.Get("Users/" + Me + "/Terms/" + Version);
      return Found ? Found.Data : null;
    };

    const Conversation = async function (Id) {
      const Sheet = await Driver.Get("Chats/" + Id);
      return Sheet ? { Id: Id, Data: Sheet.Data } : null;
    };

    const Venue = async function (Id) {
      const Home = await Driver.Get("Servers/" + Id);
      if (!Home) return null;
      let Seat = null;
      try {
        Seat = await Driver.Get("Servers/" + Id + "/Members/" + Me);
      } catch (Problem) {
        if (Problem.Code !== "Denied") throw Problem;
      }
      return { Id: Id, Data: Home.Data, Seat: Seat ? Seat.Data : null };
    };

    const Story = async function (Id) {
      const Sheet = await Driver.Get("Articles/" + Id);
      return Sheet ? { Id: Id, Data: Sheet.Data } : null;
    };

    const Hall = async function (Id) {
      const Sheet = await Driver.Get("Forums/" + Id);
      return Sheet ? { Id: Id, Data: Sheet.Data } : null;
    };

    const Topic = async function (Forum, Thread) {
      const Sheet = await Driver.Get("Forums/" + Forum + "/Threads/" + Thread);
      return Sheet ? { Id: Thread, Data: Sheet.Data } : null;
    };

    const Forums = function (Count) {
      return Driver.Query("Forums", { Limit: Math.min(Count || 50, 100) });
    };

    const Blocked = function () {
      return Driver.Query("Users/" + Me + "/Blocks", { Limit: 200 });
    };

    const Invites = function (Server) {
      return Driver.Query("Invites", { Where: [["Server", "==", Server]], Order: [["Created", "desc"]], Limit: 50 });
    };

    const Banned = function (Server) {
      return Driver.Query("Servers/" + Server + "/Bans", { Limit: 200 });
    };

    const Meta = async function (Id) {
      let Sheet = null;
      try {
        Sheet = await Driver.Get("Files/" + Id);
      } catch (Problem) {
        if (Problem.Code !== "Denied") throw Problem;
      }
      return Sheet ? Sheet.Data : null;
    };

    const Kick = function (Server, User) {
      return Driver.Commit([Drop("Servers/" + Server + "/Members/" + User)]);
    };

    const Ban = async function (Server, User, Reason) {
      const Seat = await Driver.Get("Servers/" + Server + "/Members/" + User);
      const Writes = [Put("Servers/" + Server + "/Bans/" + User, Shape.Ban(Me, Reason))];
      if (Seat) Writes.push(Drop("Servers/" + Server + "/Members/" + User));
      return Do("Post", "Servers/" + Server + "/Bans/" + User, Writes);
    };

    const Unban = function (Server, User) {
      return Driver.Commit([Drop("Servers/" + Server + "/Bans/" + User)]);
    };

    const Rank = function (Server, User, Rank) {
      if (!Shape.Level(Rank) || Rank === "Owner") throw Shape.Fault("Rank is Admin, Mod or Member");
      return Do("Post", "Servers/" + Server + "/Members/" + User, [Change("Servers/" + Server + "/Members/" + User, [[["Rank"], Rank]])]);
    };

    const Nick = function (Server, Nick) {
      if (Nick) Shape.Vet(Nick, "Name");
      return Do("Post", "Servers/" + Server + "/Members/" + Me, [Change("Servers/" + Server + "/Members/" + Me, [[["Nick"], Nick || null]])]);
    };

    const Transfer = function (Server, User) {
      return Do("Post", "Servers/" + Server, [
        Change("Servers/" + Server, [[["Owner"], User]]),
        Change("Servers/" + Server + "/Members/" + User, [[["Rank"], "Owner"]]),
        Change("Servers/" + Server + "/Members/" + Me, [[["Rank"], "Admin"]])
      ]);
    };

    const Summon = async function (Server, Days) {
      const Id = Code(10);
      await Do("Post", "Invites/" + Id, [Put("Invites/" + Id, Shape.Invite(Me, Server, Days || 7))]);
      return Id;
    };

    const Revoke = function (Id) {
      return Driver.Commit([Drop("Invites/" + Id)]);
    };

    const Lookup = function (Id) {
      return Driver.Get("Invites/" + Id);
    };

    const Open = async function (Server, Name, Kind, Topic, Position) {
      const Id = Driver.NewId();
      await Do("Post", "Servers/" + Server + "/Channels/" + Id, [Put("Servers/" + Server + "/Channels/" + Id, Shape.Channel(Name, Kind, Topic, Position))]);
      return Id;
    };

    const Close = function (Server, Channel) {
      return Driver.Commit([Drop("Servers/" + Server + "/Channels/" + Channel)]);
    };

    const Channels = function (Server) {
      return Driver.Query("Servers/" + Server + "/Channels", { Order: [["Position", "asc"]], Limit: 200 });
    };

    const Members = function (Server) {
      return Driver.Query("Servers/" + Server + "/Members", { Limit: 500 });
    };

    const Discover = function (Count) {
      return Driver.Query("Servers", { Where: [["Public", "==", true]], Limit: Math.min(Count || 50, 100) });
    };

    const Post = async function (Title, Text, Files) {
      const Id = Driver.NewId();
      await Do("Post", "Board/" + Id, [Put("Board/" + Id, Shape.Post(Me, Title, Text, Files))]);
      return Id;
    };

    const Amend = function (Id, Title, Text, Files) {
      Shape.Post(Me, Title, Text, Files);
      return Do("Post", "Board/" + Id, [Change("Board/" + Id, [[["Title"], Title], [["Text"], Text], [["Files"], Files || []], [["Edited"], Shape.Now]])]);
    };

    const Pin = function (Id, Pinned) {
      return Do("Post", "Board/" + Id, [Change("Board/" + Id, [[["Pinned"], Boolean(Pinned)]])]);
    };

    const Unpost = function (Id) {
      return Do("Post", "Board/" + Id, [Change("Board/" + Id, Pairs(Shape.ErasePost()))]);
    };

    const Board = function (Count) {
      return Driver.Query("Board", { Order: [["Pinned", "desc"], ["At", "desc"]], Limit: Math.min(Count || 50, 100) });
    };

    const Draft = async function (Title, Subtitle, Body, Tags, Cover, Publish) {
      const Id = Driver.NewId();
      await Do("Post", "Articles/" + Id, [Put("Articles/" + Id, Shape.Article(Me, Title, Subtitle, Body, Tags, Cover, Publish))]);
      return Id;
    };

    const Revise = function (Id, Title, Subtitle, Body, Tags, Cover) {
      const Clean = Shape.Article(Me, Title, Subtitle, Body, Tags, Cover, false);
      return Do("Post", "Articles/" + Id, [Change("Articles/" + Id, [[["Title"], Clean.Title], [["Subtitle"], Clean.Subtitle], [["Body"], Clean.Body], [["Tags"], Clean.Tags], [["Cover"], Clean.Cover], [["Edited"], Shape.Now]])]);
    };

    const Publish = function (Id) {
      return Do("Post", "Articles/" + Id, [Change("Articles/" + Id, [[["State"], "Published"], [["Published"], Shape.Now], [["Edited"], Shape.Now]])]);
    };

    const Unpublish = function (Id) {
      return Do("Post", "Articles/" + Id, [Change("Articles/" + Id, [[["State"], "Draft"], [["Published"], null], [["Edited"], Shape.Now]])]);
    };

    const Retract = function (Id) {
      return Do("Post", "Articles/" + Id, [Change("Articles/" + Id, Pairs(Shape.EraseArticle()))]);
    };

    const Feed = function (Count, Tag) {
      const Where = [["State", "==", "Published"]];
      if (Tag) Where.push(["Tags", "array-contains", Tag]);
      return Driver.Query("Articles", { Where: Where, Order: [["Published", "desc"]], Limit: Math.min(Count || 30, 100) });
    };

    const Drafts = function (Count) {
      return Driver.Query("Articles", { Where: [["Author", "==", Me]], Order: [["Created", "desc"]], Limit: Math.min(Count || 50, 100) });
    };

    const Forum = async function (Name, About, Categories, Mods) {
      const Id = Driver.NewId();
      await Do("Post", "Forums/" + Id, [Put("Forums/" + Id, Shape.Forum(Name, About, Categories, Mods || []))]);
      return Id;
    };

    const Thread = async function (Forum, Category, Title, Text, Tags) {
      const Id = Driver.NewId();
      await Do("Post", "Forums/" + Forum + "/Threads/" + Id, [Put("Forums/" + Forum + "/Threads/" + Id, Shape.Thread(Me, Category, Title, Text, Tags))]);
      return Id;
    };

    const Rethread = function (Forum, Thread, Title, Text, Tags) {
      const Clean = Shape.Thread(Me, "x", Title, Text, Tags);
      return Do("Post", "Forums/" + Forum + "/Threads/" + Thread, [Change("Forums/" + Forum + "/Threads/" + Thread, [[["Title"], Clean.Title], [["Text"], Clean.Text], [["Tags"], Clean.Tags], [["Edited"], Shape.Now]])]);
    };

    const Moderate = function (Forum, Thread, Changes) {
      const List = [];
      if ("Pinned" in Changes) List.push([["Pinned"], Boolean(Changes.Pinned)]);
      if ("Locked" in Changes) List.push([["Locked"], Boolean(Changes.Locked)]);
      if ("Category" in Changes) List.push([["Category"], Changes.Category]);
      return Do("Post", "Forums/" + Forum + "/Threads/" + Thread, [Change("Forums/" + Forum + "/Threads/" + Thread, List)]);
    };

    const Unthread = function (Forum, Thread) {
      return Do("Post", "Forums/" + Forum + "/Threads/" + Thread, [Change("Forums/" + Forum + "/Threads/" + Thread, Pairs(Shape.EraseThread()))]);
    };

    const Threads = function (Forum, Category, Count) {
      const Shaped = { Order: [["Updated", "desc"]], Limit: Math.min(Count || 50, 100) };
      if (Category) Shaped.Where = [["Category", "==", Category]];
      return Driver.Query("Forums/" + Forum + "/Threads", Shaped);
    };

    const Upload = async function (Name, Type, Bytes, Scope) {
      const Id = Driver.NewId();
      const Parts = Shape.Split(Bytes);
      await Do("File", "Files/" + Id, [Put("Files/" + Id, Shape.File(Me, Name, Type, Bytes.length, Scope))]);
      try {
        for (let Index = 0; Index < Parts.length; Index++) {
          await Do("Chunk", "Files/" + Id + "/Chunks/" + Index, [Put("Files/" + Id + "/Chunks/" + Index, Parts[Index])]);
        }
      } catch (Problem) {
        await Forget(Id).catch(function () {});
        throw Problem;
      }
      return Id;
    };

    const Download = async function (Id) {
      const Sheet = await Driver.Get("Files/" + Id);
      if (!Sheet) return null;
      const Parts = [];
      for (let Index = 0; Index < Sheet.Data.Chunks; Index++) {
        const Chunk = await Driver.Get("Files/" + Id + "/Chunks/" + Index);
        if (!Chunk) throw Shape.Fault("This file is incomplete");
        Parts.push(Chunk.Data);
      }
      return { Name: Sheet.Data.Name, Type: Sheet.Data.Type, Bytes: Shape.Join(Parts, Sheet.Data.Size) };
    };

    const Prints = async function () {
      return (await Driver.Query("Banned", { Limit: 1000 })).map(function (Row) { return Row.Id; });
    };

    const Recent = { At: 0, List: null };
    const Known = async function () {
      if (Recent.List && Date.now() - Recent.At < 600000) return Recent.List;
      Recent.List = await Prints().catch(function () { return []; });
      Recent.At = Date.now();
      return Recent.List;
    };

    const Bytes64 = function (Base64) {
      const Text = atob(Base64);
      const Out = new Uint8Array(Text.length);
      for (let Index = 0; Index < Text.length; Index++) Out[Index] = Text.charCodeAt(Index);
      return Out;
    };

    const Clear = async function (Image, Hash) {
      const Verdict = await Shape.Watch.Images.Vet(Bytes64(Image), Hash ? await Known() : [], null, Hash);
      if (!Verdict.Ok) {
        const Problem = new Error(Verdict.Note);
        Problem.Code = "Blocked";
        throw Problem;
      }
    };

    const Forbid = function (Hash) {
      if (!/^[0-9a-f]{16}$/.test(Hash || "")) throw Shape.Fault("A picture print is 16 hex characters");
      return Driver.Commit([Put("Banned/" + Hash, { At: Shape.Now, By: Me })]);
    };

    const Screen = async function (Bytes, Hash) {
      const Verdict = await Shape.Watch.Images.Vet(Bytes, Hash ? await Prints().catch(function () { return []; }) : [], null, Hash);
      if (!Verdict.Ok) {
        const Problem = new Error(Verdict.Note);
        Problem.Code = "Blocked";
        throw Problem;
      }
      return Verdict;
    };

    const Picture = async function (Bytes, Type, Hash) {
      if (!Bytes || !Bytes.length) throw new Error("Pick a picture");
      if (Bytes.length > 400000) throw new Error("Picture is too large");
      Type = (await Screen(Bytes, Hash)).Type;
      const Mine = await Driver.Get("Users/" + Me);
      const Old = Mine ? Mine.Data.Avatar : null;
      const Id = await Upload("Picture", Type || "image/jpeg", Bytes, "Public");
      await Do("Profile", "Users/" + Me, [Change("Users/" + Me, [[["Avatar"], Id]])]);
      if (Shape.Photo(Old)) await Forget(Old).catch(function () {});
      return Id;
    };

    const Unpicture = async function (Glyph) {
      const Mine = await Driver.Get("Users/" + Me);
      const Old = Mine ? Mine.Data.Avatar : null;
      await Do("Profile", "Users/" + Me, [Change("Users/" + Me, [[["Avatar"], Glyph || null]])]);
      if (Shape.Photo(Old)) await Forget(Old).catch(function () {});
    };

    const Forget = async function (Id) {
      const Sheet = await Driver.Get("Files/" + Id);
      if (!Sheet) return;
      const Writes = [];
      for (let Index = 0; Index < Sheet.Data.Chunks; Index++) Writes.push(Drop("Files/" + Id + "/Chunks/" + Index));
      Writes.push(Drop("Files/" + Id));
      return Driver.Commit(Writes);
    };

    return {
      Me: Me,
      Do: Do,
      Places: Places,
      Send: Send,
      Edit: Edit,
      Erase: Erase,
      React: React,
      Messages: Messages,
      Snap: Snap,
      Sups: Sups,
      Waiting: Waiting,
      Peek: Peek,
      Unsend: Unsend,
      Moments: Moments,
      Keep: Keep,
      Develop: Develop,
      Discard: Discard,
      Weeks: Weeks,
      Listen: Listen,
      Register: Register,
      Rehandle: Rehandle,
      Reprofile: Reprofile,
      Picture: Picture,
      Prints: Prints,
      Forbid: Forbid,
      Screen: Screen,
      Unpicture: Unpicture,
      Find: Find,
      Person: Person,
      Block: Block,
      Unblock: Unblock,
      Contacts: Contacts,
      Befriend: Befriend,
      Relabel: Relabel,
      Unfriend: Unfriend,
      Beat: Beat,
      Presence: Presence,
      Around: Around,
      Admin: Admin,
      Direct: Direct,
      Group: Group,
      Inbox: Inbox, Inboxes: Inboxes,
      Team: Team,
      Room: Room,
      Ring: Ring,
      Answer: Answer,
      Hang: Hang,
      Rings: Rings,
      Calls: Calls,
      Rename: Rename,
      Restyle: Restyle,
      Repicture: Repicture,
      Invite: Invite,
      Exclude: Exclude,
      Promote: Promote,
      Demote: Demote,
      Permit: Permit,
      Hand: Hand,
      Leave: Leave,
      Found: Found,
      Join: Join,
      Depart: Depart,
      Mine: Mine,
      Agree: Agree,
      Agreed: Agreed,
      Conversation: Conversation,
      Venue: Venue,
      Story: Story,
      Hall: Hall,
      Topic: Topic,
      Forums: Forums,
      Blocked: Blocked,
      Invites: Invites,
      Banned: Banned,
      Meta: Meta,
      Kick: Kick,
      Ban: Ban,
      Unban: Unban,
      Rank: Rank,
      Nick: Nick,
      Transfer: Transfer,
      Summon: Summon,
      Revoke: Revoke,
      Lookup: Lookup,
      Open: Open,
      Close: Close,
      Channels: Channels,
      Members: Members,
      Discover: Discover,
      Post: Post,
      Amend: Amend,
      Pin: Pin,
      Unpost: Unpost,
      Board: Board,
      Draft: Draft,
      Revise: Revise,
      Publish: Publish,
      Unpublish: Unpublish,
      Retract: Retract,
      Feed: Feed,
      Drafts: Drafts,
      Forum: Forum,
      Thread: Thread,
      Rethread: Rethread,
      Moderate: Moderate,
      Unthread: Unthread,
      Threads: Threads,
      Upload: Upload,
      Download: Download,
      Forget: Forget
    };
  };

  return { Create: Create };
})();

if (typeof module !== "undefined") module.exports = Cloud;

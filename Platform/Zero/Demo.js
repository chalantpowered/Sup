const Demo = (function () {
  const Scene = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 600"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9a5a"/><stop offset="1" stop-color="#3b2a6b"/></linearGradient></defs><rect width="400" height="600" fill="url(#g)"/><circle cx="280" cy="220" r="54" fill="#ffe3a3"/><path d="M0 430 L120 330 L220 430 L300 360 L400 450 V600 H0Z" fill="#241a45"/><path d="M0 500 L140 420 L260 510 L400 440 V600 H0Z" fill="#150f2e"/></svg>';

  const People = {
    maya: { Name: "Maya Chen", Handle: "maya", Bio: "Runs the dinner plans", Avatar: "🍕" },
    theo: { Name: "Theo Park", Handle: "theo", Bio: "Hikes, then posts about it" },
    jon: { Name: "Jon Ruiz", Handle: "jon", Bio: "Notes for everything" },
    team: { Name: "Sup Team", Handle: "team", Bio: "" },
    ravi: { Name: "Ravi Patel", Handle: "ravi", Bio: "Design club founder" },
    lena: { Name: "Lena Berg", Handle: "lena", Bio: "Keyboards and coffee", Avatar: "🎧" },
    nova: { Name: "Nova Reyes", Handle: "nova", Bio: "New here, say hi", Avatar: "🌙" },
    me: { Name: "You", Handle: "you", Bio: "" }
  };

  let Kept = null;

  const Build = function () {
    const Now = Date.now();
    const Ago = function (Minutes) { return new Date(Now - Minutes * 60000); };
    const Message = function (Id, Author, Text, Minutes, Extra) {
      return { Id: Id, Data: Object.assign({ Author: Author, Text: Text, Files: [], At: Ago(Minutes), Deleted: false, Reactions: {} }, Extra || {}) };
    };
    const Rooms = [
      { Id: "Team", Data: { Kind: "Team", Name: "Team Sup", Emoji: null, Members: [], Owner: null, Updated: Ago(2880), Last: "t1" } },
      { Id: "crew", Data: { Kind: "Group", Name: "Weekend Crew", Emoji: "🏕️", Members: ["me", "maya", "theo"], Owner: "maya", Admins: ["theo"], Updated: Ago(3) } },
      { Id: "jon", Data: { Kind: "Direct", Name: null, Members: ["me", "jon"], Updated: Ago(180) } },
      { Id: "club", Data: { Kind: "Group", Name: "Design Club", Emoji: "🎨", Members: ["me", "ravi", "lena", "theo"], Owner: "me", Admins: ["lena"], Updated: Ago(300) } },
      { Id: "lena", Data: { Kind: "Direct", Name: null, Members: ["me", "lena"], Updated: Ago(1500) } }
    ];
    const Chats = {
      crew: [
        Message("c14", "me", "On my way", 3),
        Message("c13", "maya", "🍕🍕", 8),
        Message("c12", "maya", "Are we still on for dinner at eight?", 9, { Reply: "c10" }),
        Message("c11", "theo", "Booked a table, link here https://example.com/table", 20, { Reactions: { "🎉": ["maya", "me"] } }),
        Message("c10", "theo", "Found this on the hike", 40, { Files: ["scene"], Reactions: { "🔥": ["maya", "me"], "😮": ["jon"] } }),
        Message("c9", "me", "Bring the good chips", 60, { Reply: "c6" }),
        Message("c8", "me", "Count me in", 62, { Reactions: { "👍": ["maya"] }, Edited: true }),
        Message("c6", "maya", "Dinner at mine tonight?", 70),
        Message("c5", "maya", "Morning all", 75),
        Message("c7", "theo", "", 80, { Deleted: true }),
        Message("c4", "me", "Same, legs are done", 1490),
        Message("c3", "theo", "That trail was unreal", 1500),
        Message("c2", "maya", "Back home safe", 2900),
        Message("c1", "theo", "Great hike today everyone", 2905)
      ],
      jon: [
        Message("m5", "me", "Thanks, got it", 170),
        Message("m6", "jon", "Sent you the notes", 180, { Edited: true })
      ],
      club: [
        Message("m7", "lena", "New keyboard day", 290, { Reactions: { "🎉": ["ravi", "me", "theo"] } }),
        Message("m8", "ravi", "Photos or it did not happen", 300)
      ],
      lena: [
        Message("m9", "lena", "Coffee Friday?", 1500)
      ],
      Team: [
        Message("t1", "team", "New: send a Sup from any chat with the camera button next to the message box.", 2880)
      ]
    };
    const Book = ["maya", "theo", "jon", "ravi", "lena"].map(function (Uid) { return { Id: Uid, Data: { Nick: Uid === "jon" ? "Jonny" : "", Note: "", At: Ago(9000) } }; });
    const Banned = ["team"];
    const Awake = { maya: 1, lena: 3, nova: 2, theo: 90, jon: 2000 };
    const Reads = { Team: {}, crew: { maya: Ago(5), theo: Ago(30) }, jon: { jon: Ago(100) }, club: {}, lena: {} };
    const Watchers = [];
    const Tell = function (Id) {
      Watchers.forEach(function (Item) { if (Item.Id === Id) Item.Callback(Chats[Id].slice()); });
    };
    const Find = function (Path) {
      const Parts2 = Path.split("/");
      return Chats[Parts2[0]].find(function (Row) { return Row.Id === Parts2[1]; });
    };
    const Room = function (Id) { return Rooms.find(function (Row) { return Row.Id === Id; }); };
    const Nothing = async function () { return null; };
    const Cloud = {
      Places: { Chat: function (Id) { return { Messages: Id, Limit: 2000 }; } },
      Inbox: async function () { return Rooms.slice().sort(function (A, B) { return new Date(B.Data.Updated) - new Date(A.Data.Updated); }); },
      Conversation: async function (Id) { return Room(Id) || null; },
      Messages: async function (Place) { return (Chats[Place.Messages] || []).slice(); },
      Listen: function (Place, Count, Callback) {
        const Item = { Id: Place.Messages, Callback: Callback };
        Watchers.push(Item);
        Callback((Chats[Place.Messages] || []).slice());
        return function () { Watchers.splice(Watchers.indexOf(Item), 1); };
      },
      Send: async function (Place, Text, Extra) {
        const List = Chats[Place.Messages] = Chats[Place.Messages] || [];
        List.unshift(Message("s" + Date.now(), "me", Text, 0, { Reply: (Extra && Extra.Reply) || null }));
        const Found = Room(Place.Messages);
        if (Found) Found.Data.Updated = new Date();
        Tell(Place.Messages);
        return "sent";
      },
      React: async function (Path, Emoji) {
        const Row = Find(Path);
        const Now2 = Row.Data.Reactions[Emoji] || [];
        const At = Now2.indexOf("me");
        if (At === -1) Now2.push("me"); else Now2.splice(At, 1);
        Row.Data.Reactions[Emoji] = Now2;
        Tell(Path.split("/")[0]);
      },
      Edit: async function (Path, Text) {
        const Row = Find(Path);
        Row.Data.Text = Text;
        Row.Data.Edited = true;
        Tell(Path.split("/")[0]);
      },
      Erase: async function (Path) {
        Find(Path).Data.Deleted = true;
        Tell(Path.split("/")[0]);
      },
      Find: async function (Handle) { return Object.keys(People).find(function (Uid) { return People[Uid].Handle === Handle; }) || null; },
      Direct: async function (Uid) {
        const Id = Uid;
        if (!Room(Id)) {
          Rooms.push({ Id: Id, Data: { Kind: "Direct", Name: null, Members: ["me", Uid], Updated: new Date() } });
          Chats[Id] = [];
        }
        return Id;
      },
      Group: async function (Name, Others) {
        const Id = "g" + Date.now();
        Rooms.push({ Id: Id, Data: { Kind: "Group", Name: Name, Members: ["me"].concat(Others), Owner: "me", Updated: new Date() } });
        Chats[Id] = [];
        return Id;
      },
      Rename: async function (Id, Name) { Room(Id).Data.Name = Name; },
      Restyle: async function (Id, Emoji) { Room(Id).Data.Emoji = Emoji; },
      Repicture: async function () { throw new Error("Photos Are Off In The Demo"); },
      Invite: async function (Id, Users) { Users.forEach(function (Uid) { if (Room(Id).Data.Members.indexOf(Uid) === -1) Room(Id).Data.Members.push(Uid); }); },
      Exclude: async function (Id, Uid) { Room(Id).Data.Members = Room(Id).Data.Members.filter(function (Each) { return Each !== Uid; }); Room(Id).Data.Admins = (Room(Id).Data.Admins || []).filter(function (Each) { return Each !== Uid; }); },
      Hand: async function (Id, Uid) { Room(Id).Data.Owner = Uid; },
      Promote: async function (Id, Uid) { const Data = Room(Id).Data; Data.Admins = (Data.Admins || []).filter(function (Each) { return Each !== Uid; }).concat([Uid]); },
      Demote: async function (Id, Uid) { const Data = Room(Id).Data; Data.Admins = (Data.Admins || []).filter(function (Each) { return Each !== Uid; }); },
      Permit: async function (Id, Act, Level) { const Data = Room(Id).Data; Data.Perms = Object.assign({}, Data.Perms || {}, { [Act]: Level }); },
      Leave: async function (Id) { if (Id === "Team") throw new Error("Team Sup can't be left"); Rooms.splice(Rooms.indexOf(Room(Id)), 1); },
      Reads: function (Id, Callback) {
        const Kept2 = Reads[Id] || {};
        Callback(Object.keys(Kept2).map(function (Uid) { return { Id: Uid, Data: { At: Kept2[Uid].getTime() } }; }));
        return function () {};
      },
      Block: async function (Uid) { if (Banned.indexOf(Uid) === -1) Banned.push(Uid); },
      Unblock: async function (Uid) { Banned.splice(Banned.indexOf(Uid), 1); },
      Blocked: async function () { return Banned.map(function (Uid) { return { Id: Uid, Data: { At: Ago(600) } }; }); },
      Contacts: async function () { return Book.slice(); },
      Befriend: async function (Uid) { if (!Book.some(function (Row) { return Row.Id === Uid; })) Book.push({ Id: Uid, Data: { Nick: "", Note: "", At: new Date() } }); },
      Relabel: async function (Uid, Nick, Note) { const Row = Book.find(function (Each) { return Each.Id === Uid; }); Row.Data.Nick = String(Nick || "").trim(); Row.Data.Note = String(Note || ""); },
      Unfriend: async function (Uid) { Book.splice(Book.findIndex(function (Row) { return Row.Id === Uid; }), 1); },
      Beat: Nothing,
      Presence: async function (Uid) { return Awake[Uid] ? Now - Awake[Uid] * 60000 : null; },
      Around: async function () {
        return Object.keys(Awake).filter(function (Uid) { return Awake[Uid] < 5; }).sort(function (A, B) { return Awake[A] - Awake[B]; }).map(function (Uid) { return { Id: Uid, Data: { At: Now - Awake[Uid] * 60000 } }; });
      },
      Board: async function () {
        return [{ Id: "b1", Data: { Title: "Brief restart at 11 PM", Text: "Sup restarts for about a minute tonight. Anything you send during it retries on its own.", Author: "team", Pinned: true, Files: [], At: Ago(120), Deleted: false } }];
      },
      Post: Nothing,
      Waiting: async function () {
        return [
          { Chat: "jon", Room: Room("jon").Data, Id: "u1", Data: { Author: "jon", Caption: "", At: Ago(6), Opened: [], Size: 1000 } },
          { Chat: "crew", Room: Room("crew").Data, Id: "u2", Data: { Author: "maya", Caption: "Look at this", At: Ago(30), Opened: [], Size: 1000 } },
          { Chat: "crew", Room: Room("crew").Data, Id: "u3", Data: { Author: "theo", Caption: "", At: Ago(70), Opened: [], Size: 1000 } }
        ];
      },
      Meta: async function () { return { Type: "image/svg+xml", Name: "Hike.svg", Size: 1840 }; },
      Download: async function () { return { Name: "Hike", Type: "image/svg+xml", Bytes: new TextEncoder().encode(Scene) }; },
      Person: async function (Uid) { return People[Uid] || null; }
    };
    return Cloud;
  };

  const Wrap = function (Ctx) {
    if (!Kept) Kept = Build();
    return Object.assign({}, Ctx, {
      Cloud: Kept,
      Me: "me",
      Follow: null,
      People: {},
      Seen: { Get: function () { return 0; }, Mark: function () {} },
      Go: function (Name) { if (Name === "Sups") Ctx.Go.apply(null, arguments); else Ctx.Say("Demo Data. Press D To Go Back"); }
    });
  };

  const Reset = function () { Kept = null; };

  return { Wrap: Wrap, Reset: Reset };
})();

if (typeof module !== "undefined") module.exports = Demo;

const App = (function () {
  const H = Dom.Make;
  const Tabs = [{ Route: "Chats", Label: "Chats", Icon: "Chats" }, { Route: "Sups", Label: "Camera", Icon: "Camera", Big: true }, { Route: "Me", Label: "Profile", Icon: "Circles" }];
  const Group = { Chat: "Chats", Contacts: "Chats", Server: "Servers", Channel: "Servers", Board: "Chats" };

  const Start = function (Services) {
    const Root = Services.Root;
    const Setup = Services.Setup;
    const Win = Services.Window;
    const Status = H("div", { Class: "Status" });
    const Side = Services.Side || H("nav");
    const Page = Services.Body || H("div");
    const Buttons = {};
    const Trail = [];
    let Ctx = null;
    let Service = null;
    let Quit = null;
    let Chosen = null;
    let Pending = null;
    let Waiting = 0;
    let Held = false;
    let Turn = 0;

    const Say = function (Text) {
      Status.textContent = Text;
    };

    const Alarm = Alerts.Create(Page, Win);
    const Fail = Alarm.Raise;
    const Notify = Alarm.Notify;

    const Back = function () {
      Trail.pop();
      const Last = Trail.pop();
      if (Last) Ctx.Go.apply(null, Last);
    };

    Dom.Fill(Side,
      H("div", { Class: "Mark", Html: Icons.Mark }),
      H("div", { Class: "Nav" }, Tabs.map(function (Tab) {
        Buttons[Tab.Route] = H("button", { Class: Tab.Big ? "Hub" : "", AriaLabel: Tab.Label, Html: Icons[Tab.Icon], Click: function () { Ctx.Go(Tab.Route); } });
        return Buttons[Tab.Route];
      })),
      H("div", { Class: "Foot" }, H("button", { AriaLabel: "Back", Html: Icons.Back, Click: Back })));

    const Mine = H("button", { Class: "Me8", Type: "button", AriaLabel: "Profile", Click: function () { if (Ctx && Ctx.Go) Ctx.Go("Me"); } });
    Page.appendChild(Mine);
    const Own = function () {
      if (!Ctx || !Ctx.Profile) {
        Mine.Drawn = "";
        Dom.Fill(Mine);
        return;
      }
      const Wanted = Ctx.Me + "|" + (Ctx.Profile.Avatar || "");
      if (Mine.Drawn === Wanted) return;
      Mine.Drawn = Wanted;
      const Span = H("span", { Class: "Face Hue" + Parts.Hue(Ctx.Me), Text: Parts.Glyph(Ctx.Me) });
      Parts.Paint(Ctx, Span, Ctx.Me, Ctx.Profile.Avatar);
      Dom.Fill(Mine, Span);
    };

    const Swap = function (Content, Tabbed, Bare) {
      if (Bare) {
        Page.className = "";
        Dom.Fill(Root, Content);
        return;
      }
      const Kinds = String(Content.className || "").split(" ");
      Page.className = Tabbed ? (Kinds.indexOf("Mail") !== -1 ? "Home Flush" : "Home") : "";
      Own();
      const Main = H("main", { Class: ["Booth", "Mail"].some(function (Kind) { return Kinds.indexOf(Kind) !== -1; }) ? "Rise Full" : "Rise" });
      Dom.Fill(Root, Status, Main);
      const Route = Ctx && Ctx.Route ? Ctx.Route[0] : "";
      Tabs.forEach(function (Tab) { Buttons[Tab.Route].className = [Tab.Big ? "Hub" : "", Tab.Route === (Group[Route] || Route) ? "On" : ""].filter(Boolean).join(" "); });
      Dom.Fill(Main, Content);
    };

    const Fader = function (On) {
      if (!Services.Fade || Waiting) return;
      Held = On;
      Root.className = On ? "Out" : "";
    };

    const Frame = function (Content, Tabbed, Bare, Keep) {
      if (!Services.Fade || !Root.firstChild) {
        Swap(Content, Tabbed, Bare);
        return;
      }
      if (Held && !Waiting) {
        Swap(Content, Tabbed, Bare);
        if (Keep) return;
        Held = false;
        Root.className = "";
        return;
      }
      Pending = [Content, Tabbed, Bare];
      if (Waiting) return;
      Root.className = "Out";
      Waiting = setTimeout(function () {
        Waiting = 0;
        const Next = Pending;
        Pending = null;
        Swap(Next[0], Next[1], Next[2]);
        Root.className = "";
      }, Services.Fade);
    };

    const Leave = function () {
      if (!Ctx) return;
      Ctx.Stops.splice(0).forEach(function (Work) { try { Work(); } catch (Problem) {} });
    };

    const Glow = function (On) {
      const Button = Buttons.Chats;
      if (!Button) return;
      const Wanted = On ? Icons.Fresh : Icons.Chats;
      if (Button.innerHTML !== Wanted) Button.innerHTML = Wanted;
      Button.ariaLabel = On ? "Chats, Unread" : "Chats";
    };

    const Retire = function () {
      Leave();
      if (Ctx && Ctx.Quiet) Ctx.Quiet();
      Glow(false);
      if (Ctx && Ctx.Calls) Ctx.Calls.Close();
      if (Ctx && Ctx.Arx) Ctx.Arx.Close();
    };

    const Build = function (User, Profile, Admin) {
      const Made = { Link: Service, Cloud: Cloud.Create(Service.Driver(User.Uid)), Arx: Arx.Create({ Me: User.Uid, Connect: function () { return Service.Live(); }, Vet: function (Kind, Value) { return Kind !== "Keys" || Guard.Lane(Value); } }), Me: User.Uid, Profile: Profile, Admin: Admin, People: {}, Stops: [], Version: Setup.Version, Project: Chosen, Say: Say, Fail: Fail, Notify: Notify, Route: null, Gear: Services.Gear };
      Made.Calls = Calls.Create(Made, Page, Services.Phone || Voice.Gear);
      Made.Mine = function () { if (Ctx === Made) Own(); };
      const Key = "SupSeen:" + User.Uid;
      const Marks = {};
      try {
        Object.assign(Marks, JSON.parse(Win.localStorage.getItem(Key) || "{}"));
      } catch (Problem) {}
      const Watch = { Rows: [] };
      const Count = function () {
        const Open = Made.Route && Made.Route[0] === "Chat" ? Made.Route[1] : null;
        return Watch.Rows.filter(function (Row) {
          return Row.Id !== "General" && Row.Id !== Open && Row.Data.Last && (Number(new Date(Row.Data.Updated)) || 0) > (Marks[Row.Id] || 0);
        }).length;
      };
      Made.Seen = {
        Get: function (Id) { return Marks[Id] || 0; },
        Mark: function (Id) {
          Marks[Id] = Date.now();
          try {
            Win.localStorage.setItem(Key, JSON.stringify(Marks));
          } catch (Problem) {}
          Glow(Count() > 0);
        }
      };
      Made.Unread = Count;
      const Hooks = [];
      if (Made.Cloud.Inboxes) Made.Quiet = Made.Cloud.Inboxes(function (Rows) {
        Watch.Rows = Rows;
        Watch.Ready = true;
        Glow(Count() > 0);
        Hooks.slice().forEach(function (Hook) { Hook(Rows); });
      }, function () {});
      Made.Follow = function (Hook) {
        Hooks.push(Hook);
        if (Watch.Ready) Hook(Watch.Rows);
        return function () {
          const Spot = Hooks.indexOf(Hook);
          if (Spot !== -1) Hooks.splice(Spot, 1);
        };
      };
      let Beaten = 0;
      Made.Go = function (Name) {
        Leave();
        if (Date.now() - Beaten > 60000) {
          Beaten = Date.now();
          Made.Cloud.Beat().catch(function () {});
        }
        const Args = Array.prototype.slice.call(arguments);
        Made.Route = Args;
        Trail.push(Args);
        if (Trail.length > 50) Trail.shift();
        Say("");
        let Content;
        try {
          Content = Screens[Name].apply(null, [Made].concat(Args.slice(1)));
        } catch (Problem) {
          Content = H("div", { Text: "Screen Failed: " + Parts.Plain(Problem.message) });
        }
        Frame(Content, true);
        Glow(Count() > 0);
      };
      Made.Redo = function () {
        Made.Go.apply(null, Made.Route);
      };
      Made.Restart = function () {
        return Enter(User);
      };
      return Made;
    };

    const Enter = async function (User) {
      const Mine = ++Turn;
      try {
        Retire();
        const Lite = { Link: Service, Cloud: Cloud.Create(Service.Driver(User.Uid)), Me: User.Uid, User: User, Say: Say, Fail: Fail, Notify: Notify, Stops: [], People: {}, Version: Setup.Version, Fade: Fader, Gear: Services.Gear };
        const Profile = await Lite.Cloud.Person(User.Uid);
        if (Mine !== Turn) return;
        if (!Profile) {
          Ctx = Lite;
          Lite.Restart = function () { return Enter(User); };
          let Outcome = null;
          try {
            Outcome = await Screens.Make(Lite, User, Setup.Version);
          } catch (Problem) {
            if (Mine !== Turn) return;
            Fail(Problem && Problem.Code === "Blocked" ? Problem : "Profile");
            await Service.SignOut();
            return;
          }
          if (Mine !== Turn) return;
          if (Outcome === "Pick") {
            Frame(Screens.Profile(Lite), false, true);
            return;
          }
          if (Outcome === "Taken") {
            Fail("Taken");
            await Promise.resolve(Service.Drop ? Service.Drop() : Service.SignOut()).catch(function () { return Service.SignOut(); });
            return;
          }
          return Enter(User);
        }
        const Admin = await Lite.Cloud.Admin();
        if (Mine !== Turn) return;
        Ctx = Build(User, Profile, Admin);
        Frame(H("div"), true, false, true);
        Ctx.Go(Setup.Home || "Chats");
      } catch (Problem) {
        if (Mine !== Turn) return;
        Fail("Account");
      }
    };

    const Boot = async function () {
      Frame(H("div", { Text: "Connecting…" }), false);
      Chosen = { Firebase: Setup.Firebase, Project: Setup.Firebase ? Setup.Firebase.projectId : null, Serial: 0, From: "Built-in", Name: null };
      if (!Setup.Emulator && Services.Pick) {
        try {
          Chosen = await Services.Pick(Setup);
        } catch (Problem) {}
      }
      if (!Chosen.Firebase && !Setup.Emulator) {
        Frame(Parts.Section("Not connected", H("div", { Text: "Sup can't connect right now." })), false);
        return;
      }
      try {
        Service = await Services.Link.Start(Object.assign({}, Setup, { Firebase: Chosen.Firebase }));
      } catch (Problem) {
        Frame(Parts.Section("Could not connect", H("div", { Text: Parts.Plain(Problem.message) }), H("button", { Text: "Retry", Click: Boot })), false);
        return;
      }
      if (Quit) Quit();
      Quit = Service.Watch(function (User) {
        if (!User) {
          Turn++;
          Retire();
          const Lite = { Link: Service, Say: Say, Fail: Fail, Notify: Notify, Stops: [], People: {}, Version: Setup.Version, Fade: Fader };
          Ctx = Lite;
          Frame(Screens.Account(Lite), false, true);
          return;
        }
        Enter(User);
      });
    };

    if (Win && Win.addEventListener) {
      Win.addEventListener("keydown", function (Event) {
        if (String(Event.key).toLowerCase() !== "r" || Event.metaKey || Event.ctrlKey || Event.altKey) return;
        const Tag = Event.target && Event.target.tagName;
        if (Tag === "INPUT" || Tag === "TEXTAREA" || Tag === "SELECT") return;
        try {
          Win.localStorage.removeItem(Setup.Marker);
        } catch (Problem) {}
        Say("Intro will replay on the next reload");
      });
    }

    if (Win && Win.addEventListener) {
      Win.addEventListener("keydown", function (Event) {
        if (String(Event.key).toLowerCase() !== "d" || Event.metaKey || Event.ctrlKey || Event.altKey) return;
        const Tag = Event.target && Event.target.tagName;
        if (Tag === "INPUT" || Tag === "TEXTAREA" || Tag === "SELECT") return;
        if (!Ctx || !Ctx.Go || !Ctx.Cloud) return;
        Ctx.Demo = !Ctx.Demo;
        if (!Ctx.Demo) Demo.Reset();
        Say(Ctx.Demo ? "Demo data on. Press D to turn it off" : "");
        const Here = Ctx.Route ? Ctx.Route[0] : "";
        if (Here === "Chats" || Here === "Chat") Ctx.Go("Chats");
        else if (Here === "Contacts") Ctx.Go("Contacts");
        else Ctx.Go("Chats");
      });
    }

    return Boot().then(function () {
      return { Go: function () { if (Ctx && Ctx.Go) Ctx.Go.apply(null, arguments); } };
    });
  };

  return { Start: Start };
})();

if (typeof module !== "undefined") module.exports = App;

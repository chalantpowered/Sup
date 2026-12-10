const Alerts = (function () {
  const H = Dom.Make;
  const Life = 5000;
  const Leave = 320;
  const Most = 3;
  const Keep = 50;
  const Gap = 14;
  const Lift = 14;
  const Shrink = .05;
  const Least = 36;
  const Log = "SupAppErrors";

  const Codes = {
    Credentials: [14, "Wrong username or password", "Wrong Username Or Password."],
    Taken: [15, "That username is taken", "That Username Is Taken."],
    Weak: [16, "The password is shorter than 6 characters", "Passwords Need At Least 6 Characters."],
    Shape: [17, "The username is not 3 to 20 of a-z, 0-9 and _", "Usernames Are 3 To 20 Of a-z, 0-9 And _."],
    Empty: [18, "No password was entered", "Enter Your Password."],
    Attempts: [19, "Too many sign in attempts", "Too Many Attempts. Try Again Later."],
    Offline: [20, "No connection", "No Connection. Try Again."],
    Closed: [21, "Sign in is turned off for this project", null],
    Mismatch: [22, "The two passwords do not match", "The Passwords Don't Match."],
    Name: [23, "The username was refused by the block list", "Pick A Different Username."],
    Nameless: [24, "No name was entered on the profile step (retired)", "Enter Your Name."],
    Unagreed: [25, "The Terms were not ticked on the profile step (retired)", "Agree To The TOS To Continue."],
    Agreement: [26, "The Terms agreement could not be recorded", null],
    Photo: [27, "The profile photo could not be saved", null],
    Denied: [28, "The rules refused the request", null],
    Slow: [29, "A rate limit was reached", "Slow Down. Try Again In A Moment."],
    Blocked: [30, "The text or picture was refused by the block list", "That Can't Be Sent."],
    Account: [31, "The account could not be loaded", null],
    Files: [32, "More than 10 files in one message", "At Most 10 Files At Once."],
    Hollow: [33, "The file is empty", "That File Is Empty."],
    Heavy: [34, "The file is over 4 MB", "Files Can Be Up To 4 MB."],
    Busy: [35, "Already in a call", "You're Already In A Call."],
    Unsupported: [36, "This browser cannot make calls", "Calls Aren't Supported In This Browser."],
    Gone: [37, "That Sup was already opened or unsent", "That Sup Is Gone."],
    Picture: [38, "The picture could not be read", null],
    Missing: [39, "Something asked for was not found", null],
    Unknown: [40, "Unexpected error", null],
    Obvious: [41, "The password is too easy to guess", "Pick A Less Obvious Password."],
    Profile: [42, "The profile could not be created at sign up", null],
    Full: [43, "This week already holds the most photos it can", "Your Week Is Full."]
  };

  const Refusals = {
    Minor: "That Can't Be Sent. Sexual Content Involving Minors Is Never Allowed.",
    Slur: "That Can't Be Sent. Slurs Aren't Allowed On Sup.",
    Harm: "That Can't Be Sent. If You're Struggling, Call Or Text 988 (US) Or Find A Line At findahelpline.com. You Matter.",
    Sexual: "That Can't Be Sent. Sexual Content Isn't Allowed On Sup."
  };

  const Auth = {
    "auth/invalid-credential": "Credentials",
    "auth/wrong-password": "Credentials",
    "auth/user-not-found": "Credentials",
    "auth/email-already-in-use": "Taken",
    "auth/weak-password": "Weak",
    "auth/invalid-email": "Shape",
    "auth/missing-password": "Empty",
    "auth/too-many-requests": "Attempts",
    "auth/network-request-failed": "Offline",
    "auth/operation-not-allowed": "Closed"
  };

  const Which = function (What) {
    if (typeof What === "string" && Codes[What]) return What;
    const Code = String((What && (What.code || What.Code)) || "");
    if (Auth[Code]) return Auth[Code];
    if (Code === "Denied" || Code === "Slow" || Code === "Blocked" || Code === "Missing" || Code === "Full") return Code;
    const Said = String((What && What.message) || What || "");
    if (/permission|insufficient|unauthenticated|PERMISSION_DENIED/i.test(Said)) return "Denied";
    if (/unavailable|offline|network|failed to fetch|deadline/i.test(Said)) return "Offline";
    return "Unknown";
  };

  const Text = function (Key, What) {
    if (Key === "Blocked" && What && typeof What === "object") {
      if (Refusals[What.Kind]) return Refusals[What.Kind];
      if (/isn't a picture/i.test(What.message || "")) return "That File Isn't A Picture.";
      if (/picture/i.test(What.message || "")) return "That Picture Isn't Allowed On Sup.";
    }
    return Codes[Key][2] || "Sup Error E" + Codes[Key][0] + ". Ask Support.";
  };

  const Later = function (Work, Wait) {
    const Timer = setTimeout(Work, Wait);
    if (Timer && Timer.unref) Timer.unref();
    return Timer;
  };

  const Create = function (Page, Win, Clock) {
    const Now = Clock || function () { return Date.now(); };
    const Doc = Win && Win.document;
    const Pile = H("ol", { Class: "Alerts", AriaLabel: "Notifications Alt+T", AriaLive: "polite", AriaAtomic: "false", TabIndex: -1 });
    Page.appendChild(Pile);
    const Shown = [];
    const State = { Wide: false, Pressing: false, Focused: false, Away: !!(Doc && Doc.hidden), Before: null };

    const Note = function (Key, What) {
      const Store = Win && Win.localStorage;
      if (!Store || !Store.getItem || !Store.setItem) return;
      try {
        const List = JSON.parse(Store.getItem(Log) || "[]");
        List.push({ At: new Date(Now()).toISOString(), Code: "E" + Codes[Key][0], Means: Codes[Key][1], Detail: typeof What === "string" ? "" : String((What && (What.code || What.Code || What.message)) || "") });
        Store.setItem(Log, JSON.stringify(List.slice(-Keep)));
      } catch (Problem) {
        return;
      }
    };

    const Measure = function (Item) {
      const Tall = Item.Body.offsetHeight ? Item.Body.offsetHeight + 16 : 0;
      return Math.max(Least, Tall);
    };

    const Held = function () {
      return State.Wide || State.Pressing || State.Focused || State.Away;
    };

    const Sync = function () {
      Shown.forEach(function (Item, At) {
        const Seen = Shown.length - 1 - At < Most;
        const Run = Seen && !Held() && Item.Life !== Infinity;
        if (Run && !Item.Timer) {
          Item.Started = Now();
          Item.Timer = Later(function () { Drop(Item); }, Math.max(0, Item.Left));
        } else if (!Run && Item.Timer) {
          clearTimeout(Item.Timer);
          Item.Timer = null;
          Item.Left -= Now() - Item.Started;
        }
      });
    };

    const Paint = function () {
      const Order = Shown.slice().reverse();
      const Heights = Order.map(Measure);
      const Front = Heights[0] || Least;
      let Sum = 0;
      Order.forEach(function (Item, At) {
        const Depth = Math.min(At, Most - 1);
        const Hidden = At >= Most;
        const Bottom = State.Wide && !Hidden ? Sum + At * Gap : Depth * Lift;
        if (!Hidden) Sum += Heights[At];
        Item.Element.className = "Alert D" + Depth + (Item.Open ? "" : " Shut") + (Hidden ? " Hide" : "");
        Item.Element.style.bottom = Bottom + "px";
        Item.Element.style.transform = State.Wide && !Hidden ? "scale(1)" : "scale(" + (1 - Depth * Shrink) + ")";
        Item.Pill.style.height = (State.Wide || At === 0 ? Heights[At] : Front) + "px";
      });
      const Count = Math.min(Order.length, Most);
      Pile.className = "Alerts" + (State.Wide ? " Wide" : "");
      Pile.style.height = (State.Wide && Count ? Sum + (Count - 1) * Gap : Front) + "px";
    };

    const Update = function () {
      Paint();
      Sync();
    };

    const Widen = function (On) {
      if (State.Wide === On) return;
      State.Wide = On;
      Update();
    };

    const Drop = function (Item) {
      const At = Shown.indexOf(Item);
      if (At === -1) return;
      Shown.splice(At, 1);
      clearTimeout(Item.Timer);
      Item.Timer = null;
      Item.Element.className = Item.Element.className.replace(/ Shut$/, "") + " Gone";
      if (Item.Closed) Item.Closed();
      const Element = Item.Element;
      Later(function () { if (Array.prototype.indexOf.call(Pile.children, Element) !== -1) Pile.removeChild(Element); }, Leave);
      if (!Shown.length) {
        State.Pressing = false;
        State.Wide = false;
      }
      Update();
    };

    const Notify = function (Options) {
      const Given = Options || {};
      const Again = !Given.Title && !Given.Action && Shown.find(function (Item) { return !Item.Title && !Item.Action && Item.Words === Given.Text; });
      if (Again) {
        if (Again.Timer) {
          clearTimeout(Again.Timer);
          Again.Timer = null;
        }
        Again.Left = Again.Life;
        Sync();
        return Again.Handle;
      }
      const Body = H("span", { Class: "Body7" },
        Given.Title ? H("span", { Class: "Title7", Text: Given.Title }) : null,
        Given.Text ? H("span", { Class: "Text7", Text: Given.Text }) : null);
      const Item = { Title: Given.Title || "", Words: Given.Text || "", Action: Given.Action || null, Life: Given.Life || Life, Left: Given.Life || Life, Timer: null, Started: 0, Open: false, Closed: Given.Closed || null, Body: Body };
      const Act = Item.Action ? H("button", { Class: "Act7", Type: "button", Text: Item.Action.Label, Click: function () { if (Item.Action.Run) Item.Action.Run(); Drop(Item); } }) : null;
      Item.Pill = H("div", { Class: "Pill7", TabIndex: 0 }, Body, Act);
      Item.Element = H("li", { Class: "Alert D0 Shut" }, Item.Pill);
      Item.Handle = { Close: function () { Drop(Item); } };
      Pile.appendChild(Item.Element);
      Shown.push(Item);
      Update();
      Later(function () { if (Shown.indexOf(Item) !== -1) { Item.Open = true; Paint(); } }, 20);
      return Item.Handle;
    };

    const Raise = function (What) {
      const Key = Which(What);
      Note(Key, What);
      Notify({ Text: Text(Key, What) });
      return Key;
    };

    const Inside = function (Target) {
      return !!(Target && Pile.contains && Pile.contains(Target));
    };

    Pile.addEventListener("mouseenter", function () { if (Shown.length) Widen(true); });
    Pile.addEventListener("mousemove", function () { if (Shown.length) Widen(true); });
    Pile.addEventListener("mouseleave", function () { if (!State.Pressing && !State.Focused) Widen(false); });
    Pile.addEventListener("pointerdown", function () { State.Pressing = true; if (Shown.length) Widen(true); Sync(); });
    Pile.addEventListener("pointerup", function () { State.Pressing = false; Sync(); });
    Pile.addEventListener("focusin", function () { State.Focused = true; if (Shown.length) Widen(true); Sync(); });
    Pile.addEventListener("focusout", function (Event) {
      if (Inside(Event && Event.relatedTarget)) return;
      State.Focused = false;
      Widen(false);
      Sync();
    });
    if (Win && Win.addEventListener) {
      Win.addEventListener("keydown", function (Event) {
        if (Event.altKey && Event.code === "KeyT" && Shown.length) {
          State.Before = Doc ? Doc.activeElement : null;
          Widen(true);
          if (Pile.focus) Pile.focus();
          return;
        }
        if (Event.key === "Escape" && State.Focused) {
          State.Focused = false;
          Widen(false);
          Sync();
          if (State.Before && State.Before.focus) State.Before.focus({ preventScroll: true });
          else if (Pile.blur) Pile.blur();
        }
      });
      Win.addEventListener("pointerdown", function (Event) {
        if (State.Wide && !Inside(Event && Event.target)) {
          State.Pressing = false;
          Widen(false);
        }
      });
    }
    if (Doc && Doc.addEventListener) {
      Doc.addEventListener("visibilitychange", function () {
        State.Away = !!Doc.hidden;
        Sync();
      });
    }

    return { Raise: Raise, Notify: Notify, Element: Pile };
  };

  return { Codes: Codes, Which: Which, Text: Text, Create: Create, Life: Life };
})();

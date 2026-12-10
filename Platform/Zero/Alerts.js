const Alerts = (function () {
  const H = Dom.Make;
  const Life = 5000;
  const Leave = 320;
  const Most = 3;
  const Keep = 50;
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
    Nameless: [24, "No name was entered on the profile step", "Enter Your Name."],
    Unagreed: [25, "The Terms were not ticked on the profile step", "Agree To The TOS To Continue."],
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
    Obvious: [41, "The password is too easy to guess", "Pick A Less Obvious Password."]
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
    if (Code === "Denied" || Code === "Slow" || Code === "Blocked" || Code === "Missing") return Code;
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

  const Create = function (Page, Win) {
    const Pile = H("div", { Class: "Alerts", Role: "status", AriaLive: "polite" });
    Page.appendChild(Pile);
    const Shown = [];
    const State = { Held: false };
    const Note = function (Key, What) {
      const Store = Win && Win.localStorage;
      if (!Store || !Store.getItem || !Store.setItem) return;
      try {
        const List = JSON.parse(Store.getItem(Log) || "[]");
        List.push({ At: new Date().toISOString(), Code: "E" + Codes[Key][0], Means: Codes[Key][1], Detail: typeof What === "string" ? "" : String((What && (What.code || What.Code || What.message)) || "") });
        Store.setItem(Log, JSON.stringify(List.slice(-Keep)));
      } catch (Problem) {
        return;
      }
    };
    const Paint = function () {
      Shown.forEach(function (Item, At) {
        Item.Element.className = "Alert D" + (Shown.length - 1 - At) + (Item.Open ? "" : " Shut");
      });
    };
    const Arm = function (Item) {
      clearTimeout(Item.Timer);
      Item.Timer = State.Held ? null : Later(function () { Drop(Item); }, Life);
    };
    const Drop = function (Item) {
      const At = Shown.indexOf(Item);
      if (At === -1) return;
      Shown.splice(At, 1);
      clearTimeout(Item.Timer);
      Item.Element.className = Item.Element.className.replace(/ Shut$/, "") + " Gone";
      Paint();
      Later(function () { if (Array.prototype.indexOf.call(Pile.children, Item.Element) !== -1) Pile.removeChild(Item.Element); }, Leave);
    };
    Pile.addEventListener("mouseenter", function () {
      State.Held = true;
      Shown.forEach(function (Item) { clearTimeout(Item.Timer); Item.Timer = null; });
    });
    Pile.addEventListener("mouseleave", function () {
      State.Held = false;
      Shown.forEach(Arm);
    });
    const Raise = function (What) {
      const Key = Which(What);
      Note(Key, What);
      const Words = Text(Key, What);
      const Again = Shown.find(function (Item) { return Item.Words === Words; });
      if (Again) {
        Arm(Again);
        return Key;
      }
      const Element = H("div", { Class: "Alert D0 Shut" }, H("div", { Class: "Pill7", Text: Words }));
      const Item = { Key: Key, Words: Words, Element: Element, Timer: null, Open: false };
      Pile.appendChild(Element);
      Shown.push(Item);
      while (Shown.length > Most) Drop(Shown[0]);
      Paint();
      Later(function () { if (Shown.indexOf(Item) !== -1) { Item.Open = true; Paint(); } }, 20);
      Arm(Item);
      return Key;
    };
    return { Raise: Raise, Element: Pile };
  };

  return { Codes: Codes, Which: Which, Text: Text, Create: Create, Life: Life };
})();

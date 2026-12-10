const Alerts = (function () {
  const H = Dom.Make;
  const Life = 5000;
  const Leave = 320;
  const Most = 4;
  const Keep = 50;
  const Log = "SupAppErrors";

  const Codes = {
    Credentials: [14, "Wrong username or password"],
    Taken: [15, "That username is taken"],
    Weak: [16, "The password is shorter than 6 characters"],
    Shape: [17, "The username is not 3 to 20 of a-z, 0-9 and _"],
    Empty: [18, "No password was entered"],
    Attempts: [19, "Too many sign in attempts"],
    Offline: [20, "No connection"],
    Closed: [21, "Sign in is turned off for this project"],
    Mismatch: [22, "The two passwords do not match"],
    Name: [23, "The username was refused by the block list"],
    Nameless: [24, "No name was entered on the profile step"],
    Unagreed: [25, "The Terms were not ticked on the profile step"],
    Agreement: [26, "The Terms agreement could not be recorded"],
    Photo: [27, "The profile photo could not be saved"],
    Denied: [28, "The rules refused the request"],
    Slow: [29, "A rate limit was reached"],
    Blocked: [30, "The text was refused by the block list"],
    Account: [31, "The account could not be loaded"],
    Files: [32, "More than 10 files in one message"],
    Hollow: [33, "The file is empty"],
    Heavy: [34, "The file is over 4 MB"],
    Busy: [35, "Already in a call"],
    Unsupported: [36, "This browser cannot make calls"],
    Gone: [37, "That Sup was already opened or unsent"],
    Picture: [38, "The picture could not be read"],
    Missing: [39, "Something asked for was not found"],
    Unknown: [40, "Unexpected error"]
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

  const Text = function (Key) {
    return "Sup Error E" + Codes[Key][0] + ". Ask Support.";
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
    const Drop = function (Item) {
      const At = Shown.indexOf(Item);
      if (At === -1) return;
      Shown.splice(At, 1);
      clearTimeout(Item.Timer);
      Item.Element.className = "Alert Shut";
      Later(function () { if (Array.prototype.indexOf.call(Pile.children, Item.Element) !== -1) Pile.removeChild(Item.Element); }, Leave);
    };
    const Raise = function (What) {
      const Key = Which(What);
      Note(Key, What);
      const Again = Shown.find(function (Item) { return Item.Key === Key; });
      if (Again) {
        clearTimeout(Again.Timer);
        Again.Timer = Later(function () { Drop(Again); }, Life);
        return Key;
      }
      const Element = H("div", { Class: "Alert Shut" }, H("div", { Class: "Lift7" }, H("div", { Class: "Pill7", Text: Text(Key) })));
      const Item = { Key: Key, Element: Element, Timer: null };
      Pile.appendChild(Element);
      Shown.push(Item);
      while (Shown.length > Most) Drop(Shown[0]);
      Later(function () { if (Shown.indexOf(Item) !== -1) Element.className = "Alert"; }, 20);
      Item.Timer = Later(function () { Drop(Item); }, Life);
      return Key;
    };
    return { Raise: Raise, Element: Pile };
  };

  return { Codes: Codes, Which: Which, Text: Text, Create: Create, Life: Life };
})();

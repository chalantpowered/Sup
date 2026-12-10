const Photos = (function () {
  const H = Dom.Make;
  const Day = 86400000;

  const Stamp = function (Value) {
    return Value && Value.toMillis ? Value.toMillis() : Number(new Date(Value)) || 0;
  };

  const Label = function (Week, Now) {
    const This = Model.Week(Now || Date.now());
    if (Week === This) return "This Week";
    if (Week === Model.Week(Number(new Date(This + "T12:00:00")) - 7 * Day)) return "Last Week";
    return "Week Of " + new Date(Week + "T12:00:00").toLocaleDateString([], { month: "short", day: "numeric" });
  };

  const Weekday = function (At) {
    return new Date(At).toLocaleDateString([], { weekday: "short" });
  };

  const Split = function (Rows) {
    const Weeks = [];
    Rows.forEach(function (Row) {
      const Last = Weeks[Weeks.length - 1];
      if (Last && Last.Week === Row.Data.Week) Last.Rows.push(Row);
      else Weeks.push({ Week: Row.Data.Week, Rows: [Row] });
    });
    return Weeks;
  };

  const Make = function (Ctx, Start) {
    const State = { Mine: [], Friends: [], Picked: Start || Ctx.Me, Images: {} };
    const Root = H("div", { Class: "Album9 Mail" });
    const Viewer = H("div", { Class: "Viewer" });
    const Shut = function () { Viewer.className = "Viewer"; };
    Viewer.addEventListener("click", function (Event) { if (Event.target === Viewer) Shut(); });
    Viewer.addEventListener("keydown", function (Event) { if (Event.key === "Escape") Shut(); });

    const Rows = H("div", { Class: "Convos" });
    Parts.Glide(Rows);
    const Head = H("div", { Class: "Top6" }, H("h1", { Class: "Title6", Text: "Photos" }));
    const Shelf = H("section", { Class: "Pane Roster" }, Head, Rows, Viewer);
    const Wall = H("section", { Class: "Pane Wall9" });

    const Week = Model.Week(Date.now());
    const Count = function (List) {
      return List.filter(function (Row) { return Row.Data.Week === Week; }).length;
    };

    const Rows2 = function (Uid) {
      if (Uid === Ctx.Me) return State.Mine;
      const Found = State.Friends.find(function (Each) { return Each.Uid === Uid; });
      return Found ? Found.Rows : [];
    };

    const Line = function (Uid) {
      const List = Rows2(Uid);
      const Fresh = Count(List);
      const Big = H("span", { Class: "Big" }, Uid === Ctx.Me ? H("span", { Text: "Your Week" }) : Parts.Who(Ctx, Uid, true));
      const Words = Uid === Ctx.Me
        ? Fresh + " Of " + Model.Limits.Moments + " This Week"
        : Fresh ? Fresh + (Fresh === 1 ? " Photo This Week" : " Photos This Week") : "Last Added " + Weekday(Stamp(List[0].Data.At));
      const Face = Parts.Face(Ctx, Uid);
      return H("button", { Class: "Convo" + (Uid === State.Picked ? " On" : ""), Type: "button", AriaLabel: Uid === Ctx.Me ? "Your Week" : "Week", Click: function () { Open(Uid, false); } },
        Fresh && Uid !== Ctx.Me ? H("span", { Class: "Halo8" }, Face) : Face,
        H("span", { Class: "Whose" }, Big, H("span", { Class: "Prev" + (Fresh && Uid !== Ctx.Me ? " Here" : ""), Text: Words })));
    };

    const List = function () {
      const Out = [Line(Ctx.Me), H("div", { Class: "Cap", Text: "Friends" })];
      if (!State.Friends.length) Out.push(H("div", { Class: "Hollow", Text: "No Friends' Photos Yet" }));
      State.Friends.forEach(function (Each) { Out.push(Line(Each.Uid)); });
      Dom.Fill(Rows, Out);
    };

    const Develop = function (Uid, Id) {
      const Key = Uid + "/" + Id;
      State.Images[Key] = State.Images[Key] || Ctx.Cloud.Develop(Uid, Id).catch(function () { return null; });
      return State.Images[Key];
    };

    const Look = function (Uid, Row) {
      Develop(Uid, Row.Id).then(function (Image) {
        if (!Image) return;
        const Own = Uid === Ctx.Me;
        Dom.Fill(Viewer,
          H("img", { Class: "Shot", Src: Sups.Url(Image), Alt: "Photo" }),
          H("div", { Class: "Veil" },
            H("div", { Class: "Row" }, Parts.Face(Ctx, Uid, true), H("div", { Class: "Whose" }, H("div", { Class: "Big" }, Own ? H("span", { Text: "You" }) : Parts.Who(Ctx, Uid, true)), H("div", { Class: "Small", Text: Weekday(Stamp(Row.Data.At)) + " · " + Label(Row.Data.Week) })), H("button", { Class: "Round", Type: "button", AriaLabel: "Close", Html: Icons.Close, Click: Shut })),
            H("div", { Class: "Fill" }),
            Row.Data.Caption ? H("div", { Class: "Cap2", Text: Row.Data.Caption }) : null,
            Own ? H("div", { Class: "Row Ends" }, H("button", { Class: "Pill Soft", Type: "button", Text: "Remove From Week", Click: function () {
              Parts.Try(Ctx, function () { return Ctx.Cloud.Discard(Row.Id); }, function () { Shut(); return Load(); });
            } })) : null));
        Viewer.className = "Viewer Open";
        if (Viewer.focus) Viewer.focus();
      });
    };

    const Print = function (Uid, Row) {
      const Frame = H("span", { Class: "Film9" });
      Develop(Uid, Row.Id).then(function (Image) {
        if (Image) Dom.Fill(Frame, H("img", { Src: Sups.Url(Image), Alt: "" }));
      });
      return H("button", { Class: "Print9", Type: "button", AriaLabel: "Photo", Click: function () { Look(Uid, Row); } }, Frame, H("span", { Class: "Stamp9", Text: Weekday(Stamp(Row.Data.At)) }));
    };

    const Picker = H("input", { Type: "file", Accept: "image/*", Class: "Hidden2" });
    Picker.addEventListener("change", function () {
      const File = Picker.files && Picker.files[0];
      Picker.value = "";
      if (!File) return;
      const Tools = Ctx.Gear || Sups.Gear;
      Parts.Try(Ctx, async function () {
        if (Count(State.Mine) >= Model.Limits.Moments) {
          const Problem = new Error("Your Week Is Full.");
          Problem.Code = "Full";
          throw Problem;
        }
        const Image = await Tools.Load(File);
        return Ctx.Cloud.Keep(Image, "", await Sups.Fingerprint(Image));
      }, function () { return Load(); });
    });

    const Leave = function () {
      Root.className = "Album9 Mail";
    };

    const Show = function () {
      const Uid = State.Picked;
      const Own = Uid === Ctx.Me;
      const Weeks = Split(Rows2(Uid));
      const Title = H("div", { Class: "Words" }, Own ? H("span", { Text: "Your Week" }) : Parts.Who(Ctx, Uid, true));
      const Under = H("div", { Class: "Small", Text: Own ? "Only Your Friends See These" : "" });
      if (!Own) Ctx.Cloud.Person(Uid).then(function (Found) { if (Found) Under.textContent = "@" + Found.Handle; }).catch(function () {});
      const Top = H("div", { Class: "Row Hero2" }, Parts.Back(Leave), Parts.Face(Ctx, Uid), H("div", { Class: "Whose Grow" }, Title, Under),
        Own ? H("button", { Class: "Pill Hot Big2", Type: "button", Click: function () { Picker.click(); } }, H("span", { Text: "Add Photo" }), H("span", { Class: "Lens2", Html: Icons.Plus })) : null);
      const Body = H("div", { Class: "Weeks9" });
      Parts.Glide(Body);
      if (Own && !Weeks.length || Own && Weeks[0].Week !== Week) Body.appendChild(H("div", { Class: "Week9" }, H("div", { Class: "Cap", Text: "This Week" }), H("div", { Class: "Hollow3", Text: "Nothing Yet. Add A Photo, Or Take One In Camera." })));
      Weeks.forEach(function (Each) {
        Body.appendChild(H("div", { Class: "Week9" }, H("div", { Class: "Cap", Text: Label(Each.Week) }), H("div", { Class: "Grid9" }, Each.Rows.map(function (Row) { return Print(Uid, Row); }))));
      });
      if (!Own && !Weeks.length) Body.appendChild(H("div", { Class: "Hollow2", Text: "No Photos Yet" }));
      Dom.Fill(Wall, Top, Body, Own ? Picker : null);
    };

    const Open = function (Uid, Still) {
      State.Picked = Uid;
      Root.className = Still ? "Album9 Mail" : "Album9 Mail Picked";
      Ctx.Route = Uid === Ctx.Me ? ["Photos"] : ["Photos", Uid];
      List();
      Show();
    };

    const Load = function () {
      return Promise.all([Ctx.Cloud.Moments(Ctx.Me, 60), Ctx.Cloud.Weeks()]).then(function (Found) {
        State.Mine = Found[0];
        State.Friends = Found[1].sort(function (A, B) { return Stamp(B.Rows[0].Data.At) - Stamp(A.Rows[0].Data.At); });
        Open(State.Picked, !Start || State.Picked === Ctx.Me);
      }).catch(function (Problem) { Parts.Say(Ctx, Problem); });
    };

    Dom.Fill(Root, Shelf, Wall);
    List();
    Show();
    Load();
    return Root;
  };

  return { Make: Make, Label: Label, Split: Split };
})();

if (typeof module !== "undefined") module.exports = Photos;

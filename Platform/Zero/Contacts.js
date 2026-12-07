const Contacts = (function () {
  const H = Dom.Make;
  const Window = 5 * 60000;

  const Live = function (At) {
    return Boolean(At) && Date.now() - At < Window;
  };

  const Make = function (Ctx) {
    const State = { Tab: "All", Rows: [], Banned: [], Around: [], Seen: {}, Picked: null };
    const Root = H("div", { Class: "Mail" });

    const Tabs = ["All", "Online", "Blocked"].map(function (Name) {
      return H("button", { Class: Name === "All" ? "Tab On" : "Tab", Type: "button", Text: Name, Click: function () { Pick(Name); } });
    });
    const Pick = function (Name) {
      State.Tab = Name;
      Tabs.forEach(function (Tab) { Tab.className = Tab.textContent === Name ? "Tab On" : "Tab"; });
      Draw();
    };

    const Handle = Parts.Field("Handle", { Bare: true });
    const Go = H("button", { Class: "Go", Type: "button", AriaLabel: "Add" }, H("span", { Class: "Word On", Text: "Add" }));
    const Form = H("div", { Class: "Fold Shut" }, H("div", { Class: "Inner" }, Handle.Element, Go));
    const Plus = H("button", { Class: "Square", Type: "button", AriaLabel: "Add Contact", Html: Icons.Befriend });
    Plus.addEventListener("click", function () {
      const Shut = Form.className === "Fold Shut";
      Form.className = Shut ? "Fold" : "Fold Shut";
      Plus.className = Shut ? "Square On" : "Square";
    });
    const Strip = H("div", { Class: "Row" }, H("div", { Class: "Tabs Grow" }, Tabs), Plus);

    const Rows = H("div", { Class: "Convos" });
    Parts.Glide(Rows);
    const Roster = H("section", { Class: "Pane Roster" }, Strip, Form, Rows);
    const Holder = H("section", { Class: "Pane Thread" });

    const Empty = function (Words) {
      return H("div", { Class: "Hollow2 Fresh", Text: Words });
    };

    const Person = function (Uid) {
      Ctx.People[Uid] = Ctx.People[Uid] || Ctx.Cloud.Person(Uid).catch(function () { return null; });
      return Ctx.People[Uid];
    };

    const Presence = function (Uid) {
      if (!(Uid in State.Seen)) State.Seen[Uid] = Ctx.Cloud.Presence(Uid).catch(function () { return null; });
      return State.Seen[Uid];
    };

    const Blocked = function (Uid) { return State.Banned.indexOf(Uid) !== -1; };
    const Entry = function (Uid) { return State.Rows.find(function (Row) { return Row.Id === Uid; }) || null; };

    const Face = function (Uid) {
      const Span = Parts.Face(Ctx, Uid);
      Presence(Uid).then(function (At) { if (Live(At) && !Blocked(Uid)) Span.className += " Live2"; });
      return Span;
    };

    const Line = function (Uid) {
      const Big = H("span", { Class: "Big", Text: "" });
      const Prev = H("span", { Class: "Prev", Text: "" });
      const Kept = Entry(Uid);
      Person(Uid).then(function (Found) {
        Big.textContent = (Kept && Kept.Data.Nick) || (Found ? Found.Name : Uid.slice(0, 6));
        if (Blocked(Uid)) {
          Prev.textContent = "Blocked";
          return;
        }
        Prev.textContent = Found ? "@" + Found.Handle : "";
        Presence(Uid).then(function (At) {
          if (!Live(At)) return;
          Prev.textContent = "Online";
          Prev.className = "Prev Here";
        });
      });
      return H("button", { Class: "Convo" + (Uid === State.Picked ? " On" : ""), Type: "button", Click: function () { Open(Uid); } }, Face(Uid), H("span", { Class: "Whose" }, Big, Prev));
    };

    const Draw = function () {
      const Ids = State.Tab === "Blocked" ? State.Banned.slice() : (State.Tab === "Online" ? State.Around : State.Rows.map(function (Row) { return Row.Id; })).filter(function (Uid) { return !Blocked(Uid); });
      Dom.Fill(Rows, Ids.map(Line));
      if (!Ids.length) Rows.appendChild(H("div", { Class: "Hollow", Text: { Blocked: "Nobody Blocked", Online: "Nobody Online" }[State.Tab] || "No Contacts Yet" }));
    };

    const Reload = function () {
      State.Seen = {};
      const Near = Ctx.Cloud.Around ? Ctx.Cloud.Around().catch(function () { return []; }) : Promise.resolve([]);
      return Promise.all([Ctx.Cloud.Contacts(), Ctx.Cloud.Blocked(), Near]).then(function (Found) {
        State.Rows = Found[0];
        State.Banned = Found[1].map(function (Row) { return Row.Id; });
        State.Around = Found[2].filter(function (Row) { return Row.Id !== Ctx.Me && Live(Number(new Date(Row.Data.At))); }).map(function (Row) {
          State.Seen[Row.Id] = Promise.resolve(Number(new Date(Row.Data.At)));
          return Row.Id;
        });
        Draw();
        if (State.Picked) Open(State.Picked);
      }).catch(function (Problem) { Parts.Say(Ctx, Problem); });
    };

    const Pill = function (Text, Class, Work) {
      return H("button", { Class: "Pill " + Class, Type: "button", Text: Text, Click: Work });
    };

    const Block = function (Title, Body) {
      return H("div", { Class: "Group2" }, H("div", { Class: "Cap", Text: Title }), Body);
    };

    const Chat = function (Where) {
      return function () {
        Parts.Try(Ctx, function () { return Ctx.Cloud.Direct(State.Picked); }, function (Id) { Ctx.Go(Where, Id); });
      };
    };

    const Card = function (Uid, Found, At) {
      const Kept = Entry(Uid);
      const Barred = Blocked(Uid);
      const Name = (Kept && Kept.Data.Nick) || (Found ? Found.Name : Uid.slice(0, 6));
      const Where = Barred ? "Blocked" : (Live(At) ? "Online" : (At ? "Last Seen " + Dom.Time(At) : "Offline"));
      const Portrait = Parts.Face(Ctx, Uid);
      if (Live(At) && !Barred) Portrait.className += " Live2";
      const Hero = H("div", { Class: "Row Hero2" }, Parts.Back(Leave2), Portrait,
        H("div", { Class: "Whose Grow" }, H("div", { Class: "Words", Text: Name }), H("div", { Class: "Small", Text: (Found ? "@" + Found.Handle + " · " : "") + Where })));
      const Parts2 = [Hero];
      if (Found && Found.Bio) Parts2.push(H("div", { Class: "Bio2", Text: Found.Bio }));
      if (!Barred) Parts2.push(H("div", { Class: "Row" }, Pill("Message", "Hot Wide", Chat("Chat")), Pill("Send A Sup", "Soft Wide", Chat("Sups"))));
      if (Kept) {
        const Nick = Parts.Field("Nickname", { Value: Kept.Data.Nick, MaxLength: 40, Placeholder: Found ? Found.Name : "" });
        const Note = Parts.Field("Note", { Tag: "textarea", Value: Kept.Data.Note, MaxLength: 300, Placeholder: "Only you see this" });
        Parts2.push(Block("Edit", H("div", { Class: "Panel2" }, Nick.Element, Note.Element,
          H("div", { Class: "Row Ends" }, Pill("Save", "Hot", function () { Parts.Try(Ctx, function () { return Ctx.Cloud.Relabel(Uid, Nick.Input.value, Note.Input.value); }, function () { Ctx.Say("Saved"); return Reload(); }); })))));
      }
      const Moves = H("div", { Class: "Row Ends Moves" });
      if (Kept) Moves.appendChild(Pill("Remove", "Soft", function () { Parts.Try(Ctx, function () { return Ctx.Cloud.Unfriend(Uid); }, function () { Leave2(); return Reload(); }); }));
      else Moves.appendChild(Pill("Add Contact", "Soft", function () { Parts.Try(Ctx, function () { return Ctx.Cloud.Befriend(Uid); }, Reload); }));
      Moves.appendChild(Barred
        ? Pill("Unblock", "Soft", function () { Parts.Try(Ctx, function () { return Ctx.Cloud.Unblock(Uid); }, Reload); })
        : Pill("Block", "Soft", function () { Parts.Try(Ctx, function () { return Ctx.Cloud.Block(Uid); }, Reload); }));
      Parts2.push(Block("Manage", Moves));
      return H("div", { Class: "Body2 Rise" }, Parts2);
    };

    const Leave2 = function () {
      State.Picked = null;
      Root.className = "Mail";
      Dom.Fill(Holder, Empty("Pick a Contact"));
      Draw();
    };

    const Open = function (Uid) {
      State.Picked = Uid;
      Root.className = "Mail Picked";
      Draw();
      Promise.all([Person(Uid), Presence(Uid)]).then(function (Found) {
        if (State.Picked !== Uid) return;
        Dom.Fill(Holder, Card(Uid, Found[0], Found[1]));
      });
    };

    Go.addEventListener("click", function () {
      Parts.Try(Ctx, async function () {
        const Uid = await Ctx.Cloud.Find(Handle.Input.value.trim().replace(/^@/, "").toLowerCase());
        if (!Uid) throw new Error("No such handle");
        await Ctx.Cloud.Befriend(Uid);
        return Uid;
      }, function (Uid) {
        Handle.Input.value = "";
        Form.className = "Fold Shut";
        Plus.className = "Square";
        State.Picked = Uid;
        Pick("All");
        return Reload();
      });
    });

    Dom.Fill(Holder, Empty("Pick a Contact"));
    Root.appendChild(Roster);
    Root.appendChild(Holder);
    Reload();
    return Root;
  };

  return { Make: Make, Live: Live };
})();

if (typeof module !== "undefined") module.exports = Contacts;

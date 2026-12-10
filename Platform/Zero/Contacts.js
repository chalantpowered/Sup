const Contacts = (function () {
  const H = Dom.Make;
  const Window = 5 * 60000;

  const Live = function (At) {
    return Boolean(At) && Date.now() - At < Window;
  };

  const Clean = function (Text) {
    return String(Text || "").trim().replace(/^@/, "").toLowerCase();
  };

  const Make = function (Ctx) {
    const State = { Tab: "Friends", Rows: [], Banned: [], Around: [], Seen: {}, Picked: null, Asked: "", Added: {} };
    const Root = H("div", { Class: "Mail" });

    const Tabs = ["Friends", "Find", "Blocked"].map(function (Name) {
      return H("button", { Class: Name === "Friends" ? "Tab On" : "Tab", Type: "button", Text: Name, Click: function () { Pick(Name); } });
    });
    const Pick = function (Name) {
      if (Name !== "Find") {
        Search.value = "";
        State.Asked = "";
        Dom.Clear(Hit);
      }
      State.Tab = Name;
      Tabs.forEach(function (Tab) { Tab.className = Tab.textContent === Name ? "Tab On" : "Tab"; });
      Finder.className = Name === "Find" ? "Fold" : "Fold Shut";
      Plus.className = Name === "Find" ? "Square On" : "Square";
      Draw();
      if (Name === "Find" && Search.focus) Search.focus();
    };

    const Search = H("input", { Placeholder: "Search Usernames", AriaLabel: "Search Usernames", MaxLength: 21, AutoComplete: "off", Spellcheck: false });
    const Hit = H("div", { Class: "Hit9" });
    const Finder = H("div", { Class: "Fold Shut" }, H("div", { Class: "Inner Find9" }, H("label", { Class: "Seek6" }, H("span", { Class: "Lens6", Html: Icons.Search }), Search), Hit));
    const Plus = H("button", { Class: "Square", Type: "button", AriaLabel: "Add Friend", Html: Icons.Befriend, Click: function () { Pick("Find"); } });
    const Strip = H("div", { Class: "Row" }, H("div", { Class: "Tabs Grow" }, Tabs), Plus);

    const Rows = H("div", { Class: "Convos" });
    Parts.Glide(Rows);
    const Roster = H("section", { Class: "Pane Roster" }, Strip, Finder, Rows);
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
    const Friend = function (Uid) { return Boolean(Entry(Uid)) || Boolean(State.Added[Uid]); };

    const Face = function (Uid) {
      const Span = Parts.Face(Ctx, Uid);
      Presence(Uid).then(function (At) { if (Live(At) && !Blocked(Uid)) Span.className += " Live2"; });
      return Span;
    };

    const Add = function (Uid) {
      const Button = H("button", { Class: "Pill Hot Add9", Type: "button", Text: "Add" });
      const Done = function () {
        Button.textContent = "Added";
        Button.className = "Pill Add9 Done9";
        Button.disabled = true;
      };
      if (Friend(Uid)) Done();
      Button.addEventListener("click", function () {
        if (Button.disabled) return;
        Button.disabled = true;
        Parts.Try(Ctx, function () { return Ctx.Cloud.Befriend(Uid); }, function () {
          State.Added[Uid] = true;
          Done();
          return Person(Uid).then(function (Found) {
            Ctx.Say(Found ? "Added @" + Found.Handle : "Added");
            return Ctx.Cloud.Contacts().then(function (Found2) { State.Rows = Found2; });
          });
        });
        setTimeout(function () { if (!State.Added[Uid]) Button.disabled = false; }, 1500);
      });
      return Button;
    };

    const Line = function (Uid, Offer) {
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
      const Row = H("button", { Class: "Convo" + (Uid === State.Picked ? " On" : ""), Type: "button", Click: function () { Open(Uid); } }, Face(Uid), H("span", { Class: "Whose" }, Big, Prev));
      if (!Offer) return Row;
      Row.className += " Room9";
      return H("div", { Class: "Line9" }, Row, Add(Uid));
    };

    const Lead = function (Words, Action) {
      return H("div", { Class: "Lead9" }, H("span", { Text: Words }), Action || null);
    };

    const Draw = function () {
      if (State.Tab === "Blocked") {
        Dom.Fill(Rows, State.Banned.map(function (Uid) { return Line(Uid); }));
        if (!State.Banned.length) Rows.appendChild(Lead("Nobody Blocked"));
        return;
      }
      if (State.Tab === "Find") {
        const New = State.Around.filter(function (Uid) { return !Blocked(Uid) && !Entry(Uid); });
        Dom.Fill(Rows, H("div", { Class: "Cap", Text: "Online Now" }), New.map(function (Uid) { return Line(Uid, true); }));
        if (!New.length) Rows.appendChild(Lead("Nobody New Is Online. Search A Username Above."));
        return;
      }
      const Mine = State.Rows.map(function (Row) { return Row.Id; }).filter(function (Uid) { return !Blocked(Uid); });
      const On = Mine.filter(function (Uid) { return State.Around.indexOf(Uid) !== -1; });
      const Off = Mine.filter(function (Uid) { return State.Around.indexOf(Uid) === -1; });
      Dom.Fill(Rows, On.concat(Off).map(function (Uid) { return Line(Uid); }));
      if (!Mine.length) Rows.appendChild(Lead("No Friends Yet", H("button", { Class: "Pill Hot", Type: "button", Text: "Find People", Click: function () { Pick("Find"); } })));
    };

    const Reload = function () {
      State.Seen = {};
      const Near = Ctx.Cloud.Around ? Ctx.Cloud.Around().catch(function () { return []; }) : Promise.resolve([]);
      return Promise.all([Ctx.Cloud.Contacts(), Ctx.Cloud.Blocked(), Near]).then(function (Found) {
        State.Rows = Found[0];
        State.Added = {};
        State.Banned = Found[1].map(function (Row) { return Row.Id; });
        State.Around = Found[2].filter(function (Row) { return Row.Id !== Ctx.Me && Live(Number(new Date(Row.Data.At))); }).map(function (Row) {
          State.Seen[Row.Id] = Promise.resolve(Number(new Date(Row.Data.At)));
          return Row.Id;
        });
        Draw();
        if (State.Picked) Open(State.Picked);
      }).catch(function (Problem) { Parts.Say(Ctx, Problem); });
    };

    let Timer = null;
    const Look = function (Auto) {
      const Name = Clean(Search.value);
      State.Asked = Name;
      if (!Name) {
        Dom.Clear(Hit);
        return;
      }
      if (!/^[a-z0-9_]{3,20}$/.test(Name)) {
        Dom.Fill(Hit, H("div", { Class: "Note9", Text: Name.length < 3 ? "Keep Typing…" : "Usernames Are 3 To 20 Of a-z, 0-9 And _." }));
        return;
      }
      Dom.Fill(Hit, H("div", { Class: "Note9", Text: "Searching…" }));
      Ctx.Cloud.Find(Name).then(function (Uid) {
        if (State.Asked !== Name) return;
        if (!Uid) return Dom.Fill(Hit, H("div", { Class: "Note9", Text: "No One Is Called @" + Name + "." }));
        if (Uid === Ctx.Me) return Dom.Fill(Hit, H("div", { Class: "Note9", Text: "That's You." }));
        Dom.Fill(Hit, Line(Uid, !Blocked(Uid)));
        const Ready = Hit.firstChild.className === "Line9" ? Hit.firstChild.children[1] : null;
        if (Auto === true && Ready && !Ready.disabled) Ready.click();
      }).catch(function () {
        if (State.Asked === Name) Dom.Fill(Hit, H("div", { Class: "Note9", Text: "No Connection. Try Again." }));
      });
    };
    Search.addEventListener("input", function () {
      clearTimeout(Timer);
      Timer = setTimeout(function () { Look(false); }, 250);
    });
    Search.addEventListener("keydown", function (Event) {
      if (Event.key !== "Enter") return;
      clearTimeout(Timer);
      const Ready = Hit.firstChild && Hit.firstChild.className === "Line9" ? Hit.firstChild.children[1] : null;
      if (Ready && !Ready.disabled && Clean(Search.value) === State.Asked) Ready.click();
      else Look(true);
    });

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
      if (!Barred && Kept) Parts2.push(H("div", { Class: "Row" }, Pill("Message", "Hot Wide", Chat("Chat")), Pill("Send A Sup", "Soft Wide", Chat("Sups"))));
      if (!Barred && !Kept) {
        Parts2.push(H("div", { Class: "Row" }, Pill("Add Friend", "Hot Wide", function () { Parts.Try(Ctx, function () { return Ctx.Cloud.Befriend(Uid); }, function () { Ctx.Say(Found ? "Added @" + Found.Handle : "Added"); return Reload(); }); }), Pill("Message", "Soft Wide", Chat("Chat"))));
        Parts2.push(H("div", { Class: "Small Hint9", Text: "Friends See Each Other's Photos And Can Send Sups." }));
      }
      if (Kept) {
        const Nick = Parts.Field("Nickname", { Value: Kept.Data.Nick, MaxLength: 40, Placeholder: Found ? Found.Name : "" });
        const Note = Parts.Field("Note", { Tag: "textarea", Value: Kept.Data.Note, MaxLength: 300, Placeholder: "Only you see this" });
        Parts2.push(Block("Edit", H("div", { Class: "Panel2" }, Nick.Element, Note.Element,
          H("div", { Class: "Row Ends" }, Pill("Save", "Hot", function () { Parts.Try(Ctx, function () { return Ctx.Cloud.Relabel(Uid, Nick.Input.value, Note.Input.value); }, function () { Ctx.Say("Saved"); return Reload(); }); })))));
      }
      const Moves = H("div", { Class: "Row Ends Moves" });
      if (Kept) Moves.appendChild(Pill("Remove Friend", "Soft", function () { Parts.Try(Ctx, function () { return Ctx.Cloud.Unfriend(Uid); }, function () { Leave2(); return Reload(); }); }));
      Moves.appendChild(Barred
        ? Pill("Unblock", "Soft", function () { Parts.Try(Ctx, function () { return Ctx.Cloud.Unblock(Uid); }, Reload); })
        : Pill("Block", "Soft", function () { Parts.Try(Ctx, function () { return Ctx.Cloud.Block(Uid); }, Reload); }));
      Parts2.push(Block("Manage", Moves));
      return H("div", { Class: "Body2 Rise" }, Parts2);
    };

    const Leave2 = function () {
      State.Picked = null;
      Root.className = "Mail";
      Dom.Fill(Holder, Empty("Pick a Friend"));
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

    Dom.Fill(Holder, Empty("Pick a Friend"));
    Root.appendChild(Roster);
    Root.appendChild(Holder);
    Reload();
    return Root;
  };

  return { Make: Make, Live: Live };
})();

if (typeof module !== "undefined") module.exports = Contacts;
